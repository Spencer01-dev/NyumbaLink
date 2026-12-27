from datetime import datetime, timezone
from typing import Literal
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from app.core.auth import current_user, require_role
from app.core.db import get_supabase
from app.core.config import settings
from app.api.payments import start_stk_payment

router = APIRouter(prefix="/admin", tags=["Admin"])

@router.get("/dashboard")
def dashboard(user=Depends(current_user)):
    require_role(user, {"admin"})
    db = get_supabase()
    def count(table, **filters):
        q = db.table(table).select("id", count="exact")
        for key, value in filters.items(): q = q.eq(key, value)
        return q.execute().count or 0
    return {
        "properties_pending": count("properties", status="pending"),
        "properties_published": count("properties", status="published"),
        "landlords": count("landlord_profiles"),
        "inquiries": count("inquiries"),
        "commissions_pending": count("commissions", status="pending")
    }

@router.get("/properties/pending")
def pending_properties(user=Depends(current_user)):
    require_role(user, {"admin"})
    return get_supabase().table("properties").select(
        "*,profiles:landlord_profiles(*),locations(county,town,estate),property_images(*)"
    ).eq("status", "pending").order("created_at").execute().data or []

@router.post("/properties/{property_id}/approve")
def approve_property(property_id: str, user=Depends(current_user)):
    require_role(user, {"admin"})
    result = get_supabase().table("properties").update({
        "status": "published", "published_at": datetime.now(timezone.utc).isoformat()
    }).eq("id", property_id).eq("status", "pending").execute()
    if not result.data: raise HTTPException(404, "Pending property not found")
    return result.data[0]

@router.post("/properties/{property_id}/reject")
def reject_property(property_id: str, user=Depends(current_user)):
    require_role(user, {"admin"})
    result = get_supabase().table("properties").update({
        "status": "rejected"
    }).eq("id", property_id).eq("status", "pending").execute()
    if not result.data: raise HTTPException(404, "Pending property not found")
    return result.data[0]

class StatusChange(BaseModel):
    status: Literal["draft", "pending", "published", "rejected", "occupied", "archived"]

@router.patch("/properties/{property_id}/status")
def set_property_status(property_id: str, payload: StatusChange, user=Depends(current_user)):
    require_role(user, {"admin"})
    values = {"status": payload.status}
    if payload.status == "published":
        values["published_at"] = datetime.now(timezone.utc).isoformat()
    result = get_supabase().table("properties").update(values).eq("id", property_id).execute()
    if not result.data: raise HTTPException(404, "Property not found")
    return result.data[0]

@router.get("/overview")
def overview(user=Depends(current_user)):
    require_role(user, {"admin"})
    db = get_supabase()
    properties = db.table("properties").select(
        "id,title,property_code,monthly_rent,status,created_at,"
        "locations(town,estate),property_categories(name),"
        "landlord_profiles(business_name,profiles(full_name,email))"
    ).order("created_at", desc=True).limit(1000).execute().data or []
    def count(table):
        return db.table(table).select("id", count="exact").limit(1).execute().count or 0
    commissions = db.table("commissions").select("commission_amount,status").execute().data or []
    alerts = db.table("admin_alerts").select("id,kind,message,created_at,property_id").is_(
        "resolved_at", "null").order("created_at", desc=True).limit(50).execute().data or []
    return {
        "alerts": alerts,
        "properties": properties,
        "landlords": count("landlord_profiles"),
        "inquiries": count("inquiries"),
        "commissions_due": sum(float(c["commission_amount"]) for c in commissions if c["status"] != "paid"),
    }

class ChannelUpdate(BaseModel):
    channel_id: int = Field(gt=0)

@router.get("/landlords")
def list_landlords(user=Depends(current_user)):
    require_role(user, {"admin"})
    return get_supabase().table("landlord_profiles").select(
        "id,business_name,payhero_channel_id,profiles(full_name,email,phone)"
    ).order("created_at", desc=True).execute().data or []

@router.put("/landlords/{landlord_id}/payment-channel")
def set_payment_channel(landlord_id: str, payload: ChannelUpdate, user=Depends(current_user)):
    require_role(user, {"admin"})
    result = get_supabase().table("landlord_profiles").update({"payhero_channel_id": payload.channel_id}).eq(
        "id", landlord_id).execute()
    if not result.data: raise HTTPException(404, "Landlord not found")
    return result.data[0]

@router.get("/commissions")
def list_commissions(user=Depends(current_user)):
    require_role(user, {"admin"})
    return get_supabase().table("commissions").select(
        "*,landlord_profiles(business_name,profiles(full_name,phone)),inquiries(tenant_name,properties(title))"
    ).order("created_at", desc=True).limit(500).execute().data or []

@router.post("/commissions/{commission_id}/request-payment")
def request_commission_payment(commission_id: str, user=Depends(current_user)):
    require_role(user, {"admin"})
    if not settings.payhero_enabled: raise HTTPException(503, "Online payments are not switched on yet")
    if not settings.payhero_platform_channel_id: raise HTTPException(503, "Platform payment channel is not configured")
    db = get_supabase()
    commission = db.table("commissions").select("id,status,commission_amount,landlord_id").eq(
        "id", commission_id).maybe_single().execute().data
    if not commission: raise HTTPException(404, "Commission not found")
    if commission["status"] == "paid": raise HTTPException(409, "This commission is already paid")
    landlord = db.table("landlord_profiles").select("profiles(phone)").eq(
        "id", commission["landlord_id"]).maybe_single().execute().data or {}
    phone = (landlord.get("profiles") or {}).get("phone")
    if not phone: raise HTTPException(409, "The landlord has no phone number on file")
    return start_stk_payment(
        db, purpose="commission", amount=commission["commission_amount"], phone_raw=phone,
        channel_id=settings.payhero_platform_channel_id, reference_prefix="NLC", commission_id=commission["id"])

@router.post("/commissions/{commission_id}/mark-paid")
def mark_commission_paid(commission_id: str, user=Depends(current_user)):
    require_role(user, {"admin"})
    result = get_supabase().table("commissions").update({
        "status": "paid", "paid_at": datetime.now(timezone.utc).isoformat()
    }).eq("id", commission_id).neq("status", "paid").execute()
    if not result.data: raise HTTPException(404, "No unpaid commission with that id")
    return result.data[0]

@router.post("/alerts/{alert_id}/resolve")
def resolve_alert(alert_id: str, user=Depends(current_user)):
    require_role(user, {"admin"})
    from datetime import datetime, timezone
    result = get_supabase().table("admin_alerts").update(
        {"resolved_at": datetime.now(timezone.utc).isoformat()}).eq("id", alert_id).execute().data
    if not result: raise HTTPException(404, "Alert not found")
    return result[0]
