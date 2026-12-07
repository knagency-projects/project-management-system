import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { requireMe } from "@/lib/data";
import { supabaseServer } from "@/lib/supabase/server";
import { STAGES } from "@/lib/constants";
import type { ChecklistItem } from "@/lib/types";
import { moveStageAction } from "../../../actions";
import { Btn, Card, Field, Note, PageHead, TextLink } from "@/components/ui";
import { Flash } from "@/lib/flash";

export const metadata: Metadata = { title: "Move stage" };

export default async function Move({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ err?: string }> }) {
  const { id } = await params;
  const sp = await searchParams;
  const me = await requireMe();
  const supabase = await supabaseServer();
  const [{ data: p }, { data: items }, { data: dels }] = await Promise.all([
    supabase.from("projects").select("id,name,stage,version,handover_cleared,client_id,client:clients(name)").eq("id", id).maybeSingle(),
    supabase.from("checklist_items").select("*").eq("project_id", id),
    supabase.from("deliverables").select("state").eq("project_id", id),
  ]);
  const { data: emailRow } = await supabase.from("integrations").select("enabled").eq("provider", "email").maybeSingle();
  const emailOn = Boolean(emailRow?.enabled);
  const { data: contacts } = p ? await supabase.from("contacts").select("full_name,email").eq("client_id", p.client_id).eq("gets_updates", true) : { data: [] };
  if (!p) notFound();
  const to = p.stage + 1;
  const client = (p.client as unknown as { name: string } | null)?.name ?? "the client";
  const open = ((items ?? []) as ChecklistItem[]).filter((c) => c.stage === p.stage && c.status === "pending");
  const recipients = ((contacts ?? []) as { full_name: string; email: string | null }[]).filter((c) => c.email) as { full_name: string; email: string }[];
  const blockers: string[] = [];
  if (to >= 10 && !p.handover_cleared) blockers.push(me.role === "owner" ? "Confirm the final balance is cleared on the Money page first." : "Kenny needs to confirm the final balance is paid before training and handover.");
  if (to === 11 && (dels ?? []).some((d) => d.state !== "delivered" && d.state !== "removed")) blockers.push("Every deliverable must be delivered or removed before the project can be completed.");
  if (to > 11) blockers.push("This project is already completed.");
  return (
    <>
      <PageHead crumb={<TextLink href={`/projects/${id}`}>{p.name}</TextLink>} title={`Move to ${STAGES[to - 1] ?? "done"}`} sub={`From ${STAGES[p.stage - 1]}. Two quick steps: check the list, then tell ${client}.`} />
      <Flash err={sp.err} />
      {blockers.length > 0 ? (
        <Card><div className="flex flex-col gap-2">{blockers.map((b) => <Note key={b} tone="red">{b}</Note>)}</div><Btn href={`/projects/${id}`} kind="secondary" icon="back">Back to project</Btn></Card>
      ) : (
        <form action={moveStageAction} className="grid gap-5 lg:grid-cols-2">
          <input type="hidden" name="project_id" value={id} /><input type="hidden" name="version" value={p.version} />
          <Card title="Step 1 · Finish the checklist">
            {open.length === 0 ? <Note tone="green" icon="check">Everything for this stage is done.</Note> : open.map((c) => (
              <fieldset key={c.id} className="flex flex-col gap-2 rounded-2xl bg-field p-4">
                <legend className="sr-only">{c.title}</legend>
                <span className="text-[15px] font-bold">{c.title}</span>
                <div className="flex flex-wrap gap-2">
                  <label className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-white px-3.5 py-2 text-[13px] font-semibold has-[:checked]:bg-forest-700 has-[:checked]:text-white"><input type="radio" name={`item_${c.id}`} value="done" required className="sr-only" />Done</label>
                  <label className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-white px-3.5 py-2 text-[13px] font-semibold has-[:checked]:bg-[#374151] has-[:checked]:text-white"><input type="radio" name={`item_${c.id}`} value="na" className="sr-only" />Not needed</label>
                </div>
                <input name={`reason_${c.id}`} placeholder="If not needed, say why" aria-label={`Why “${c.title}” isn't needed`} className="h-10 rounded-full bg-white px-4 text-[13px] outline-none" />
              </fieldset>
            ))}
            <Field label="Notes for the team (optional)" name="notes" textarea rows={2} />
          </Card>
          <Card title={`Step 2 · Tell ${client}`}>
            {recipients.length === 0 ? (
              <Note tone="amber">No client contact is set to get updates, so no email will be queued. Add one on the client page.</Note>
            ) : (
              <>
                <label className="flex items-center gap-2.5 text-sm font-semibold"><input type="checkbox" name="send_email" defaultChecked className="accent-forest-700" />Email {recipients.map((r) => r.full_name).join(", ")}</label>
                <Field label="Subject" name="subject" defaultValue={`${p.name}: we're now at ${STAGES[to - 1]}`} />
                <Field label="Message" name="body" textarea rows={7} defaultValue={`Hi ${recipients[0].full_name.split(" ")[0]},\n\nQuick update on ${p.name}: we've finished ${STAGES[p.stage - 1].toLowerCase()} and moved on to ${STAGES[to - 1].toLowerCase()}.\n\nNo action needed from you right now. We'll be in touch if anything changes.\n\nKenny`} />
                <Note tone="gray" icon="mail">{emailOn ? "This goes out within a minute in the KN Agency design. Kenny is copied on every client email." : "Client email is switched off, so this will wait in the outbox until Kenny turns it on."}</Note>
              </>
            )}
            <div className="flex flex-wrap gap-2.5"><Btn type="submit" icon="arrowr">Move to {STAGES[to - 1]}</Btn><Btn href={`/projects/${id}`} kind="secondary">Cancel</Btn></div>
          </Card>
        </form>
      )}
    </>
  );
}
