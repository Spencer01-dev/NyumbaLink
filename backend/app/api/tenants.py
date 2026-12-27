from datetime import date, datetime, timedelta, timezone
from typing import Literal, Optional
from uuid import UUID
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from app.api.payments import start_stk_payment, require_enabled
from app.core import payhero as ph
from app.core.auth import current_user, require_role
from app.core.config import settings
from app.core.db import get_supabase

router = APIRouter(prefix="/landlord/tenants", tags=["Landlord tenants"])
NAIROBI = timezone(timedelta(hours=3))

class TenantCreate(BaseModel):
    house_number: Optional[str] = Field(default=None, max_length=30)
    name: str = Field(min_length=2, max_length=150)
    phone: str = Field(min_length=7, max_length=20)
    property_id: Optional[UUID] = None
    monthly_rent: float = Field(gt=0)
    rent_due_day: int = Field(default=1, ge=1, le=28)
    move_in_date: Optional[date] = None

class TenantUpdate(BaseModel):
    house_number: Optional[str] = Field(default=None, max_length=30)
    name: Optional[str] = Field(default=None, min_length=2, max_length=150)
    phone: Optional[str] = Field(default=None, min_length=7, max_length=20)
    property_id: Optional[UUID] = None
    monthly_rent: Optional[float] = Field(default=None, gt=0)
    rent_due_day: Optional[int] = Field(default=None, ge=1, le=28)
    move_in_date: Optional[date] = None
    status: Optional[Literal["active", "left"]] = None

class ManualPayment(BaseModel):
    amount: float = Field(gt=0)
    method: Literal["cash", "mpesa", "bank", "other"]
    reference: Optional[str] = Field(default=None, max_length=100)
    period: Optional[str] = Field(default=None, pattern=r"^\d{4}-(0[1-9]|1[0-2])$")

def current_period(now: datetime | None = None) -> str:
    return (now or datetime.now(NAIROBI)).strftime("%Y-%m")

def owned_tenant(db, tenant_id: str, user) -> dict:
    row = db.table("tenants").select("*").eq("id", tenant_id).eq("landlord_id", user.id).maybe_single().execute().data
    if not row: raise HTTPException(404, "Tenant not found")
    return row

def owned_property_id(db, property_id, user) -> None:
    if property_id is None: return
    row = db.table("properties").select("id").eq("id", str(property_id)).eq("landlord_id", user.id).maybe_single().execute().data
    if not row: raise HTTPException(400, "Choose one of your own properties")

def landlord_phone(db, user) -> str:
    profile = db.table("profiles").select("phone").eq("id", user.id).maybe_single().execute().data or {}
    if not profile.get("phone"): raise HTTPException(400, "Add your phone number to your profile before adding tenants")
    return profile["phone"]

def fee_paid_periods(db, tenant: dict) -> set[str]:
    """Months (YYYY-MM) for which this tenant's monthly fee has been paid."""
    rows = db.table("payments").select("period").eq("tenant_id", tenant["id"]).eq(
        "purpose", "tenant_fee").eq("status", "paid").execute().data or []
    periods = {r["period"] for r in rows if r.get("period")}
    if tenant.get("fee_paid_at"):  # payments made before the fee became monthly
        paid_at = datetime.fromisoformat(tenant["fee_paid_at"].replace("Z", "+00:00"))
        periods.add(current_period(paid_at.astimezone(NAIROBI)))
    return periods

def require_fee(db, tenant: dict) -> None:
    if current_period() not in fee_paid_periods(db, tenant):
        raise HTTPException(402, "Pay this month's fee for this tenant first")

def period_status(tenant: dict, paid: float, now: datetime) -> str:
    if tenant["status"] == "left": return "left"
    if tenant["status"] == "awaiting_fee": return "awaiting_fee"
    if paid >= float(tenant["monthly_rent"]): return "paid"
    if paid > 0: return "partial"
    return "overdue" if now.day > int(tenant["rent_due_day"]) else "due"

@router.get("")
def list_tenants(user=Depends(current_user)):
    require_role(user, {"landlord"})
    db = get_supabase()
    now = datetime.now(NAIROBI)
    period = current_period(now)
    tenants = db.table("tenants").select("*").eq("landlord_id", user.id).order("created_at", desc=True).execute().data or []
    titles = {p["id"]: p["title"] for p in (db.table("properties").select("id,title").eq("landlord_id", user.id).execute().data or [])}
    history = db.table("tenant_payments").select("*").eq("landlord_id", user.id).order("paid_at", desc=True).execute().data or []
    result = []
    for t in tenants:
        mine = [h for h in history if h["tenant_id"] == t["id"]]
        paid = round(sum(float(h["amount"]) for h in mine if h["period"] == period), 2)
        result.append({
            "id": t["id"], "name": t["name"], "phone": t["phone"], "house_number": t.get("house_number"), "property_id": t.get("property_id"),
            "property_title": titles.get(t.get("property_id")), "monthly_rent": float(t["monthly_rent"]),
            "rent_due_day": t["rent_due_day"], "move_in_date": t.get("move_in_date"), "status": t["status"],
            "fee_paid": period in fee_paid_periods(db, t), "join_code": t["join_code"], "has_account": bool(t.get("user_id")), "period": period, "paid_this_period": paid,
            "period_status": period_status(t, paid, now), "history": mine[:24],
        })
    return result

