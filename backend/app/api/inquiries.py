import secrets
from fastapi import APIRouter, HTTPException, Depends
from app.core.db import get_supabase
from app.core.auth import current_user, require_role
from app.schemas import InquiryCreate, InquiryStatusUpdate, RentalConfirmation

router = APIRouter(prefix="/inquiries", tags=["Inquiries"])

@router.post("")
def create_inquiry(payload: InquiryCreate):
    db = get_supabase()
    prop = db.table("properties").select("id,status").eq("id", str(payload.property_id)).maybe_single().execute().data
    if not prop or prop["status"] != "published":
        raise HTTPException(404, "Available listing not found")
    code = "NL-REF-" + secrets.token_hex(5).upper()
    data = payload.model_dump(mode="json")
    data.update({"referral_code": code, "source": "website"})
    inquiry = db.table("inquiries").insert(data).execute().data[0]
    pins = db.table("property_pins").select("latitude,longitude,directions").eq(
        "property_id", str(payload.property_id)
    ).limit(1).execute().data
    return {**inquiry, "pin": pins[0] if pins else None}

@router.post("/{inquiry_id}/whatsapp-click")
def whatsapp_click(inquiry_id: str):
    db = get_supabase()
    inquiry = db.table("inquiries").select("id,property_id,referral_code").eq("id", inquiry_id).maybe_single().execute().data
    if not inquiry: raise HTTPException(404, "Inquiry not found")
    db.table("referral_events").insert({
        "property_id": inquiry["property_id"],
        "inquiry_id": inquiry["id"],
        "event_type": "whatsapp_click",
        "source": "website"
    }).execute()
    return {"recorded": True, "referral_code": inquiry["referral_code"]}

@router.patch("/{inquiry_id}/status")
def update_inquiry_status(inquiry_id: str, payload: InquiryStatusUpdate, user=Depends(current_user)):
    require_role(user, {"landlord", "admin"})
    db = get_supabase()
    inquiry = db.table("inquiries").select("id,property_id,properties!inner(landlord_id)").eq("id", inquiry_id).maybe_single().execute().data
    if not inquiry: raise HTTPException(404, "Inquiry not found")
    if inquiry["properties"]["landlord_id"] != user.id:
        require_role(user, {"admin"})
    allowed = {"contacted", "viewing_scheduled", "viewing_completed", "not_interested", "cancelled"}
    if payload.status not in allowed: raise HTTPException(400, "Unsupported status")
    return db.table("inquiries").update({"status": payload.status}).eq("id", inquiry_id).execute().data[0]

@router.post("/{inquiry_id}/confirm-rental")
def confirm_rental(inquiry_id: str, payload: RentalConfirmation, user=Depends(current_user)):
    require_role(user, {"landlord", "admin"})
    db = get_supabase()
    inquiry = db.table("inquiries").select(
        "id,property_id,properties!inner(landlord_id)"
    ).eq("id", inquiry_id).maybe_single().execute().data
    if not inquiry: raise HTTPException(404, "Inquiry not found")
    if inquiry["properties"]["landlord_id"] != user.id:
        require_role(user, {"admin"})
    # Commission is generated only if a valid active agreement exists.
    rule = db.table("commission_rules").select("*").eq(
        "landlord_id", inquiry["properties"]["landlord_id"]
    ).eq("agreement_status", "active").is_("effective_until", "null").order(
        "effective_from", desc=True
    ).limit(1).execute().data
    if not rule: raise HTTPException(409, "No active written commission agreement")
    rate = float(rule[0]["rate_percent"])
    amount = round(payload.rental_amount * rate / 100, 2)
    db.table("inquiries").update({
        "status": "rented", "landlord_confirmed": True
    }).eq("id", inquiry_id).execute()
    existing = db.table("commissions").select("id").eq("inquiry_id", inquiry_id).maybe_single().execute().data
    if existing: raise HTTPException(409, "Commission already exists")
    return db.table("commissions").insert({
        "inquiry_id": inquiry_id,
        "landlord_id": inquiry["properties"]["landlord_id"],
        "rental_amount": payload.rental_amount,
        "agreed_rate": rate,
        "commission_amount": amount,
        "status": "pending"
    }).execute().data[0]
