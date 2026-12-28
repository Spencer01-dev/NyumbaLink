"use client";
import { useState } from "react";
import type { Tenant } from "@/components/TenantsPanel";

export default function ContactTenants({ tenants }: { tenants: Tenant[] }) {
  const [text, setText] = useState("");
  const [owing, setOwing] = useState(false);
  const [note, setNote] = useState("");
  const list = tenants.filter(t => t.status === "active" && (!owing || t.paid_this_period < t.monthly_rent));
  const numbers = list.map(t => "+" + t.phone.replace(/\D/g, "").replace(/^0/, "254"));
  const body = encodeURIComponent(text);

  return <div className="card" style={{ padding: 18, marginTop: 28, display: "grid", gap: 12 }}>
    <h2 style={{ margin: 0 }}>Message your tenants</h2>
    <select aria-label="Who to message" value={owing ? "owing" : "all"} onChange={e => setOwing(e.target.value === "owing")}>
      <option value="all">All active tenants</option><option value="owing">Only those who owe rent this month</option>
    </select>
    <textarea aria-label="Message" rows={3} placeholder="Type your message" value={text} onChange={e => setText(e.target.value)} />
    {text.trim() && list.length > 0 ? <>
      <a className="btn" href={`sms:${numbers.join(",")}?body=${body}`}>Send SMS to {list.length}</a>
      <button type="button" className="btn secondary" onClick={() => navigator.clipboard.writeText(numbers.join(", ")).then(() => setNote("Numbers copied."), () => setNote("Could not copy."))}>Copy all numbers</button>
      <b className="small">WhatsApp, one tenant at a time</b>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
        {list.map((t, i) => <a key={t.id} className="btn mini secondary" target="_blank" rel="noreferrer" href={`https://wa.me/${numbers[i].slice(1)}?text=${body}`}>{t.name}</a>)}
      </div>
    </> : <p className="muted small">{list.length ? "Type a message to continue." : "No tenants to message."}</p>}
    {note && <p role="status" className="small">{note}</p>}
  </div>;
}
