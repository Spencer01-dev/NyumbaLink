from datetime import datetime, timedelta, timezone
from typing import Literal, Optional
from uuid import UUID
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from app.api.payments import start_stk_payment, require_enabled
from app.api.tenants import owned_tenant
from app.core.auth import current_user, require_role
from app.core.db import get_supabase

router = APIRouter(tags=["Water and electricity bills"])

class BillCreate(BaseModel):
    tenant_id: UUID
    kind: Literal["water", "electricity"]
    period: str = Field(pattern=r"^\d{4}-(0[1-9]|1[0-2])$")
    previous_reading: Optional[float] = Field(default=None, ge=0)
    current_reading: Optional[float] = Field(default=None, ge=0)
    rate: Optional[float] = Field(default=None, gt=0)
    amount: Optional[float] = Field(default=None, gt=0)

def bill_amount(p: BillCreate) -> float:
    """Either a fixed amount, or units used (from meter readings) times the rate."""
    meter = (p.previous_reading, p.current_reading, p.rate)
    if all(v is None for v in meter):
        if p.amount is None: raise HTTPException(400, "Enter an amount or the meter readings")
        return round(p.amount, 2)
    if any(v is None for v in meter): raise HTTPException(400, "Enter both readings and the price per unit")
    if p.current_reading <= p.previous_reading: raise HTTPException(400, "The new reading must be higher than the previous one")
    return round((p.current_reading - p.previous_reading) * p.rate, 2)

@router.get("/landlord/bills")
def landlord_bills(user=Depends(current_user)):
    require_role(user, {"landlord"})
    return get_supabase().table("utility_bills").select("*").eq("landlord_id", user.id).order(
        "created_at", desc=True).execute().data or []

@router.post("/landlord/bills")
def add_bill(payload: BillCreate, user=Depends(current_user)):
    require_role(user, {"landlord"})
    db = get_supabase()
    owned_tenant(db, str(payload.tenant_id), user)
    if db.table("utility_bills").select("id").eq("tenant_id", str(payload.tenant_id)).eq(
            "kind", payload.kind).eq("period", payload.period).execute().data:
        raise HTTPException(409, "That bill already exists for this month")
    row = {**payload.model_dump(mode="json"), "amount": bill_amount(payload), "landlord_id": user.id, "status": "unpaid"}
    return db.table("utility_bills").insert(row).execute().data[0]

@router.post("/landlord/bills/{bill_id}/paid")
def mark_bill_paid(bill_id: UUID, user=Depends(current_user)):
    require_role(user, {"landlord"})
    rows = get_supabase().table("utility_bills").update({
        "status": "paid", "paid_at": datetime.now(timezone.utc).isoformat()
    }).eq("id", str(bill_id)).eq("landlord_id", user.id).eq("status", "unpaid").execute().data
    if not rows: raise HTTPException(404, "Unpaid bill not found")
    return rows[0]

@router.delete("/landlord/bills/{bill_id}")
def delete_bill(bill_id: UUID, user=Depends(current_user)):
    require_role(user, {"landlord"})
    rows = get_supabase().table("utility_bills").delete().eq("id", str(bill_id)).eq(
        "landlord_id", user.id).eq("status", "unpaid").execute().data
    if not rows: raise HTTPException(404, "Unpaid bill not found")
    return {"deleted": True}

def my_tenancies(db, user) -> list:
    return db.table("tenants").select("id,name,phone,landlord_id").eq("user_id", user.id).execute().data or []

@router.get("/tenant/bills")
def tenant_bills(user=Depends(current_user)):
    require_role(user, {"tenant"})
    db = get_supabase()
    bills = []
    for t in my_tenancies(db, user):
        bills += db.table("utility_bills").select("*").eq("tenant_id", t["id"]).order("period", desc=True).execute().data or []
    return bills

@router.post("/tenant/bills/{bill_id}/pay")
def pay_bill(bill_id: UUID, user=Depends(current_user)):
    require_role(user, {"tenant"})
    require_enabled()
    db = get_supabase()
    homes = {t["id"]: t for t in my_tenancies(db, user)}
    rows = db.table("utility_bills").select("*").eq("id", str(bill_id)).limit(1).execute().data
    if not rows or rows[0]["tenant_id"] not in homes: raise HTTPException(404, "Bill not found")
    bill, home = rows[0], homes[rows[0]["tenant_id"]]
    if bill["status"] == "paid": raise HTTPException(409, "This bill is already paid")
    recent = (datetime.now(timezone.utc) - timedelta(minutes=2)).isoformat()
    if db.table("payments").select("id").eq("bill_id", bill["id"]).eq("status", "pending").gte("created_at", recent).execute().data:
        raise HTTPException(409, "A prompt was just sent. Wait two minutes before trying again.")
    landlord = db.table("landlord_profiles").select("payhero_channel_id").eq("id", home["landlord_id"]).limit(1).execute().data
    if not landlord or not landlord[0].get("payhero_channel_id"):
        raise HTTPException(409, "Your landlord cannot receive payments through the app yet")
    payment = start_stk_payment(db, purpose="utility_bill", amount=bill["amount"], phone_raw=home["phone"],
        channel_id=landlord[0]["payhero_channel_id"], reference_prefix="NLU", customer_name=home["name"])
    db.table("payments").update({"bill_id": bill["id"]}).eq("provider_reference", payment["reference"]).execute()
    return payment
