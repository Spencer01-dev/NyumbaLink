"use client";
import { usePathname } from "next/navigation";

// Dashboards have their own sidebar, so the public header and footer are hidden there.
export default function SiteChrome({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  return path.endsWith("/dashboard") ? null : <>{children}</>;
}
