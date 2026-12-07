"use client";
import { AnimatePresence, motion } from "motion/react";
import { useOptimistic, useState, useTransition } from "react";
import { addDeliverableAction, setDeliverableState } from "@/app/(app)/actions";
import { PrettySelect, type Option } from "./pretty-select";
import { SubmitButton, Spinner } from "./pending";
import { Icon, Note } from "./ui";
import { EASE } from "./motion";

type D = { id: string; name: string; state: string; is_quick_win: boolean };

const STATES: Record<string, { label: string; bg: string; fg: string; dot: string }> = {
  not_started: { label: "Not started", bg: "#F1F2F4", fg: "#374151", dot: "#9CA3AF" },
  building: { label: "Building", bg: "#E8F0FE", fg: "#1D4ED8", dot: "#3B82F6" },
  testing: { label: "Testing", bg: "#FFF4E0", fg: "#9A4A00", dot: "#D97706" },
  delivered: { label: "Delivered", bg: "#E3F4EA", fg: "#17603F", dot: "#17603F" },
  removed: { label: "Removed", bg: "#F1F2F4", fg: "#6B7280", dot: "#C4C9CF" },
};
const dot = (c: string) => <span className="inline-block h-2 w-2 rounded-full" style={{ background: c }} />;

function Row({ d, i, projectId, canQuickWin, readOnly }: { d: D; i: number; projectId: string; canQuickWin: boolean; readOnly: boolean }) {
  const [shown, setShown] = useOptimistic(d);
  const [busy, start] = useTransition();
  const [err, setErr] = useState("");
  const value = shown.state === "delivered" && shown.is_quick_win ? "delivered_qw" : shown.state;
  const s = STATES[shown.state] ?? STATES.not_started;
  const options: Option[] = [
    ...["not_started", "building", "testing", "delivered"].map((k) => ({ value: k, label: STATES[k].label, icon: dot(STATES[k].dot) })),
    ...(canQuickWin || shown.is_quick_win ? [{ value: "delivered_qw", label: "Delivered as quick win", icon: <span className="text-forest-700"><Icon name="spark" size={14} stroke={2} /></span> }] : []),
    { value: "removed", label: "Remove from scope", icon: dot(STATES.removed.dot) },
  ];
  const change = (v: string) => start(async () => {
    const state = v === "delivered_qw" ? "delivered" : v;
    setShown({ ...d, state, is_quick_win: v === "delivered_qw" });
    setErr("");
    const r = await setDeliverableState(projectId, d.id, state, v === "delivered_qw");
    if (r.error) setErr(r.error);
  });
  const doneish = shown.state === "delivered";
  return (
    <motion.li layout initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25, ease: EASE }} className="flex flex-col gap-1 border-t border-line py-3 first:border-t-0 first:pt-0 last:pb-0">
      <div className="flex items-center gap-3">
        <span className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[13px] font-extrabold transition-colors ${doneish ? "bg-forest-700 text-white" : shown.state === "removed" ? "bg-field text-faint" : "bg-forest-50 text-forest-700"}`}>
          {doneish ? <Icon name="check" size={14} stroke={3} /> : i + 1}
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className={`text-[15px] font-semibold leading-snug ${shown.state === "removed" ? "text-faint line-through" : "text-ink"}`}>{d.name}</span>
          {shown.is_quick_win && <span className="inline-flex items-center gap-1 text-xs font-bold text-forest-700"><Icon name="spark" size={12} stroke={2.2} />Quick win</span>}
        </span>
        {readOnly ? (
          <span className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full px-3 text-xs font-bold" style={{ background: s.bg, color: s.fg }}>{dot(s.dot)}{s.label}</span>
        ) : (
          <div className="h-8 shrink-0 rounded-full transition-colors" style={{ background: s.bg, color: s.fg }}>
            <PrettySelect value={value} onChange={change} options={options} label={`Status of ${d.name}`} className="h-full pl-3 pr-2" align="right" menuClassName="w-[230px]"
              renderValue={() => <span className="inline-flex items-center gap-1.5 text-xs font-bold">{busy ? <Spinner size={11} /> : dot(s.dot)}{s.label}</span>} />
          </div>
        )}
      </div>
      {err && <span className="pl-11 text-xs font-semibold text-[#B42318]">{err}</span>}
    </motion.li>
  );
}

export function DeliverablesCard({ projectId, deliverables, readOnly }: { projectId: string; deliverables: D[]; readOnly: boolean }) {
  const live = deliverables.filter((d) => d.state !== "removed");
  const delivered = live.filter((d) => d.state === "delivered").length;
  const pct = live.length ? Math.round((delivered / live.length) * 100) : 0;
  const quickWinDone = deliverables.some((d) => d.is_quick_win && d.state === "delivered");
  return (
    <section className="flex flex-col gap-4 rounded-[24px] bg-white p-5 sm:p-6">
      <div className="flex flex-col gap-2.5">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="text-base font-extrabold">Deliverables</h2>
          <span className="text-[13px] text-slate"><b className="text-ink">{delivered}</b> of {live.length} delivered</span>
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-line"><motion.div className="h-full rounded-full bg-forest-700" initial={{ width: 0 }} animate={{ width: `${pct}%` }} transition={{ duration: 0.6, ease: EASE }} /></div>
      </div>

      {deliverables.length === 0 ? (
        <p className="text-sm text-slate">No deliverables yet. Add the first one below.</p>
      ) : (
        <ul className="flex flex-col">
          <AnimatePresence initial={false}>
            {deliverables.map((d, i) => <Row key={d.id} d={d} i={i} projectId={projectId} canQuickWin={!quickWinDone} readOnly={readOnly} />)}
          </AnimatePresence>
        </ul>
      )}
      {!readOnly && !quickWinDone && live.length > 0 && <Note tone="gray" icon="spark">Tap a status and choose &quot;Delivered as quick win&quot; for the first useful agent. That stops the 48-hour clock.</Note>}

      {!readOnly && (
        <form action={addDeliverableAction} className="flex gap-2 border-t border-line pt-4">
          <input type="hidden" name="project_id" value={projectId} />
          <input name="name" placeholder={`Add deliverable ${deliverables.length + 1}`} aria-label="New deliverable" required
            className="h-11 min-w-0 flex-1 rounded-full bg-field px-4 text-sm outline-none focus:bg-white focus:ring-2 focus:ring-forest-700" />
          <SubmitButton icon="plus" pendingText="Adding" className="inline-flex h-11 shrink-0 items-center gap-1.5 rounded-full bg-forest-50 px-4 text-sm font-bold text-forest-700">Add</SubmitButton>
        </form>
      )}
    </section>
  );
}
