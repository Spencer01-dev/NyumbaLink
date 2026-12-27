"use client";
import { useEffect, useState } from "react";
import { notFound } from "next/navigation";
import { authed } from "@/lib/authed";

// Only an active admin sees anything under /admin. The backend checks the role.
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<"checking" | "allowed" | "denied">("checking");
  useEffect(() => {
    authed("/admin/dashboard").then(() => setState("allowed"), () => setState("denied"));
  }, []);
  if (state === "denied") notFound();
  return state === "allowed" ? <>{children}</> : null;
}
