import type { Metadata } from "next";
import { SignInForm } from "./form";
import { Logo } from "@/components/ui";

export const metadata: Metadata = { title: "Sign in" };

export default async function SignInPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  const note =
    error === "not-a-member" ? "Your account isn't active in this workspace. Ask Kenny to check your invite." :
    error === "link" ? "That sign-in link has expired or was already used. Send a new one." : undefined;
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#E7E9E6] p-3 sm:p-8">
      <div className="flex w-full max-w-[1120px] flex-wrap gap-7 rounded-[32px] bg-white p-3 shadow-[0_30px_80px_rgba(19,36,26,0.08)] sm:rounded-[44px] sm:p-7">
        <div aria-hidden="true" className="relative h-[220px] min-w-0 flex-[1_1_460px] overflow-hidden rounded-[24px] bg-[#E4E8E3] sm:h-auto sm:min-h-[620px] sm:rounded-[32px]">
          <div className="absolute -left-16 -top-14 h-[330px] w-[330px] animate-[float2_9s_ease-in-out_infinite] rounded-full" style={{ background: "repeating-linear-gradient(115deg,#C6F36B 0 26px,#F4F1E6 26px 52px)", boxShadow: "inset -30px -40px 60px rgba(19,36,26,0.28)" }} />
          <div className="absolute -right-14 top-16 h-[260px] w-[260px] animate-[float2_11s_ease-in-out_infinite] rounded-full" style={{ background: "radial-gradient(circle at 32% 28%,#7FD3A0 0%,#2E8A5C 45%,#0E3A27 100%)" }} />
          <div className="absolute bottom-14 left-10 h-[90px] w-[150px] animate-[float3_10s_ease-in-out_infinite] rounded-full" style={{ background: "linear-gradient(160deg,#E3FFA0,#C6F36B 45%,#8FBF35)" }} />
          <div className="absolute -bottom-10 right-16 h-[170px] w-[170px] rounded-full border-[34px] border-forest-500" />
          <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 animate-[float1_8s_ease-in-out_infinite]"><Logo size={150} light /></div>
        </div>
        <div className="flex min-w-0 flex-[1_1_380px] items-center justify-center px-3 py-6 sm:px-5">
          <div className="flex w-full max-w-[360px] flex-col gap-8">
            <div className="flex flex-col items-center gap-6 text-center">
              <div className="flex items-center gap-2"><Logo size={24} /><span className="text-[17px] font-semibold">KN Agency</span></div>
              <div className="flex flex-col gap-2"><h1 className="text-[36px] font-bold leading-tight tracking-tight sm:text-[40px]">Welcome back!</h1><p className="text-sm text-[#6B7A70]">Enter your details below</p></div>
            </div>
            <SignInForm note={note} />
          </div>
        </div>
      </div>
      <style>{`@keyframes float1{0%,100%{transform:translate(-50%,-50%)}50%{transform:translate(calc(-50% + 6px),calc(-50% - 14px))}}@keyframes float2{0%,100%{transform:none}50%{transform:translate(-8px,10px) rotate(8deg)}}@keyframes float3{0%,100%{transform:rotate(-12deg)}50%{transform:translateY(-18px) rotate(-4deg)}}@media (prefers-reduced-motion: reduce){*{animation:none!important}}`}</style>
    </div>
  );
}
