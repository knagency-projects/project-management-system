import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getMe } from "@/lib/data";
import { Logo } from "@/components/ui";
import { ProfileForm } from "@/components/profile-form";
import { supabaseServer } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Set up your profile" };

export default async function Welcome() {
  const me = await getMe();
  if (!me) redirect("/sign-in?error=not-a-member");
  if (!me.password_set) redirect("/create-password");
  if (me.profile_done) redirect("/");
  const supabase = await supabaseServer();
  const { data: claims } = await supabase.auth.getClaims();
  const first = me.full_name.split(" ")[0];
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#E7E9E6] p-3 sm:p-8">
      <div className="flex w-full max-w-[600px] flex-col gap-7 rounded-[32px] bg-white p-7 shadow-[0_30px_80px_rgba(19,36,26,0.08)] sm:p-10">
        <div className="flex items-center justify-between"><Logo /><span className="rounded-full bg-forest-50 px-3 py-1 text-xs font-bold text-forest-700">Step 2 of 2</span></div>
        <div className="flex gap-1.5" aria-hidden="true"><span className="h-1.5 flex-1 rounded-full bg-forest-700" /><span className="h-1.5 flex-1 rounded-full bg-forest-700" /></div>
        <div className="flex flex-col gap-2">
          <h1 className="text-[30px] font-extrabold leading-tight tracking-tight">Set up your profile, {first}</h1>
          <p className="text-[15px] leading-relaxed text-[#6B7A70]">Add a photo and your role so everyone can tell who&apos;s who on projects.</p>
        </div>
        <ProfileForm userId={String(claims?.claims?.sub ?? "")} fullName={me.full_name} title={me.title} avatarUrl={me.avatar_url} email={me.email} onboarding />
      </div>
    </div>
  );
}
