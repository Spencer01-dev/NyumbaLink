"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { authed, day, ksh } from "@/lib/authed";

export default function MpesaCodePage() {
  const [homes, setHomes] = useState<any[]>([]);
  const [sent, setSent] = useState<any[]>([]);
  const [f, setF] = useState({ tenant_id: "", purpose: "rent", amount: "", message: "" });
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const fail = (e: unknown) => setNote(e instanceof Error && e.message !== "SIGNED_OUT" ? e.message : "Sign in on the Tenant page first.");

  async function load() {
    try {
      const d = await authed<any>("/tenant/me");
      setHomes(d.homes); setF(v => ({ ...v, tenant_id: v.tenant_id || d.homes[0]?.id || "" }));
      setSent(await authed<any[]>("/tenant/mpesa"));
    } catch (e) { fail(e); }
  }
  useEffect(() => { load(); }, []);

  async function send(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setNote("");
    try {
      const r = await authed<any>("/tenant/mpesa", "POST", { ...f, amount: Number(f.amount) });
      setF(v => ({ ...v, amount: "", message: "" })); await load(); setNote(`Code ${r.code} sent to the admin.`);
    } catch (e) { fail(e); } finally { setBusy(false); }
  }

  return <main className="container" style={{ padding: "40px 0", maxWidth: 720 }}>
    <Link href="/tenant" className="muted small">Back to dashboard</Link>
    <h1>M-Pesa code</h1>
    <p className="muted">Use this page when you pay by M-Pesa outside the website. The admin keeps a copy as your proof of payment.</p>
    {note && <p role="status">{note}</p>}
    <form className="card" style={{ padding: 20, display: "grid", gap: 12 }} onSubmit={send}>
      {homes.length > 1 && <div><label htmlFor="home">House</label><select id="home" value={f.tenant_id} onChange={e => setF({ ...f, tenant_id: e.target.value })}>
        {homes.map(h => <option key={h.id} value={h.id}>{h.house || "Your house"}</option>)}</select></div>}
      <div><label htmlFor="purpose">Payment for</label><select id="purpose" value={f.purpose} onChange={e => setF({ ...f, purpose: e.target.value })}>
        <option value="rent">Rent</option><option value="water">Water</option><option value="electricity">Electricity</option></select></div>
      <div><label htmlFor="amount">Amount (KSh)</label><input id="amount" type="number" min={1} required value={f.amount} onChange={e => setF({ ...f, amount: e.target.value })} /></div>
      <div><label htmlFor="message">M-Pesa message</label><textarea id="message" rows={4} required minLength={10} maxLength={1000} placeholder="Paste the whole message from M-Pesa" value={f.message} onChange={e => setF({ ...f, message: e.target.value })} /></div>
      <button className="btn" disabled={busy || !f.tenant_id}>{busy ? "Sending…" : "Send to admin"}</button>
    </form>
    {sent.map(m => <p key={m.id} className="small">{day(m.created_at)} · {m.code} · {ksh(m.amount)} · {m.purpose.replace(/_/g, " ")} · {m.status === "new" ? "Waiting for admin" : m.status}</p>)}
  </main>;
}
