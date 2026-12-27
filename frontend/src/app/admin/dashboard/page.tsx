"use client";
import { useEffect, useState } from "react";
import { Building2, Clock, LayoutDashboard, List, MessageSquare, Users, Wallet } from "lucide-react";
import { AdminCommissions, AdminLandlords } from "@/components/AdminMoney";
import AdminTickets from "@/components/AdminTickets";
import DashboardShell, { Badge, Stat } from "@/components/DashboardShell";
import { supabase } from "@/lib/supabase";
import { authed, day, ksh } from "@/lib/authed";

const NAV = [
  { id: "overview", label: "Overview", icon: LayoutDashboard }, { id: "listings", label: "Listings", icon: List },
  { id: "tickets", label: "Tickets", icon: MessageSquare },
  { id: "commissions", label: "Commissions", icon: Wallet }, { id: "landlords", label: "Landlords", icon: Users },
];
const PAGE = 8;
const STATUSES = ["draft", "pending", "published", "rejected", "occupied", "archived"];

export default function AdminDashboard() {
  const [data, setData] = useState<any>(null);
  const [notice, setNotice] = useState("");
  const [signedOut, setSignedOut] = useState(false);
  const [email, setEmail] = useState(""); const [password, setPassword] = useState("");
  const [tab, setTab] = useState("overview");
  const [search, setSearch] = useState(""); const [status, setStatus] = useState(""); const [page, setPage] = useState(0);
  const [busy, setBusy] = useState("");

  async function load() {
    try { setData(await authed("/admin/overview")); setSignedOut(false); setNotice(""); }
    catch (e) {
      const message = e instanceof Error ? e.message : "Unable to load";
      if (message === "SIGNED_OUT") setSignedOut(true); else setNotice(message);
    }
  }
  useEffect(() => { load(); }, []);

  async function signIn(e: React.FormEvent) {
    e.preventDefault();
    if (!supabase) { setNotice("Configure Supabase in frontend/.env.local first."); return; }
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) { setNotice(error.message); return; }
    setPassword(""); await load();
  }

  async function changeStatus(id: string, status: string) {
    setBusy(id);
    try { await authed(`/admin/properties/${id}/status`, "PATCH", { status }); await load(); }
    catch (e) { setNotice(e instanceof Error ? e.message : "Could not change the status"); }
    finally { setBusy(""); }
  }

  if (signedOut) return <main className="container" style={{ padding: "60px 0", maxWidth: 460 }}>
    <h1 style={{ fontSize: 30 }}>Administrator sign in</h1>
    <form onSubmit={signIn} className="card" style={{ padding: 24, display: "grid", gap: 15 }}>
      <div><label htmlFor="email">Email</label><input id="email" type="email" required autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} /></div>
      <div><label htmlFor="password">Password</label><input id="password" type="password" required autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} /></div>
      <button className="btn">Sign in</button>
      {notice && <p role="status" className="muted">{notice}</p>}
    </form>
  </main>;

  const all: any[] = data?.properties || [];
  const tally = (s: string) => all.filter(p => p.status === s).length;

  // Listings added in each of the last 12 months.
  const months = Array.from({ length: 12 }, (_, i) => {
    const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - 11 + i);
    const count = all.filter(p => { const c = new Date(p.created_at); return c.getMonth() === d.getMonth() && c.getFullYear() === d.getFullYear(); }).length;
    return { label: d.toLocaleString("en", { month: "short" }), count };
  });
  const top = Math.max(1, ...months.map(m => m.count));

  const towns: Record<string, number> = {};
  all.forEach(p => { const t = p.locations?.estate || p.locations?.town || "Other"; towns[t] = (towns[t] || 0) + 1; });

  const q = search.toLowerCase();
  const rows = all.filter(p => (!status || p.status === status) &&
    [p.title, p.property_code, p.landlord_profiles?.profiles?.full_name, p.landlord_profiles?.profiles?.email].join(" ").toLowerCase().includes(q));
  const pages = Math.max(1, Math.ceil(rows.length / PAGE));
  const current = Math.min(page, pages - 1);

  return <DashboardShell role="Administrator" items={NAV} active={tab} onSelect={setTab}>
    {notice && <p role="status" className="card" style={{ padding: 16 }}>{notice}</p>}
    {tab === "tickets" && <AdminTickets />}
    {tab === "commissions" && <AdminCommissions />}
    {tab === "landlords" && <AdminLandlords />}
    {!data ? (!notice && !["commissions", "landlords", "tickets"].includes(tab) && <p className="muted">Loading…</p>) : ["commissions", "landlords", "tickets"].includes(tab) ? null : <>
      {tab === "overview" && <>
        <h1 className="page-title">Overview</h1>
        {data.alerts?.length > 0 && <section className="card" style={{ padding: 18, marginBottom: 16 }}>
          <h2 className="section-title" style={{ marginTop: 0 }}>Alerts ({data.alerts.length})</h2>
          {data.alerts.map((a: any) => <div key={a.id} style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "center", padding: "10px 0", borderTop: "1px solid #eef1f0" }}>
            <div><b>{a.kind.replaceAll("_", " ")}</b><div className="small">{a.message}</div><span className="muted small">{day(a.created_at)}</span></div>
            <button className="btn secondary" onClick={async () => {
              try { await authed(`/admin/alerts/${a.id}/resolve`, "POST"); await load(); setNotice("Alert resolved."); }
              catch (e) { setNotice(e instanceof Error ? e.message : "Could not resolve"); }
            }}>Mark resolved</button>
          </div>)}
        </section>}
        <div className="stats">
          <Stat label="Published" value={tally("published")} icon={Building2} color="#087f5b" />
          <Stat label="Awaiting review" value={tally("pending")} icon={Clock} color="#e8890c" />
          <Stat label="Landlords" value={data.landlords} icon={Users} color="#6366f1" />
          <Stat label="Inquiries" value={data.inquiries} icon={MessageSquare} color="#65a30d" />
        </div>
        <div className="split">
          <section className="card panel">
            <h2>Listings added per month</h2>
            <div className="chart">{months.map((m, i) =>
              <div key={i} className="col" title={`${m.label}: ${m.count}`}>
                <small>{m.count || ""}</small>
                <div className={i === 11 ? "bar now" : "bar"} style={{ height: `${(m.count / top) * 160}px` }} />
                <small className="muted">{m.label}</small>
              </div>)}
            </div>
          </section>
          <section className="card panel">
            <h2>Listings by location</h2>
            {Object.entries(towns).sort((a, b) => b[1] - a[1]).map(([town, n]) =>
              <div key={town} style={{ marginBottom: 14 }}>
                <div style={{ display: "flex", justifyContent: "space-between" }}><span>{town}</span><b>{n}</b></div>
                <div className="track"><div style={{ width: `${(n / all.length) * 100}%` }} /></div>
              </div>)}
            {!all.length && <p className="muted">No listings yet.</p>}
            <p className="muted">Unpaid commissions: <b>{ksh(data.commissions_due)}</b></p>
          </section>
        </div>
      </>}

      <section className="card" style={{ marginTop: 20 }}>
        <div className="toolbar">
          <h2>Property listings</h2>
          <input aria-label="Search listings" placeholder="Search title, code or owner" value={search} onChange={e => { setSearch(e.target.value); setPage(0); }} />
          <select aria-label="Filter by status" value={status} onChange={e => { setStatus(e.target.value); setPage(0); }}>
            <option value="">All statuses</option>
            {STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>
        <div className="scroll">
          <table>
            <thead><tr><th>Name</th><th>Owner</th><th>Rent</th><th>Type</th><th>Listed</th><th>Status</th><th>Action</th></tr></thead>
            <tbody>{rows.slice(current * PAGE, current * PAGE + PAGE).map(p =>
              <tr key={p.id}>
                <td>{p.title}<small className="muted">{p.property_code}</small></td>
                <td>{p.landlord_profiles?.profiles?.full_name}<small className="muted">{p.landlord_profiles?.profiles?.email}</small></td>
                <td>{ksh(p.monthly_rent)}</td>
                <td>{p.property_categories?.name}</td>
                <td>{day(p.created_at)}</td>
                <td><Badge status={p.status} /></td>
                <td>
                  <select aria-label={`Change status of ${p.title}`} value={p.status} disabled={busy === p.id}
                    onChange={e => changeStatus(p.id, e.target.value)} style={{ width: 150, padding: "7px 8px" }}>
                    {STATUSES.map(s => <option key={s} value={s}>{s[0].toUpperCase() + s.slice(1)}</option>)}
                  </select>
                </td>
              </tr>)}
              {!rows.length && <tr><td colSpan={7} className="muted">No listings match.</td></tr>}
            </tbody>
          </table>
        </div>
        <div className="pager">
          <button className="btn secondary mini" disabled={current === 0} onClick={() => setPage(current - 1)}>← Prev</button>
          <span className="muted">Page {current + 1} of {pages}</span>
          <button className="btn secondary mini" disabled={current >= pages - 1} onClick={() => setPage(current + 1)}>Next →</button>
        </div>
      </section>
    </>}
  </DashboardShell>;
}
