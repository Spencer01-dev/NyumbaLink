from fastapi import APIRouter, Depends
from app.core.auth import current_user, require_role
from app.core.db import get_supabase
from app.api.properties import with_image_urls
from app.core.commission_guard import overdue_commissions

router = APIRouter(prefix="/landlord", tags=["Landlord"])

@router.get("/dashboard")
def dashboard(user=Depends(current_user)):
    require_role(user, {"landlord"})
    db = get_supabase()
    props = db.table("properties").select("id,status", count="exact").eq("landlord_id", user.id).execute()
    inquiries = db.table("inquiries").select("id", count="exact").execute()
    commissions = db.table("commissions").select("commission_amount,status").eq("landlord_id", user.id).execute().data or []
    return {
        "property_count": props.count or 0,
        "inquiry_count": inquiries.count or 0,
        "outstanding_commissions": sum(float(x["commission_amount"]) for x in commissions if x["status"] != "paid")
    }

@router.get("/inquiries")
def landlord_inquiries(user=Depends(current_user)):
    require_role(user, {"landlord"})
    return get_supabase().table("inquiries").select(
        "*,properties!inner(id,title,property_code,house_number,landlord_id)"
    ).eq("properties.landlord_id", user.id).order("created_at", desc=True).execute().data or []

@router.get("/commissions")
def landlord_commissions(user=Depends(current_user)):
    require_role(user, {"landlord"})
    return get_supabase().table("commissions").select("*").eq("landlord_id", user.id).order("created_at", desc=True).execute().data or []

@router.get("/overview")
def overview(user=Depends(current_user)):
    require_role(user, {"landlord"})
    db = get_supabase()
    properties = db.table("properties").select(
        "*,locations(county,town,estate),property_categories(name),property_images(id,storage_path,is_cover,display_order)"
    ).eq("landlord_id", user.id).order("created_at", desc=True).execute().data or []
    return {
        "overdue": overdue_commissions(db, user.id),
        "properties": with_image_urls(properties),
        "inquiries": landlord_inquiries(user),
        "commissions": landlord_commissions(user),
    }
