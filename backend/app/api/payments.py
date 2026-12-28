import logging
import secrets
from datetime import datetime, timezone
from typing import Literal
from uuid import UUID
from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel, Field
from app.core import payhero as ph
from app.core.config import settings
from app.core.db import get_supabase

router = APIRouter(prefix="/payments", tags=["Payments"])

class RentPaymentRequest(BaseModel):
    property_id: UUID
    tenant_name: str = Field(min_length=2, max_length=150)
    tenant_phone: str = Field(min_length=7, max_length=20)
    purpose: Literal["rent_first_month", "rent_deposit"]

def require_enabled():
    if not settings.payhero_enabled: raise HTTPException(503, "Online payments are not switched on yet")

def callback_url() -> str:
    if not settings.payhero_callback_base or not settings.payhero_callback_secret:
        raise HTTPException(503, "Payment callback is not configured")
    return f"{settings.payhero_callback_base.rstrip('/')}{settings.api_v1_prefix}/payments/payhero/callback?secret={settings.payhero_callback_secret}"

def start_stk_payment(db, *, purpose, amount, phone_raw, channel_id, reference_prefix,
                      inquiry_id=None, commission_id=None, customer_name=None):
    """Records a pending payment, then asks PayHero to send the M-Pesa prompt."""
    phone = ph.normalize_phone(phone_raw)
    value = round(float(amount), 2)
    if value <= 0: raise HTTPException(400, "Amount must be more than zero")
    reference = f"{reference_prefix}-{secrets.token_hex(8).upper()}"
    payment = db.table("payments").insert({
        "purpose": purpose, "inquiry_id": inquiry_id, "commission_id": commission_id,
        "amount": value, "payer_phone": phone, "payment_method": "m-pesa",
        "provider_reference": reference, "status": "pending",
    }).execute().data[0]
    try:
        result = ph.initiate_stk(channel_id, int(round(value)), phone, reference, callback_url(), customer_name)
    except HTTPException:
        db.table("payments").update({"status": "failed"}).eq("id", payment["id"]).execute()
        raise
    db.table("payments").update({
        "payhero_reference": result.get("reference"), "checkout_request_id": result.get("CheckoutRequestID"),
    }).eq("id", payment["id"]).execute()
    return {"reference": reference, "status": "pending"}

@router.post("/rent")
def start_rent_payment(payload: RentPaymentRequest):
    require_enabled()
    phone = ph.normalize_phone(payload.tenant_phone)
    db = get_supabase()
    prop = db.table("properties").select("id,status,monthly_rent,deposit_amount,landlord_id").eq(
        "id", str(payload.property_id)).maybe_single().execute().data
    if not prop or prop["status"] != "published": raise HTTPException(404, "Available listing not found")
    landlord = db.table("landlord_profiles").select("payhero_channel_id").eq(
        "id", prop["landlord_id"]).maybe_single().execute().data or {}
    if not landlord.get("payhero_channel_id"):
        raise HTTPException(409, "Online payment is not set up for this landlord yet. Please contact the landlord instead.")
    amount = prop["monthly_rent"] if payload.purpose == "rent_first_month" else prop["deposit_amount"]
    if not amount: raise HTTPException(409, "No deposit amount is listed for this house.")
    inquiry = db.table("inquiries").insert({
        "property_id": str(payload.property_id), "tenant_name": payload.tenant_name,
        "tenant_phone": phone, "message": f"Online payment: {payload.purpose}",
        "referral_code": "NL-REF-" + secrets.token_hex(5).upper(), "source": "website",
    }).execute().data[0]
    return start_stk_payment(
        db, purpose=payload.purpose, amount=amount, phone_raw=phone,
        channel_id=landlord["payhero_channel_id"], reference_prefix="NLP",
        inquiry_id=inquiry["id"], customer_name=payload.tenant_name)

@router.get("/rent/{reference}")
def rent_payment_status(reference: str):
    row = get_supabase().table("payments").select("status,amount,purpose").eq(
        "provider_reference", reference).maybe_single().execute().data
    if not row or not row["purpose"].startswith("rent"): raise HTTPException(404, "Payment not found")
    return {"status": row["status"], "amount": row["amount"]}

def _record_rental(db, payment, now):
    if payment["purpose"] != "rent_first_month":
        return  # Deposits are recorded but carry no commission.
    inquiry = db.table("inquiries").select("id,property_id,properties!inner(landlord_id)").eq(
        "id", payment["inquiry_id"]).maybe_single().execute().data
    if not inquiry: return
    landlord_id = inquiry["properties"]["landlord_id"]
    house = db.table("properties").select("house_number").eq("id", inquiry["property_id"]).maybe_single().execute().data or {}
    if "," not in (house.get("house_number") or ""):
        db.table("properties").update({"status": "occupied", "rented_at": now}).eq(
            "id", inquiry["property_id"]).eq("status", "published").execute()
    db.table("inquiries").update({"status": "rented", "landlord_confirmed": True, "rented_at": now}).eq(
        "id", inquiry["id"]).execute()
    # The NyumbaLink fee is the flat first-month charge in tenants.billing_for.

