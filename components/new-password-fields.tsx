"use client";
import { useState } from "react";
import { PasswordStrength } from "./password-strength";

const field = "w-full rounded-2xl border-[1.5px] border-transparent bg-field px-4 text-[15px] outline-none focus:border-forest-700 focus:bg-white h-12";

export function NewPasswordFields() {
  const [pw, setPw] = useState("");
  const [again, setAgain] = useState("");
  return (
    <div className="flex flex-col gap-4">
      <label className="flex flex-col gap-2">
        <span className="text-[13px] font-bold">New password</span>
        <input name="password" type="password" autoComplete="new-password" required minLength={10} value={pw} onChange={(e) => setPw(e.target.value)} className={field} />
      </label>
      <PasswordStrength password={pw} />
      <label className="flex flex-col gap-2">
        <span className="text-[13px] font-bold">Confirm password</span>
        <input name="confirm" type="password" autoComplete="new-password" required value={again} onChange={(e) => setAgain(e.target.value)} className={field} />
      </label>
      {again && again !== pw && <p className="-mt-2 text-xs text-[#B42318]">The passwords don&apos;t match yet.</p>}
    </div>
  );
}
