"use client";
import { useEffect, useState } from "react";
import { authed, ksh } from "@/lib/authed";

export default function TenantBills() {
  const [bills, setBills] = useState<any[]>([]);
  const [note, setNote] = useState("");
  const load = () => authed<any[]>("/tenant/bills").then(setBills).catch(e => setNote(e.message));
  useEffect(() => { load(); }, []);

  async function pay(id: string) {
    setNote("");
    try { await authed(`/tenant/bills/${id}/pay`, "POST"); setNote("Approve the M-Pesa prompt, then refresh this page."); }
    catch (e) { setNote(e instanceof Error ? e.message : "Could not start the payment"); }
  }

  return <section className="card" style={{ padding: 20, display: "grid", gap: 12, marginTop: 16 }}>
    <h2 style={{ margin: 0 }}>Water and electricity</h2>
    {note && <p role="status" className="muted">{note}</p>}
    {bills.map(b => <div key={b.id} style={{ display: "flex", flexWrap: "wrap", gap: 10, justifyContent: "space-between", alignItems: "center" }}>
      <div><b>{b.kind === "water" ? "Water" : "Electricity"}</b> · {b.period} · {ksh(b.amount)}
        {b.current_reading != null && <div className="muted small">Readings {b.previous_reading} to {b.current_reading}, at {ksh(b.rate)} per unit</div>}</div>
      {b.status === "paid" ? <span>Paid</span> : <button className="btn" onClick={() => pay(b.id)}>Pay by M-Pesa</button>}
    </div>)}
    {!bills.length && <p className="muted">No bills yet.</p>}
  </section>;
}
