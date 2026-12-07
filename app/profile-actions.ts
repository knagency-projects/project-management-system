"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { supabaseServer } from "@/lib/supabase/server";

export type ProfileState = { error?: string };

export async function saveProfile(_: ProfileState, fd: FormData): Promise<ProfileState> {
  const first = String(fd.get("first_name") ?? "").trim();
  const last = String(fd.get("last_name") ?? "").trim();
  const title = String(fd.get("title") ?? "").trim();
  const avatar = String(fd.get("avatar_url") ?? "").trim() || null;
  const onboarding = fd.get("onboarding") === "1";
  if (!first) return { error: "Add your first name." };
  if (onboarding && !avatar) return { error: "Add a profile photo so the team can recognise you." };
  if (onboarding && !title) return { error: "Add your role on the team." };
  const supabase = await supabaseServer();
  const { error } = await supabase.rpc("update_my_profile", { p_full_name: `${first} ${last}`.trim(), p_title: title, p_avatar_url: avatar });
  if (error) return { error: error.message.replace(/^.*?exception:?\s*/i, "") || "We couldn't save your profile. Try again." };
  revalidatePath("/", "layout");
  redirect(onboarding ? `/?ok=${encodeURIComponent("You're all set. Welcome to the team.")}` : `/profile?ok=${encodeURIComponent("Profile saved")}`);
}
