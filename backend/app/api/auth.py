import time
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field
from supabase import create_client
from app.core import payhero as ph
from app.core.config import settings
from app.core.db import get_supabase

router = APIRouter(prefix="/auth", tags=["Sign in"])
WINDOW, LIMIT = 15 * 60, 5
failures: dict[str, list[float]] = {}  # per server process

class PhoneLogin(BaseModel):
    phone: str = Field(min_length=7, max_length=20)
    password: str = Field(min_length=1, max_length=128)

@router.post("/phone-login")
def phone_login(payload: PhoneLogin):
    if not settings.supabase_anon_key:
        raise HTTPException(503, "Phone sign-in is not configured")
    phone = ph.normalize_phone(payload.phone)
    recent = [t for t in failures.get(phone, []) if time.time() - t < WINDOW]
    if len(recent) >= LIMIT:
        raise HTTPException(429, "Too many attempts. Try again in 15 minutes.")
    # Matches 07..., 254... and +254... however the number was saved.
    rows = get_supabase().table("profiles").select("email").like("phone", f"%{phone[-9:]}").limit(3).execute().data or []
    for row in rows:
        try:
            # A new client each time, so one person's session is never shared with another.
            client = create_client(settings.supabase_url, settings.supabase_anon_key)
            session = client.auth.sign_in_with_password({"email": row["email"], "password": payload.password}).session
            failures.pop(phone, None)
            return {"access_token": session.access_token, "refresh_token": session.refresh_token}
        except Exception:
            continue
    failures[phone] = recent + [time.time()]
    # Same answer for an unknown number and a wrong password.
    raise HTTPException(401, "Wrong phone number or password")
