"use client";
import { useActionState, useState } from "react";
import { signIn, type SignInState } from "./actions";
import { Note } from "@/components/ui";

const line = "flex flex-col gap-1 border-b-[1.5px] border-[#D5DBD6] pb-2.5 focus-within:border-[#13241A]";
const primary = "h-[54px] rounded-full bg-[#13241A] text-[15px] font-semibold text-white disabled:opacity-60";
const soft = "h-[54px] rounded-full bg-[#F1F3F0] text-[15px] font-semibold text-[#13241A] disabled:opacity-60";

export function SignInForm({ note }: { note?: string }) {
  const [state, action, pending] = useActionState<SignInState, FormData>(signIn, {});
  const [tab, setTab] = useState<"password" | "code">("password");
  const [show, setShow] = useState(false);
  const [restart, setRestart] = useState(0);
  const codeStep = tab === "code" && state.codeSentTo && restart === 0;

  return (
    <div className="flex flex-col gap-6">
      <div role="tablist" aria-label="How do you want to sign in?" className="grid grid-cols-2 rounded-full bg-[#F1F3F0] p-1">
        {([["password", "Password"], ["code", "Get a code"]] as const).map(([k, label]) => (
          <button key={k} role="tab" type="button" aria-selected={tab === k} onClick={() => { setTab(k); setRestart(0); }} className={`h-10 rounded-full text-sm font-semibold ${tab === k ? "bg-white text-[#13241A] shadow-sm" : "text-[#6B7A70]"}`}>{label}</button>
        ))}
      </div>

      {(state.error || note) && <Note tone={state.error ? "red" : "amber"}>{state.error ?? note}</Note>}

      {tab === "password" && (
        <form action={action} className="flex flex-col gap-6">
          <input type="hidden" name="mode" value="password" />
          <label className={line}><span className="text-xs text-[#6B7A70]">Work email</span><input name="email" type="email" autoComplete="email" required className="bg-transparent text-base outline-none" /></label>
          <label className={line}>
            <span className="text-xs text-[#6B7A70]">Password</span>
            <span className="flex items-center gap-2">
              <input name="password" type={show ? "text" : "password"} autoComplete="current-password" required className="min-w-0 flex-1 bg-transparent text-base outline-none" />
              <button type="button" onClick={() => setShow(!show)} aria-label={show ? "Hide password" : "Show password"} className="inline-flex h-8 w-8 items-center justify-center">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z" /></svg>
              </button>
            </span>
          </label>
          <button disabled={pending} className={primary}>{pending ? "Signing in..." : "Log in"}</button>
          <p className="text-center text-[13px] text-[#6B7A70]">First time here, or forgot your password? <button type="button" onClick={() => setTab("code")} className="font-semibold text-[#13241A] underline">Get a code</button></p>
        </form>
      )}

      {tab === "code" && !codeStep && (
        <form action={(fd) => { setRestart(0); action(fd); }} className="flex flex-col gap-6">
          <input type="hidden" name="mode" value="send_code" />
          <p className="text-sm leading-relaxed text-[#6B7A70]">We&apos;ll email you a sign-in code. After you enter it, you&apos;ll create your password.</p>
          <label className={line}><span className="text-xs text-[#6B7A70]">Work email</span><input name="email" type="email" autoComplete="email" required defaultValue={state.codeSentTo ?? ""} className="bg-transparent text-base outline-none" /></label>
          <button disabled={pending} className={primary}>{pending ? "Sending..." : "Email me a code"}</button>
          <p className="text-center text-[13px] text-[#6B7A70]">No account? Ask Kenny for an invite.</p>
        </form>
      )}

      {codeStep && (
        <form action={action} className="flex flex-col gap-6">
          <input type="hidden" name="mode" value="verify_code" />
          <input type="hidden" name="email" value={state.codeSentTo} />
          <Note tone="green" icon="mail">We sent a code to {state.codeSentTo}. It expires in an hour.</Note>
          <label className={line}>
            <span className="text-xs text-[#6B7A70]">Code from the email</span>
            <input name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={10} required autoFocus className="bg-transparent text-2xl font-bold tracking-[0.35em] outline-none" />
          </label>
          <button disabled={pending} className={primary}>{pending ? "Checking..." : "Continue"}</button>
          <button type="button" onClick={() => setRestart(1)} className={soft}>Use a different email or send a new code</button>
        </form>
      )}
    </div>
  );
}
