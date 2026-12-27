"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { authed, day } from "@/lib/authed";

export default function Tickets() {
  const [list, setList] = useState<any[]>([]);
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [note, setNote] = useState("");
  const explain = (e: unknown) => setNote(e instanceof Error && e.message !== "SIGNED_OUT" ? e.message : "Please sign in on the Tenants page first.");
  const load = () => authed<any[]>("/tickets/mine").then(setList).catch(explain);
  useEffect(() => { load(); }, []);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    try { await authed("/tickets", "POST", { subject, message }); setSubject(""); setMessage(""); setNote("Sent to the admin."); load(); }
    catch (err) { explain(err); }
  }

  return <main className="container" style={{ padding: "40px 0", maxWidth: 720 }}>
    <Link href="/tenant" className="muted small">Back to dashboard</Link>
    <h1>Tickets</h1>
    {note && <p role="status">{note}</p>}
    <form className="card" onSubmit={send} style={{ padding: 20, display: "grid", gap: 12 }}>
      <label htmlFor="s">Subject</label><input id="s" required minLength={3} maxLength={150} value={subject} onChange={e => setSubject(e.target.value)} />
      <label htmlFor="m">Message</label><textarea id="m" required minLength={5} maxLength={2000} rows={5} placeholder="Amount, date paid, how you paid and the M-Pesa code" value={message} onChange={e => setMessage(e.target.value)} />
      <button className="btn">Send ticket</button>
    </form>
    {list.map(t => <article className="card" key={t.id} style={{ padding: 16, marginTop: 12 }}>
      <b>{t.subject}</b> <span className="muted small">{day(t.created_at)} · {t.status}</span>
      <p>{t.message}</p>{t.reply && <p><b>Admin:</b> {t.reply}</p>}
    </article>)}
  </main>;
}
