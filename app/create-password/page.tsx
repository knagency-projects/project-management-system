import Link from "next/link";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getMe } from "@/lib/data";
import { Logo } from "@/components/ui";
import { PasswordForm } from "./form";

export const metadata: Metadata = { title: "Create your password" };

export default async function CreatePassword() {
  const me = await getMe();
  if (!me) redirect("/sign-in?error=not-a-member");
  const first = me.full_name.split(" ")[0];
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#E7E9E6] p-3 sm:p-8">
      <div className="flex w-full max-w-[480px] flex-col gap-7 rounded-[32px] bg-white p-7 shadow-[0_30px_80px_rgba(19,36,26,0.08)] sm:p-10">
        <Logo />
        <div className="flex flex-col gap-2">
          <h1 className="text-[30px] font-extrabold leading-tight tracking-tight">{me.password_set ? "Set a new password" : `Welcome, ${first}`}</h1>
          <p className="text-[15px] leading-relaxed text-[#6B7A70]">{me.password_set ? "Choose a new password for your account." : "Create a password. You'll use it with your email every time you log in."}</p>
        </div>
        <PasswordForm />
        {me.password_set && <Link href="/" className="text-center text-[13px] font-semibold text-[#6B7A70] underline">Keep my current password</Link>}
      </div>
    </div>
  );
}
