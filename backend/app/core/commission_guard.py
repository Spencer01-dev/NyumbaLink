from datetime import datetime, timedelta, timezone
from app.core.config import settings

def _parse(ts: str) -> datetime:
    return datetime.fromisoformat(ts.replace("Z", "+00:00"))

def overdue_commissions(db, landlord_id: str) -> dict:
    """Commissions still unpaid after the grace period. Used to stop new listings until they are paid."""
    cutoff = datetime.now(timezone.utc) - timedelta(days=settings.commission_grace_days)
    rows = db.table("commissions").select("id,commission_amount,status,created_at").eq(
        "landlord_id", landlord_id).execute().data or []
    overdue = [r for r in rows if r["status"] != "paid" and _parse(r["created_at"]) < cutoff]
    return {
        "count": len(overdue),
        "total": round(sum(float(r["commission_amount"]) for r in overdue), 2),
        "grace_days": settings.commission_grace_days,
        "blocked": bool(overdue),
    }
