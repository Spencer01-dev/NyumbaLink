"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

const DASHBOARDS = {
  admin: { label: "Admin dashboard", href: "/admin/dashboard" },
  landlord: { label: "Landlord dashboard", href: "/landlord/dashboard" },
  tenant: { label: "Tenant dashboard", href: "/tenant" },
};

// One sign-in for everyone. The account's role decides where it goes;
// an admin can open all three dashboards.
export default function SignIn() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isAdmin, setIsAdmin] = useState(false);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(true);

  async function route(userId: string) {
    const { data, error } = await supabase!.from("profiles").select("role,status").eq("id", userId).single();
    if (error || !data || data.status !== "active") {
      await supabase!.auth.signOut();
      setNote("This account has no active profile. Contact the administrator.");
      return setBusy(false);
    }
    if (data.role === "admin") { setIsAdmin(true); return setBusy(false); }
    router.replace(data.role === "landlord" ? DASHBOARDS.landlord.href : DASHBOARDS.tenant.href);
  }

  useEffect(() => {
    if (!supabase) { setNote("Sign-in is not configured."); setBusy(false); return; }
    supabase.auth.getSession().then(({ data }) => data.session ? route(data.session.user.id) : setBusy(false));
  }, []);

  async function signIn(e: React.FormEvent) {
    e.preventDefault();
    if (!supabase) return;
    setBusy(true); setNote("");
    const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (error) { setNote(error.message); return setBusy(false); }
    setPassword("");
    await route(data.user.id);
  }

  async function signOut() { await supabase?.auth.signOut(); setIsAdmin(false); setNote(""); }

  return <main className="container" style={{ padding: "50px 0", maxWidth: 460 }}>
    <h1 style={{ fontSize: 34 }}>{isAdmin ? "Choose a dashboard" : "Sign in"}</h1>
    {note && <p role="status" className="muted">{note}</p>}
    {isAdmin ? <div className="card" style={{ padding: 24, display: "grid", gap: 12 }}>
      {Object.values(DASHBOARDS).map(d => <Link key={d.href} className="btn" href={d.href}>{d.label}</Link>)}
      <button type="button" className="btn secondary" onClick={signOut}>Sign out</button>
    </div> : <form className="card" style={{ padding: 24, display: "grid", gap: 14 }} onSubmit={signIn}>
      <div><label htmlFor="email">Email</label><input id="email" type="email" required autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} /></div>
      <div><label htmlFor="password">Password</label><input id="password" type="password" required autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} /></div>
      <button className="btn" disabled={busy}>{busy ? "Please wait…" : "Sign in"}</button>
    </form>}
  </main>;
}
