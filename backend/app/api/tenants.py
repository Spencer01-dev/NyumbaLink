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
from app.api.landlord import landlord_inquiries

router = APIRouter(prefix="/landlord/tenants", tags=["Landlord tenants"])
NAIROBI = timezone(timedelta(hours=3))

class TenantCreate(BaseModel):
    house_number: Optional[str] = Field(default=None, max_length=30)
    name: str = Field(min_length=2, max_length=150)
    phone: str = Field(min_length=7, max_length=20)
    email: Optional[str] = Field(default=None, max_length=255, pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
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
    if not profile.get("phone"): raise HTTPException(400, "Add your phone number to your profile before paying")
    return profile["phone"]

def month_of(ts: str) -> str:
    return current_period(datetime.fromisoformat(ts.replace("Z", "+00:00")).astimezone(NAIROBI))

def months(first: str, last: str):
    y, m = map(int, first.split("-"))
    while f"{y:04d}-{m:02d}" <= last:
        yield f"{y:04d}-{m:02d}"
        y, m = (y + 1, 1) if m == 12 else (y, m + 1)

def billing_for(db, user) -> dict:
    """KSh 100 per tenant per month, due at month end. A tenant who came through NyumbaLink pays 600 for the first month (500 advertisement + 100 management).
    Tenants are both the added tenant records and enquiry clients given a house number or marked paid."""
    from app.api.clients import phone_key  # imported here because clients imports this module
    now = datetime.now(NAIROBI)
    this, month_end = current_period(now), (now + timedelta(days=1)).month != now.month
    inquiries = landlord_inquiries(user)
    names = {phone_key(i["tenant_phone"]): i["tenant_name"] for i in inquiries}
    tenants = db.table("tenants").select("*").eq("landlord_id", user.id).execute().data or []
    clients = db.table("landlord_clients").select("*").eq("landlord_id", user.id).execute().data or []
    people, owner = {}, {}
    for t in tenants:
        key = phone_key(t["phone"]); owner[t["id"]] = key
        people.setdefault(key, []).append((t["created_at"], t.get("left_at"), t["name"], {"tenant_id": t["id"], "client_id": None}))
    for c in clients:
        key = c["tenant_key"]; owner[c["id"]] = key
        if c.get("tenant_since"):
            people.setdefault(key, []).append((c["tenant_since"], c.get("left_at"), names.get(key, key), {"tenant_id": None, "client_id": c["id"]}))
    paid = db.table("management_fee_items").select("tenant_id,client_id,period,payments!inner(status)").eq(
        "landlord_id", user.id).eq("payments.status", "paid").execute().data or []
    done = {(owner.get(r["tenant_id"] or r["client_id"]), r["period"]) for r in paid}
    items = []
    for key, records in people.items():
        first = min(month_of(r[0]) for r in records)
        billed = {}
        for since, left, name, ids in records:  # one fee per person per month, even if listed twice
            for period in months(month_of(since), month_of(left) if left else this):
                billed.setdefault(period, (name, ids))
        for period, (name, ids) in sorted(billed.items()):
            if (key, period) in done: continue
            ours = key in names
            items.append({**ids, "name": name, "period": period, "amount": 600 if ours and period == first else 100,
                          "advertisement": 500 if ours and period == first else 0, "due": period < this or month_end})
    last_day = ((now.replace(day=28) + timedelta(days=4)).replace(day=1) - timedelta(days=1)).date().isoformat()
    return {"items": items, "due_now": sum(i["amount"] for i in items if i["due"]),
            "upcoming": sum(i["amount"] for i in items if not i["due"]), "month_end": last_day}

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
    claims = db.table("rent_claims").select("*").eq("landlord_id", user.id).eq("status", "pending").execute().data or []
    for t in tenants:
        mine = [h for h in history if h["tenant_id"] == t["id"]]
        paid = round(sum(float(h["amount"]) for h in mine if h["period"] == period), 2)
        result.append({
            "id": t["id"], "name": t["name"], "phone": t["phone"], "email": t.get("email"), "property_id": t.get("property_id"),
            "property_title": titles.get(t.get("property_id")), "monthly_rent": float(t["monthly_rent"]),
            "rent_due_day": t["rent_due_day"], "move_in_date": t.get("move_in_date"), "status": t["status"],
            "claims": [c for c in claims if c["tenant_id"] == t["id"]],
            "house_number": t.get("house_number"), "join_code": t["join_code"], "has_account": bool(t.get("user_id")), "period": period, "paid_this_period": paid,
            "period_status": period_status(t, paid, now), "history": mine[:24],
        })
    return result

@router.post("")
def add_tenant(payload: TenantCreate, user=Depends(current_user)):
    require_role(user, {"landlord"})
    db = get_supabase()
    owned_property_id(db, payload.property_id, user)
    row = payload.model_dump(mode="json")
    row.update({"landlord_id": user.id, "status": "active", "phone": ph.normalize_phone(payload.phone)})
    return db.table("tenants").insert(row).execute().data[0]

@router.get("/billing")
def billing(user=Depends(current_user)):
    require_role(user, {"landlord"})
    return billing_for(get_supabase(), user)

@router.post("/billing/pay")
def pay_billing(user=Depends(current_user)):
    require_role(user, {"landlord"})
    require_enabled()
    if not settings.payhero_platform_channel_id: raise HTTPException(503, "Payments are not configured")
    db = get_supabase()
    due = [i for i in billing_for(db, user)["items"] if i["due"]]
    if not due: raise HTTPException(409, "Nothing is due yet")
    recent = (datetime.now(timezone.utc) - timedelta(minutes=2)).isoformat()
    if db.table("management_fee_items").select("id,payments!inner(status,created_at)").eq("landlord_id", user.id).eq(
            "payments.status", "pending").gte("payments.created_at", recent).execute().data:
        raise HTTPException(409, "A prompt was just sent. Wait two minutes before trying again.")
    payment = start_stk_payment(db, purpose="management_fee", amount=sum(i["amount"] for i in due),
        phone_raw=landlord_phone(db, user), channel_id=settings.payhero_platform_channel_id, reference_prefix="NLM")
    pid = db.table("payments").select("id").eq("provider_reference", payment["reference"]).single().execute().data["id"]
    db.table("management_fee_items").insert([{"payment_id": pid, "landlord_id": user.id, "tenant_id": i["tenant_id"], "client_id": i["client_id"],
        "period": i["period"], "amount": i["amount"]} for i in due]).execute()
    return payment

@router.patch("/{tenant_id}")
def update_tenant(tenant_id: str, payload: TenantUpdate, user=Depends(current_user)):
    require_role(user, {"landlord"})
    db = get_supabase()
    tenant = owned_tenant(db, tenant_id, user)
    changes = payload.model_dump(exclude_unset=True, mode="json")
    if not changes: raise HTTPException(400, "Nothing to update")
    if "status" in changes: changes["left_at"] = datetime.now(timezone.utc).isoformat() if changes["status"] == "left" else None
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
    period = current_period()
    paid = sum(float(h["amount"]) for h in (db.table("tenant_payments").select("amount,period").eq(
        "tenant_id", tenant_id).execute().data or []) if h["period"] == period)
    remaining = round(float(tenant["monthly_rent"]) - paid, 2)
    if remaining <= 0: raise HTTPException(409, "This month's rent is already paid")
    channel = (db.table("landlord_profiles").select("payhero_channel_id").eq("id", user.id).maybe_single().execute().data or {}).get("payhero_channel_id")
    if not channel: raise HTTPException(409, "Online payment is not set up for your account yet")
    payment = start_stk_payment(
        db, purpose="rent_monthly", amount=remaining, phone_raw=tenant["phone"], channel_id=channel,
        reference_prefix="NLR", customer_name=tenant["name"],
    )
    db.table("payments").update({"tenant_id": tenant_id, "period": period}).eq("provider_reference", payment["reference"]).execute()
    return payment

@router.post("/claims/{claim_id}/{decision}")
def decide_claim(claim_id: str, decision: Literal["confirmed", "rejected"], user=Depends(current_user)):
    require_role(user, {"landlord"})
    db = get_supabase()
    # Only a pending claim can change, so a double click cannot record rent twice.
    rows = db.table("rent_claims").update({"status": decision}).eq("id", claim_id).eq(
        "landlord_id", user.id).eq("status", "pending").execute().data
    if not rows: raise HTTPException(404, "Nothing waiting to be confirmed")
    c = rows[0]
    if decision == "confirmed":
        db.table("tenant_payments").insert({k: c[k] for k in ("tenant_id", "landlord_id", "period", "amount", "method", "reference")}).execute()
    return c
