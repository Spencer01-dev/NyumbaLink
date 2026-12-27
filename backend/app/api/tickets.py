from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from app.core.auth import current_user, require_role
from app.core.db import get_supabase

router = APIRouter(prefix="/tickets", tags=["Tickets"])

class NewTicket(BaseModel):
    subject: str = Field(min_length=3, max_length=150)
    message: str = Field(min_length=5, max_length=2000)

class Reply(BaseModel):
    reply: str = Field(min_length=2, max_length=2000)

@router.post("")
def create(payload: NewTicket, user=Depends(current_user)):
    require_role(user, {"tenant"})
    return get_supabase().table("tickets").insert({**payload.model_dump(), "user_id": user.id}).execute().data[0]

@router.get("/mine")
def mine(user=Depends(current_user)):
    require_role(user, {"tenant"})
    return get_supabase().table("tickets").select("*").eq("user_id", user.id).order("created_at", desc=True).execute().data or []

@router.get("")
def every(user=Depends(current_user)):
    require_role(user, {"admin"})
    return get_supabase().table("tickets").select("*,profiles(full_name,phone)").order("created_at", desc=True).execute().data or []

@router.patch("/{ticket_id}")
def answer(ticket_id: str, payload: Reply, user=Depends(current_user)):
    require_role(user, {"admin"})
    rows = get_supabase().table("tickets").update({"reply": payload.reply, "status": "answered"}).eq("id", ticket_id).execute().data
    if not rows: raise HTTPException(404, "Ticket not found")
    return rows[0]
