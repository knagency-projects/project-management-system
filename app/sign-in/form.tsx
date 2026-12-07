"use client";
import { useActionState, useState } from "react";
import { signIn, type SignInState } from "./actions";
import { Note } from "@/components/ui";

export function SignInForm({ note }: { note?: string }) {
  const [state, action, pending] = useActionState<SignInState, FormData>(signIn, {});
  const [show, setShow] = useState(false);
  if (state.sent) {
    return (
      <div className="flex flex-col gap-4 text-center">
        <Note tone="green" icon="mail">Check your inbox. We sent you a sign-in link. It works once and expires in an hour.</Note>
        <p className="text-sm text-[#6B7A70]">Nothing after a few minutes? Check spam, or go back and try again.</p>
      </div>
    );
  }
  return (
    <form action={action} className="flex flex-col gap-6">
      {(state.error || note) && <Note tone={state.error ? "red" : "amber"}>{state.error ?? note}</Note>}
      <label className="flex flex-col gap-1 border-b-[1.5px] border-[#D5DBD6] pb-2.5 focus-within:border-[#13241A]">
        <span className="text-xs text-[#6B7A70]">Work email</span>
        <input name="email" type="email" autoComplete="email" required className="bg-transparent text-base outline-none" />
      </label>
      <label className="flex flex-col gap-1 border-b-[1.5px] border-[#D5DBD6] pb-2.5 focus-within:border-[#13241A]">
        <span className="text-xs text-[#6B7A70]">Password</span>
        <span className="flex items-center gap-2">
          <input name="password" type={show ? "text" : "password"} autoComplete="current-password" className="min-w-0 flex-1 bg-transparent text-base outline-none" />
          <button type="button" onClick={() => setShow(!show)} aria-label={show ? "Hide password" : "Show password"} className="inline-flex h-8 w-8 items-center justify-center">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z" /></svg>
          </button>
        </span>
      </label>
      <div className="flex flex-col gap-3.5">
        <button name="mode" value="password" disabled={pending} className="h-[54px] rounded-full bg-[#13241A] text-[15px] font-semibold text-white disabled:opacity-60">{pending ? "Signing in..." : "Log in"}</button>
        <button name="mode" value="link" disabled={pending} className="inline-flex h-[54px] items-center justify-center gap-2.5 rounded-full bg-[#F1F3F0] text-[15px] font-semibold text-[#13241A] disabled:opacity-60">Email me a sign-in link</button>
      </div>
      <p className="text-center text-[13px] text-[#6B7A70]">First time here? Use the sign-in link, then set a password in Settings. No account? Ask Kenny for an invite.</p>
    </form>
  );
}
