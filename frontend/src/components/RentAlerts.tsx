import { ksh } from "@/lib/authed";

const due = (day: number) => {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), day).toLocaleDateString("en-KE", { day: "numeric", month: "long" });
};

// Months from move-in (at most 12) with what was paid in each.
function months(h: any) {
  const out: { period: string; paid: number }[] = [];
  const d = new Date(); d.setDate(1);
  const start = String(h.since || "").slice(0, 7);
  for (let i = 0; i < 12; i++) {
    const period = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    if (i > 0 && (!start || period < start)) break;
    out.push({ period, paid: h.history.filter((p: any) => p.period === period).reduce((s: number, p: any) => s + Number(p.amount), 0) });
    d.setMonth(d.getMonth() - 1);
  }
  return out;
}

export function RentAlert({ home: h }: { home: any }) {
  if (!["due", "partial", "overdue"].includes(h.period_status)) return null;
  const late = new Date().getDate() > h.rent_due_day;
  return <p role="alert" className="card" style={{ padding: 16, marginTop: 16, borderLeft: `6px solid ${late ? "#c92a2a" : "#e8a100"}` }}>
    <b>{late ? "Your rent payment is overdue." : "Your rent is due."}</b> {h.house || "Your house"}: {ksh(h.monthly_rent - h.paid_this_period)} {late ? "was due" : "is due"} on {due(h.rent_due_day)}.
  </p>;
}

export function RentHistory({ home: h }: { home: any }) {
  return <div className="scroll"><table>
    <thead><tr><th>Month</th><th>Paid</th><th>Balance</th></tr></thead>
    <tbody>{months(h).map(m => <tr key={m.period}><td>{m.period}</td><td>{ksh(m.paid)}</td><td>{ksh(Math.max(0, h.monthly_rent - m.paid))}</td></tr>)}</tbody>
  </table></div>;
}
