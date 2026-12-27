from app.core.commission_guard import overdue_commissions
import secrets
from datetime import datetime, timedelta, timezone
from uuid import UUID
from fastapi import APIRouter, HTTPException, Depends, Query, Request
from fastapi.concurrency import run_in_threadpool
from app.core.db import get_supabase
from app.core.auth import current_user, require_role
from app.schemas import PropertyCreate, LocationUpdate, PropertyUpdate, AvailabilityUpdate

router = APIRouter(prefix="/properties", tags=["Properties"])

BUCKET = "property-media"
RENTED_SHOW_HOURS = 24  # a rented house stays visible as "Rented" for this long, then leaves the site
MAX_IMAGE_BYTES = 5 * 1024 * 1024
MAX_IMAGES = 8

def image_type(data: bytes):
    # Check the file's own bytes; the browser's Content-Type can be anything.
    if data.startswith(b"\xff\xd8\xff"): return "jpg", "image/jpeg"
    if data.startswith(b"\x89PNG\r\n\x1a\n"): return "png", "image/png"
    if data[:4] == b"RIFF" and data[8:12] == b"WEBP": return "webp", "image/webp"
    return None

def visible_filter(now: datetime | None = None) -> str:
    # Live listings, plus rented ones for up to RENTED_SHOW_HOURS after they were marked rented.
    now = now or datetime.now(timezone.utc)
    cutoff = (now - timedelta(hours=RENTED_SHOW_HOURS)).isoformat().replace("+00:00", "Z")
    return f"status.eq.published,and(status.eq.occupied,rented_at.gt.{cutoff})"

def public_visibility(query):
    return query.or_(visible_filter())

def with_image_urls(rows):
    # The bucket is private, so hand out links that expire after an hour.
    bucket = get_supabase().storage.from_(BUCKET)
    for row in rows:
        images = row.get("property_images") or []
        images.sort(key=lambda i: i.get("display_order") or 0)
        for image in images:
            try:
                image["url"] = bucket.create_signed_url(image["storage_path"], 3600)["signedURL"]
            except Exception:
                image["url"] = None
    return rows

