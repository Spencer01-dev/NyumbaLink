from functools import lru_cache
from supabase import create_client, Client
from app.core.config import settings

def is_supabase_configured() -> bool:
    return bool(settings.supabase_url and settings.supabase_service_role_key)

@lru_cache
def get_supabase() -> Client:
    if not is_supabase_configured():
        raise RuntimeError("Configure SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in backend/.env")
    # Server-side client only. Never send this key to the frontend.
    return create_client(settings.supabase_url, settings.supabase_service_role_key)
