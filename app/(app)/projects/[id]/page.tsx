import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getMembers, requireMe, reasons } from "@/lib/data";
import { supabaseServer } from "@/lib/supabase/server";
import { HEALTH, STAGES } from "@/lib/constants";
import type { ChecklistItem, Deliverable, ProjectRow } from "@/lib/types";
import { hoursSince, niceDate, niceTime, todayWAT, watDate, workingDaysUntil, workingDaysUsed } from "@/lib/dates";
import { addChecklistAction, addDeliverableAction, contextCallDoneAction, decideExtensionAction, nextStepDoneAction, setChecklistAction, setDeliverableAction, updateProjectAction } from "../../actions";
import { Avatar, Btn, Card, Chip, Field, Icon, Info, Note, PageHead, Select, StageBar, TextLink } from "@/components/ui";
import { Flash } from "@/lib/flash";
import { SubmitButton } from "@/components/pending";
import { ProjectPeople } from "@/components/project-people";

export const metadata: Metadata = { title: "Project" };

const DSTATE: Record<string, { label: string; tone: "gray" | "blue" | "amber" | "green" }> = {
  not_started: { label: "Not started", tone: "gray" },
  building: { label: "Building", tone: "blue" },
  testing: { label: "Testing", tone: "amber" },
  delivered: { label: "Delivered", tone: "green" },
  removed: { label: "Removed", tone: "gray" },
};

