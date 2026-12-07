"use server";
import { redirect } from "next/navigation";
import { supabaseServer } from "@/lib/supabase/server";

export type SignInState = { error?: string; codeSentTo?: string };

const notInvited = (m: string) => /invited|saving new user|signups not allowed/i.test(m);

export async function signIn(_: SignInState, fd: FormData): Promise<SignInState> {
  const email = String(fd.get("email") ?? "").trim().toLowerCase();
  const mode = String(fd.get("mode") ?? "password");
  if (!email) return { error: "Enter your work email." };
  const supabase = await supabaseServer();

  if (mode === "send_code") {
    const { error } = await supabase.auth.signInWithOtp({ email, options: { shouldCreateUser: true } });
    if (error) {
      if (notInvited(error.message)) return { error: "This email hasn't been invited yet. Ask Kenny to add you to the team." };
      if (/rate|seconds/i.test(error.message)) return { error: "A code was sent a moment ago. Wait a minute, then try again." };
      return { error: "We couldn't send the code. Wait a minute and try again." };
    }
    return { codeSentTo: email };
  }

  if (mode === "verify_code") {
    const token = String(fd.get("code") ?? "").replace(/\D/g, "");
    if (token.length < 6) return { codeSentTo: email, error: "Enter the code from the email." };
    const { error } = await supabase.auth.verifyOtp({ email, token, type: "email" });
    if (error) return { codeSentTo: email, error: "That code is wrong or has expired. Check the latest email, or send a new code." };
    redirect("/create-password");
  }

  const password = String(fd.get("password") ?? "");
  if (!password) return { error: "Enter your password." };
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { error: "That email and password don't match. First time here, or forgot it? Use “Get a code”." };
  redirect("/");
}