@router.post("")
def add_tenant(payload: TenantCreate, user=Depends(current_user)):
    require_role(user, {"landlord"})
    require_enabled()
    if not settings.payhero_platform_channel_id: raise HTTPException(503, "Payments are not configured")
    db = get_supabase()
    owned_property_id(db, payload.property_id, user)
    phone = landlord_phone(db, user)
    ph.normalize_phone(payload.phone)  # tenant's number must be valid before anything is charged
    row = payload.model_dump(mode="json")
    row.update({"landlord_id": user.id, "status": "awaiting_fee", "phone": ph.normalize_phone(payload.phone)})
    tenant = db.table("tenants").insert(row).execute().data[0]
    try:
        payment = start_stk_payment(
            db, purpose="tenant_fee", amount=settings.tenant_fee_kes, phone_raw=phone,
            channel_id=settings.payhero_platform_channel_id, reference_prefix="NLT",
            customer_name=payload.name, extra={"tenant_id": tenant["id"], "period": current_period()},
        )
    except HTTPException:
        db.table("tenants").delete().eq("id", tenant["id"]).execute()  # nothing was charged, so do not keep the record
        raise
    return {"tenant_id": tenant["id"], "payment": payment, "fee": settings.tenant_fee_kes}

@router.post("/{tenant_id}/fee/retry")
def retry_fee(tenant_id: str, user=Depends(current_user)):
    require_role(user, {"landlord"})
    require_enabled()
    db = get_supabase()
    tenant = owned_tenant(db, tenant_id, user)
    if tenant["status"] == "left": raise HTTPException(409, "This tenant has moved out")
    period = current_period()
    if period in fee_paid_periods(db, tenant): raise HTTPException(409, "This month's fee is already paid")
    recent = (datetime.now(timezone.utc) - timedelta(minutes=2)).isoformat()
    if db.table("payments").select("id").eq("tenant_id", tenant_id).eq("purpose", "tenant_fee").eq(
            "status", "pending").gte("created_at", recent).execute().data:
        raise HTTPException(409, "A prompt was just sent. Wait two minutes before trying again.")
    return start_stk_payment(
        db, purpose="tenant_fee", amount=settings.tenant_fee_kes, phone_raw=landlord_phone(db, user),
        channel_id=settings.payhero_platform_channel_id, reference_prefix="NLT",
        customer_name=tenant["name"], extra={"tenant_id": tenant["id"], "period": period},
    )

@router.patch("/{tenant_id}")
def update_tenant(tenant_id: str, payload: TenantUpdate, user=Depends(current_user)):
    require_role(user, {"landlord"})
    db = get_supabase()
    tenant = owned_tenant(db, tenant_id, user)
    changes = payload.model_dump(exclude_unset=True, mode="json")
    if not changes: raise HTTPException(400, "Nothing to update")
    if "status" in changes and tenant["status"] == "awaiting_fee":
        raise HTTPException(409, "Pay the activation fee before changing this tenant's status")
    if "property_id" in changes: owned_property_id(db, payload.property_id, user)
    if "phone" in changes: changes["phone"] = ph.normalize_phone(changes["phone"])
    return db.table("tenants").update(changes).eq("id", tenant_id).execute().data[0]

@router.post("/{tenant_id}/payments")
def record_payment(tenant_id: str, payload: ManualPayment, user=Depends(current_user)):
    """Records rent the landlord received outside the site (cash, bank, or M-Pesa paid directly)."""
    require_role(user, {"landlord"})
    db = get_supabase()
    tenant = owned_tenant(db, tenant_id, user)
    if tenant["status"] != "active": raise HTTPException(409, "Only active tenants can have rent recorded")
    require_fee(db, tenant)
    return db.table("tenant_payments").insert({
        "tenant_id": tenant_id, "landlord_id": user.id, "period": payload.period or current_period(),
        "amount": round(payload.amount, 2), "method": payload.method, "reference": payload.reference,
        "paid_at": datetime.now(timezone.utc).isoformat(),
    }).execute().data[0]

@router.delete("/{tenant_id}/payments/{payment_id}")
def remove_payment(tenant_id: str, payment_id: UUID, user=Depends(current_user)):
    """Undoes a payment the landlord recorded by mistake. Payments made through the site stay."""
    require_role(user, {"landlord"})
    db = get_supabase()
    owned_tenant(db, tenant_id, user)
    removed = db.table("tenant_payments").delete().eq("id", str(payment_id)).eq(
        "tenant_id", tenant_id).neq("method", "mpesa_site").execute().data
    if not removed: raise HTTPException(404, "Only payments you recorded yourself can be removed")
    return {"removed": True}

@router.post("/{tenant_id}/request-rent")
def request_rent(tenant_id: str, user=Depends(current_user)):
    """Sends an M-Pesa prompt to the tenant for the rent still due this month."""
    require_role(user, {"landlord"})
    require_enabled()
    db = get_supabase()
    tenant = owned_tenant(db, tenant_id, user)
    if tenant["status"] != "active": raise HTTPException(409, "Only active tenants can be asked for rent")
    require_fee(db, tenant)
    period = current_period()
    paid = sum(float(h["amount"]) for h in (db.table("tenant_payments").select("amount,period").eq(
        "tenant_id", tenant_id).execute().data or []) if h["period"] == period)
    remaining = round(float(tenant["monthly_rent"]) - paid, 2)
    if remaining <= 0: raise HTTPException(409, "This month's rent is already paid")
    channel = (db.table("landlord_profiles").select("payhero_channel_id").eq("id", user.id).maybe_single().execute().data or {}).get("payhero_channel_id")
    if not channel: raise HTTPException(409, "Online payment is not set up for your account yet")
    return start_stk_payment(
        db, purpose="rent_monthly", amount=remaining, phone_raw=tenant["phone"], channel_id=channel,
        reference_prefix="NLR", customer_name=tenant["name"],
        extra={"tenant_id": tenant_id, "period": period},
    )
