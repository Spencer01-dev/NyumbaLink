"use client";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { authed, ksh, day } from "@/lib/authed";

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
    const { data, error } = signUp
      ? await supabase.auth.signUp({ email: f.email, password: f.password, options: { data: { full_name: f.name.trim(), phone: f.phone.trim(), requested_role: "tenant" } } })
      : await supabase.auth.signInWithPassword({ email: f.email, password: f.password });
    if (error) return setNote(error.message);
    if (!data.session) { setSignUp(false); return setNote("Check your email to confirm your account, then sign in."); }
    setSignedIn(true); load();
  }

  async function send(e: React.FormEvent, path: string, method: string, body: unknown, done: string) {
    e.preventDefault(); setNote("");
    try { await authed(path, method, body); await load(); setNote(done); }
    catch (err) { setNote(err instanceof Error ? err.message : "That did not work"); }
  }

  async function signOut() { await supabase?.auth.signOut(); setSignedIn(false); setData(null); setNote(""); }

  const field = (k: keyof typeof f, label: string, type = "text") =>
    <div><label htmlFor={k}>{label}</label><input id={k} type={type} required value={f[k]} onChange={set(k)} /></div>;
  const box = { padding: 20, display: "grid", gap: 12, marginTop: 16 } as const;

  return <main className="container" style={{ padding: "40px 0", maxWidth: 720 }}>
    <h1>Tenant {signedIn ? "dashboard" : signUp ? "registration" : "sign in"}</h1>
    {note && <p role="status" className="muted">{note}</p>}

    {signedIn === false && <form className="card" style={box} onSubmit={authenticate}>
      {signUp && <>{field("name", "Full name")}{field("phone", "Phone number", "tel")}</>}
      {field("email", "Email", "email")}{field("password", "Password", "password")}
      <button className="btn">{signUp ? "Create account" : "Sign in"}</button>
      <button type="button" className="btn secondary" onClick={() => setSignUp(!signUp)}>{signUp ? "I already have an account" : "Create a tenant account"}</button>
    </form>}

    {signedIn && <button className="btn secondary" onClick={signOut}>Sign out</button>}

    {data && data.homes.map((h: any) => <section className="card" style={box} key={h.id}>
      <h2 style={{ margin: 0 }}>{h.house || "Your house"}</h2>
      <p>Rent {ksh(h.monthly_rent)}, due on day {h.rent_due_day}. Paid this month: {ksh(h.paid_this_period)}. Status: <b>{STATUS[h.period_status]}</b></p>
      <h3 style={{ margin: 0 }}>Payment history</h3>
      {h.history.map((p: any) => <div key={p.id}>{day(p.paid_at)} · {p.period} · {ksh(p.amount)}</div>)}
      {!h.history.length && <p className="muted">No payments yet.</p>}
    </section>)}

    {data && <>
      <form className="card" style={box} onSubmit={e => send(e, "/tenant/join", "POST", { code: f.code }, "Your house has been added.")}>
        {field("code", data.homes.length ? "Add another house: code from your landlord" : "Enter the code from your landlord")}
        <button className="btn">Link my house</button>
      </form>
      <form className="card" style={box} onSubmit={e => send(e, "/tenant/profile", "PATCH", { name: f.name, phone: f.phone }, "Profile saved.")}>
        <h2 style={{ margin: 0 }}>My profile</h2>
        {field("name", "Full name")}{field("phone", "Phone number", "tel")}
        <button className="btn">Save changes</button>
      </form>
    </>}
  </main>;
}
