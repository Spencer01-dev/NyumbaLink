from datetime import datetime, timezone
from typing import Literal
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from app.core.auth import current_user, require_role
from app.core.db import get_supabase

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
    return {
        "properties": properties,
        "landlords": count("landlord_profiles"),
        "inquiries": count("inquiries"),
        "commissions_due": sum(float(c["commission_amount"]) for c in commissions if c["status"] != "paid"),
    }