export default async function ProjectPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ ok?: string; err?: string; edit?: string }> }) {
  const { id } = await params;
  const sp = await searchParams;
  const me = await requireMe();
  const owner = me.role === "owner";
  const supabase = await supabaseServer();
  const [{ data: p }, members, { data: items }, { data: dels }, { data: exts }, { data: calls }, { data: acts }] = await Promise.all([
    supabase.from("projects").select("*, client:clients(id,name), deliverables(state,is_quick_win,delivered_at), project_members(member_id)").eq("id", id).maybeSingle(),
    getMembers(),
    supabase.from("checklist_items").select("*").eq("project_id", id).order("created_at"),
    supabase.from("deliverables").select("*").eq("project_id", id).order("position").order("created_at"),
    supabase.from("extensions").select("*").eq("project_id", id).order("created_at", { ascending: false }),
    supabase.from("meetings").select("*").eq("project_id", id).order("starts_at", { ascending: false }).limit(5),
    supabase.from("activity").select("*").eq("project_id", id).order("created_at", { ascending: false }).limit(8),
  ]);
  if (!p) notFound();
  const project = p as ProjectRow;
  const name = (mid: string | null) => members.find((m) => m.id === mid)?.full_name ?? "Unassigned";
  const lead = members.find((m) => m.id === project.lead_id);
  const team = members.filter((m) => project.project_members.some((x) => x.member_id === m.id));
  const checklist = (items ?? []) as ChecklistItem[];
  const current = checklist.filter((c) => c.stage === project.stage);
  const pending = current.filter((c) => c.status === "pending").length;
  const deliverables = (dels ?? []) as Deliverable[];
  const today = todayWAT();
  const day = workingDaysUsed(watDate(project.deposit_confirmed_at), today);
  const left = project.final_date ? workingDaysUntil(today, project.final_date) : null;
  const r = reasons(project).filter((x) => x.weight >= 50);
  const qwDone = deliverables.some((d) => d.is_quick_win && d.state === "delivered");
  const qwHours = project.context_call_completed_at ? hoursSince(project.context_call_completed_at) : null;
  const done = project.lifecycle === "completed";
  const memberOpts = [{ value: "", label: "Nobody" }, ...members.filter((m) => m.status !== "deactivated").map((m) => ({ value: m.id, label: m.full_name }))];
  return (
    <>
      <Flash ok={sp.ok} err={sp.err} />
      <PageHead
        crumb={<TextLink href="/projects">Projects</TextLink>}
        title={project.name}
        sub={<span className="inline-flex flex-wrap items-center gap-2">{project.client ? <Link href={`/clients/${project.client.id}`} className="font-semibold text-ink hover:underline">{project.client.name}</Link> : null}<span>·</span><span>{STAGES[project.stage - 1]} ({project.stage} of 11)</span>{r[0] ? <Chip tone={r[0].tone}>{r[0].label}</Chip> : <Chip tone={HEALTH[project.health].tone}>{HEALTH[project.health].label}</Chip>}</span>}
        actions={!done ? <>
          <Btn href={`/projects/${id}/call`} kind="secondary" icon="video">Book a call</Btn>
          {owner && <Btn href={`/projects/${id}/commercials`} kind="secondary" icon="lock">Money</Btn>}
          <Btn href={`/projects/${id}/move`} icon="arrowr">Move to next stage</Btn>
        </> : owner ? <Btn href={`/projects/${id}/commercials`} kind="secondary" icon="lock">Money</Btn> : undefined}
      />
      <StageBar stage={project.stage} />

      <div className="grid gap-5 lg:grid-cols-[1.6fr_1fr]">
        <div className="flex min-w-0 flex-col gap-5">
          {!done && (
            <section className="flex flex-col gap-4 rounded-[24px] bg-forest-700 p-5 text-white sm:p-6">
              <div className="flex items-center gap-2 text-[13px] font-semibold uppercase tracking-wide text-forest-100"><Icon name="flag" size={15} stroke={2} />Next step{project.next_action_owner ? ` · ${name(project.next_action_owner)}` : ""}</div>
              <p className="text-xl font-extrabold leading-snug sm:text-2xl">{project.next_action ?? "No next step set. Add one below so everyone knows what happens next."}</p>
              <form action={nextStepDoneAction} className="flex flex-col gap-3 sm:flex-row">
                <input type="hidden" name="id" value={id} />
                <input name="next_action" placeholder="What happens next?" aria-label="The new next step" className="h-11 flex-1 rounded-full bg-white/10 px-4 text-sm text-white placeholder:text-forest-100 outline-none focus:bg-white/20" />
                <SubmitButton icon="check" pendingText="Saving..." className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-lime px-5 text-sm font-bold text-forest-900">Done, set next</SubmitButton>
              </form>
            </section>
          )}

          {r.length > 0 && !done && (
            <div className="flex flex-col gap-2">{r.map((x) => <Note key={x.label} tone={x.tone}>{x.label}: {x.detail}</Note>)}</div>
          )}

          <Card title={`Checklist · ${STAGES[project.stage - 1]}`} right={<span className="text-[13px] text-slate">{pending ? `${pending} to finish before moving on` : "Ready to move on"}</span>}>
            {current.length === 0 && <p className="text-sm text-slate">No checklist items for this stage. Add one if there is something to remember.</p>}
            <ul className="flex flex-col">
              {current.map((c) => (
                <li key={c.id} className="flex flex-wrap items-center gap-3 border-t border-line py-3 first:border-t-0">
                  <form action={setChecklistAction}>
                    <input type="hidden" name="item_id" value={c.id} /><input type="hidden" name="project_id" value={id} />
                    <input type="hidden" name="status" value={c.status === "pending" ? "done" : "pending"} />
                    <SubmitButton spinnerOnly ariaLabel={c.status === "pending" ? `Mark “${c.title}” done` : `Mark “${c.title}” not done`} className={`inline-flex h-6 w-6 items-center justify-center rounded-md border-2 ${c.status === "done" ? "border-forest-700 bg-forest-700 text-white" : c.status === "na" ? "border-line bg-field text-faint" : "border-[#D1D5DB]"}`}>
                      {c.status === "done" && <Icon name="check" size={14} stroke={3} />}{c.status === "na" && <Icon name="x" size={12} stroke={3} />}
                    </SubmitButton>
                  </form>
                  <span className={`flex-1 text-[15px] ${c.status !== "pending" ? "text-faint line-through" : ""}`}>{c.title}{c.status === "na" && c.na_reason ? <span className="ml-2 text-xs no-underline">(not needed: {c.na_reason})</span> : null}</span>
                  {c.waiting_on_client && c.status === "pending" && <Chip tone="blue">Client</Chip>}
                </li>
              ))}
            </ul>
            {!done && (
              <form action={addChecklistAction} className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <input type="hidden" name="project_id" value={id} /><input type="hidden" name="stage" value={project.stage} />
                <input name="title" placeholder="Add a checklist item" aria-label="New checklist item" className="h-11 flex-1 rounded-full bg-field px-4 text-sm outline-none focus:bg-white focus:ring-2 focus:ring-forest-700" />
                <label className="inline-flex items-center gap-2 text-[13px] text-slate"><input type="checkbox" name="client" className="accent-forest-700" />Needs the client</label>
                <Btn type="submit" kind="soft" icon="plus">Add</Btn>
              </form>
            )}
          </Card>

          <Card title="Deliverables" right={<span className="text-[13px] text-slate">{deliverables.filter((d) => d.state === "delivered").length} of {deliverables.filter((d) => d.state !== "removed").length} delivered</span>}>
            {deliverables.length === 0 && <p className="text-sm text-slate">No deliverables yet. Add the first one below.</p>}
            {deliverables.map((d, i) => (
              <form key={d.id} action={setDeliverableAction} className="flex flex-wrap items-center gap-3 border-t border-line pt-3 first:border-t-0 first:pt-0">
                <input type="hidden" name="deliverable_id" value={d.id} /><input type="hidden" name="project_id" value={id} />
                <span className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[13px] font-extrabold ${d.state === "delivered" ? "bg-forest-700 text-white" : d.state === "removed" ? "bg-field text-faint" : "bg-forest-50 text-forest-700"}`}>{d.state === "delivered" ? <Icon name="check" size={14} stroke={3} /> : i + 1}</span>
                <span className="flex min-w-[160px] flex-1 flex-col"><span className={`text-[15px] font-bold ${d.state === "removed" ? "text-faint line-through" : ""}`}>{d.name}</span>{d.is_quick_win && <span className="text-xs font-semibold text-forest-700">Quick win</span>}</span>
                <Chip tone={DSTATE[d.state].tone}>{DSTATE[d.state].label}</Chip>
                {!done && (
                  <span className="flex items-center gap-2">
                    <select name="state" defaultValue={d.state} aria-label={`Status of ${d.name}`} className="h-9 rounded-full bg-field px-3 text-[13px] outline-none">
                      {Object.entries(DSTATE).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
                    </select>
                    {!qwDone && <label className="inline-flex items-center gap-1.5 text-xs text-slate"><input type="checkbox" name="quick_win" className="accent-forest-700" />Quick win</label>}
                    <SubmitButton pendingText="Saving" className="inline-flex h-9 items-center gap-1.5 rounded-full bg-forest-50 px-3.5 text-[13px] font-bold text-forest-700">Save</SubmitButton>
                  </span>
                )}
              </form>
            ))}
            {!done && (
              <form action={addDeliverableAction} className="flex gap-2">
                <input type="hidden" name="project_id" value={id} />
                <input name="name" placeholder={`Deliverable ${deliverables.length + 1}`} aria-label="New deliverable" className="h-11 flex-1 rounded-full bg-field px-4 text-sm outline-none focus:bg-white focus:ring-2 focus:ring-forest-700" />
                <Btn type="submit" kind="soft" icon="plus">Add</Btn>
              </form>
            )}
          </Card>

          <Card title="Activity">
            {(acts ?? []).length === 0 ? <p className="text-sm text-slate">Nothing yet.</p> : (acts ?? []).map((a) => (
              <div key={a.id} className="flex items-start gap-3 text-sm"><span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-forest-300" /><span className="flex-1">{a.summary}</span><span className="whitespace-nowrap text-xs text-faint">{niceTime(a.created_at)}</span></div>
            ))}
          </Card>
        </div>

        <div className="flex min-w-0 flex-col gap-5">
          <Card title={<span className="inline-flex items-center gap-2">Dates <Info text="Working days are Monday to Friday. The deposit day is day zero." /></span>}>
            <div className="grid grid-cols-2 gap-3">
              <div className="flex flex-col gap-1 rounded-2xl bg-field p-3.5"><span className="text-xs font-semibold text-faint">Working day</span><span className="text-2xl font-extrabold">{done ? "Done" : day}</span></div>
              <div className="flex flex-col gap-1 rounded-2xl bg-field p-3.5"><span className="text-xs font-semibold text-faint">Days left</span><span className={`text-2xl font-extrabold ${left !== null && left < 0 ? "text-[#B42318]" : ""}`}>{done || left === null ? "–" : left}</span></div>
            </div>
            <dl className="flex flex-col gap-2.5 text-sm">
              <div className="flex justify-between gap-2"><dt className="text-slate">Deposit confirmed</dt><dd className="font-semibold">{niceDate(watDate(project.deposit_confirmed_at))}</dd></div>
              <div className="flex justify-between gap-2"><dt className="text-slate">Preferred finish</dt><dd className="font-semibold">{niceDate(project.preferred_date)}</dd></div>
              <div className="flex justify-between gap-2"><dt className="text-slate">Final date</dt><dd className="font-semibold">{niceDate(project.final_date)} {project.final_date_agreed ? <Chip tone="green">Agreed</Chip> : <Chip tone="gray">Estimate</Chip>}</dd></div>
            </dl>
            {!done && <TextLink href={`/projects/${id}/extension`}>Request a new date</TextLink>}
          </Card>

          <Card title="Quick win">
            {qwDone ? <Note tone="green" icon="check">Quick win delivered.</Note> : project.context_call_completed_at ? (
              <>
                <div className="flex items-baseline gap-2"><span className="text-3xl font-extrabold">{qwHours}h</span><span className="text-sm text-slate">of 48 since the discovery call</span></div>
                <div className="h-2 rounded-full bg-line"><div className="h-2 rounded-full" style={{ width: `${Math.min(100, ((qwHours ?? 0) / 48) * 100)}%`, background: (qwHours ?? 0) >= 48 ? "#B42318" : (qwHours ?? 0) >= 30 ? "#D97706" : "#17603F" }} /></div>
                <p className="text-[13px] text-slate">Mark a deliverable as delivered and tick “Quick win” to stop the clock.</p>
              </>
            ) : (
              <form action={contextCallDoneAction} className="flex flex-col gap-3">
                <p className="text-sm text-slate">The 48-hour clock starts when the discovery call ends.</p>
                <input type="hidden" name="id" value={id} />
                <Field label="Call ended at" name="ended_at" type="datetime-local" />
                <Btn type="submit" kind="soft" icon="check">Discovery call done</Btn>
              </form>
            )}
          </Card>

          {exts && exts.length > 0 && (
            <Card title="Date changes">
              {exts.map((e) => (
                <div key={e.id} className="flex flex-col gap-2 border-t border-line pt-3 first:border-t-0 first:pt-0">
                  <div className="flex items-center justify-between gap-2"><span className="text-sm font-bold">{niceDate(e.prior_date)} → {niceDate(e.proposed_date)}</span><Chip tone={e.status === "agreed" ? "green" : e.status === "pending" ? "blue" : "gray"}>{e.status === "pending" ? "Waiting on client" : e.status}</Chip></div>
                  <p className="text-[13px] text-slate">{e.reason}</p>
                  {e.status === "pending" && owner && (
                    <form action={decideExtensionAction} className="flex flex-col gap-2">
                      <input type="hidden" name="extension_id" value={e.id} /><input type="hidden" name="project_id" value={id} />
                      <input name="evidence" defaultValue={e.evidence ?? ""} placeholder="Paste the client's written agreement (email text or link)" aria-label="Client agreement" className="h-10 rounded-full bg-field px-4 text-[13px] outline-none" />
                      <div className="flex gap-2"><Btn type="submit" kind="soft" name="status" value="agreed">Client agreed</Btn><Btn type="submit" kind="secondary" name="status" value="declined">Declined</Btn></div>
                    </form>
                  )}
                </div>
              ))}
            </Card>
          )}

          <ProjectPeople
            projectId={id}
            lead={lead ? ((m: { id: string; full_name: string; title: string | null; avatar_url: string | null }) => ({ id: m.id, full_name: m.full_name, title: m.title, avatar_url: m.avatar_url }))(lead) : null}
            crew={team.filter((m) => m.id !== lead?.id && m.role !== "owner").map((m: { id: string; full_name: string; title: string | null; avatar_url: string | null }) => ({ id: m.id, full_name: m.full_name, title: m.title, avatar_url: m.avatar_url }))}
            candidates={members.filter((m) => m.status !== "deactivated" && m.role !== "owner" && m.id !== lead?.id && !team.some((t) => t.id === m.id)).map((m: { id: string; full_name: string; title: string | null; avatar_url: string | null }) => ({ id: m.id, full_name: m.full_name, title: m.title, avatar_url: m.avatar_url }))}
            canAdd={!done && (owner || me.id === project.lead_id)}
            canRemove={!done && owner}
          />

          <Card title="Upcoming calls">
            {(calls ?? []).length === 0 ? <p className="text-sm text-slate">No calls yet.</p> : (calls ?? []).map((c) => (
              <div key={c.id} className="flex items-center gap-3"><span className="inline-flex h-10 w-10 items-center justify-center rounded-[12px] bg-forest-50 text-forest-700"><Icon name="video" size={17} /></span><div className="flex flex-col"><span className="text-sm font-bold">{c.purpose}</span><span className="text-xs text-faint">{niceTime(c.starts_at)} · {name(c.host_id)}</span></div></div>
            ))}
          </Card>

          {!done && (
            <details className="group rounded-[24px] bg-white p-5 sm:p-6" open={sp.edit === "1"}>
              <summary className="flex cursor-pointer list-none items-center justify-between text-base font-extrabold">Edit status and owner<Icon name="chev" size={18} className="transition group-open:rotate-90" /></summary>
              <form action={updateProjectAction} className="mt-4 flex flex-col gap-4">
                <input type="hidden" name="id" value={id} /><input type="hidden" name="version" value={project.version} />
                <Select label="How is it going?" name="health" defaultValue={project.health} options={[{ value: "on_track", label: "On track" }, { value: "at_risk", label: "At risk" }, { value: "blocked", label: "Blocked" }]} />
                <Select label="Waiting on" name="waiting_on" defaultValue={project.waiting_on} options={[{ value: "none", label: "Nobody" }, { value: "client", label: "The client" }, { value: "team", label: "Our team" }, { value: "provider", label: "A tool or provider" }]} />
                <Field label="What are we waiting for?" name="waiting_reason" defaultValue={project.waiting_reason} />
                <Field label="Next step" name="next_action" defaultValue={project.next_action} />
                <Select label="Next step owner" name="next_action_owner" defaultValue={project.next_action_owner} options={memberOpts} />
                {owner && <Select label="Project lead" name="lead_id" defaultValue={project.lead_id} options={memberOpts} />}
                <Btn type="submit">Save changes</Btn>
              </form>
            </details>
          )}
        </div>
      </div>
    </>
  );
}
