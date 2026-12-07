import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getMembers, requireMe } from "@/lib/data";
import { supabaseServer } from "@/lib/supabase/server";
import { todayWAT } from "@/lib/dates";
import { bookCallAction } from "../../../actions";
import { Btn, Card, Field, Note, PageHead, Select, TextLink } from "@/components/ui";
import { Flash } from "@/lib/flash";
import { DraftForm } from "@/components/draft";

export const metadata: Metadata = { title: "Book a call" };

export default async function Call({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ err?: string }> }) {
  const { id } = await params;
  const sp = await searchParams;
  const me = await requireMe();
  const supabase = await supabaseServer();
  const [{ data: p }, members] = await Promise.all([supabase.from("projects").select("id,name").eq("id", id).maybeSingle(), getMembers()]);
  if (!p) notFound();
  return (
    <>
      <PageHead crumb={<TextLink href={`/projects/${id}`}>{p.name}</TextLink>} title="Book a call" sub="Times are in Lagos time (WAT)." />
      <Flash err={sp.err} />
      <div className="grid gap-5 lg:grid-cols-[1.3fr_1fr]">
        <Card>
          <DraftForm draftKey={`call-${id}`} action={bookCallAction} className="flex flex-col gap-4">
            <input type="hidden" name="project_id" value={id} />
            <Select label="What is it for?" name="purpose" options={["Discovery", "Demo", "Final demo", "Training", "Check-in"].map((x) => ({ value: x, label: x }))} />
            <div className="grid gap-4 sm:grid-cols-3">
              <Field label="Day" name="date" type="date" required defaultValue={todayWAT()} />
              <Field label="Time" name="time" type="time" required defaultValue="14:00" />
              <Select label="Length" name="duration" defaultValue="45" options={[{ value: "30", label: "30 min" }, { value: "45", label: "45 min" }, { value: "60", label: "1 hour" }]} />
            </div>
            <Select label="Host" name="host_id" defaultValue={me.id} options={members.filter((m) => m.status === "active").map((m) => ({ value: m.id, label: m.full_name }))} />
            <label className="flex items-center gap-2.5 text-sm"><input type="checkbox" name="invite_owner" className="accent-forest-700" />Kenny joins this call</label>
            <div className="flex gap-2.5"><Btn type="submit" icon="check">Save call</Btn><Btn href={`/projects/${id}`} kind="secondary">Cancel</Btn></div>
          </DraftForm>
        </Card>
        <div className="flex flex-col gap-3">
          <Note tone="amber">Kenny keeps 07:00 to 12:00 for focus work. Calls with him go after 12:00.</Note>
          <Note tone="gray" icon="video">Zoom isn&apos;t connected yet. Once it is, the meeting link is created for you.</Note>
        </div>
      </div>
    </>
  );
}
