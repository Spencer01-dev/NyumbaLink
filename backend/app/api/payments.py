from fastapi import APIRouter, HTTPException, Request

router = APIRouter(prefix="/payments", tags=["Payments"])

@router.post("/mpesa/stk-push")
def stk_push_placeholder():
    raise HTTPException(501, "Daraja STK Push is not implemented. Do not accept live payments until callback verification and reconciliation are complete.")

@router.post("/mpesa/callback")
async def mpesa_callback(request: Request):
    # Deliberately does not mark payments as paid. Implement signature/source validation,
    # checkout request matching, amount/phone checks, idempotency and reconciliation.
    await request.json()
    return {"ResultCode": 1, "ResultDesc": "Callback handler is not configured"}