@router.get("")
def list_properties(
    county: str | None = None,
    town: str | None = None,
    estate: str | None = None,
    category: str | None = None,
    min_rent: float | None = Query(default=None, ge=0),
    max_rent: float | None = Query(default=None, ge=0),
    limit: int = Query(default=24, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
):
    db = get_supabase()
    q = public_visibility(db.table("properties").select(
        "*, locations(county,town,estate), property_categories(name,slug), property_images(id,storage_path,is_cover,display_order)"
    )).order("published_at", desc=True)
    if min_rent is not None: q = q.gte("monthly_rent", min_rent)
    if max_rent is not None: q = q.lte("monthly_rent", max_rent)
    if county: q = q.eq("locations.county", county)
    if town: q = q.eq("locations.town", town)
    if estate: q = q.eq("locations.estate", estate)
    if category: q = q.eq("property_categories.slug", category)
    return with_image_urls(q.range(offset, offset + limit - 1).execute().data or [])

@router.get("/featured")
def featured_properties():
    rows = public_visibility(get_supabase().table("properties").select(
        "*, locations(county,town,estate), property_categories(name,slug), property_images(id,storage_path,is_cover,display_order)"
    )).eq("is_featured", True).limit(12).execute().data or []
    return with_image_urls(rows)

@router.get("/{property_id}")
def property_detail(property_id: str):
    result = public_visibility(get_supabase().table("properties").select(
        "*, locations(county,town,estate), property_categories(name,slug), property_images(id,storage_path,is_cover,display_order), amenities(name)"
    )).eq("id", property_id).maybe_single().execute()
    if not result.data: raise HTTPException(404, "Property not found")
    return with_image_urls([result.data])[0]

@router.post("")
def create_property(payload: PropertyCreate, user=Depends(current_user)):
    require_role(user, {"landlord"})
    db = get_supabase()
    landlord = db.table("landlord_profiles").select("id").eq("id", user.id).single().execute().data
    if not landlord: raise HTTPException(403, "Landlord profile not found")
    code = "NL-" + user.id.replace("-", "")[:8].upper() + "-" + secrets.token_hex(2).upper()
    row = payload.model_dump(mode="json")
    row.update({"landlord_id": user.id, "property_code": code, "status": "draft"})
    return db.table("properties").insert(row).execute().data[0]

@router.get("/landlord/mine")
def my_properties(user=Depends(current_user)):
    require_role(user, {"landlord"})
    rows = get_supabase().table("properties").select("*,locations(county,town,estate),property_categories(name),property_images(id,storage_path,is_cover,display_order)").eq("landlord_id", user.id).order("created_at", desc=True).execute().data or []
    return with_image_urls(rows)

def save_image(property_id: str, user, data: bytes):
    require_role(user, {"landlord"})
    db = get_supabase()
    owned = db.table("properties").select("id").eq("id", property_id).eq("landlord_id", user.id).execute().data
    if not owned: raise HTTPException(404, "Property not found")
    kind = image_type(data)
    if not kind: raise HTTPException(415, "Photos must be JPG, PNG or WebP")
    count = len(db.table("property_images").select("id").eq("property_id", property_id).execute().data or [])
    if count >= MAX_IMAGES: raise HTTPException(400, f"A property can have at most {MAX_IMAGES} photos")
    extension, content_type = kind
    path = f"{user.id}/{property_id}/{secrets.token_hex(8)}.{extension}"
    db.storage.from_(BUCKET).upload(path, data, {"content-type": content_type})
    return db.table("property_images").insert({
        "property_id": property_id, "storage_path": path,
        "display_order": count, "is_cover": count == 0
    }).execute().data[0]

@router.post("/{property_id}/submit")
def submit_property(property_id: UUID, user=Depends(current_user)):
    require_role(user, {"landlord"})
    db = get_supabase()
    overdue = overdue_commissions(db, user.id)
    if overdue["blocked"]:
        raise HTTPException(402, f"You have {overdue['count']} unpaid commission(s) older than {overdue['grace_days']} days "
                                 f"(KSh {overdue['total']:,.0f}). Pay them before submitting new listings.")
    result = get_supabase().table("properties").update({"status": "pending"}).eq(
        "id", str(property_id)
    ).eq("landlord_id", user.id).in_("status", ["draft", "rejected"]).execute()
    if not result.data: raise HTTPException(404, "No draft listing to submit")
    return result.data[0]

@router.post("/{property_id}/images")
async def upload_image(property_id: UUID, request: Request, user=Depends(current_user)):
    # The request body is the image file itself.
    data = bytearray()
    async for chunk in request.stream():
        data.extend(chunk)
        if len(data) > MAX_IMAGE_BYTES: raise HTTPException(413, "Each photo must be 5 MB or smaller")
    return await run_in_threadpool(save_image, str(property_id), user, bytes(data))

@router.patch("/{property_id}/location")
def set_location(property_id: UUID, payload: LocationUpdate, user=Depends(current_user)):
    require_role(user, {"landlord"})
    result = get_supabase().table("properties").update({
        "latitude": payload.latitude, "longitude": payload.longitude
    }).eq("id", str(property_id)).eq("landlord_id", user.id).execute()
    if not result.data: raise HTTPException(404, "Property not found")
    return result.data[0]

def owned_property(db, property_id: str, user):
    row = db.table("properties").select("id,status,title,property_code").eq("id", property_id).eq(
        "landlord_id", user.id).maybe_single().execute().data
    if not row: raise HTTPException(404, "Property not found")
    return row

@router.patch("/{property_id}")
def update_property(property_id: UUID, payload: PropertyUpdate, user=Depends(current_user)):
    require_role(user, {"landlord"})
    changes = payload.model_dump(mode="json", exclude_unset=True)
    if not changes: raise HTTPException(400, "Nothing to change")
    db = get_supabase()
    owned_property(db, str(property_id), user)
    return db.table("properties").update(changes).eq("id", str(property_id)).eq(
        "landlord_id", user.id).execute().data[0]

@router.patch("/{property_id}/availability")
def set_availability(property_id: UUID, payload: AvailabilityUpdate, user=Depends(current_user)):
    require_role(user, {"landlord"})
    db = get_supabase()
    row = owned_property(db, str(property_id), user)
    if row["status"] not in ("published", "occupied"):
        raise HTTPException(409, "Only listings that are live can be marked vacant or rented. Drafts and listings awaiting review are handled by the administrator.")
    values = {"status": payload.status, "rented_at": datetime.now(timezone.utc).isoformat() if payload.status == "occupied" else None}
    updated = db.table("properties").update(values).eq("id", str(property_id)).execute().data[0]
    if payload.status == "occupied":
        # Marked rented by hand: no online payment, so the admin should check that a commission is owed.
        db.table("admin_alerts").insert({
            "kind": "manual_rented", "property_id": str(property_id), "landlord_id": user.id,
            "message": f"{row.get('title') or 'A listing'} ({row.get('property_code') or row['id']}) was marked rented by the landlord without an online payment. Check the commission.",
        }).execute()
    return updated

@router.delete("/{property_id}/images/{image_id}")
def delete_image(property_id: UUID, image_id: UUID, user=Depends(current_user)):
    require_role(user, {"landlord"})
    db = get_supabase()
    owned_property(db, str(property_id), user)
    image = db.table("property_images").select("id,storage_path,is_cover").eq("id", str(image_id)).eq(
        "property_id", str(property_id)).maybe_single().execute().data
    if not image: raise HTTPException(404, "Photo not found")
    db.storage.from_(BUCKET).remove([image["storage_path"]])
    db.table("property_images").delete().eq("id", str(image_id)).execute()
    if image["is_cover"]:
        remaining = db.table("property_images").select("id").eq("property_id", str(property_id)).order(
            "display_order").limit(1).execute().data or []
        if remaining:
            db.table("property_images").update({"is_cover": True}).eq("id", remaining[0]["id"]).execute()
    return {"deleted": True}

@router.patch("/{property_id}/images/{image_id}/cover")
def set_cover_photo(property_id: UUID, image_id: UUID, user=Depends(current_user)):
    require_role(user, {"landlord"})
    db = get_supabase()
    owned_property(db, str(property_id), user)
    target = db.table("property_images").select("id").eq("id", str(image_id)).eq(
        "property_id", str(property_id)).maybe_single().execute().data
    if not target: raise HTTPException(404, "Photo not found")
    db.table("property_images").update({"is_cover": False}).eq("property_id", str(property_id)).execute()
    db.table("property_images").update({"is_cover": True}).eq("id", str(image_id)).execute()
    return {"cover": str(image_id)}
