"use client";
import { useEffect, useState } from "react";
import { Badge } from "@/components/DashboardShell";
import { authed, day, ksh } from "@/lib/authed";
import LandlordBills from "@/components/LandlordBills";
import ContactTenants from "@/components/ContactTenants";

export type TenantPayment = { id: string; amount: number; method: string; period: string; reference?: string; paid_at: string };
export type Tenant = {
  id: string; name: string; phone: string; email?: string | null; property_id?: string | null; property_title?: string | null;
  monthly_rent: number; rent_due_day: number; move_in_date?: string | null; status: string;
  fee_paid: boolean; house_number?: string | null; join_code: string; has_account: boolean; period: string; paid_this_period: number; period_status: string; history: TenantPayment[]; claims: { id: string; amount: number; method: string; period: string; reference?: string }[];
};
type Property = { id: string; title: string };

const BLANK = { name: "", phone: "", email: "", property_id: "", house_number: "", monthly_rent: "", rent_due_day: "1", move_in_date: "" };
const METHODS = ["cash", "mpesa", "bank", "other"];

export default function TenantsPanel({ tenants, properties, reload, notify }: {
  tenants: Tenant[]; properties: Property[]; reload: () => Promise<void>; notify: (message: string) => void;
}) {
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState(BLANK);
  const [openId, setOpenId] = useState<string | null>(null);
  const [busy, setBusy] = useState("");
  const [pay, setPay] = useState({ amount: "", method: "cash", reference: "", period: "" });

  const selected = tenants.find(t => t.id === openId) || null;
  const active = tenants.filter(t => t.status === "active");
  const outstanding = active.reduce((s, t) => s + Math.max(0, t.monthly_rent - t.paid_this_period), 0);


  async function addTenant(e: React.FormEvent) {
    e.preventDefault();
    setBusy("add");
    try {
      await authed("/landlord/tenants", "POST", {
        name: form.name.trim(), phone: form.phone.trim(), email: form.email.trim() || null, property_id: form.property_id || null, house_number: form.house_number.trim() || null,
        monthly_rent: Number(form.monthly_rent), rent_due_day: Number(form.rent_due_day),
        move_in_date: form.move_in_date || null,
      });
      setForm(BLANK); setAdding(false);
      await reload();
      notify("Tenant saved. The fee is shown under Commissions.");
    } catch (err) { notify(err instanceof Error ? err.message : "Could not add tenant"); }
    finally { setBusy(""); }
  }



  async function saveDetails(e: React.FormEvent<HTMLFormElement>, t: Tenant) {
    e.preventDefault();
    const values = new FormData(e.currentTarget);
    try {
      await authed(`/landlord/tenants/${t.id}`, "PATCH", {
        house_number: String(values.get("house_number")).trim() || null, monthly_rent: Number(values.get("monthly_rent")),
      });
      await reload(); notify("Tenant details saved.");
    } catch (err) { notify(err instanceof Error ? err.message : "Could not save"); }
  }

  async function removePayment(t: Tenant, paymentId: string) {
    if (!window.confirm("Remove this payment? The rent will count as unpaid again.")) return;
    try {
      await authed(`/landlord/tenants/${t.id}/payments/${paymentId}`, "DELETE");
      await reload(); notify("Payment removed.");
    } catch (err) { notify(err instanceof Error ? err.message : "Could not remove the payment"); }
  }

  async function recordPayment(t: Tenant) {
    setBusy("pay");
    try {
      await authed(`/landlord/tenants/${t.id}/payments`, "POST", {
        amount: Number(pay.amount), method: pay.method, reference: pay.reference.trim() || null, period: pay.period || null,
      });
      setPay({ amount: "", method: "cash", reference: "", period: "" });
      await reload();
      notify("Payment recorded.");
    } catch (err) { notify(err instanceof Error ? err.message : "Could not record payment"); }
    finally { setBusy(""); }
  }

  async function requestRent(t: Tenant) {
    setBusy("request");
    try {
      await authed(`/landlord/tenants/${t.id}/request-rent`, "POST");
      notify(`An M-Pesa prompt was sent to ${t.name} for the rent still due.`);
    } catch (err) { notify(err instanceof Error ? err.message : "Could not send the payment request"); }
    finally { setBusy(""); }
  }

  async function setStatus(t: Tenant, status: "active" | "left") {
    setBusy(t.id);
    try {
      await authed(`/landlord/tenants/${t.id}`, "PATCH", { status });
      await reload();
      notify(status === "left" ? `${t.name} marked as moved out.` : `${t.name} is active again.`);
    } catch (err) { notify(err instanceof Error ? err.message : "Could not update tenant"); }
    finally { setBusy(""); }
  }

  async function decide(id: string, decision: "confirmed" | "rejected") {
    try { await authed(`/landlord/tenants/claims/${id}/${decision}`, "POST"); await reload(); notify(decision === "confirmed" ? "Payment confirmed." : "Payment rejected."); }
    catch (err) { notify(err instanceof Error ? err.message : "Could not save"); }
  }

  return <section>
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
      <h2 className="section-title" style={{ margin: 0 }}>Tenants</h2>
      <button className="btn" onClick={() => setAdding(a => !a)}>{adding ? "Close" : "+ Add tenant"}</button>
    </div>
    <p className="muted small">Rent outstanding this month: <b>{ksh(outstanding)}</b></p>

    {adding && <form className="card" onSubmit={addTenant} style={{ padding: 18, marginBottom: 16, display: "grid", gap: 12, gridTemplateColumns: "repeat(auto-fit,minmax(200px,1fr))" }}>
      <div><label htmlFor="t-name">Tenant name</label><input id="t-name" required minLength={2} value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} /></div>
      <div><label htmlFor="t-phone">Tenant phone</label><input id="t-phone" required placeholder="0712345678" value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} /></div>
      <div><label htmlFor="t-email">Tenant email</label><input id="t-email" type="email" required maxLength={255} placeholder="name@example.com" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} /></div>
      <div><label htmlFor="t-prop">House</label>
        <select id="t-prop" value={form.property_id} onChange={e => setForm({ ...form, property_id: e.target.value })}>
          <option value="">Not linked</option>
          {properties.map(p => <option key={p.id} value={p.id}>{p.title}</option>)}
        </select></div>
      <div><label htmlFor="t-house">House number</label><input id="t-house" required maxLength={30} value={form.house_number} onChange={e => setForm({ ...form, house_number: e.target.value })} /></div>
      <div><label htmlFor="t-rent">Monthly rent (KSh)</label><input id="t-rent" type="number" min={1} required value={form.monthly_rent} onChange={e => setForm({ ...form, monthly_rent: e.target.value })} /></div>
      <div><label htmlFor="t-due">Rent due on day of month</label><input id="t-due" type="number" min={1} max={28} required value={form.rent_due_day} onChange={e => setForm({ ...form, rent_due_day: e.target.value })} /></div>
      <div><label htmlFor="t-move">Move-in date</label><input id="t-move" type="date" value={form.move_in_date} onChange={e => setForm({ ...form, move_in_date: e.target.value })} /></div>
      <div style={{ gridColumn: "1 / -1", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
        <button className="btn" disabled={busy === "add"}>{busy === "add" ? "Saving…" : "Save"}</button>
      </div>
    </form>}

    <div className="card scroll"><table>
      <thead><tr><th>Tenant</th><th>House</th><th>Rent</th><th>This month</th><th>Paid</th></tr></thead>
      <tbody>{tenants.map(t => <tr key={t.id} onClick={() => { setOpenId(t.id === openId ? null : t.id); setPay({ amount: "", method: "cash", reference: "", period: "" }); }}
        style={{ cursor: "pointer", background: t.id === openId ? "#f0f7f4" : undefined }}>
        <td><b>{t.name}</b><small className="muted">{t.phone}</small>{t.email && <small className="muted">{t.email}</small>}</td>
        <td>{t.property_title || <span className="muted">—</span>}{t.house_number && <small className="muted">House {t.house_number}</small>}</td>
        <td>{ksh(t.monthly_rent)}<small className="muted">due day {t.rent_due_day}</small></td>
        <td><Badge status={t.period_status} />{t.claims?.length > 0 && <small>Payment to confirm</small>}</td>
        <td>{ksh(t.paid_this_period)}</td>
      </tr>)}
        {!tenants.length && <tr><td colSpan={5} className="muted">No tenants yet. Add your current tenants to track their rent.</td></tr>}
      </tbody>
    </table></div>

    {selected && <div className="card" style={{ padding: 20, marginTop: 16 }}>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 10, justifyContent: "space-between", alignItems: "center" }}>
        <div><h3 style={{ margin: 0 }}>{selected.name}</h3><span className="muted small">{selected.phone} · {selected.email ? `${selected.email} · ` : ""}{selected.property_title || "House not linked"}</span></div>
        <Badge status={selected.period_status} />
      </div>
      <p className="small" style={{ marginTop: 12 }}>
        Rent {ksh(selected.monthly_rent)} due on day {selected.rent_due_day} · Paid this month {ksh(selected.paid_this_period)} of {ksh(selected.monthly_rent)}
        {selected.move_in_date ? ` · Moved in ${day(selected.move_in_date)}` : ""}
      </p>

      <form key={selected.id} onSubmit={e => saveDetails(e, selected)} style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "flex-end", marginBottom: 12 }}>
        <div><label htmlFor="e-house">House number</label><input id="e-house" name="house_number" maxLength={30} defaultValue={selected.house_number || ""} /></div>
        <div><label htmlFor="e-rent">Monthly rent (KSh)</label><input id="e-rent" name="monthly_rent" type="number" min={1} required defaultValue={selected.monthly_rent} /></div>
        <button className="btn secondary">Save details</button>
      </form>

      {(selected.claims || []).map(c => <div className="warn" key={c.id} style={{ marginBottom: 12 }}>
        <p style={{ margin: "0 0 8px" }}>{selected.name} says they paid {ksh(c.amount)} for {c.period} by {c.method}{c.reference ? ` (${c.reference})` : ""}.</p>
        <button className="btn" onClick={() => decide(c.id, "confirmed")}>Confirm</button> <button className="btn secondary" onClick={() => decide(c.id, "rejected")}>Reject</button>
      </div>)}

      {selected.has_account
        ? <p className="muted small">This tenant has their own account.</p>
        : <p className="small">Tenant sign-up code: <b>{selected.join_code}</b>. Give it only to {selected.name}, who enters it on the Tenants page.</p>}

      {selected.status === "active" && <>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 12 }}>
          <button className="btn" disabled={busy === "request" || selected.paid_this_period >= selected.monthly_rent} onClick={() => requestRent(selected)}>
            Request rent by M-Pesa
          </button>
          <button className="btn secondary" disabled={busy === selected.id} onClick={() => setStatus(selected, "left")}>Mark as moved out</button>
        </div>

        <h4 style={{ marginBottom: 6, marginTop: 18 }}>Record a payment you received</h4>
        <div style={{ display: "grid", gap: 10, gridTemplateColumns: "repeat(auto-fit,minmax(150px,1fr))" }}>
          <div><label htmlFor="p-amount">Amount (KSh)</label><input id="p-amount" type="number" min={1} value={pay.amount} onChange={e => setPay({ ...pay, amount: e.target.value })} /></div>
          <div><label htmlFor="p-method">Method</label>
            <select id="p-method" value={pay.method} onChange={e => setPay({ ...pay, method: e.target.value })}>
              {METHODS.map(m => <option key={m} value={m}>{m}</option>)}
            </select></div>
          <div><label htmlFor="p-ref">Reference (optional)</label><input id="p-ref" value={pay.reference} onChange={e => setPay({ ...pay, reference: e.target.value })} /></div>
          <div><label htmlFor="p-period">Month (optional)</label><input id="p-period" type="month" value={pay.period} onChange={e => setPay({ ...pay, period: e.target.value })} /></div>
        </div>
        <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 10 }}>
          <button className="btn" disabled={busy === "pay" || !Number(pay.amount)} onClick={() => recordPayment(selected)}>Save payment</button>
        </div>
      </>}

      {selected.status === "left" && <button className="btn secondary" style={{ marginTop: 12 }} disabled={busy === selected.id} onClick={() => setStatus(selected, "active")}>Mark as active again</button>}

      <h4 style={{ marginBottom: 6, marginTop: 18 }}>Payment history</h4>
      <div className="scroll"><table>
        <thead><tr><th>Date</th><th>Month</th><th>Amount</th><th>Method</th><th>Reference</th><th></th></tr></thead>
        <tbody>{selected.history.map(h => <tr key={h.id}>
          <td>{day(h.paid_at)}</td><td>{h.period}</td><td>{ksh(h.amount)}</td><td>{h.method === "mpesa_site" ? "M-Pesa (site)" : h.method}</td><td>{h.reference || <span className="muted">—</span>}</td>
          <td>{h.method !== "mpesa_site" && <button type="button" className="btn secondary" onClick={() => removePayment(selected, h.id)}>Remove</button>}</td>
        </tr>)}
          {!selected.history.length && <tr><td colSpan={6} className="muted">No payments yet.</td></tr>}
        </tbody>
      </table></div>
    </div>}
    <ContactTenants tenants={tenants} />
    <LandlordBills tenants={tenants} />
  </section>;
}
