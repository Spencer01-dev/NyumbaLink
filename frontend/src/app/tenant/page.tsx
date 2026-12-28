"use client";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { signInWith } from "@/lib/signin";
import { authed, ksh, day } from "@/lib/authed";
import PayToOpen from "@/components/PayToOpen";
import { RentAlert, RentHistory } from "@/components/RentAlerts";
import TenantBills from "@/components/TenantBills";
import PasswordInput from "@/components/PasswordInput";

const STATUS: Record<string, string> = { paid: "Paid", partial: "Partly paid", due: "Due", overdue: "Overdue", left: "Moved out", awaiting_fee: "Waiting for landlord to activate" };

export default function TenantPage() {
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  const [data, setData] = useState<any>(null);
  const [signUp, setSignUp] = useState(false);
  const [f, setF] = useState({ name: "", phone: "", email: "", password: "", code: "" });
  const [note, setNote] = useState("");
  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement>) => setF(v => ({ ...v, [k]: e.target.value }));

  async function load() {
    try {
      const d = await authed<any>("/tenant/me");
      setData(d);
      const home = d.homes[0];
      setF(v => ({ ...v, name: home?.name || d.profile.full_name || "", phone: home?.phone || d.profile.phone || "", code: "" }));
    } catch (e) { setNote(e instanceof Error ? e.message : "Could not load your dashboard"); }
  }

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => { setSignedIn(!!data.session); if (data.session) load(); });
  }, []);

  async function authenticate(e: React.FormEvent) {
    e.preventDefault(); setNote("");
    if (!supabase) return;
    if (signUp) {
      const { data, error } = await supabase.auth.signUp({ email: f.email, password: f.password, options: { data: { full_name: f.name.trim(), phone: f.phone.trim(), requested_role: "tenant" } } });
      if (error) return setNote(error.message);
      if (!data.session) { setSignUp(false); return setNote("Check your email to confirm your account, then sign in."); }
    } else {
      const { error } = await signInWith(f.email, f.password);
      if (error) return setNote(error);
    }
    setSignedIn(true); load();
  }

  async function send(e: React.FormEvent, path: string, method: string, body: unknown, done: string) {
    e.preventDefault(); setNote("");
    try { await authed(path, method, body); await load(); setNote(done); }
    catch (err) { setNote(err instanceof Error ? err.message : "That did not work"); }
  }

  async function signOut() { await supabase?.auth.signOut(); setSignedIn(false); setData(null); setNote(""); }

  const field = (k: keyof typeof f, label: string, type = "text") =>
    <div><label htmlFor={k}>{label}</label>{type === "password"
      ? <PasswordInput id={k} required value={f[k]} onChange={set(k)} />
      : <input id={k} type={type} required value={f[k]} onChange={set(k)} />}</div>;
  const box = { padding: 20, display: "grid", gap: 12, marginTop: 16 } as const;

  return <main className="container" style={{ padding: "40px 0", maxWidth: 720 }}>
    <h1>Tenant {signedIn ? "dashboard" : signUp ? "registration" : "sign in"}</h1>
    {note && <p role="status" className="muted">{note}</p>}

    {signedIn === false && <form className="card" style={box} onSubmit={authenticate}>
      {signUp && <>{field("name", "Full name")}{field("phone", "Phone number", "tel")}</>}
      {field("email", signUp ? "Email" : "Email or phone number", signUp ? "email" : "text")}{field("password", "Password", "password")}
      <button className="btn">{signUp ? "Create account" : "Sign in"}</button>
      {!signUp && <a href="/reset-password" className="muted small">Forgot password?</a>}
      <button type="button" className="btn secondary" onClick={() => setSignUp(!signUp)}>{signUp ? "I already have an account" : "Create a tenant account"}</button>
    </form>}

    {signedIn && <button className="btn secondary" onClick={signOut}>Sign out</button>}

    {data && !data.unlocked && <PayToOpen phone={data.profile.phone || ""} onOpen={load} />}

    {data?.unlocked && !data.homes.length && <p className="muted">No house is linked to this account.</p>}

    {data && <p className="card" style={{ padding: 16, marginTop: 16 }}>Once you make payments, either manually or through the website, contact the admin on the <a href="/tenant/tickets"><u>Tickets page</u></a>.</p>}

    {data?.unlocked && data.homes.map((h: any) => <RentAlert key={h.id} home={h} />)}

    {data?.unlocked && <p className="card" style={{ padding: 16, marginTop: 16 }}><b>Paid by M-Pesa outside this website?</b> Send your M-Pesa message on the <a href="/tenant/mpesa"><u>M-Pesa code page</u></a>. It goes straight to the admin as your proof of payment. Payments made on this website are saved automatically.</p>}

    {data?.unlocked && <TenantBills />}

    {data?.unlocked && data.homes.map((h: any) => <section className="card" style={box} key={h.id}>
      <h2 style={{ margin: 0 }}>{h.house || "Your house"}</h2>
      <p>Rent {ksh(h.monthly_rent)}, due on day {h.rent_due_day}. Paid this month: {ksh(h.paid_this_period)}. Status: <b>{STATUS[h.period_status]}</b></p>
      {h.period_status !== "paid" && h.period_status !== "left" && <>
        <button className="btn" onClick={e => send(e, `/tenant/homes/${h.id}/pay`, "POST", undefined, "Approve the M-Pesa prompt, then refresh this page.")}>Pay rent by M-Pesa</button>
        <form style={{ display: "grid", gap: 8 }} onSubmit={e => { const d = new FormData(e.currentTarget); send(e, `/tenant/homes/${h.id}/claims`, "POST", { amount: Number(d.get("amount")), method: d.get("method"), reference: d.get("reference") || null }, "Sent to your landlord to confirm."); }}>
          <b>Paid another way?</b>
          <input name="amount" type="number" min={1} required aria-label="Amount paid" placeholder="Amount (KSh)" />
          <select name="method" aria-label="Payment method"><option value="mpesa">M-Pesa</option><option value="cash">Cash</option><option value="bank">Bank</option><option value="other">Other</option></select>
          <input name="reference" maxLength={100} aria-label="Reference" placeholder="Reference (optional)" />
          <button className="btn secondary">Mark as paid</button>
        </form>
      </>}
      {h.claims.map((c: any) => <div className="small" key={c.id}>{c.period} · {ksh(c.amount)} · {c.status === "pending" ? "Waiting for landlord to confirm" : c.status === "confirmed" ? "Confirmed by landlord" : "Not confirmed. Contact your landlord."}</div>)}
      <h3 style={{ margin: 0 }}>Rent by month</h3>
      <RentHistory home={h} />
      <h3 style={{ margin: 0 }}>Payment history</h3>
      {h.history.map((p: any) => <div key={p.id}>{day(p.paid_at)} · {p.period} · {ksh(p.amount)}</div>)}
      {!h.history.length && <p className="muted">No payments yet.</p>}
    </section>)}

    {data?.unlocked && <>
      <form className="card" style={box} onSubmit={e => send(e, "/tenant/profile", "PATCH", { name: f.name, phone: f.phone }, "Profile saved.")}>
        <h2 style={{ margin: 0 }}>My profile</h2>
        {field("name", "Full name")}{field("phone", "Phone number", "tel")}
        <button className="btn">Save changes</button>
      </form>
    </>}
  </main>;
}
