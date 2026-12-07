import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getMembers, requireMe } from "@/lib/data";
import { supabaseServer } from "@/lib/supabase/server";
import { createProjectAction } from "../../actions";
import { Btn, Card, Field, Info, Note, PageHead, Select, TextLink } from "@/components/ui";
import { Flash } from "@/lib/flash";
import { todayWAT } from "@/lib/dates";

export const metadata: Metadata = { title: "New project" };

export default async function NewProject({ searchParams }: { searchParams: Promise<{ err?: string; client?: string }> }) {
  const sp = await searchParams;
  const me = await requireMe();
  if (me.role !== "owner") redirect("/projects?err=" + encodeURIComponent("Only Kenny can open a project."));
  const supabase = await supabaseServer();
  const [{ data: clients }, members] = await Promise.all([supabase.from("clients").select("id,name").order("name"), getMembers()]);
  const people = members.filter((m) => m.status !== "deactivated");
  return (
    <>
      <PageHead crumb={<TextLink href="/projects">Projects</TextLink>} title="New project" sub="Open a project once the deposit is confirmed. The delivery clock starts from the deposit date." />
      <Flash err={sp.err} />
      <form action={createProjectAction} className="grid gap-5 lg:grid-cols-[1.4fr_1fr]">
        <div className="flex flex-col gap-5">
          <Card title="1. Client and project">
            <div className="grid gap-4 sm:grid-cols-2">
              <Select label="Client" name="client_id" defaultValue={sp.client ?? ""} options={[{ value: "", label: "Choose a client" }, ...(clients ?? []).map((c) => ({ value: c.id, label: c.name }))]} />
              <Field label="Or add a new client" name="new_client" placeholder="Business name" />
            </div>
            <Field label="Project name" name="name" required placeholder="e.g. Sales follow-up agent" />
            <Select label="Type" name="kind" defaultValue="agent" options={[{ value: "agent", label: "AI agent build" }, { value: "other", label: "Other" }]} />
            <Field label="Scope in one or two lines" name="scope" textarea rows={3} placeholder="What we are building and what is out of scope" />
            <Field label="Deliverables (one per line)" name="deliverables" textarea rows={4} placeholder={"Lead qualifier agent\nCRM sync\nWeekly report"} hint="You can add more later." />
          </Card>
          <Card title="2. People">
            <Select label="Project lead" name="lead_id" options={[{ value: "", label: "Choose later" }, ...people.map((m) => ({ value: m.id, label: m.full_name }))]} />
            <fieldset className="flex flex-col gap-2">
              <legend className="mb-2 text-[13px] font-bold">Also working on it</legend>
              <div className="flex flex-wrap gap-2">
                {people.map((m) => (
                  <label key={m.id} className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-field px-3.5 py-2 text-sm has-[:checked]:bg-forest-50 has-[:checked]:text-forest-700">
                    <input type="checkbox" name="collaborators" value={m.id} className="accent-forest-700" />{m.full_name}
                  </label>
                ))}
              </div>
            </fieldset>
          </Card>
        </div>
        <div className="flex flex-col gap-5">
          <Card title={<span className="inline-flex items-center gap-2">3. Deposit and dates <Info text="Day zero is the day the deposit is confirmed. Working days are Monday to Friday." /></span>}>
            <Field label="Deposit confirmed on" name="deposit_date" type="date" required defaultValue={todayWAT()} />
            <div className="flex flex-col gap-2">
              <span className="text-[13px] font-bold">Timeline</span>
              <label className="flex items-start gap-3 rounded-2xl bg-field p-3.5 has-[:checked]:bg-forest-50"><input type="radio" name="timeline_mode" value="standard" defaultChecked className="mt-1 accent-forest-700" /><span className="flex flex-col"><span className="text-sm font-bold">Standard</span><span className="text-[13px] text-slate">Aim for working day 14, final by day 21.</span></span></label>
              <label className="flex items-start gap-3 rounded-2xl bg-field p-3.5 has-[:checked]:bg-forest-50"><input type="radio" name="timeline_mode" value="custom" className="mt-1 accent-forest-700" /><span className="flex flex-col"><span className="text-sm font-bold">Custom dates</span><span className="text-[13px] text-slate">Set the dates below.</span></span></label>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
              <Field label="Preferred finish" name="preferred_date" type="date" />
              <Field label="Final date" name="final_date" type="date" />
            </div>
            <label className="flex items-center gap-2.5 text-sm"><input type="checkbox" name="agreed" className="accent-forest-700" />The client has agreed these dates in writing</label>
          </Card>
          <Card title={<span className="inline-flex items-center gap-2">4. Money <Info text="Only you can see this. The team never sees prices or payments." /></span>}>
            <Field label="Contract value (₦)" name="contract_value" placeholder="0" />
            <Field label="Deposit received (₦)" name="deposit_amount" placeholder="0" />
            <Note tone="gray" icon="lock">Only you can see these numbers.</Note>
          </Card>
          <Btn type="submit" icon="check" className="h-12">Open project and start the clock</Btn>
        </div>
      </form>
    </>
  );
}
