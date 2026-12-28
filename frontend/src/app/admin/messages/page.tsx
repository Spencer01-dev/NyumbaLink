"use client";
import { useEffect, useState } from "react";
import { authed, day, ksh } from "@/lib/authed";

export default function Messages() {
  const [rows, setRows] = useState<any[]>([]);
  const [q, setQ] = useState("");
  const [note, setNote] = useState("");
  const load = () => authed<any[]>("/admin/messages").then(setRows).catch(e => setNote(e.message));
  useEffect(() => { load(); }, []);
  async function decide(id: string, d: string) {
    try { await authed(`/admin/messages/${id}/${d}`, "POST"); await load(); }
    catch (e) { setNote(e instanceof Error ? e.message : "Could not save"); }
  }
  const shown = rows.filter(r => `${r.code} ${r.sender} ${r.landlord} ${r.phone}`.toLowerCase().includes(q.toLowerCase()));

  return <main className="container" style={{ padding: "30px 0" }}>
    <h1>Payment messages</h1>
    <p className="muted">Check codes sent by tenants against your M-Pesa or the landlord&apos;s statement before marking them verified.</p>
    <input aria-label="Search messages" placeholder="Search code, tenant, landlord or phone" value={q} onChange={e => setQ(e.target.value)} />
    {note && <p role="status">{note}</p>}
    {shown.map(r => <div key={r.id} className="card" style={{ padding: 16, marginTop: 12 }}>
      <b>{r.code || "No code"}</b> · {ksh(r.amount)} · {r.purpose.replace(/_/g, " ")} · {day(r.created_at)}
      <div className="small">{r.sender || "Unknown"} ({r.phone}) · Landlord: {r.landlord || "none"} · {r.source === "website" ? "Website payment" : "Sent by tenant"}</div>
      <p style={{ margin: "8px 0", whiteSpace: "pre-wrap" }}>{r.message}</p>
      {r.landlord_answer && <div className="small">Landlord&apos;s answer: <b>{r.landlord_answer}</b></div>}
      {r.source === "manual" && (r.status === "new" ? <>
        <button className="btn mini" onClick={() => decide(r.id, "verified")}>Verified</button>{" "}
        <button className="btn mini secondary" onClick={() => decide(r.id, "rejected")}>Rejected</button>
      </> : <div className="small">Admin: <b>{r.status}</b></div>)}
    </div>)}
    {!shown.length && <p className="muted">No messages.</p>}
  </main>;
}
