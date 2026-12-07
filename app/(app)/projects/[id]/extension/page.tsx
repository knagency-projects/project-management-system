import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { requireMe } from "@/lib/data";
import { supabaseServer } from "@/lib/supabase/server";
import { niceDate } from "@/lib/dates";
import { requestExtensionAction } from "../../../actions";
import { Btn, Card, Field, Note, PageHead, TextLink } from "@/components/ui";
import { Flash } from "@/lib/flash";
import { DraftForm } from "@/components/draft";

export const metadata: Metadata = { title: "Request a new date" };

export default async function Extension({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ err?: string }> }) {
  const { id } = await params;
  const sp = await searchParams;
  await requireMe();
  const supabase = await supabaseServer();
  const { data: p } = await supabase.from("projects").select("id,name,final_date,final_date_agreed").eq("id", id).maybeSingle();
  if (!p) notFound();
  return (
    <>
      <PageHead crumb={<TextLink href={`/projects/${id}`}>{p.name}</TextLink>} title="Request a new date" sub={`Current final date: ${niceDate(p.final_date)}${p.final_date_agreed ? " (agreed)" : " (estimate)"}.`} />
      <Flash err={sp.err} />
      <div className="grid gap-5 lg:grid-cols-[1.3fr_1fr]">
        <Card>
          <DraftForm draftKey={`extension-${id}`} action={requestExtensionAction} className="flex flex-col gap-4">
            <input type="hidden" name="project_id" value={id} />
            <Field label="New final date" name="proposed_date" type="date" required />
            <Field label="Why do we need it?" name="reason" textarea rows={3} required placeholder="e.g. Client sent API access 4 days late" />
            <Field label="Client's written agreement, if you have it" name="evidence" textarea rows={3} placeholder="Paste the email text or a link" />
            <div className="flex gap-2.5"><Btn type="submit" icon="check">Save request</Btn><Btn href={`/projects/${id}`} kind="secondary">Cancel</Btn></div>
          </DraftForm>
        </Card>
        <div className="flex flex-col gap-3">
          <Note tone="blue">The final date only changes once the client agrees in writing and Kenny marks it agreed.</Note>
          <Note tone="gray" icon="clock">Until then, the project keeps its current date and may show as overdue.</Note>
        </div>
      </div>
    </>
  );
}
