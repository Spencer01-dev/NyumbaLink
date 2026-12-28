"use client";
import { useEffect, useState } from "react";
import { authed, ksh } from "@/lib/authed";
import type { Tenant } from "@/components/TenantsPanel";

const BLANK = { tenant_id: "", kind: "water", period: "", previous_reading: "", current_reading: "", rate: "", amount: "" };

export default function LandlordBills({ tenants }: { tenants: Tenant[] }) {
  const [bills, setBills] = useState<any[]>([]);
  const [f, setF] = useState(BLANK);
  const [meter, setMeter] = useState(true);
  const [note, setNote] = useState("");
  const load = () => authed<any[]>("/landlord/bills").then(setBills).catch(e => setNote(e.message));
  useEffect(() => { load(); }, []);

  // Start from the tenant's last reading for the same meter.
  function pick(tenant_id: string, kind: string) {
    const last = bills.filter(b => b.tenant_id === tenant_id && b.kind === kind && b.current_reading != null)
      .sort((a, b) => b.period.localeCompare(a.period))[0];
    setF({ ...f, tenant_id, kind, previous_reading: last ? String(last.current_reading) : "" });
  }
  async function act(path: string, method: string, body: unknown, done: string) {
    try { await authed(path, method, body); await load(); setNote(done); return true; }
    catch (e) { setNote(e instanceof Error ? e.message : "That did not work"); return false; }
  }
  async function add(e: React.FormEvent) {
    e.preventDefault();
    const values = meter
      ? { previous_reading: Number(f.previous_reading), current_reading: Number(f.current_reading), rate: Number(f.rate) }
      : { amount: Number(f.amount) };
    if (await act("/landlord/bills", "POST", { tenant_id: f.tenant_id, kind: f.kind, period: f.period, ...values }, "Bill added."))
      setF({ ...BLANK, kind: f.kind, period: f.period, rate: f.rate });
  }
  const num = (k: keyof typeof f, label: string) => <div><label htmlFor={`b-${k}`}>{label}</label>
    <input id={`b-${k}`} type="number" min={0} step="0.01" required value={f[k]} onChange={e => setF({ ...f, [k]: e.target.value })} /></div>;
  const units = Number(f.current_reading) - Number(f.previous_reading);
  const name = (id: string) => tenants.find(t => t.id === id)?.name || "Tenant";
  const owing = bills.filter(b => b.status !== "paid").reduce((s, b) => s + Number(b.amount), 0);

  return <div style={{ marginTop: 28 }}>
    <h2 className="section-title">Water and electricity</h2>
    <p className="muted small">Unpaid bills: <b>{ksh(owing)}</b></p>
    <form className="card" onSubmit={add} style={{ padding: 18, marginBottom: 16, display: "grid", gap: 12, gridTemplateColumns: "repeat(auto-fit,minmax(180px,1fr))" }}>
      <div><label htmlFor="b-tenant">Tenant</label>
        <select id="b-tenant" required value={f.tenant_id} onChange={e => pick(e.target.value, f.kind)}>
          <option value="">Choose tenant</option>
          {tenants.filter(t => t.status === "active").map(t => <option key={t.id} value={t.id}>{t.name}{t.house_number ? ` (House ${t.house_number})` : ""}</option>)}
        </select></div>
      <div><label htmlFor="b-kind">Bill</label>
        <select id="b-kind" value={f.kind} onChange={e => pick(f.tenant_id, e.target.value)}>
          <option value="water">Water</option><option value="electricity">Electricity</option>
        </select></div>
      <div><label htmlFor="b-period">Month</label><input id="b-period" type="month" required value={f.period} onChange={e => setF({ ...f, period: e.target.value })} /></div>
      <div><label htmlFor="b-how">Charge by</label>
        <select id="b-how" value={meter ? "meter" : "fixed"} onChange={e => setMeter(e.target.value === "meter")}>
          <option value="meter">Meter readings</option><option value="fixed">Fixed amount</option>
        </select></div>
      {meter ? <>{num("previous_reading", "Previous reading")}{num("current_reading", "New reading")}{num("rate", "Price per unit (KSh)")}</> : num("amount", "Amount (KSh)")}
      <div style={{ gridColumn: "1 / -1" }}>
        <button className="btn">Add bill</button>
        {meter && units > 0 && Number(f.rate) > 0 && <span className="muted small"> {units.toFixed(2)} units = {ksh(units * Number(f.rate))}</span>}
      </div>
    </form>
    {note && <p role="status" className="muted small">{note}</p>}
    <div className="card scroll"><table>
      <thead><tr><th>Tenant</th><th>Bill</th><th>Month</th><th>Amount</th><th>Status</th></tr></thead>
      <tbody>{bills.map(b => <tr key={b.id}>
        <td>{name(b.tenant_id)}</td><td>{b.kind}</td><td>{b.period}</td><td>{ksh(b.amount)}</td>
        <td>{b.status === "paid" ? "Paid" : <>
          <button className="btn mini" onClick={() => act(`/landlord/bills/${b.id}/paid`, "POST", undefined, "Marked as paid.")}>Mark paid</button>{" "}
          <button className="btn mini secondary" onClick={() => { if (window.confirm("Delete this bill?")) act(`/landlord/bills/${b.id}`, "DELETE", undefined, "Bill deleted."); }}>Delete</button>
        </>}</td>
      </tr>)}
        {!bills.length && <tr><td colSpan={5} className="muted">No bills yet.</td></tr>}
      </tbody>
    </table></div>
  </div>;
}
