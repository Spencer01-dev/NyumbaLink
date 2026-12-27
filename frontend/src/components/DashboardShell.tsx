"use client";
import Link from "next/link";
import { LogOut, type LucideIcon } from "lucide-react";
import { supabase } from "@/lib/supabase";

type Item = { id: string; label: string; icon: LucideIcon };

export default function DashboardShell({ role, items, active, onSelect, children }: {
  role: string; items: Item[]; active: string; onSelect: (id: string) => void; children: React.ReactNode;
}) {
  async function signOut() { await supabase?.auth.signOut(); window.location.href = "/"; }
  return <div className="dash">
    <aside className="side">
      <Link href="/" className="logo">NyumbaLink</Link>
      <span className="muted small side-label">{role}</span>
      {items.map(({ id, label, icon: Icon }) =>
        <button key={id} className={active === id ? "side-item on" : "side-item"} onClick={() => onSelect(id)}>
          <Icon size={18} />{label}
        </button>)}
      <button className="side-item" onClick={signOut}><LogOut size={18} />Sign out</button>
    </aside>
    <main className="dash-main">{children}</main>
  </div>;
}

export function Stat({ label, value, icon: Icon, color }: { label: string; value: React.ReactNode; icon: LucideIcon; color: string }) {
  return <div className="card stat">
    <div className="stat-head"><span className="stat-icon" style={{ background: color }}><Icon size={20} /></span>{label}</div>
    <strong>{value}</strong>
  </div>;
}

export function Badge({ status }: { status: string }) {
  return <span className={`badge ${status}`}>{status.replaceAll("_", " ")}</span>;
}
