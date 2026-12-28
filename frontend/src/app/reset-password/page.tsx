"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import PasswordInput from "@/components/PasswordInput";
import { supabase } from "@/lib/supabase";

// Step 1: ask for a reset link by email. Step 2: the link opens this page signed in, to set a new password.
export default function ResetPassword() {
  const [account, setAccount] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [again, setAgain] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (!supabase) return;
    if (window.location.hash.includes("error")) setNote("That link has expired or was already used. Ask for a new one.");
    const { data } = supabase.auth.onAuthStateChange((_event, session) => setAccount(session?.user.email || ""));
    return () => data.subscription.unsubscribe();
  }, []);

  async function sendLink(e: React.FormEvent) {
    e.preventDefault();
    if (!supabase) return setNote("Password reset is not configured.");
    setBusy(true);
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: `${window.location.origin}/reset-password` });
    setBusy(false);
    setNote(error ? error.message : "If that email has an account, a reset link has been sent. Check your inbox and spam folder.");
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!supabase) return;
    if (password !== again) return setNote("The two passwords do not match.");
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) return setNote(error.message);
    await supabase.auth.signOut();
    setDone(true); setNote("Password changed. Sign in with your new password.");
  }

  const box = { padding: 24, display: "grid", gap: 14 } as const;
  return <main className="container" style={{ padding: "50px 0", maxWidth: 460 }}>
    <h1 style={{ fontSize: 34 }}>Reset password</h1>
    {note && <p role="status" className="muted">{note}</p>}
    {done ? <Link className="btn" href="/signin">Sign in</Link>
    : account ? <form className="card" style={box} onSubmit={save}>
      <p className="muted" style={{ margin: 0 }}>New password for {account}</p>
      <div><label htmlFor="new">New password</label><PasswordInput id="new" required minLength={8} autoComplete="new-password" value={password} onChange={e => setPassword(e.target.value)} /></div>
      <div><label htmlFor="again">Type it again</label><PasswordInput id="again" required minLength={8} autoComplete="new-password" value={again} onChange={e => setAgain(e.target.value)} /></div>
      <button className="btn" disabled={busy}>{busy ? "Please wait…" : "Save new password"}</button>
    </form>
    : <form className="card" style={box} onSubmit={sendLink}>
      <div><label htmlFor="email">Your account email</label><input id="email" type="email" required autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} /></div>
      <button className="btn" disabled={busy}>{busy ? "Please wait…" : "Email me a reset link"}</button>
    </form>}
  </main>;
}
