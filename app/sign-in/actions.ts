"use server";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { supabaseServer } from "@/lib/supabase/server";

export type SignInState = { error?: string; sent?: boolean };

export async function signIn(_: SignInState, fd: FormData): Promise<SignInState> {
  const email = String(fd.get("email") ?? "").trim().toLowerCase();
  const password = String(fd.get("password") ?? "");
  const mode = String(fd.get("mode") ?? "password");
  if (!email) return { error: "Enter your work email." };
  const supabase = await supabaseServer();
  if (mode === "link") {
    const h = await headers();
    const origin = h.get("origin") ?? `https://${h.get("host")}`;
    const { error } = await supabase.auth.signInWithOtp({ email, options: { emailRedirectTo: `${origin}/auth/callback` } });
    if (error) {
      if (/invited|saving new user/i.test(error.message)) return { error: "This email hasn't been invited yet. Ask Kenny to add you to the team." };
      return { error: "We couldn't send the link. Wait a minute and try again." };
    }
    return { sent: true };
  }
  if (!password) return { error: "Enter your password, or use the sign-in link instead." };
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { error: "That email and password don't match. First time here? Use the sign-in link." };
  redirect("/");
}
