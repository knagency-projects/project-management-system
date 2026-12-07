"use client";
import { useActionState } from "react";
import { saveProfile, type ProfileState } from "@/app/profile-actions";
import { AvatarUpload } from "./avatar-upload";
import { Note } from "./ui";
import { Spinner } from "./pending";

const field = "h-12 w-full rounded-2xl border-[1.5px] border-transparent bg-field px-4 text-[15px] outline-none focus:border-forest-700 focus:bg-white";

export function ProfileForm({ userId, fullName, title, avatarUrl, email, onboarding }: { userId: string; fullName: string; title: string | null; avatarUrl: string | null; email: string; onboarding?: boolean }) {
  const [state, action, pending] = useActionState<ProfileState, FormData>(saveProfile, {});
  const [first, ...rest] = fullName.split(" ");
  return (
    <form action={action} className="flex flex-col gap-6">
      {onboarding && <input type="hidden" name="onboarding" value="1" />}
      {state.error && <Note tone="red">{state.error}</Note>}
      <AvatarUpload name={fullName} initial={avatarUrl} userId={userId} required={onboarding} />
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="flex flex-col gap-2"><span className="text-[13px] font-bold">First name</span><input name="first_name" defaultValue={first} required autoComplete="given-name" className={field} /></label>
        <label className="flex flex-col gap-2"><span className="text-[13px] font-bold">Last name</span><input name="last_name" defaultValue={rest.join(" ")} autoComplete="family-name" className={field} /></label>
      </div>
      <label className="flex flex-col gap-2"><span className="text-[13px] font-bold">Your role on the team</span><input name="title" defaultValue={title ?? ""} required={onboarding} placeholder="e.g. Automation engineer" className={field} /></label>
      <label className="flex flex-col gap-2"><span className="text-[13px] font-bold">Work email</span><input value={email} readOnly disabled className={`${field} cursor-not-allowed text-faint`} /><span className="text-xs text-faint">Ask Kenny if your email needs to change.</span></label>
      <button disabled={pending} className="inline-flex h-[54px] items-center justify-center gap-2 rounded-full bg-[#13241A] text-[15px] font-semibold text-white disabled:opacity-60">
        {pending && <Spinner />}{pending ? "Saving..." : onboarding ? "Finish and go to my dashboard" : "Save profile"}
      </button>
    </form>
  );
}
