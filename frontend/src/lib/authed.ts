import { supabase } from "@/lib/supabase";

export async function authed<T>(path: string, method = "GET"): Promise<T> {
  const { data } = (await supabase?.auth.getSession()) || { data: { session: null } };
  if (!data.session) throw new Error("SIGNED_OUT");
  const r = await fetch(`${process.env.NEXT_PUBLIC_API_URL}${path}`, {
    method, cache: "no-store", headers: { Authorization: `Bearer ${data.session.access_token}` },
  });
  const body = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(typeof body.detail === "string" ? body.detail : `Request failed (${r.status})`);
  return body;
}

export const ksh = (n: number | string) => `KSh ${Number(n).toLocaleString("en-KE")}`;
export const day = (d: string) => new Date(d).toLocaleDateString("en-KE", { day: "2-digit", month: "short", year: "numeric" });
