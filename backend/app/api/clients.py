import re
from datetime import datetime, timezone
from typing import Optional
from uuid import UUID
from app.api.tenants import current_period
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from app.core.auth import current_user, require_role
from app.core.db import get_supabase
from app.api.landlord import landlord_inquiries

router = APIRouter(prefix="/landlord/clients", tags=["Landlord clients"])

class ClientNotes(BaseModel):
    tenant_phone: str = Field(min_length=7, max_length=20)
    notes: str = Field(default="", max_length=4000)

class ClientHouse(BaseModel):
    tenant_phone: str = Field(min_length=7, max_length=20)
    property_id: UUID
    house_number: str = Field(default="", max_length=30)
    paid: bool = False

def phone_key(phone: str) -> str:
    """Same tenant gets the same key whether the number was typed as 07.., 7.. or +254.."""
    digits = re.sub(r"\D", "", phone or "")
    if digits.startswith("0"): digits = "254" + digits[1:]
    elif len(digits) == 9: digits = "254" + digits
    return digits

@router.get("")
def list_clients(user=Depends(current_user)):
    require_role(user, {"landlord"})
    db = get_supabase()
    inquiries = landlord_inquiries(user)
    inquiry_ids = {i["id"] for i in inquiries}
    paid = [p for p in (db.table("payments").select("id,inquiry_id,amount,purpose,status,created_at")
                        .eq("status", "paid").execute().data or []) if p.get("inquiry_id") in inquiry_ids]
    saved = {n["tenant_key"]: n for n in (db.table("landlord_clients").select("*")
             .eq("landlord_id", user.id).execute().data or [])}
    period = current_period()

    grouped: dict[str, dict] = {}
    for inq in sorted(inquiries, key=lambda i: i["created_at"]):  # oldest first, so the latest name and status win
        key = phone_key(inq["tenant_phone"])
        c = grouped.setdefault(key, {"key": key, "inquiries": [], "payments": []})
        c["name"] = inq["tenant_name"]
        c["phone"] = inq["tenant_phone"]
        c["inquiries"].append({
            "id": inq["id"], "status": inq["status"], "message": inq.get("message"),
            "created_at": inq["created_at"], "property_id": inq["property_id"],
            "property_title": (inq.get("properties") or {}).get("title"),
            "property_code": (inq.get("properties") or {}).get("property_code"),
        })
    inquiry_to_key = {i["id"]: phone_key(i["tenant_phone"]) for i in inquiries}
    for p in paid:
        key = inquiry_to_key.get(p["inquiry_id"])
        if key in grouped: grouped[key]["payments"].append(p)

    clients = []
    for c in grouped.values():
        latest = c["inquiries"][-1]  # inquiries are oldest first
        c["latest_status"] = latest["status"]
        c["last_contact"] = max(i["created_at"] for i in c["inquiries"])
        c["rented"] = any(i["status"] == "rented" for i in c["inquiries"])
        c["rent_paid"] = round(sum(float(p["amount"]) for p in c["payments"] if p.get("purpose") == "rent_first_month"), 2)
        c["properties"] = sorted({i["property_title"] for i in c["inquiries"] if i["property_title"]})
        mine = saved.get(c["key"], {})
        c["notes"] = mine.get("notes") or ""
        c["property_id"] = mine.get("property_id") or latest["property_id"]
        c["house_number"] = mine.get("house_number") or ""
        # Paid lasts for one calendar month, then shows as due again.
        c["paid_amount"] = float(mine["paid_amount"] or 0) if mine.get("paid_period") == period else None
        c["inquiries"].reverse()  # newest first for display
        clients.append(c)
    clients.sort(key=lambda c: c["last_contact"], reverse=True)
    return clients

@router.put("/notes")
def save_notes(payload: ClientNotes, user=Depends(current_user)):
    require_role(user, {"landlord"})
    key = phone_key(payload.tenant_phone)
    if len(key) < 9: raise HTTPException(400, "Enter a valid phone number")
    db = get_supabase()
    row = {"landlord_id": user.id, "tenant_key": key, "notes": payload.notes.strip()}
    existing = db.table("landlord_clients").select("id").eq("landlord_id", user.id).eq("tenant_key", key).maybe_single().execute().data
    if existing:
        return db.table("landlord_clients").update({"notes": row["notes"]}).eq("id", existing["id"]).execute().data[0]
    return db.table("landlord_clients").insert(row).execute().data[0]

@router.put("/house")
def save_house(payload: ClientHouse, user=Depends(current_user)):
    require_role(user, {"landlord"})
    key = phone_key(payload.tenant_phone)
    if len(key) < 9: raise HTTPException(400, "Enter a valid phone number")
    db = get_supabase()
    prop = db.table("properties").select("monthly_rent").eq("id", str(payload.property_id)).eq(
        "landlord_id", user.id).maybe_single().execute()
    if not prop or not prop.data: raise HTTPException(400, "Choose one of your own properties")
    old = db.table("landlord_clients").select("*").eq("landlord_id", user.id).eq("tenant_key", key).limit(1).execute().data
    old = old[0] if old else {}
    lives_here = bool(payload.house_number.strip()) or payload.paid
    now = datetime.now(timezone.utc).isoformat()
    since, left = old.get("tenant_since"), None
    if lives_here: since = since or now
    elif since: left = old.get("left_at") or now  # past months stay owed
    db.table("landlord_clients").upsert({
        "tenant_since": since, "left_at": left,
        "landlord_id": user.id, "tenant_key": key, "property_id": str(payload.property_id),
        "house_number": payload.house_number.strip(),
        "paid_period": current_period() if payload.paid else None,
        "paid_amount": prop.data["monthly_rent"] if payload.paid else None,
    }, on_conflict="landlord_id,tenant_key").execute()
    return {"saved": True}
