from fastapi import APIRouter, Depends, HTTPException
from app.core.auth import current_user, require_role
from app.core.db import get_supabase
from app.schemas import PaymentInitiate

router = APIRouter(prefix="/advertising", tags=["Advertising"])

@router.get("/packages")
def packages():
    return get_supabase().table("advertising_packages").select("*").eq("is_active", True).order("price").execute().data or []

@router.post("/purchase")
def purchase(payload: PaymentInitiate, user=Depends(current_user)):
    require_role(user, {"landlord"})
    db = get_supabase()
    package = db.table("advertising_packages").select("*").eq("id", str(payload.package_id)).eq("is_active", True).single().execute().data
    prop = db.table("properties").select("id,landlord_id,status").eq("id", str(payload.property_id)).single().execute().data
    if prop["landlord_id"] != user.id: raise HTTPException(403, "Not your property")
    if prop["status"] != "published": raise HTTPException(400, "Only published listings can be promoted")
    # Payment integration intentionally disabled until Daraja callback verification is implemented.
    raise HTTPException(501, "M-Pesa checkout is not enabled in this starter. Configure and test Daraja first.")
