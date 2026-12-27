"use client";
import { useEffect, useState } from "react";
import { authed, day, ksh } from "@/lib/authed";
import { Badge } from "@/components/DashboardShell";

export function AdminCommissions() {
  const [rows, setRows] = useState<any[]>([]);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState("");

  async function load() {
    try { setRows(await authed<any[]>("/admin/commissions")); setNotice(""); }
    catch (e) { setNotice(e instanceof Error ? e.message : "Could not load commissions"); }
  }
  useEffect(() => { load(); }, []);

  async function act(id: string, action: "request-payment" | "mark-paid") {
    setBusy(id); setNotice("");
    try {
      await authed(`/admin/commissions/${id}/${action}`, "POST");
      await load();
      setNotice(action === "request-payment"
        ? "M-Pesa request sent to the landlord's phone. Ask them to enter their PIN."
        : "Marked as paid.");
    } catch (e) { setNotice(e instanceof Error ? e.message : "Action failed"); }
    finally { setBusy(""); }
  }

  const owed = rows.filter(r => r.status !== "paid").reduce((s, r) => s + Number(r.commission_amount), 0);
  return <section className="card" style={{ marginTop: 20 }}>
    <div className="toolbar">
      <h2>Commissions</h2>
      <span className="muted">Owed by landlords: <b>{ksh(owed)}</b></span>
    </div>
    {notice && <p role="status" className="muted" style={{ padding: "0 18px" }}>{notice}</p>}
    <div className="scroll"><table>
      <thead><tr><th>Landlord</th><th>Property</th><th>Rent paid</th><th>Rate</th><th>Commission</th><th>Date</th><th>Status</th><th>Action</th></tr></thead>
      <tbody>
        {rows.map(c => <tr key={c.id}>
          <td>{c.landlord_profiles?.business_name || c.landlord_profiles?.profiles?.full_name}<small className="muted">{c.landlord_profiles?.profiles?.phone}</small></td>
          <td>{c.inquiries?.properties?.title}<small className="muted">Tenant: {c.inquiries?.tenant_name}</small></td>
          <td>{ksh(c.rental_amount)}</td>
          <td>{c.agreed_rate}%</td>
          <td>{ksh(c.commission_amount)}</td>
          <td>{day(c.created_at)}</td>
          <td><Badge status={c.status} /></td>
          <td>{c.status !== "paid" && <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            <button className="btn mini" disabled={busy === c.id} onClick={() => act(c.id, "request-payment")}>Send M-Pesa request</button>
            <button className="btn secondary mini" disabled={busy === c.id} onClick={() => act(c.id, "mark-paid")}>Mark paid</button>
          </div>}</td>
        </tr>)}
        {!rows.length && <tr><td colSpan={8} className="muted">No commissions yet.</td></tr>}
      </tbody>
    </table></div>
  </section>;
}

export function AdminLandlords() {
  const [rows, setRows] = useState<any[]>([]);
  const [channels, setChannels] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState("");

  async function load() {
    try {
      const data = await authed<any[]>("/admin/landlords");
      setRows(data);
      setChannels(Object.fromEntries(data.map(l => [l.id, l.payhero_channel_id ? String(l.payhero_channel_id) : ""])));
      setNotice("");
    } catch (e) { setNotice(e instanceof Error ? e.message : "Could not load landlords"); }
  }
  useEffect(() => { load(); }, []);

  async function save(id: string) {
    const value = Number(channels[id]);
    if (!value) { setNotice("Enter the PayHero channel ID first."); return; }
    try {
      await authed(`/admin/landlords/${id}/payment-channel`, "PUT", { channel_id: value });
      await load();
      setNotice("Payment channel saved. Tenants can now pay this landlord online.");
    } catch (e) { setNotice(e instanceof Error ? e.message : "Could not save"); }
  }

  return <section className="card" style={{ marginTop: 20 }}>
    <div className="toolbar"><h2>Landlords and payment channels</h2></div>
    <p className="muted small" style={{ padding: "0 18px" }}>Each landlord's PayHero channel ID sends rent straight to their own M-Pesa till or paybill.</p>
    {notice && <p role="status" className="muted" style={{ padding: "0 18px" }}>{notice}</p>}
    <div className="scroll"><table>
      <thead><tr><th>Landlord</th><th>Phone</th><th>PayHero channel ID</th><th></th></tr></thead>
      <tbody>
        {rows.map(l => <tr key={l.id}>
          <td>{l.business_name || l.profiles?.full_name}<small className="muted">{l.profiles?.email}</small></td>
          <td>{l.profiles?.phone || "—"}</td>
          <td><input aria-label={`Channel ID for ${l.business_name || l.profiles?.full_name}`} inputMode="numeric" value={channels[l.id] ?? ""}
            onChange={e => setChannels({ ...channels, [l.id]: e.target.value.replace(/\D/g, "") })} style={{ width: 140 }} /></td>
          <td><button className="btn mini" onClick={() => save(l.id)}>Save</button></td>
        </tr>)}
        {!rows.length && <tr><td colSpan={4} className="muted">No landlords yet.</td></tr>}
      </tbody>
    </table></div>
  </section>;
}
