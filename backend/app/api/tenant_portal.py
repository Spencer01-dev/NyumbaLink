from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from app.api.tenants import NAIROBI, current_period, period_status
from app.core import payhero as ph
from app.core.auth import current_user, require_role
from app.core.db import get_supabase

router = APIRouter(prefix="/tenant", tags=["Tenant dashboard"])

class Join(BaseModel):
    code: str = Field(min_length=6, max_length=12)

class ProfileUpdate(BaseModel):
    name: str = Field(min_length=2, max_length=150)
    phone: str = Field(min_length=7, max_length=20)

@router.get("/me")
def me(user=Depends(current_user)):
    require_role(user, {"tenant"})
    db = get_supabase()
    now = datetime.now(NAIROBI)
    period = current_period(now)
    profile = db.table("profiles").select("full_name,phone").eq("id", user.id).single().execute().data
    homes = []
    for t in db.table("tenants").select("*").eq("user_id", user.id).execute().data or []:
        history = db.table("tenant_payments").select("id,amount,method,period,reference,paid_at").eq(
            "tenant_id", t["id"]).order("paid_at", desc=True).execute().data or []
        paid = round(sum(float(h["amount"]) for h in history if h["period"] == period), 2)
        house = db.table("properties").select("title").eq("id", t["property_id"]).limit(1).execute().data if t.get("property_id") else []
        homes.append({
            "id": t["id"], "name": t["name"], "phone": t["phone"], "house": house[0]["title"] if house else None,
            "monthly_rent": float(t["monthly_rent"]), "rent_due_day": t["rent_due_day"],
            "move_in_date": t.get("move_in_date"), "paid_this_period": paid,
            "period_status": period_status(t, paid, now), "history": history[:24],
        })
    return {"profile": profile, "homes": homes}

@router.post("/join")
def join(payload: Join, user=Depends(current_user)):
    require_role(user, {"tenant"})
    # A code works once: only a record with no account yet can be claimed.
    linked = get_supabase().table("tenants").update({"user_id": user.id}).eq(
        "join_code", payload.code.strip().upper()).is_("user_id", "null").execute().data
    if not linked:
        raise HTTPException(404, "That code is wrong or has already been used")
    return {"linked": True}

@router.patch("/profile")
def update_profile(payload: ProfileUpdate, user=Depends(current_user)):
    require_role(user, {"tenant"})
    db = get_supabase()
    name, phone = payload.name.strip(), ph.normalize_phone(payload.phone)
    try:
        db.table("profiles").update({"full_name": name, "phone": phone}).eq("id", user.id).execute()
    except Exception:
        raise HTTPException(409, "Could not save. That phone number may belong to another account.")
    # The landlord's dashboard reads these rows, so the change shows there too.
    db.table("tenants").update({"name": name, "phone": phone}).eq("user_id", user.id).execute()
    return {"saved": True}
