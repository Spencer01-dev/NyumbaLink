"use client";
import { useMemo, useState } from "react";
import { MessageCircle, Phone } from "lucide-react";
import { Badge } from "@/components/DashboardShell";
import { authed, day, ksh } from "@/lib/authed";

const INQUIRY_STATUSES = ["new", "contacted", "viewing_scheduled", "viewing_completed", "not_interested", "cancelled"];

type Inquiry = { id: string; status: string; message?: string; created_at: string; property_title?: string; property_code?: string };
export type Client = {
  key: string; name: string; phone: string; notes: string; rented: boolean; rent_paid: number;
  latest_status: string; last_contact: string; properties: string[]; inquiries: Inquiry[];
};

export default function ClientsPanel({ clients, reload, notify }: {
  clients: Client[]; reload: () => Promise<void>; notify: (message: string) => void;
}) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const [openKey, setOpenKey] = useState<string | null>(null);
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState("");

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
      <thead><tr><th>Client</th><th>Property</th><th>Status</th><th>Rent paid</th><th>Last contact</th></tr></thead>
      <tbody>{visible.map(c => <tr key={c.key} onClick={() => open(c)} style={{ cursor: "pointer", background: c.key === openKey ? "#f0f7f4" : undefined }}>
        <td><b>{c.name}</b><small className="muted">{c.phone}</small></td>
        <td>{c.properties.join(", ")}</td>
        <td><Badge status={c.rented ? "rented" : c.latest_status} /></td>
        <td>{c.rent_paid ? ksh(c.rent_paid) : <span className="muted">—</span>}</td>
        <td>{day(c.last_contact)}</td>
      </tr>)}
        {!visible.length && <tr><td colSpan={5} className="muted">{clients.length ? "No clients match your search." : "No clients yet. They appear here when someone enquires about one of your houses."}</td></tr>}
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
