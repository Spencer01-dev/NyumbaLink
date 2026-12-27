"use client";
import { useMemo, useState } from "react";
import { MessageCircle, Phone } from "lucide-react";
import { Badge } from "@/components/DashboardShell";
import { authed, day, ksh } from "@/lib/authed";

const INQUIRY_STATUSES = ["new", "contacted", "viewing_scheduled", "viewing_completed", "not_interested", "cancelled"];

type Inquiry = { id: string; status: string; message?: string; created_at: string; property_title?: string; property_code?: string };
export type Client = {
  key: string; property_id: string; house_number: string; paid_amount: number | null; name: string; phone: string; notes: string; rented: boolean; rent_paid: number;
  latest_status: string; last_contact: string; properties: string[]; inquiries: Inquiry[];
};

type Plot = { id: string; title: string; monthly_rent: number };

export default function ClientsPanel({ clients, properties, reload, notify }: {
  properties: Plot[]; clients: Client[]; reload: () => Promise<void>; notify: (message: string) => void;
}) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const [openKey, setOpenKey] = useState<string | null>(null);
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState("");
  const [drafts, setDrafts] = useState<Record<string, { property_id?: string; house_number?: string; paid?: boolean }>>({});
  const draft = (c: Client) => ({ property_id: c.property_id, house_number: c.house_number, paid: c.paid_amount != null, ...drafts[c.key] });
  const edit = (key: string, change: { property_id?: string; house_number?: string; paid?: boolean }) => setDrafts(d => ({ ...d, [key]: { ...d[key], ...change } }));

  const visible = useMemo(() => clients.filter(c => {
    if (filter === "rented" && !c.rented) return false;
    if (filter === "active" && c.rented) return false;
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return c.name.toLowerCase().includes(q) || c.phone.includes(q) || c.properties.some(p => p.toLowerCase().includes(q));
  }), [clients, query, filter]);

  const selected = clients.find(c => c.key === openKey) || null;

  function open(c: Client) {
    setOpenKey(c.key === openKey ? null : c.key);
    setNotes(c.notes || "");
  }

  async function saveHouse(c: Client) {
    setBusy(c.key);
    try {
      await authed("/landlord/clients/house", "PUT", { tenant_phone: c.phone, ...draft(c) });
      await reload();
      setDrafts(({ [c.key]: _, ...rest }) => rest);
      notify("Saved.");
    } catch (e) { notify(e instanceof Error ? e.message : "Could not save"); }
    finally { setBusy(""); }
  }

  async function saveNotes(c: Client) {
    setBusy("notes");
    try {
      await authed("/landlord/clients/notes", "PUT", { tenant_phone: c.phone, notes });
      await reload();
      notify("Notes saved.");
    } catch (e) { notify(e instanceof Error ? e.message : "Could not save notes"); }
    finally { setBusy(""); }
  }

  async function changeStatus(inquiryId: string, status: string) {
    setBusy(inquiryId);
    try {
      await authed(`/inquiries/${inquiryId}/status`, "PATCH", { status });
      await reload();
      notify("Status updated.");
    } catch (e) { notify(e instanceof Error ? e.message : "Could not update status"); }
    finally { setBusy(""); }
  }

  return <section>
    <h2 className="section-title">Enquiries from clients</h2>
    <div className="card" style={{ padding: 14, display: "flex", flexWrap: "wrap", gap: 10, marginBottom: 14 }}>
      <input aria-label="Search clients" placeholder="Search name, phone or property" value={query}
        onChange={e => setQuery(e.target.value)} style={{ maxWidth: 320 }} />
      <select aria-label="Filter clients" value={filter} onChange={e => setFilter(e.target.value)} style={{ maxWidth: 200 }}>
        <option value="all">All clients</option>
        <option value="active">Active enquiries</option>
        <option value="rented">Rented</option>
      </select>
    </div>

    <div className="card scroll"><table>
      <thead><tr><th>Client</th><th>Plot and house number</th><th>Status</th><th>Rent this month</th><th>Last contact</th><th>Changes</th></tr></thead>
      <tbody>{visible.map(c => <tr key={c.key} onClick={() => open(c)} style={{ cursor: "pointer", background: c.key === openKey ? "#f0f7f4" : undefined }}>
        <td><b>{c.name}</b><small className="muted">{c.phone}</small></td>
        <td onClick={e => e.stopPropagation()}>
          <select aria-label={`Plot for ${c.name}`} value={draft(c).property_id} disabled={busy === c.key} onChange={e => edit(c.key, { property_id: e.target.value, paid: false })} style={{ minWidth: 170, marginBottom: 6 }}>
            {properties.map(p => <option key={p.id} value={p.id}>{p.title}</option>)}
          </select>
          <input aria-label={`House number for ${c.name}`} placeholder="House number" maxLength={30} value={draft(c).house_number} disabled={busy === c.key}
            onChange={e => edit(c.key, { house_number: e.target.value })} />
        </td>
        <td><Badge status={c.rented ? "rented" : c.latest_status} /></td>
        <td onClick={e => e.stopPropagation()}>
          <select aria-label={`Rent this month for ${c.name}`} value={draft(c).paid ? "paid" : "due"} disabled={busy === c.key} onChange={e => edit(c.key, { paid: e.target.value === "paid" })} style={{ minWidth: 150 }}>
            <option value="due">Rent due</option>
            <option value="paid">{ksh(properties.find(p => p.id === draft(c).property_id)?.monthly_rent ?? 0)} paid</option>
          </select>
        </td>
        <td>{day(c.last_contact)}</td>
        <td onClick={e => e.stopPropagation()}><button className="btn" disabled={busy === c.key} onClick={() => saveHouse(c)}>{busy === c.key ? "Saving…" : "Save"}</button></td>
      </tr>)}
        {!visible.length && <tr><td colSpan={6} className="muted">{clients.length ? "No clients match your search." : "No clients yet. They appear here when someone enquires about one of your houses."}</td></tr>}
      </tbody>
    </table></div>

    {selected && <div className="card" style={{ padding: 20, marginTop: 16 }}>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "center", justifyContent: "space-between" }}>
        <div><h3 style={{ margin: 0 }}>{selected.name}</h3><span className="muted small">{selected.phone}</span></div>
        <div style={{ display: "flex", gap: 8 }}>
          <a className="btn secondary" href={`tel:+${selected.key}`}><Phone size={16} /> Call</a>
          <a className="btn secondary" href={`https://wa.me/${selected.key}`} target="_blank" rel="noopener noreferrer"><MessageCircle size={16} /> WhatsApp</a>
        </div>
      </div>
      <p className="muted small" style={{ marginTop: 10 }}>
        Interested in: {selected.properties.join(", ") || "—"}
        {selected.rent_paid ? ` · Paid ${ksh(selected.rent_paid)} rent through NyumbaLink` : ""}
      </p>

      <h4 style={{ marginBottom: 6 }}>Enquiries</h4>
      <div className="scroll"><table>
        <thead><tr><th>Date</th><th>Property</th><th>Message</th><th>Status</th></tr></thead>
        <tbody>{selected.inquiries.map(i => <tr key={i.id}>
          <td>{day(i.created_at)}</td>
          <td>{i.property_title}<small className="muted">{i.property_code}</small></td>
          <td>{i.message || <span className="muted">—</span>}</td>
          <td>{i.status === "rented" ? <Badge status="rented" /> :
            <select aria-label={`Status of enquiry from ${selected.name}`} value={i.status} disabled={busy === i.id}
              onChange={e => changeStatus(i.id, e.target.value)} style={{ width: 170, padding: "7px 8px" }}>
              {!INQUIRY_STATUSES.includes(i.status) && <option value={i.status}>{i.status.replaceAll("_", " ")}</option>}
              {INQUIRY_STATUSES.map(s => <option key={s} value={s}>{s.replaceAll("_", " ")}</option>)}
            </select>}</td>
        </tr>)}</tbody>
      </table></div>

      <h4 style={{ marginBottom: 6, marginTop: 18 }}>Private notes</h4>
      <p className="muted small" style={{ marginTop: 0 }}>Only you can see these notes.</p>
      <textarea aria-label="Private notes" rows={4} maxLength={4000} value={notes} onChange={e => setNotes(e.target.value)}
        placeholder="For example: pays on the 1st, viewing on Saturday, has a pet" />
      <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 10 }}>
        <button className="btn" disabled={busy === "notes" || notes === (selected.notes || "")} onClick={() => saveNotes(selected)}>
          {busy === "notes" ? "Saving…" : "Save notes"}
        </button>
      </div>
    </div>}
  </section>;
}
