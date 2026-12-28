"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Building2, CheckCircle2, LayoutDashboard, MessageSquare, Users, Wallet } from "lucide-react";
import DashboardShell, { Badge, Stat } from "@/components/DashboardShell";
import { authed, day, ksh } from "@/lib/authed";
import { captureHere } from "@/lib/geo";
import ClientsPanel, { type Client } from "@/components/ClientsPanel";
import TenantsPanel, { type Tenant } from "@/components/TenantsPanel";

const NAV = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "properties", label: "Properties", icon: Building2 },
  { id: "clients", label: "Tenants & clients", icon: Users },
  { id: "inquiries", label: "Inquiries", icon: MessageSquare },
  { id: "commissions", label: "Commissions", icon: Wallet },
];

export default function LandlordDashboard() {
  const [data, setData] = useState<any>(null);
  const [notice, setNotice] = useState("");
  const [signedOut, setSignedOut] = useState(false);
  const [tab, setTab] = useState("overview");
  const [busy, setBusy] = useState("");

  async function load() {
    try {
      const [overview, clients] = await Promise.all([authed<any>("/landlord/overview"), authed<Client[]>("/landlord/clients")]);
      // A problem with tenants must not blank the rest of the dashboard.
      let problem = "";
      const tenants = await authed<Tenant[]>("/landlord/tenants").catch(e => { problem = `Tenants: ${e.message}`; return [] as Tenant[]; });
      const billing = await authed<any>("/landlord/tenants/billing").catch(e => { problem = `Fees: ${e.message}`; return { items: [], due_now: 0, upcoming: 0, month_end: null }; });
      setData({ ...overview, clients, tenants, billing }); setNotice(problem);
    }
    catch (e) {
      const message = e instanceof Error ? e.message : "Unable to load dashboard";
      if (message === "SIGNED_OUT") setSignedOut(true); else setNotice(message);
    }
  }
  useEffect(() => { load(); }, []);

  async function setHere(id: string) {
    setBusy(id); setNotice("");
    try {
      const here = await captureHere();
      await authed(`/properties/${id}/location`, "PATCH", { latitude: here.lat, longitude: here.lng });
      await load();
      setNotice(here.accuracy > 50
        ? `Location saved, but GPS accuracy is about ${Math.round(here.accuracy)} m. Stand outside near the house and tap again for a better pin.`
        : "Exact location saved.");
    } catch (e) { setNotice(e instanceof Error ? e.message : "Could not save the location"); }
    finally { setBusy(""); }
  }

  async function submit(id: string) {
    setBusy(id);
    try { await authed(`/properties/${id}/submit`, "POST"); await load(); }
    catch (e) { setNotice(e instanceof Error ? e.message : "Could not submit"); }
    finally { setBusy(""); }
  }

  if (signedOut) return <main className="container" style={{ padding: "60px 0" }}>
    <h1>Please sign in</h1><Link className="btn" href="/landlord/register">Landlord sign in</Link>
  </main>;

  const properties: any[] = data?.properties || [];
  const inquiries: any[] = data?.inquiries || [];
  const commissions: any[] = data?.commissions || [];
  const clients: Client[] = data?.clients || [];
  const due = commissions.filter(c => c.status !== "paid").reduce((s, c) => s + Number(c.commission_amount), 0);
  const fees = (data?.billing?.due_now || 0) + (data?.billing?.upcoming || 0);
  const total = fees + due;  // unpaid monthly fees plus any older unpaid commissions
  const show = (id: string) => tab === "overview" || tab === id;

  return <DashboardShell role="Landlord" items={NAV} active={tab} onSelect={setTab}>
    <div className="toolbar" style={{ padding: 0 }}>
      <div style={{ marginRight: "auto" }}><h1 className="page-title">{NAV.find(n => n.id === tab)?.label}</h1><span className="muted">Your properties and tenant activity.</span></div>
      <Link className="btn" href="/landlord/properties/new">+ Add property</Link>
    </div>
    {notice && <p role="status" className="card" style={{ padding: 16 }}>{notice}</p>}
    {data?.overdue?.blocked && <p className="warn" role="alert" style={{ marginBottom: 16 }}>
      You have {data.overdue.count} unpaid commission{data.overdue.count > 1 ? "s" : ""} older than {data.overdue.grace_days} days
      (KSh {Number(data.overdue.total).toLocaleString("en-KE")}). Pay them to submit new listings for review.
    </p>}
    {!data ? !notice && <p className="muted">Loading…</p> : <>
      {tab === "overview" && <div className="stats">
        <Stat label="Total properties" value={properties.length} icon={Building2} color="#087f5b" />
        <Stat label="Published" value={properties.filter(p => p.status === "published").length} icon={CheckCircle2} color="#65a30d" />
        <Stat label="Clients" value={clients.length} icon={Users} color="#0ea5e9" />
        <Stat label="Inquiries" value={inquiries.length} icon={MessageSquare} color="#6366f1" />
        <Stat label="Total commissions" value={ksh(total)} icon={Wallet} color="#e8890c" />
      </div>}

      {show("properties") && <section>
        <h2 className="section-title">Properties</h2>
        <div className="grid">{properties.map(p => {
          const cover = p.property_images?.[0]?.url;
          return <article className="card" key={p.id}>
            <div className="photo">{cover ? <img src={cover} alt={p.title} /> : <span className="muted">No photo</span>}</div>
            <div style={{ padding: 14 }}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}><b>{p.title}</b><Badge status={p.status} /></div>
              <p className="muted small">{p.locations?.estate}, {p.locations?.town} · {p.property_code}</p>
              {p.house_number && <p className="small">Vacant: <b>{p.house_number}</b></p>}
              <b>{ksh(p.monthly_rent)}</b> <span className="muted small">per month</span>
              {p.latitude == null
                ? <div className="warn" style={{ marginTop: 12 }}>No exact location yet, so tenants cannot be guided to this house. Visit it and tap below.</div>
                : <div className="muted small" style={{ marginTop: 10 }}>Exact location set</div>}
              <button className="btn secondary" style={{ width: "100%", marginTop: 8 }} disabled={busy === p.id} onClick={() => setHere(p.id)}>
                {p.latitude == null ? "Use my exact location here" : "Update exact location"}
              </button>
              <Link className="btn secondary" style={{ width: "100%", marginTop: 8 }} href={`/landlord/properties/${p.id}/edit`}>Edit property</Link>
              {["draft", "rejected"].includes(p.status) && <button className="btn" style={{ width: "100%", marginTop: 12 }} disabled={busy === p.id || !!data?.overdue?.blocked} onClick={() => submit(p.id)}>Submit for review</button>}
            </div>
          </article>;
        })}</div>
        {!properties.length && <p className="card" style={{ padding: 20 }}>No properties yet. Add your first one.</p>}
      </section>}

      {show("clients") && <TenantsPanel tenants={data.tenants} properties={properties} notify={setNotice}
        reload={async () => { await load(); }} />}

      {show("clients") && <ClientsPanel properties={properties} clients={clients} notify={setNotice}
        reload={async () => { await load(); }} />}

      {show("inquiries") && <section>
        <h2 className="section-title">Inquiries</h2>
        <div className="card scroll"><table>
          <thead><tr><th>Tenant</th><th>Property</th><th>Message</th><th>Date</th><th>Status</th></tr></thead>
          <tbody>{inquiries.map(i => <tr key={i.id}>
            <td>{i.tenant_name}<small><a href={`tel:${i.tenant_phone}`}>{i.tenant_phone}</a></small></td>
            <td>{i.properties?.title}<small className="muted">{i.referral_code}</small></td>
            <td>{i.message}</td><td>{day(i.created_at)}</td><td><Badge status={i.status} /></td>
          </tr>)}
            {!inquiries.length && <tr><td colSpan={5} className="muted">No inquiries yet.</td></tr>}
          </tbody>
        </table></div>
      </section>}

      {show("commissions") && <div className="warn" role="note" style={{ marginTop: 16 }}>
        <p style={{ margin: "0 0 10px" }}><b>Contact the admin directly with your Paybill, Till or bank account that will receive payments. REMEMBER TO PUT THE RECEIVING NAME AND DOUBLE CHECK YOUR ACCOUNT DETAILS.</b></p>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <a className="btn" target="_blank" rel="noreferrer" href="https://wa.me/254706656544?text=My%20payment%20details%3A%0APaybill%2FTill%2Fbank%20account%3A%0AReceiving%20name%3A">WhatsApp the admin</a>
          <a className="btn secondary" href="tel:0706656544">Call 0706656544</a>
        </div>
      </div>}

      {show("commissions") && <section>
        <div className="card" style={{ padding: 18, marginTop: 16 }}>
          <span className="muted">Total commissions to pay</span>
          <div style={{ fontSize: 32, fontWeight: 800 }}>{ksh(total)}</div>
          <span className="muted small">Monthly tenant fees {ksh(fees)} · Earlier commissions {ksh(due)}</span>
        </div>
        <h2 className="section-title">Monthly fees per tenant</h2>
        <p className="muted small">Due now: <b>{ksh(data.billing.due_now)}</b> · Due at month end: <b>{ksh(data.billing.upcoming)}</b></p>
        {data.billing.due_now > 0 && <button className="btn" style={{ marginBottom: 10 }} onClick={async () => {
          try { await authed("/landlord/tenants/billing/pay", "POST"); setNotice("Approve the M-Pesa prompt on your phone, then refresh this page."); }
          catch (e) { setNotice(e instanceof Error ? e.message : "Could not send the prompt"); }
        }}>Pay {ksh(data.billing.due_now)}</button>}
        <div className="card scroll"><table>
          <thead><tr><th>Tenant</th><th>Month</th><th>Advertisement</th><th>Management</th><th>Total</th><th>Status</th></tr></thead>
          <tbody>{data.billing.items.map((i: any) => <tr key={(i.tenant_id || i.client_id) + i.period}>
            <td>{i.name}</td><td>{i.period}</td><td>{ksh(i.advertisement)}</td><td>{ksh(i.amount - i.advertisement)}</td><td><b>{ksh(i.amount)}</b></td><td>{i.due ? "Due now" : "Due at month end"}</td>
          </tr>)}
            {!data.billing.items.length && <tr><td colSpan={6} className="muted">No unpaid fees.</td></tr>}
          </tbody>
        </table></div>
      </section>}

      {show("commissions") && <section>
        <h2 className="section-title">Commissions</h2>
        <div className="card scroll"><table>
          <thead><tr><th>Date</th><th>Rent</th><th>Rate</th><th>Commission</th><th>Status</th></tr></thead>
          <tbody>{commissions.map(c => <tr key={c.id}>
            <td>{day(c.created_at)}</td><td>{ksh(c.rental_amount)}</td><td>{c.agreed_rate}%</td><td>{ksh(c.commission_amount)}</td><td><Badge status={c.status} /></td>
          </tr>)}
            {!commissions.length && <tr><td colSpan={5} className="muted">No commissions.</td></tr>}
          </tbody>
        </table></div>
      </section>}
    </>}
  </DashboardShell>;
}