def _open_tenancy(db, payment, result, now):
    inquiry = db.table("inquiries").select("property_id,tenant_name").eq("id", payment["inquiry_id"]).single().execute().data
    prop = db.table("properties").select("landlord_id,monthly_rent").eq("id", inquiry["property_id"]).single().execute().data
    tenant = db.table("tenants").insert({
        "landlord_id": prop["landlord_id"], "property_id": inquiry["property_id"], "user_id": payment["user_id"],
        "name": inquiry["tenant_name"], "phone": payment["payer_phone"], "monthly_rent": prop["monthly_rent"],
        "rent_due_day": 1, "move_in_date": now[:10], "status": "active"}).execute().data[0]
    db.table("tenant_payments").insert({"tenant_id": tenant["id"], "landlord_id": prop["landlord_id"],
        "period": payment["period"], "amount": payment["amount"], "method": "mpesa_site",
        "reference": result.get("mpesa_receipt"), "paid_at": now}).execute()

def _log_message(db, payment, result):
    """Saves every website payment to the admin's messages."""
    try:
        tenant = {}
        if payment.get("tenant_id"):
            tenant = db.table("tenants").select("id,name,landlord_id").eq("id", payment["tenant_id"]).single().execute().data
        elif payment.get("bill_id"):
            bill = db.table("utility_bills").select("tenant_id").eq("id", payment["bill_id"]).single().execute().data
            tenant = db.table("tenants").select("id,name,landlord_id").eq("id", bill["tenant_id"]).single().execute().data
        elif payment.get("inquiry_id"):
            row = db.table("inquiries").select("tenant_name,properties!inner(landlord_id)").eq(
                "id", payment["inquiry_id"]).single().execute().data
            tenant = {"name": row["tenant_name"], "landlord_id": row["properties"]["landlord_id"]}
        code = result.get("mpesa_receipt") or result.get("provider_reference")
        text = (f"Website payment confirmed. M-Pesa code {code or 'not supplied'}. KSh {payment['amount']} "
                f"from {payment.get('payer_phone')} for {payment['purpose'].replace('_', ' ')}.")
        db.table("payment_messages").insert({
            "tenant_id": tenant.get("id"), "landlord_id": tenant.get("landlord_id"), "source": "website",
            "purpose": payment["purpose"], "sender": tenant.get("name"), "code": code,
            "amount": payment["amount"], "phone": payment.get("payer_phone"), "message": text}).execute()
    except Exception:  # never let the log stop a payment from being recorded
        logging.exception("Could not save payment message for %s", payment.get("id"))

def _mark_paid(db, payment, result):
    now = datetime.now(timezone.utc).isoformat()
    paid = result.get("amount")
    if paid is not None and abs(float(paid) - float(payment["amount"])) > 1:
        db.table("payments").update({"status": "amount_mismatch"}).eq("id", payment["id"]).eq("status", "pending").execute()
        return
    # Only one callback can move a payment from pending to paid, so repeats do nothing.
    claimed = db.table("payments").update({
        "status": "paid", "paid_at": now,
        "mpesa_receipt": result.get("mpesa_receipt") or result.get("provider_reference"),
    }).eq("id", payment["id"]).eq("status", "pending").execute().data
    if not claimed: return
    _log_message(db, payment, result)
    if payment["purpose"] == "rent_monthly" and payment.get("tenant_id"):
        tenant = db.table("tenants").select("landlord_id").eq("id", payment["tenant_id"]).single().execute().data
        db.table("tenant_payments").insert({"tenant_id": payment["tenant_id"], "landlord_id": tenant["landlord_id"],
            "period": payment["period"], "amount": payment["amount"], "method": "mpesa_site",
            "reference": result.get("mpesa_receipt"), "paid_at": now}).execute()
        if payment.get("user_id"):  # tenant sign-up: the payment opens the account
            db.table("tenants").update({"user_id": payment["user_id"]}).eq(
                "id", payment["tenant_id"]).is_("user_id", "null").execute()
    elif payment["purpose"] == "utility_bill":
        db.table("utility_bills").update({"status": "paid", "paid_at": now,
            "reference": result.get("mpesa_receipt")}).eq("id", payment["bill_id"]).eq("status", "unpaid").execute()
    elif payment["purpose"] == "commission":
        db.table("commissions").update({"status": "paid", "paid_at": now}).eq("id", payment["commission_id"]).execute()
    else:
        _record_rental(db, payment, now)
        if payment["purpose"] == "rent_first_month" and payment.get("user_id"):
            _open_tenancy(db, payment, result, now)

@router.post("/payhero/callback")
async def payhero_callback(request: Request):
    if not settings.payhero_callback_secret or request.query_params.get("secret") != settings.payhero_callback_secret:
        raise HTTPException(401, "Unauthorised")
    body = await request.json()
    data = body.get("response") if isinstance(body, dict) and isinstance(body.get("response"), dict) else (body if isinstance(body, dict) else {})
    reference = data.get("ExternalReference") or data.get("external_reference")
    if not reference: return {"received": True}
    db = get_supabase()
    payment = db.table("payments").select("*").eq("provider_reference", reference).maybe_single().execute().data
    if not payment or payment["status"] != "pending": return {"received": True}
    result = ph.transaction_status(payment["payhero_reference"] or reference)
    state = str(result.get("status", "")).upper()
    if state == "SUCCESS":
        _mark_paid(db, payment, result)
    elif state == "FAILED":
        db.table("payments").update({"status": "failed"}).eq("id", payment["id"]).eq("status", "pending").execute()
    return {"received": True}
