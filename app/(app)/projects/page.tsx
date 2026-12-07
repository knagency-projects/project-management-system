import Link from "next/link";
import type { Metadata } from "next";
import { getMembers, listProjects, reasons, requireMe } from "@/lib/data";
import { BOARD_GROUPS, STAGES } from "@/lib/constants";
import { ProjectCard, leadOf } from "@/components/project";
import { Avatar, Btn, Chip, Empty, PageHead } from "@/components/ui";
import { Flash } from "@/lib/flash";
import { ActivePill, Stagger, StaggerItem } from "@/components/motion";
import { niceDate, todayWAT, workingDaysUntil } from "@/lib/dates";

export const metadata: Metadata = { title: "Projects" };

const FILTERS = [
  { key: "all", label: "All active" },
  { key: "mine", label: "Mine" },
  { key: "attention", label: "Needs attention" },
  { key: "waiting", label: "Waiting on client" },
  { key: "due", label: "Due this week" },
  { key: "completed", label: "Completed" },
];

export default async function Projects({ searchParams }: { searchParams: Promise<{ view?: string; filter?: string; q?: string; ok?: string; err?: string }> }) {
  const sp = await searchParams;
  const me = await requireMe();
  const [all, members] = await Promise.all([listProjects(), getMembers()]);
  const view = sp.view === "list" ? "list" : "board";
  const filter = sp.filter ?? "all";
  const q = (sp.q ?? "").toLowerCase().trim();
  const today = todayWAT();
  let rows = all.filter((p) => (filter === "completed" ? p.lifecycle === "completed" : p.lifecycle !== "completed" && p.lifecycle !== "cancelled"));
  if (filter === "mine") rows = rows.filter((p) => p.lead_id === me.id || p.project_members.some((m) => m.member_id === me.id));
  if (filter === "attention") rows = rows.filter((p) => reasons(p).some((r) => r.weight >= 50));
  if (filter === "waiting") rows = rows.filter((p) => p.waiting_on === "client");
  if (filter === "due") rows = rows.filter((p) => p.final_date && p.final_date_agreed && workingDaysUntil(today, p.final_date) >= 0 && workingDaysUntil(today, p.final_date) <= 5);
  if (q) rows = rows.filter((p) => `${p.name} ${p.client?.name ?? ""} ${p.next_action ?? ""}`.toLowerCase().includes(q));
  const link = (o: Record<string, string>) => {
    const u = new URLSearchParams({ view, filter, ...(q ? { q } : {}), ...o });
    return `/projects?${u.toString()}`;
  };
  return (
    <>
      <Flash ok={sp.ok} err={sp.err} />
      <PageHead title="Projects" sub={q ? `Results for “${sp.q}”` : "Every project, grouped by where it is."} actions={me.role === "owner" ? <Btn href="/projects/new" icon="plus">New project</Btn> : undefined} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1">
          {FILTERS.map((f) => (
            <Link key={f.key} href={link({ filter: f.key })} className={`relative isolate whitespace-nowrap rounded-full px-4 py-2 text-[13px] font-semibold transition-colors ${filter === f.key ? "text-white" : "bg-white text-slate hover:text-ink"}`}>{filter === f.key && <ActivePill id="filter-pill" className="rounded-full bg-forest-700" />}{f.label}</Link>
          ))}
        </div>
        <div className="flex rounded-full bg-white p-1">
          {(["board", "list"] as const).map((v) => (
            <Link key={v} href={link({ view: v })} className={`relative isolate rounded-full px-4 py-1.5 text-[13px] font-semibold capitalize ${view === v ? "text-forest-700" : "text-slate"}`}>{view === v && <ActivePill id="view-pill" className="rounded-full bg-forest-50" />}{v}</Link>
          ))}
        </div>
      </div>
      {rows.length === 0 ? (
        <Empty title={all.length ? "No projects match" : "No projects yet"} text={all.length ? "Try a different filter or clear the search." : "Projects appear here once Kenny confirms a deposit and opens one."} action={all.length ? <Btn href="/projects" kind="secondary">Clear filters</Btn> : undefined} />
      ) : view === "board" ? (
        <div className="no-scrollbar -mx-1 flex gap-4 overflow-x-auto px-1 pb-2">
          {BOARD_GROUPS.filter((g) => filter === "completed" ? g.stages.includes(11) : !g.stages.includes(11)).map((g) => {
            const col = rows.filter((p) => g.stages.includes(p.stage));
            return (
              <section key={g.name} className="flex w-[300px] shrink-0 flex-col gap-3.5">
                <div className="flex items-center justify-between px-1"><h2 className="text-[15px] font-extrabold">{g.name}</h2><span className="rounded-full bg-white px-2.5 py-0.5 text-xs font-bold text-slate">{col.length}</span></div>
                {col.length === 0 ? <div className="rounded-[20px] border-2 border-dashed border-[#D5DCD7] px-4 py-8 text-center text-[13px] text-faint">Nothing here</div> : <Stagger className="flex flex-col gap-3.5">{col.map((p) => <StaggerItem key={p.id}><ProjectCard p={p} members={members} /></StaggerItem>)}</Stagger>}
              </section>
            );
          })}
        </div>
      ) : (
        <div className="rounded-[24px] bg-white p-2 sm:p-4">
          <div className="hidden grid-cols-[1.6fr_1.2fr_1.2fr_1fr_40px] gap-4 px-3 pb-3 text-xs font-semibold text-faint lg:grid"><span>Project</span><span>Stage</span><span>Status</span><span>Final date</span><span>Lead</span></div>
          {rows.map((p) => {
            const r = reasons(p).find((x) => x.weight >= 50);
            const lead = leadOf(p, members);
            return (
              <Link key={p.id} href={`/projects/${p.id}`} className="grid gap-1.5 border-t border-line px-3 py-4 first:border-t-0 hover:bg-field/60 lg:grid-cols-[1.6fr_1.2fr_1.2fr_1fr_40px] lg:items-center lg:gap-4 lg:first:border-t">
                <span className="flex flex-col"><span className="text-[15px] font-bold">{p.name}</span><span className="text-[13px] text-faint">{p.client?.name}</span></span>
                <span className="text-sm text-slate">{STAGES[p.stage - 1]}</span>
                <span>{r ? <Chip tone={r.tone}>{r.label}</Chip> : <Chip tone="green">On track</Chip>}</span>
                <span className="text-sm text-slate">{p.final_date ? `${niceDate(p.final_date)}${p.final_date_agreed ? "" : " (estimate)"}` : "Not set"}</span>
                <span className="hidden lg:block">{lead ? <Avatar name={lead.full_name} src={lead.avatar_url} size={30} /> : null}</span>
              </Link>
            );
          })}
        </div>
      )}
    </>
  );
}
