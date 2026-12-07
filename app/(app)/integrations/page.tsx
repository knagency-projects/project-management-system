import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { requireMe } from "@/lib/data";
import { supabaseServer } from "@/lib/supabase/server";
import { EMAIL_INTEGRATION, LATER_INTEGRATIONS, LIVE_INTEGRATIONS } from "@/lib/integrations";
import { EmailOutbox, EmailSwitch, type OutboxEmail } from "@/components/email-outbox";
import { IntegrationCard } from "@/components/integration-card";
import { Icon, PageHead } from "@/components/ui";
import { Stagger, StaggerItem } from "@/components/motion";
import { UnfiledRecordings, type Recording } from "@/components/recordings";

export const metadata: Metadata = { title: "Integrations" };

export default async function Integrations() {
  const me = await requireMe();
  if (me.role !== "owner") redirect("/");
  const supabase = await supabaseServer();
  // Only safe columns: secret values are never selected (they aren't in this table anyway, just their last 4 characters).
  const [{ data: statuses }, { data: fields }, { data: unfiled }, { data: active }] = await Promise.all([
    supabase.from("integrations").select("provider,status,note,tested_at,enabled"),
    supabase.from("integration_fields").select("provider,field,is_secret,value,last4,updated_at"),
    supabase.from("recordings").select("id,title,meeting_title,url,share_url,started_at,ended_at,summary,action_items,match_note,project_id").is("project_id", null).order("started_at", { ascending: false }).limit(30),
    supabase.from("projects").select("id,name,client:clients(name)").eq("lifecycle", "active").order("name"),
  ]);
  const { data: outbox } = await supabase.from("notifications").select("id,subject,body,status,created_at,sent_at,last_error,attempts,recipients,project:projects(id,name)").order("created_at", { ascending: false }).limit(30);
  const emailStatus = statuses?.find((s) => s.provider === "email") ?? { status: "needs_setup", note: null, tested_at: null, enabled: false };
  const emailFields = (fields ?? []).filter((f) => f.provider === "email");
  const emailReady = ["smtp_user", "smtp_pass"].every((k) => emailFields.some((f) => f.field === k)) && emailFields.some((f) => f.field === "from_email" && f.value);
  const waiting = (outbox ?? []).filter((e) => e.status === "queued").length;
  const projectOptions = (active ?? []).map((x) => ({ value: x.id, label: x.name, meta: (x.client as { name?: string } | null)?.name }));
  return (
    <>
      <PageHead title="Integrations" sub="Connect the tools this workspace uses. Everything else keeps working while these are being set up." />
      <div className="flex items-start gap-3 rounded-[20px] bg-forest-50 p-4 text-[13px] leading-relaxed text-forest-900">
        <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white text-forest-700"><Icon name="lock" size={16} stroke={2} /></span>
        <span><b>Your keys are safe here.</b> They&apos;re encrypted as soon as you save them, only you can change them, and nobody can view them again, including you. Only the workspace&apos;s own background jobs can use them.</span>
      </div>
      <Stagger className="grid gap-5 xl:grid-cols-2">
        {LIVE_INTEGRATIONS.map((def) => {
          const st = statuses?.find((s) => s.provider === def.provider) ?? { status: "needs_setup", note: null, tested_at: null };
          return (
            <StaggerItem key={def.provider}>
              <IntegrationCard def={def} saved={(fields ?? []).filter((f) => f.provider === def.provider)} status={st} />
            </StaggerItem>
          );
        })}
      </Stagger>
      <div className="grid gap-5 xl:grid-cols-2">
        <IntegrationCard def={EMAIL_INTEGRATION} saved={emailFields} status={emailStatus}
          extra={<EmailSwitch enabled={Boolean(emailStatus.enabled)} ready={emailReady} waiting={waiting} />} />
        <EmailOutbox emails={(outbox ?? []) as unknown as OutboxEmail[]} />
      </div>
      <UnfiledRecordings recordings={(unfiled ?? []) as Recording[]} projects={projectOptions} />
      <section className="flex flex-col gap-3">
        <h2 className="text-base font-extrabold">Coming later</h2>
        <div className="grid gap-3 sm:grid-cols-3">
          {LATER_INTEGRATIONS.map((l) => (
            <div key={l.name} className="flex items-center gap-3 rounded-[18px] border-2 border-dashed border-[#D5DCD7] px-4 py-3.5">
              <div className="flex flex-col"><span className="text-sm font-bold">{l.name}</span><span className="text-xs text-faint">{l.note}</span></div>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}
