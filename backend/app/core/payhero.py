import re
import httpx
from fastapi import HTTPException
from app.core.config import settings

BASE = "https://backend.payhero.co.ke/api/v2"

def _auth() -> str:
    token = settings.payhero_auth_token.strip()
    if not token: raise HTTPException(503, "Payments are not configured")
    return token if token.lower().startswith("basic ") else f"Basic {token}"

def normalize_phone(raw: str) -> str:
    digits = re.sub(r"\D", "", raw or "")
    if len(digits) == 10 and digits.startswith("0"): digits = "254" + digits[1:]
    elif len(digits) == 9 and digits[0] in "71": digits = "254" + digits
    if not re.fullmatch(r"254[17]\d{8}", digits):
        raise HTTPException(400, "Enter a valid Safaricom or Airtel number, for example 0712345678")
    return digits

def initiate_stk(channel_id: int, amount: int, phone: str, reference: str, callback_url: str, customer_name: str | None) -> dict:
    body = {
        "amount": amount, "phone_number": phone, "channel_id": channel_id, "provider": "m-pesa",
        "external_reference": reference, "callback_url": callback_url,
    }
    if customer_name: body["customer_name"] = customer_name
    try:
        r = httpx.post(f"{BASE}/payments", json=body, headers={"Authorization": _auth()}, timeout=30)
        data = r.json()
    except (httpx.HTTPError, ValueError):
        raise HTTPException(502, "Payment request could not be sent. Please try again.")
    if r.status_code >= 300 or not data.get("success"):
        raise HTTPException(502, "Payment request could not be sent. Please try again.")
    return data

def transaction_status(reference: str) -> dict:
    # The callback body is not trusted on its own, so the outcome is confirmed here.
    try:
        r = httpx.get(f"{BASE}/transaction-status", params={"reference": reference}, headers={"Authorization": _auth()}, timeout=30)
        data = r.json()
    except (httpx.HTTPError, ValueError):
        raise HTTPException(502, "Could not confirm the payment status")
    if r.status_code >= 300: raise HTTPException(502, "Could not confirm the payment status")
    return data
