"use client";
import { useActionState, useState } from "react";
import { createPassword, type PwState } from "./actions";
import { Note } from "@/components/ui";

const line = "flex flex-col gap-1 border-b-[1.5px] border-[#D5DBD6] pb-2.5 focus-within:border-[#13241A]";

export function PasswordForm() {
  const [state, action, pending] = useActionState<PwState, FormData>(createPassword, {});
  const [show, setShow] = useState(false);
  const [pw, setPw] = useState("");
  return (
    <form action={action} className="flex flex-col gap-6">
      {state.error && <Note tone="red">{state.error}</Note>}
      <label className={line}>
        <span className="text-xs text-[#6B7A70]">New password</span>
        <span className="flex items-center gap-2">
          <input name="password" type={show ? "text" : "password"} autoComplete="new-password" required minLength={10} value={pw} onChange={(e) => setPw(e.target.value)} autoFocus className="min-w-0 flex-1 bg-transparent text-base outline-none" />
          <button type="button" onClick={() => setShow(!show)} aria-label={show ? "Hide password" : "Show password"} className="text-xs font-semibold text-[#6B7A70]">{show ? "Hide" : "Show"}</button>
        </span>
      </label>
      <label className={line}>
        <span className="text-xs text-[#6B7A70]">Type it again</span>
        <input name="confirm" type={show ? "text" : "password"} autoComplete="new-password" required className="bg-transparent text-base outline-none" />
      </label>
      <p className={`text-[13px] ${pw.length >= 10 ? "text-[#17603F]" : "text-[#6B7A70]"}`}>{pw.length >= 10 ? "✓ Long enough" : `At least 10 characters (${pw.length} so far)`}</p>
      <button disabled={pending} className="h-[54px] rounded-full bg-[#13241A] text-[15px] font-semibold text-white disabled:opacity-60">{pending ? "Saving..." : "Create password and continue"}</button>
    </form>
  );
}
