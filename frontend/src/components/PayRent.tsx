"use client";
import { useState } from "react";

const DONE = ["paid", "paid_no_agreement"];
const FAILED = ["failed", "amount_mismatch"];

export default function PayRent({ propertyId, monthlyRent, deposit }: {
  propertyId: string; monthlyRent: number; deposit: number | null;
}) {
  const [purpose, setPurpose] = useState<"rent_first_month" | "rent_deposit">("rent_first_month");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const api = process.env.NEXT_PUBLIC_API_URL;
  const amount = purpose === "rent_first_month" ? monthlyRent : deposit || 0;

  async function pay(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setStatus("Sending the M-Pesa prompt to your phone…");
    try {
      const r = await fetch(`${api}/payments/rent`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ property_id: propertyId, tenant_name: name, tenant_phone: phone, purpose }),
      });
      const body = await r.json();
      if (!r.ok) throw new Error(typeof body.detail === "string" ? body.detail : "Could not start the payment");
      setStatus("Check your phone and enter your M-Pesa PIN to pay. We will confirm here.");
      for (let i = 0; i < 45; i++) {
        await new Promise(res => setTimeout(res, 4000));
        const s = await (await fetch(`${api}/payments/rent/${body.reference}`)).json();
        if (DONE.includes(s.status)) { setStatus("Payment received. Thank you! The landlord has been told."); return; }
        if (FAILED.includes(s.status)) { setStatus("The payment was not completed. Please try again."); return; }
      }
      setStatus("We have not received confirmation yet. If money left your M-Pesa, contact us with your phone number.");
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Could not start the payment");
    } finally {
      setBusy(false);
    }
  }

  return <form onSubmit={pay} className="card" style={{ padding: 20, display: "grid", gap: 12, alignContent: "start" }}>
    <h2 style={{ margin: 0, fontSize: 20 }}>Pay with M-Pesa</h2>
    {deposit ? <div className="chips">
      <button type="button" className={purpose === "rent_first_month" ? "chip on" : "chip"} onClick={() => setPurpose("rent_first_month")}>First month</button>
      <button type="button" className={purpose === "rent_deposit" ? "chip on" : "chip"} onClick={() => setPurpose("rent_deposit")}>Deposit</button>
    </div> : null}
    <p className="muted small" style={{ margin: 0 }}>You will pay KSh {Number(amount).toLocaleString("en-KE")} directly to the landlord.</p>
    <input aria-label="Your name" placeholder="Your name" required minLength={2} value={name} onChange={e => setName(e.target.value)} />
    <input aria-label="M-Pesa phone number" placeholder="M-Pesa phone, e.g. 0712345678" required value={phone} onChange={e => setPhone(e.target.value)} />
    <button className="btn" disabled={busy || !amount}>{busy ? "Waiting for payment…" : `Pay KSh ${Number(amount).toLocaleString("en-KE")}`}</button>
    {status && <p role="status" className="muted small">{status}</p>}
  </form>;
}
