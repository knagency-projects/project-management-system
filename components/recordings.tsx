"use client";
import { AnimatePresence, motion } from "motion/react";
import { useState, useTransition, type ReactNode } from "react";
import { fileRecording } from "@/app/(app)/actions";
import { PrettySelect, type Option } from "./pretty-select";
import { Chip, Icon } from "./ui";
import { Spinner } from "./pending";
import { EASE } from "./motion";

export type Recording = {
  id: string; title: string; meeting_title: string | null; url: string | null; share_url: string | null; started_at: string | null; ended_at: string | null;
  summary: string | null; action_items: { description: string; completed?: boolean; assignee?: { name?: string | null } | null }[]; match_note: string | null; project_id: string | null;
};

const when = (iso: string | null) => iso ? new Date(iso).toLocaleString("en-GB", { timeZone: "Africa/Lagos", weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "";
const length = (a: string | null, b: string | null) => { if (!a || !b) return ""; const m = Math.round((new Date(b).getTime() - new Date(a).getTime()) / 60000); return m > 0 ? `${m} min` : ""; };

/** Fathom's markdown summary, shown simply: headings, bullets and bold. */
function Summary({ md }: { md: string }) {
  const bold = (t: string): ReactNode[] => t.split(/(\*\*[^*]+\*\*)/g).map((p, i) => p.startsWith("**") ? <b key={i}>{p.slice(2, -2)}</b> : <span key={i}>{p.replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")}</span>);
  return (
    <div className="flex flex-col gap-1.5 text-[13px] leading-relaxed text-slate">
      {md.split("\n").map((line, i) => {
        const l = line.trim();
        if (!l) return null;
        if (/^#{1,4}\s/.test(l)) return <p key={i} className="mt-2 text-sm font-extrabold text-ink first:mt-0">{bold(l.replace(/^#+\s/, ""))}</p>;
        if (/^[-*]\s/.test(l)) return <p key={i} className="flex gap-2"><span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-forest-300" />{<span>{bold(l.slice(2))}</span>}</p>;
        return <p key={i}>{bold(l)}</p>;
      })}
    </div>
  );
}

function FileIt({ recordingId, current, projects, label = "Move to", compact }: { recordingId: string; current: string | null; projects: Option[]; label?: string; compact?: boolean }) {
  const [value, setValue] = useState(current ?? "");
  const [busy, start] = useTransition();
  const [msg, setMsg] = useState("");
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className={`h-10 rounded-full bg-field ${compact ? "min-w-[200px]" : "min-w-[240px]"}`}>
        <PrettySelect value={value} onChange={setValue} options={projects} label={label} searchable searchPlaceholder="Search projects" className="h-full px-3.5" menuClassName="w-[300px]"
          renderValue={(o) => <span className={`truncate text-sm ${o?.value ? "font-semibold" : "text-faint"}`}>{o?.value ? o.label : "Choose a project"}</span>} />
      </div>
      <button type="button" disabled={!value || value === current || busy} onClick={() => start(async () => { const r = await fileRecording(recordingId, value); setMsg(r.error ?? r.ok ?? ""); })}
        className="inline-flex h-10 items-center gap-1.5 rounded-full bg-forest-700 px-4 text-sm font-semibold text-white disabled:opacity-40">
        {busy ? <Spinner size={14} /> : <Icon name="check" size={14} stroke={2.4} />}{current ? "Move" : "File it"}
      </button>
      {msg && <span className="text-xs font-semibold text-forest-700">{msg}</span>}
    </div>
  );
}

function RecordingItem({ r, projects, owner }: { r: Recording; projects: Option[]; owner: boolean }) {
  const [open, setOpen] = useState(false);
  const link = r.share_url ?? r.url;
  const items = r.action_items ?? [];
  return (
    <li className="flex flex-col gap-3 border-t border-line pt-4 first:border-t-0 first:pt-0">
      <div className="flex items-start gap-3">
        <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] bg-forest-50 text-forest-700"><Icon name="video" size={18} /></span>
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="text-sm font-bold">{r.meeting_title ?? r.title}</span>
          <span className="text-xs text-faint">{[when(r.started_at), length(r.started_at, r.ended_at), items.length ? `${items.length} action item${items.length === 1 ? "" : "s"}` : ""].filter(Boolean).join(" · ")}</span>
        </div>
        {link && <a href={link} target="_blank" rel="noreferrer" className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border border-line px-3 text-[13px] font-bold text-forest-700 hover:bg-forest-50">Watch<Icon name="arrow" size={13} stroke={2} /></a>}
      </div>
      {(r.summary || items.length > 0) && (
        <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="flex w-fit items-center gap-1.5 text-[13px] font-bold text-forest-700">
          <motion.span animate={{ rotate: open ? 90 : 0 }} transition={{ duration: 0.2 }} className="inline-flex"><Icon name="chev" size={14} stroke={2.2} /></motion.span>
          {open ? "Hide summary" : "Summary and action items"}
        </button>
      )}
      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.3, ease: EASE }} className="overflow-hidden">
            <div className="flex flex-col gap-4 rounded-2xl bg-canvas p-4">
              {r.summary && <Summary md={r.summary} />}
              {items.length > 0 && (
                <div className="flex flex-col gap-2">
                  <span className="text-sm font-extrabold">Action items</span>
                  {items.map((a, i) => (
                    <div key={i} className="flex items-start gap-2.5 text-[13px]">
                      <span className={`mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded border-2 ${a.completed ? "border-forest-700 bg-forest-700 text-white" : "border-[#C8CFCA]"}`}>{a.completed && <Icon name="check" size={10} stroke={3.5} />}</span>
                      <span className="flex-1">{a.description}{a.assignee?.name ? <span className="text-faint"> · {a.assignee.name}</span> : null}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      {owner && r.match_note && /most recently|Couldn't/.test(r.match_note) && (
        <div className="flex flex-col gap-2 rounded-2xl bg-[#FFF4E0] p-3 text-[13px] text-[#9A4A00]"><span>{r.match_note}</span><FileIt recordingId={r.id} current={r.project_id} projects={projects} compact /></div>
      )}
    </li>
  );
}

export function ProjectRecordings({ recordings, projects, owner }: { recordings: Recording[]; projects: Option[]; owner: boolean }) {
  return (
    <section className="flex flex-col gap-4 rounded-[24px] bg-white p-5 sm:p-6">
      <div className="flex items-center justify-between gap-2"><h2 className="text-base font-extrabold">Call recordings</h2>{recordings.length > 0 && <Chip tone="gray">{recordings.length}</Chip>}</div>
      {recordings.length === 0 ? (
        <p className="text-sm text-slate">No recordings yet. Calls recorded with Fathom show up here automatically, with their summary and action items.</p>
      ) : <ul className="flex flex-col gap-4">{recordings.map((r) => <RecordingItem key={r.id} r={r} projects={projects} owner={owner} />)}</ul>}
    </section>
  );
}

export function UnfiledRecordings({ recordings, projects }: { recordings: Recording[]; projects: Option[] }) {
  if (!recordings.length) return null;
  return (
    <section className="flex flex-col gap-4 rounded-[24px] bg-white p-5 sm:p-7">
      <div className="flex flex-col gap-1"><h2 className="text-lg font-extrabold">Recordings that need a project</h2><p className="text-sm text-slate">We couldn&apos;t tell which project these calls belong to. Choose one and they&apos;ll appear on that project, and its team will be told.</p></div>
      <ul className="flex flex-col gap-3">
        {recordings.map((r) => (
          <li key={r.id} className="flex flex-col gap-3 rounded-2xl bg-canvas p-4 sm:flex-row sm:items-center">
            <div className="flex min-w-0 flex-1 flex-col"><span className="text-sm font-bold">{r.meeting_title ?? r.title}</span><span className="text-xs text-faint">{when(r.started_at)}</span></div>
            <FileIt recordingId={r.id} current={null} projects={projects} />
          </li>
        ))}
      </ul>
    </section>
  );
}
