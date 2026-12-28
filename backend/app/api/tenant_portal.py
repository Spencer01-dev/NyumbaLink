import secrets
from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from datetime import timedelta, timezone
from typing import Literal, Optional
from uuid import UUID
from app.api.payments import start_stk_payment, require_enabled
from app.api.tenants import NAIROBI, current_period, period_status
from app.core import payhero as ph
from app.core.auth import current_user, require_role
from app.core.db import get_supabase

router = APIRouter(prefix="/tenant", tags=["Tenant dashboard"])

class ProfileUpdate(BaseModel):
    name: str = Field(min_length=2, max_length=150)
    phone: str = Field(min_length=7, max_length=20)

@router.get("/me")
def me(user=Depends(current_user)):
    role = require_role(user, {"tenant"})["role"]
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
        claims = db.table("rent_claims").select("*").eq("tenant_id", t["id"]).order("created_at", desc=True).limit(10).execute().data or []
        homes.append({
            "claims": claims,
            "id": t["id"], "name": t["name"], "phone": t["phone"], "house": house[0]["title"] if house else None,
            "monthly_rent": float(t["monthly_rent"]), "rent_due_day": t["rent_due_day"],
            "move_in_date": t.get("move_in_date"), "since": t.get("move_in_date") or t.get("created_at"), "paid_this_period": paid,
            "period_status": period_status(t, paid, now), "history": history[:24],
        })
    # Admins never need to pay. Everyone else needs a paid or already linked home.
    return {"profile": profile, "homes": homes, "unlocked": role == "admin" or bool(homes)}

class Activate(BaseModel):
    phone: str = Field(min_length=7, max_length=20)
    property_id: Optional[UUID] = None

@router.get("/access")
def access(user=Depends(current_user)):
    profile = require_role(user, {"tenant", "landlord"})
    return {"role": profile["role"]}

@router.post("/activate")
def activate(payload: Activate, user=Depends(current_user)):
    """A new tenant pays rent by M-Pesa; the account opens when the payment is confirmed.
    Approving the prompt on the phone proves the number belongs to the payer."""
    require_role(user, {"tenant"})
    require_enabled()
    db = get_supabase()
    if db.table("tenants").select("id").eq("user_id", user.id).execute().data:
        raise HTTPException(409, "Your account is already open")
    recent = (datetime.now(timezone.utc) - timedelta(minutes=2)).isoformat()
    if db.table("payments").select("id").eq("user_id", user.id).eq("status", "pending").gte("created_at", recent).execute().data:
        raise HTTPException(409, "A prompt was just sent. Wait two minutes before trying again.")
    phone = ph.normalize_phone(payload.phone)
    name = db.table("profiles").select("full_name").eq("id", user.id).single().execute().data.get("full_name") or "Tenant"
    period = current_period()
    record, prop, inquiry_id = None, None, None

    if payload.property_id:
        rows = db.table("properties").select("id,status,monthly_rent,landlord_id").eq(
            "id", str(payload.property_id)).limit(1).execute().data
        if not rows or rows[0]["status"] != "published": raise HTTPException(404, "That house is not available")
        prop = rows[0]
        landlord_id, amount, purpose = prop["landlord_id"], float(prop["monthly_rent"]), "rent_first_month"
    else:
        rows = db.table("tenants").select("*").eq("phone", phone).is_("user_id", "null").eq(
            "status", "active").order("created_at", desc=True).limit(1).execute().data
        if not rows: raise HTTPException(404, "No tenancy found for that number. Choose your house from the list.")
        record = rows[0]
        paid = sum(float(r["amount"]) for r in db.table("tenant_payments").select("amount").eq(
            "tenant_id", record["id"]).eq("period", period).execute().data or [])
        amount = round(float(record["monthly_rent"]) - paid, 2)
        if amount <= 0: raise HTTPException(409, "This month is already recorded as paid. Contact the admin to open your account.")
        landlord_id, purpose = record["landlord_id"], "rent_monthly"

    landlord = db.table("landlord_profiles").select("payhero_channel_id").eq("id", landlord_id).limit(1).execute().data
    if not landlord or not landlord[0].get("payhero_channel_id"):
        raise HTTPException(409, "This landlord cannot receive payments through the app yet")
    if prop:
        inquiry_id = db.table("inquiries").insert({
            "property_id": prop["id"], "tenant_name": name, "tenant_phone": phone,
            "message": "Online payment: tenant sign-up", "referral_code": "NL-REF-" + secrets.token_hex(5).upper(),
            "source": "website"}).execute().data[0]["id"]
    payment = start_stk_payment(db, purpose=purpose, amount=amount, phone_raw=phone,
        channel_id=landlord[0]["payhero_channel_id"], reference_prefix="NLA", customer_name=name, inquiry_id=inquiry_id)
    db.table("payments").update({"user_id": user.id, "period": period,
        "tenant_id": record["id"] if record else None}).eq("provider_reference", payment["reference"]).execute()
    return {**payment, "amount": amount}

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

