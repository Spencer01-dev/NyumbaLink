import re
from typing import Literal
from uuid import UUID
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from app.api.tenants import current_period
from app.core.auth import current_user, require_role
from app.core.db import get_supabase

router = APIRouter(tags=["Payment messages"])

# M-Pesa codes are 10 characters mixing letters and digits.
CODE = re.compile(r"\b(?=[A-Z0-9]*[A-Z])(?=[A-Z0-9]*[0-9])[A-Z0-9]{10}\b")

class Sent(BaseModel):
    tenant_id: UUID
    purpose: Literal["rent", "water", "electricity"]
    amount: float = Field(gt=0)
    message: str = Field(min_length=10, max_length=1000)

@router.post("/tenant/mpesa")
def send_code(payload: Sent, user=Depends(current_user)):
    require_role(user, {"tenant"})
    db = get_supabase()
    rows = db.table("tenants").select("*").eq("id", str(payload.tenant_id)).eq("user_id", user.id).limit(1).execute().data
    if not rows: raise HTTPException(404, "Home not found")
    home = rows[0]
    found = CODE.search(payload.message.upper())
    if not found: raise HTTPException(400, "No M-Pesa code found. Paste the whole M-Pesa message.")
    code = found.group(0)
    if db.table("payment_messages").select("id").eq("code", code).execute().data:
        raise HTTPException(409, "That M-Pesa code has already been sent")
    saved = db.table("payment_messages").insert({
        "tenant_id": home["id"], "landlord_id": home["landlord_id"], "source": "manual",
        "purpose": payload.purpose, "sender": home["name"], "code": code, "amount": round(payload.amount, 2),
        "phone": home["phone"], "message": payload.message.strip()}).execute().data[0]
    # Rent also goes to the landlord to confirm, unless an earlier claim is still waiting.
    if payload.purpose == "rent" and not db.table("rent_claims").select("id").eq(
            "tenant_id", home["id"]).eq("status", "pending").execute().data:
        claim = db.table("rent_claims").insert({
            "tenant_id": home["id"], "landlord_id": home["landlord_id"], "period": current_period(),
            "amount": round(payload.amount, 2), "method": "mpesa", "reference": code}).execute().data[0]
        db.table("payment_messages").update({"claim_id": claim["id"]}).eq("id", saved["id"]).execute()
    return {"code": code}

@router.get("/tenant/mpesa")
def my_codes(user=Depends(current_user)):
    require_role(user, {"tenant"})
    db = get_supabase()
    out = []
    for t in db.table("tenants").select("id").eq("user_id", user.id).execute().data or []:
        out += db.table("payment_messages").select("id,code,amount,purpose,status,created_at").eq(
            "tenant_id", t["id"]).order("created_at", desc=True).execute().data or []
    return out

@router.get("/admin/messages")
def all_messages(user=Depends(current_user)):
    require_role(user, {"admin"})
    db = get_supabase()
    rows = db.table("payment_messages").select("*").order("created_at", desc=True).limit(300).execute().data or []
    names = {p["id"]: p["full_name"] for p in db.table("profiles").select("id,full_name").execute().data or []}
    claims = {c["id"]: c["status"] for c in db.table("rent_claims").select("id,status").execute().data or []}
    return [{**r, "landlord": names.get(r.get("landlord_id")), "landlord_answer": claims.get(r.get("claim_id"))} for r in rows]

@router.post("/admin/messages/{message_id}/{decision}")
def decide(message_id: UUID, decision: Literal["verified", "rejected"], user=Depends(current_user)):
    require_role(user, {"admin"})
    rows = get_supabase().table("payment_messages").update({"status": decision}).eq("id", str(message_id)).execute().data
    if not rows: raise HTTPException(404, "Message not found")
    return rows[0]
