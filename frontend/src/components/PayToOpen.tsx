"use client";
import { useEffect, useState } from "react";
import { authed, ksh } from "@/lib/authed";

export default function PayToOpen({ phone: saved, onOpen }: { phone: string; onOpen: () => Promise<void> }) {
  const [homes, setHomes] = useState<any[]>([]);
  const [home, setHome] = useState("");
  const [phone, setPhone] = useState(saved);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");

  useEffect(() => {
    fetch(`${process.env.NEXT_PUBLIC_API_URL}/properties?limit=100`)
      .then(r => r.json()).then(d => setHomes(Array.isArray(d) ? d : [])).catch(() => {});
  }, []);

  async function pay(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setNote("Sending the M-Pesa prompt…");
    try {
      const p = await authed<any>("/tenant/activate", "POST", { phone, property_id: home || null });
      setNote(`Enter your M-Pesa PIN to pay ${ksh(p.amount)}. Your account opens once payment is confirmed.`);
      for (let i = 0; i < 45; i++) {
        await new Promise(res => setTimeout(res, 4000));
        if ((await authed<any>("/tenant/me")).unlocked) { await onOpen(); return; }
      }
      setNote("Payment not confirmed yet. Refresh this page shortly. If money left your M-Pesa, contact the admin.");
    } catch (err) {
      setNote(err instanceof Error ? err.message : "Could not start the payment");
    } finally { setBusy(false); }
  }

  return <form className="card" style={{ padding: 20, display: "grid", gap: 12, marginTop: 16 }} onSubmit={pay}>
    <h2 style={{ margin: 0 }}>Pay rent to open your account</h2>
    <div><label htmlFor="home">Your house</label>
      <select id="home" value={home} onChange={e => setHome(e.target.value)}>
        <option value="">I am already a tenant (use my phone number)</option>
        {homes.map(p => <option key={p.id} value={p.id}>{p.title} - {ksh(p.monthly_rent)}</option>)}
      </select></div>
    <div><label htmlFor="mpesa">M-Pesa phone number</label>
      <input id="mpesa" type="tel" required value={phone} onChange={e => setPhone(e.target.value)} /></div>
    <button className="btn" disabled={busy}>{busy ? "Please wait…" : "Pay with M-Pesa"}</button>
    {note && <p role="status" className="muted">{note}</p>}
  </form>;
}
