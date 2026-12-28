"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { signInWith } from "@/lib/signin";
import PasswordInput from "@/components/PasswordInput";

const DASHBOARDS = {
  landlord: { label: "Landlord dashboard", href: "/landlord/dashboard" },
  tenant: { label: "Tenant dashboard", href: "/tenant" },
};

// One sign-in for everyone. The account's role decides where it goes;
// an admin account chooses between the landlord and tenant dashboards.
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
    const { userId, error } = await signInWith(email, password);
    if (!userId) { setNote(error || "Could not sign in"); return setBusy(false); }
    setPassword("");
    await route(userId);
  }

  async function signOut() { await supabase?.auth.signOut(); setIsAdmin(false); setNote(""); }

  return <main className="container" style={{ padding: "50px 0", maxWidth: 460 }}>
    <h1 style={{ fontSize: 34 }}>{isAdmin ? "Choose a dashboard" : "Sign in"}</h1>
    {note && <p role="status" className="muted">{note}</p>}
    {isAdmin ? <div className="card" style={{ padding: 24, display: "grid", gap: 12 }}>
      {Object.values(DASHBOARDS).map(d => <Link key={d.href} className="btn" href={d.href}>{d.label}</Link>)}
      <button type="button" className="btn secondary" onClick={signOut}>Sign out</button>
    </div> : <form className="card" style={{ padding: 24, display: "grid", gap: 14 }} onSubmit={signIn}>
      <div><label htmlFor="email">Email or phone number</label><input id="email" type="text" required autoComplete="username" value={email} onChange={e => setEmail(e.target.value)} /></div>
      <div><label htmlFor="password">Password</label><PasswordInput id="password" required autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} /></div>
      <button className="btn" disabled={busy}>{busy ? "Please wait…" : "Sign in"}</button>
      <Link href="/reset-password" className="muted small">Forgot password?</Link>
    </form>}
  </main>;
}
