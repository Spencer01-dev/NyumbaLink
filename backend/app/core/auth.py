from fastapi import Header, HTTPException
from app.core.db import get_supabase

def current_user(authorization: str | None = Header(default=None)):
    if not authorization or not authorization.lower().startswith("bearer "):
        raise HTTPException(status_code=401, detail="Bearer token required")
    token = authorization.split(" ", 1)[1]
    try:
        # Supabase validates the access token and returns the authenticated user.
        result = get_supabase().auth.get_user(token)
        if not result or not result.user:
            raise ValueError("No authenticated user")
        return result.user
    except Exception:
        raise HTTPException(status_code=401, detail="Invalid or expired access token")

def require_role(user, allowed: set[str]):
    # Admins pass every role check. Ownership checks in the routes still apply.
    try:
        profile = get_supabase().table("profiles").select("role,status").eq("id", user.id).single().execute().data
    except Exception:
        raise HTTPException(status_code=403, detail="Profile unavailable")
    if not profile or profile.get("role") not in (allowed | {"admin"}) or profile.get("status") != "active":
        raise HTTPException(status_code=403, detail="Insufficient permissions")
    return profile
