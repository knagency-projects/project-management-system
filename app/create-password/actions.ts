"use server";
import { redirect } from "next/navigation";
import { supabaseServer } from "@/lib/supabase/server";

export type PwState = { error?: string };

export async function createPassword(_: PwState, fd: FormData): Promise<PwState> {
  const pw = String(fd.get("password") ?? "");
  const again = String(fd.get("confirm") ?? "");
  if (pw.length < 10) return { error: "Use at least 10 characters." };
  if (pw !== again) return { error: "The two passwords don't match." };
  const supabase = await supabaseServer();
  const { error } = await supabase.auth.updateUser({ password: pw });
  if (error) return { error: /same|different/i.test(error.message) ? "That's your current password. Choose a new one, or skip." : "We couldn't save your password. Try again." };
  await supabase.rpc("mark_password_set");
  // First-timers go on to set up their profile; the layout sends them to /welcome until it's done.
  redirect("/?ok=" + encodeURIComponent("Password created. Use your email and password to log in from now on."));
}
