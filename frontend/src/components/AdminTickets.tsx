"use client";
import { useEffect, useState } from "react";
import { authed, day } from "@/lib/authed";

export default function AdminTickets() {
  const [list, setList] = useState<any[]>([]);
  const [note, setNote] = useState("");
  const load = () => authed<any[]>("/tickets").then(setList).catch(e => setNote(e.message));
  useEffect(() => { load(); }, []);

  async function reply(e: React.FormEvent<HTMLFormElement>, id: string) {
    e.preventDefault();
    const text = new FormData(e.currentTarget).get("reply");
    try { await authed(`/tickets/${id}`, "PATCH", { reply: text }); setNote("Reply saved."); load(); }
    catch (err) { setNote(err instanceof Error ? err.message : "Could not save"); }
  }

  return <section>
    <h2 className="section-title">Tickets</h2>
    {note && <p role="status">{note}</p>}
    {!list.length && <p className="muted">No tickets yet.</p>}
    {list.map(t => <article className="card" key={t.id} style={{ padding: 16, marginBottom: 12 }}>
      <b>{t.subject}</b> <span className="muted small">{t.profiles?.full_name} · {t.profiles?.phone} · {day(t.created_at)} · {t.status}</span>
      <p>{t.message}</p>
      <form onSubmit={e => reply(e, t.id)} style={{ display: "grid", gap: 8 }}>
        <textarea name="reply" aria-label="Reply" required minLength={2} defaultValue={t.reply || ""} />
        <button className="btn">Save reply</button>
      </form>
    </article>)}
  </section>;
}
