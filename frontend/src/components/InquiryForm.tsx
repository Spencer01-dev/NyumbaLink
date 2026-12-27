"use client";
import { useState } from "react";
import { api } from "@/lib/api";

export default function InquiryForm({ propertyId }: { propertyId: string }) {
  const [form, setForm] = useState({ tenant_name: "", tenant_phone: "", message: "" });
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm({ ...form, [e.target.name]: e.target.value });

  async function send(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setStatus("");
    try {
      const r = await api<any>("/inquiries", { method: "POST", body: JSON.stringify({ ...form, property_id: propertyId }) });
      setStatus(`Sent. Your reference is ${r.referral_code}.`);
      setForm({ tenant_name: "", tenant_phone: "", message: "" });
    } catch { setStatus("Could not send your inquiry. Check your details and try again."); }
    finally { setBusy(false); }
  }

  return <form onSubmit={send} className="card" style={{ padding: 20, display: "grid", gap: 12, alignContent: "start" }}>
    <h2 style={{ margin: 0, fontSize: 20 }}>Contact the landlord</h2>
    <input name="tenant_name" aria-label="Your name" placeholder="Your name" required minLength={2} value={form.tenant_name} onChange={set} />
    <input name="tenant_phone" aria-label="Phone number" placeholder="Phone number" required minLength={7} maxLength={20} value={form.tenant_phone} onChange={set} />
    <textarea name="message" aria-label="Message" placeholder="When would you like to view it?" rows={4} maxLength={2000} value={form.message} onChange={set} />
    <button className="btn" disabled={busy}>{busy ? "Sending…" : "Send inquiry"}</button>
    {status && <p role="status" className="muted">{status}</p>}
  </form>;
}
