"use client";
import { useEffect, useState } from "react";
import { notFound } from "next/navigation";
import Link from "next/link";
import { authed } from "@/lib/authed";

// Only an active admin sees anything under /admin. The backend checks the role.
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<"checking" | "allowed" | "denied">("checking");
  useEffect(() => {
    authed("/admin/dashboard").then(() => setState("allowed"), () => setState("denied"));
  }, []);
  if (state === "denied") notFound();
  return state === "allowed" ? <>
    <nav style={{ display: "flex", gap: 10, padding: 10, flexWrap: "wrap" }}>
      <Link className="btn secondary" href="/admin/dashboard">Admin dashboard</Link>
      <Link className="btn secondary" href="/admin/messages">Payment messages</Link>
    </nav>
    {children}
  </> : null;
}
