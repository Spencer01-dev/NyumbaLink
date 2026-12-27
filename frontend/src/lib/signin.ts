import { supabase } from "@/lib/supabase";

// Signs in with an email address or a phone number, plus the password.
export async function signInWith(login: string, password: string): Promise<{ userId?: string; error?: string }> {
  if (!supabase) return { error: "Sign-in is not configured." };
  const id = login.trim();
  if (id.includes("@")) {
    const { data, error } = await supabase.auth.signInWithPassword({ email: id, password });
    return error ? { error: error.message } : { userId: data.user.id };
  }
  try {
    const r = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/auth/phone-login`, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ phone: id, password }),
    });
    const body = await r.json().catch(() => ({}));
    if (!r.ok) return { error: typeof body.detail === "string" ? body.detail : "Could not sign in" };
    const { data, error } = await supabase.auth.setSession(body);
    return error || !data.user ? { error: error?.message || "Could not sign in" } : { userId: data.user.id };
  } catch { return { error: "Could not reach the server. Try again." }; }
}
