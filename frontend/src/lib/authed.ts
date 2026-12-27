import { supabase } from "@/lib/supabase";

export async function accessToken(): Promise<string> {
  const { data } = (await supabase?.auth.getSession()) || { data: { session: null } };
  return data.session?.access_token || "";
}

export async function authed<T>(path: string, method = "GET", body?: unknown): Promise<T> {
  const token = await accessToken();
  if (!token) throw new Error("SIGNED_OUT");
  const r = await fetch(`${process.env.NEXT_PUBLIC_API_URL}${path}`, {
    method, cache: "no-store",
    headers: { Authorization: `Bearer ${token}`, ...(body ? { "Content-Type": "application/json" } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(typeof json.detail === "string" ? json.detail : `Request failed (${r.status})`);
  return json;
}

export const ksh = (n: number | string) => `KSh ${Number(n).toLocaleString("en-KE")}`;
export const day = (d: string) => new Date(d).toLocaleDateString("en-KE", { day: "2-digit", month: "short", year: "numeric" });
