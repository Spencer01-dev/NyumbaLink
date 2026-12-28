"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import { authed } from "@/lib/authed";

const DONE = ["paid", "paid_no_agreement"];
const FAILED = ["failed", "amount_mismatch"];

export default function PayRent({ propertyId, monthlyRent, deposit }: {
  propertyId: string; monthlyRent: number; deposit: number | null;
}) {
  const [purpose, setPurpose] = useState<"rent_first_month" | "rent_deposit">("rent_first_month");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [signedAs, setSignedAs] = useState("");
  const [paid, setPaid] = useState(false);
  useEffect(() => { supabase?.auth.getSession().then(({ data }) => setSignedAs(data.session?.user.email || "")); }, []);
  // Paying the first month opens a tenant account; a deposit alone does not.
  const account = purpose === "rent_first_month";

  // Creates the tenant's login, or signs in if the email already has one.
  async function signInOrUp() {
    if (!supabase) throw new Error("Sign-up is not configured.");
    if ((await supabase.auth.getSession()).data.session) return;
    const { data, error } = await supabase.auth.signUp({ email, password,
      options: { data: { full_name: name.trim(), phone: phone.trim(), requested_role: "tenant" } } });
    if (data.session) { setSignedAs(email); return; }
    const existing = await supabase.auth.signInWithPassword({ email, password });
    if (existing.data.session) { setSignedAs(email); return; }
    if (error) throw new Error(error.message);
    if (data.user?.identities?.length === 0) throw new Error("That email already has an account. Enter its password.");
    throw new Error("Check your email to confirm your account, then press Pay again.");
  }
  const api = process.env.NEXT_PUBLIC_API_URL;
  const amount = purpose === "rent_first_month" ? monthlyRent : deposit || 0;

  async function pay(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setStatus(account ? "Setting up your account…" : "Sending the M-Pesa prompt to your phone…");
    try {
      let body: any;
      if (account) {
        await signInOrUp();
        body = await authed<any>("/tenant/activate", "POST", { phone, property_id: propertyId });
      } else {
        const r = await fetch(`${api}/payments/rent`, {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ property_id: propertyId, tenant_name: name, tenant_phone: phone, purpose }),
        });
        body = await r.json();
        if (!r.ok) throw new Error(typeof body.detail === "string" ? body.detail : "Could not start the payment");
      }
      setStatus("Check your phone and enter your M-Pesa PIN to pay. We will confirm here.");
      for (let i = 0; i < 45; i++) {
        await new Promise(res => setTimeout(res, 4000));
        const s = await (await fetch(`${api}/payments/rent/${body.reference}`)).json();
        if (DONE.includes(s.status)) { setPaid(account); setStatus(account ? "Payment received. Your account is ready: sign in with your email and password." : "Payment received. Thank you! The landlord has been told."); return; }
        if (FAILED.includes(s.status)) { setStatus("The payment was not completed. Please try again."); return; }
      }
      setStatus("We have not received confirmation yet. If money left your M-Pesa, contact us with your phone number.");
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Could not start the payment");
    } finally {
      setBusy(false);
    }
  }

  return <form onSubmit={pay} className="card" style={{ padding: 20, display: "grid", gap: 12, alignContent: "start" }}>
    <h2 style={{ margin: 0, fontSize: 20 }}>Pay with M-Pesa</h2>
    {deposit ? <div className="chips">
      <button type="button" className={purpose === "rent_first_month" ? "chip on" : "chip"} onClick={() => setPurpose("rent_first_month")}>First month</button>
      <button type="button" className={purpose === "rent_deposit" ? "chip on" : "chip"} onClick={() => setPurpose("rent_deposit")}>Deposit</button>
    </div> : null}
    <p className="muted small" style={{ margin: 0 }}>You will pay KSh {Number(amount).toLocaleString("en-KE")} directly to the landlord.</p>
    {account && signedAs && <p className="small" style={{ margin: 0 }}>Signed in as {signedAs}. <button type="button" className="btn mini secondary" onClick={async () => { await supabase?.auth.signOut(); setSignedAs(""); }}>Use another account</button></p>}
    <input aria-label="Your name" placeholder="Your name" required minLength={2} value={name} onChange={e => setName(e.target.value)} />
    <input aria-label="M-Pesa phone number" placeholder="M-Pesa phone, e.g. 0712345678" required value={phone} onChange={e => setPhone(e.target.value)} />
    {account && !signedAs && <>
      <input type="email" aria-label="Email" placeholder="Email" required autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} />
      <input type="password" aria-label="Password" placeholder="Create a password (8+ characters)" required minLength={8} autoComplete="new-password" value={password} onChange={e => setPassword(e.target.value)} />
    </>}
    <button className="btn" disabled={busy || !amount}>{busy ? "Waiting for payment…" : `Pay KSh ${Number(amount).toLocaleString("en-KE")}`}</button>
    {status && <p role="status" className="muted small">{status}</p>}
    {paid && <Link className="btn secondary" href="/tenant">Open my dashboard</Link>}
  </form>;
}
