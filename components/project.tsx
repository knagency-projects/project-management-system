import Link from "next/link";
import type { ProjectRow, Member } from "@/lib/types";
import { HEALTH, SHORT_STAGES, STAGES } from "@/lib/constants";
import { reasons, topReason } from "@/lib/data";
import { niceDate, todayWAT, workingDaysUsed, watDate } from "@/lib/dates";
import { Avatar, Chip, Icon } from "./ui";
import { GrowBar } from "./motion";

export function leadOf(p: ProjectRow, members: Member[]) {
  return members.find((m) => m.id === p.lead_id) ?? null;
}

export function ProjectCard({ p, members, href }: { p: ProjectRow; members: Member[]; href?: string }) {
  const lead = leadOf(p, members);
  const r = topReason(p);
  const h = HEALTH[p.health];
  const total = p.deliverables.filter((d) => d.state !== "removed").length;
  const done = p.deliverables.filter((d) => d.state === "delivered").length;
  const day = workingDaysUsed(watDate(p.deposit_confirmed_at), todayWAT());
  return (
    <Link href={href ?? `/projects/${p.id}`} className="flex flex-col gap-4 rounded-[20px] bg-white p-5 shadow-[0_1px_2px_rgba(17,24,39,0.04)] transition duration-300 hover:-translate-y-0.5 hover:shadow-[0_12px_30px_rgba(17,24,39,0.10)]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        {r ? <Chip tone={r.tone}>{r.label}</Chip> : <Chip tone={h.tone}>{h.label}</Chip>}
        {lead ? <Avatar name={lead.full_name} src={lead.avatar_url} size={28} /> : <span className="text-xs font-bold text-[#9A4A00]">No lead</span>}
      </div>
      <div className="flex flex-col gap-1">
        <span className="text-base font-bold leading-snug">{p.name}</span>
        <span className="text-[13px] text-slate">{p.client?.name}</span>
        <span className="text-xs text-faint">{STAGES[p.stage - 1]} · {p.stage} of 11</span>
      </div>
      {total > 0 && (
        <div className="flex flex-col gap-2">
          <div className="flex justify-between text-[13px] text-slate"><span>Deliverables</span><span className="font-semibold text-ink">{done} of {total}</span></div>
          <div className="h-1.5 rounded-full bg-line"><GrowBar percent={(done / total) * 100} className="h-1.5 rounded-full bg-forest-700" /></div>
        </div>
      )}
      {p.next_action && (
        <div className="flex items-start gap-2.5 rounded-[14px] bg-field px-3.5 py-3 text-[13px] leading-snug">
          <span className="mt-0.5 text-forest-700"><Icon name="flag" size={15} stroke={2} /></span>
          <span className="flex flex-col gap-0.5"><span className="text-[11px] font-semibold uppercase tracking-wide text-faint">Next</span>{p.next_action}</span>
        </div>
      )}
      <div className="flex items-center justify-between border-t border-line pt-3.5 text-[13px] font-semibold text-slate">
        <span className="inline-flex items-center gap-1.5"><Icon name="clock" size={15} />{p.lifecycle === "completed" ? "Completed" : p.timeline_mode === "custom" ? "Custom timeline" : `Day ${day} of 14`}</span>
        <span>{p.final_date ? niceDate(p.final_date) : "No date"}</span>
      </div>
    </Link>
  );
}

export function AttentionList({ projects, members, limit }: { projects: ProjectRow[]; members: Member[]; limit?: number }) {
  const rows = projects
    .map((p) => ({ p, r: reasons(p).filter((x) => x.weight >= 50) }))
    .filter((x) => x.r.length)
    .sort((a, b) => b.r[0].weight - a.r[0].weight)
    .slice(0, limit ?? 99);
  if (!rows.length) return <p className="py-6 text-center text-sm text-slate">Nothing needs attention right now.</p>;
  return (
    <div className="flex flex-col">
      <div className="hidden grid-cols-[1.3fr_1.3fr_1.3fr_40px] gap-4 px-1.5 pb-2.5 text-xs font-semibold text-faint lg:grid">
        <span>Project</span><span>Why it needs attention</span><span>Next step</span><span>Lead</span>
      </div>
      {rows.map(({ p, r }) => {
        const lead = leadOf(p, members);
        return (
          <Link key={p.id} href={`/projects/${p.id}`} className="grid gap-2 border-t border-line px-1.5 py-4 hover:bg-field/50 lg:grid-cols-[1.3fr_1.3fr_1.3fr_40px] lg:items-center lg:gap-4">
            <div className="flex items-center justify-between gap-2 lg:block">
              <div className="flex flex-col gap-0.5"><span className="text-[15px] font-bold">{p.name}</span><span className="text-[13px] text-faint">{p.client?.name}</span></div>
              <span className="lg:hidden"><Chip tone={r[0].tone}>{r[0].label}</Chip></span>
            </div>
            <div className="hidden flex-col items-start gap-1.5 lg:flex"><Chip tone={r[0].tone}>{r[0].label}</Chip><span className="text-[13px] text-slate">{r[0].detail}</span></div>
            <div className="flex items-center gap-2 text-sm font-semibold"><span className="text-forest-700"><Icon name="flag" size={15} stroke={2} /></span>{p.next_action ?? "Set a next step"}</div>
            <span className="hidden lg:block">{lead ? <Avatar name={lead.full_name} src={lead.avatar_url} size={32} /> : null}</span>
          </Link>
        );
      })}
    </div>
  );
}

export function stageShort(n: number) {
  return SHORT_STAGES[n - 1];
}
