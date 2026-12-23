import secrets
from datetime import datetime, timezone
from uuid import UUID
from fastapi import APIRouter, HTTPException, Depends, Query, Request
from fastapi.concurrency import run_in_threadpool
from app.core.db import get_supabase
from app.core.auth import current_user, require_role
from app.schemas import PropertyCreate

router = APIRouter(prefix="/properties", tags=["Properties"])

BUCKET = "property-media"
MAX_IMAGE_BYTES = 5 * 1024 * 1024
MAX_IMAGES = 8

def image_type(data: bytes):
    # Check the file's own bytes; the browser's Content-Type can be anything.
    if data.startswith(b"\xff\xd8\xff"): return "jpg", "image/jpeg"
    if data.startswith(b"\x89PNG\r\n\x1a\n"): return "png", "image/png"
    if data[:4] == b"RIFF" and data[8:12] == b"WEBP": return "webp", "image/webp"
    return None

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
    q = db.table("properties").select(
        "*, locations(county,town,estate), property_categories(name,slug), property_images(storage_path,is_cover,display_order)"
    ).eq("status", "published").order("published_at", desc=True)
    if min_rent is not None: q = q.gte("monthly_rent", min_rent)
    if max_rent is not None: q = q.lte("monthly_rent", max_rent)
    if county: q = q.eq("locations.county", county)
    if town: q = q.eq("locations.town", town)
    if estate: q = q.eq("locations.estate", estate)
    if category: q = q.eq("property_categories.slug", category)
    return with_image_urls(q.range(offset, offset + limit - 1).execute().data or [])

@router.get("/featured")
def featured_properties():
    rows = get_supabase().table("properties").select(
        "*, locations(county,town,estate), property_categories(name,slug), property_images(storage_path,is_cover,display_order)"
    ).eq("status", "published").eq("is_featured", True).limit(12).execute().data or []
    return with_image_urls(rows)

@router.get("/{property_id}")
def property_detail(property_id: str):
    result = get_supabase().table("properties").select(
        "*, locations(county,town,estate), property_categories(name,slug), property_images(storage_path,is_cover,display_order), amenities(name)"
    ).eq("id", property_id).eq("status", "published").maybe_single().execute()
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
    rows = get_supabase().table("properties").select("*,locations(county,town,estate),property_categories(name),property_images(storage_path,is_cover,display_order)").eq("landlord_id", user.id).order("created_at", desc=True).execute().data or []
    return with_image_urls(rows)

@router.get("/admin/all")
def all_properties(user=Depends(current_user)):
    require_role(user, {"admin"})
    db = get_supabase()
    rows = db.table("properties").select("*,locations(county,town,estate),property_categories(name)").order("created_at", desc=True).execute().data or []
    owners = {}
    for row in rows:
        key = row.get("landlord_id")
        if key not in owners:
            try:
                account = db.auth.admin.get_user_by_id(key).user
                owners[key] = {"name": (account.user_metadata or {}).get("full_name"), "email": account.email}
            except Exception:
                owners[key] = None
        row["owner"] = owners[key]
    return rows

@router.post("/admin/{property_id}/publish")
def publish_property(property_id: UUID, user=Depends(current_user)):
    require_role(user, {"admin"})
    now = datetime.now(timezone.utc).isoformat()
    rows = get_supabase().table("properties").update({"status": "published", "published_at": now}).eq("id", str(property_id)).eq("status", "draft").execute().data
    if not rows: raise HTTPException(404, "Draft not found")
    return rows[0]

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

@router.post("/{property_id}/images")
async def upload_image(property_id: UUID, request: Request, user=Depends(current_user)):
    # The request body is the image file itself.
    data = bytearray()
    async for chunk in request.stream():
        data.extend(chunk)
        if len(data) > MAX_IMAGE_BYTES: raise HTTPException(413, "Each photo must be 5 MB or smaller")
    return await run_in_threadpool(save_image, str(property_id), user, bytes(data))