class Claim(BaseModel):
    amount: float = Field(gt=0)
    method: Literal["cash", "mpesa", "bank", "other"]
    reference: Optional[str] = Field(default=None, max_length=100)

def my_home(db, tenant_id: str, user) -> dict:
    rows = db.table("tenants").select("*").eq("id", tenant_id).eq("user_id", user.id).limit(1).execute().data
    if not rows or rows[0]["status"] != "active": raise HTTPException(404, "Home not found")
    return rows[0]

@router.post("/homes/{tenant_id}/claims")
def mark_paid(tenant_id: str, payload: Claim, user=Depends(current_user)):
    """Rent paid outside the app. It counts only after the landlord confirms it."""
    require_role(user, {"tenant"})
    if payload.method == "mpesa":
        raise HTTPException(400, "Send M-Pesa payments on the M-Pesa code page")
    db = get_supabase()
    t = my_home(db, tenant_id, user)
    if db.table("rent_claims").select("id").eq("tenant_id", tenant_id).eq("status", "pending").execute().data:
        raise HTTPException(409, "Your last payment is still waiting for your landlord to confirm it")
    return db.table("rent_claims").insert({**payload.model_dump(), "tenant_id": tenant_id,
        "landlord_id": t["landlord_id"], "period": current_period()}).execute().data[0]

@router.post("/homes/{tenant_id}/pay")
def pay_rent(tenant_id: str, user=Depends(current_user)):
    require_role(user, {"tenant"})
    require_enabled()
    db = get_supabase()
    t = my_home(db, tenant_id, user)
    period = current_period()
    paid = sum(float(r["amount"]) for r in db.table("tenant_payments").select("amount").eq(
        "tenant_id", tenant_id).eq("period", period).execute().data or [])
    remaining = round(float(t["monthly_rent"]) - paid, 2)
    if remaining <= 0: raise HTTPException(409, "This month's rent is already paid")
    recent = (datetime.now(timezone.utc) - timedelta(minutes=2)).isoformat()
    if db.table("payments").select("id").eq("tenant_id", tenant_id).eq("status", "pending").gte("created_at", recent).execute().data:
        raise HTTPException(409, "A prompt was just sent. Wait two minutes before trying again.")
    landlord = db.table("landlord_profiles").select("payhero_channel_id").eq("id", t["landlord_id"]).limit(1).execute().data
    if not landlord or not landlord[0].get("payhero_channel_id"):
        raise HTTPException(409, "Your landlord cannot receive payments through the app yet")
    payment = start_stk_payment(db, purpose="rent_monthly", amount=remaining, phone_raw=t["phone"],
        channel_id=landlord[0]["payhero_channel_id"], reference_prefix="NLR", customer_name=t["name"])
    db.table("payments").update({"tenant_id": tenant_id, "period": period}).eq("provider_reference", payment["reference"]).execute()
    return payment
