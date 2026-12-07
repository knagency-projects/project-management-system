"use client";
import { useActionState, useMemo, useState, useTransition } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Icon } from "@/components/ui";
import { EASE } from "@/components/motion";
import { TelegramLogo } from "./logos";
import { addMemory, deleteMemory, updateMemory, type AgentState } from "@/app/(agent)/agent/actions";

export type MemoryRow = { id: string; content: string; category: string; source: string; project: string | null; owner_only: boolean; created_by: string | null; author: string | null; updated_at: string };

const GROUPS: [string, string][] = [["preference", "Preferences"], ["client", "Clients and people"], ["project", "Projects"], ["team", "Team"], ["general", "General"]];
const SOURCES = [["all", "All"], ["telegram", "Telegram"], ["dashboard", "Dashboard"], ["fathom", "Fathom calls"], ["manual", "Added by hand"]];

function SourceChip({ s }: { s: string }) {
  if (s === "telegram") return <span className="inline-flex h-6 items-center gap-1.5 rounded-full bg-[#E8F0FE] px-2.5 text-[11.5px] font-bold text-[#1D4ED8]"><TelegramLogo size={13} />Telegram</span>;
  const map: Record<string, [string, string, string]> = { dashboard: ["grid", "Dashboard", "bg-[#F2F6F3] text-forest-700"], fathom: ["video", "Fathom call", "bg-[#FFF4E0] text-[#9A4A00]"], manual: ["edit", "Added by hand", "bg-field text-slate"] };
  const [icon, label, cls] = map[s] ?? map.manual;
  return <span className={`inline-flex h-6 items-center gap-1.5 rounded-full px-2.5 text-[11.5px] font-bold ${cls}`}><Icon name={icon} size={12} stroke={2.2} />{label}</span>;
}

const when = (d: string) => {
  const t = new Date(d), now = new Date();
  const days = Math.floor((new Date(now.toDateString()).getTime() - new Date(t.toDateString()).getTime()) / 86400000);
  return days === 0 ? "Today" : days === 1 ? "Yesterday" : t.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
};

export function MemoryBoard({ rows, meId, owner }: { rows: MemoryRow[]; meId: string; owner: boolean }) {
  const [src, setSrc] = useState("all");
  const [q, setQ] = useState("");
  const [adding, setAdding] = useState(false);
  const list = useMemo(() => rows.filter((r) => (src === "all" || r.source === src) && r.content.toLowerCase().includes(q.toLowerCase())), [rows, src, q]);
  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-start gap-3 rounded-[18px] bg-forest-50 px-4 py-3.5 text-[13.5px] text-forest-900">
        <Icon name="lock" size={17} stroke={2} className="mt-0.5 shrink-0" />
        <span><b>Private to KN Agency.</b> Team members only see memories about projects they&apos;re on. Money and client contracts stay owner-only.</span>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex flex-wrap gap-1.5">
          {SOURCES.map(([k, l]) => (
            <button key={k} type="button" onClick={() => setSrc(k)} className={`inline-flex h-9 items-center rounded-full px-3.5 text-[13px] font-bold transition ${src === k ? "bg-[#13241A] text-white" : "bg-white text-slate hover:bg-field"}`}>{l}</button>
          ))}
        </div>
        <label className="ml-auto flex h-9 min-w-[180px] flex-1 items-center gap-2 rounded-full bg-white px-3 text-faint sm:max-w-[260px]">
          <Icon name="search" size={15} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search memory" className="min-w-0 flex-1 bg-transparent text-[13px] text-ink outline-none" />
        </label>
        <button type="button" onClick={() => setAdding((a) => !a)} className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#13241A] px-4 text-[13px] font-bold text-white"><Icon name="plus" size={15} stroke={2.2} />Add memory</button>
      </div>
      <AnimatePresence>{adding && <AddMemory owner={owner} onDone={() => setAdding(false)} />}</AnimatePresence>
      {!list.length && (
        <div className="flex flex-col items-center gap-2 rounded-[22px] bg-white px-6 py-12 text-center">
          <Icon name="brain" size={26} className="text-forest-700" />
          <b className="text-[15px]">{rows.length ? "Nothing matches" : "Nothing remembered yet"}</b>
          <p className="max-w-[380px] text-[13.5px] text-faint">{rows.length ? "Try another filter." : "As you chat, here or on Telegram, the agent saves things worth knowing next time, like how a client likes to work. You can add your own too."}</p>
        </div>
      )}
      {GROUPS.map(([cat, label]) => {
        const items = list.filter((r) => r.category === cat);
        if (!items.length) return null;
        return (
          <section key={cat} className="flex flex-col gap-2.5">
            <h2 className="text-[12.5px] font-extrabold uppercase tracking-[0.06em] text-faint">{label} <span className="text-[#B0B6B2]">· {items.length}</span></h2>
            <div className="flex flex-col rounded-[22px] bg-white px-4 md:px-5">
              {items.map((r, i) => <MemoryItem key={r.id} r={r} first={i === 0} canEdit={owner || r.created_by === meId} />)}
            </div>
          </section>
        );
      })}
    </div>
  );
}

function MemoryItem({ r, first, canEdit }: { r: MemoryRow; first: boolean; canEdit: boolean }) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(r.content);
  const [cat, setCat] = useState(r.category);
  const [err, setErr] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [gone, setGone] = useState(false);
  if (gone) return null;
  return (
    <div className={`flex flex-col gap-2 py-3.5 ${first ? "" : "border-t border-[#EEF0EE]"}`}>
      {editing ? (
        <form className="flex flex-col gap-2" onSubmit={(e) => { e.preventDefault(); start(async () => { const res = await updateMemory(r.id, text, cat); if (res.error) setErr(res.error); else { setErr(null); setEditing(false); } }); }}>
          <textarea autoFocus value={text} onChange={(e) => setText(e.target.value)} rows={2} className="w-full resize-none rounded-[14px] border border-line px-3 py-2 text-[14.5px] outline-none focus:border-forest-300" />
          <div className="flex flex-wrap items-center gap-2">
            <select value={cat} onChange={(e) => setCat(e.target.value)} aria-label="Group" className="h-9 rounded-full border border-line bg-white px-3 text-[13px]">{GROUPS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
            <button disabled={pending} className="inline-flex h-9 items-center rounded-full bg-[#13241A] px-4 text-[13px] font-bold text-white disabled:opacity-60">{pending ? "Saving…" : "Save"}</button>
            <button type="button" onClick={() => { setEditing(false); setText(r.content); }} className="inline-flex h-9 items-center rounded-full px-3 text-[13px] font-bold text-slate hover:bg-field">Cancel</button>
          </div>
        </form>
      ) : (
        <div className="flex items-start gap-3">
          <p className="min-w-0 flex-1 text-[15px] leading-relaxed">{r.content}</p>
          {canEdit && (
            <div className="flex shrink-0 gap-0.5 text-faint">
              <button type="button" aria-label="Edit memory" onClick={() => setEditing(true)} className="inline-flex h-8 w-8 items-center justify-center rounded-full hover:bg-field"><Icon name="edit" size={15} /></button>
              <button type="button" aria-label="Forget this" disabled={pending} onClick={() => { if (confirm("Forget this? The agent won't use it again.")) start(async () => { const res = await deleteMemory(r.id); if (res.error) setErr(res.error); else setGone(true); }); }} className="inline-flex h-8 w-8 items-center justify-center rounded-full hover:bg-[#FEF3F2] hover:text-[#B42318]"><Icon name="trash" size={15} /></button>
            </div>
          )}
        </div>
      )}
      <div className="flex flex-wrap items-center gap-2 text-[12px] text-[#9CA3AF]">
        <SourceChip s={r.source} />
        {r.project && <span className="inline-flex h-6 items-center gap-1 rounded-full bg-field px-2.5 font-semibold text-slate"><Icon name="folder" size={12} />{r.project}</span>}
        {r.owner_only && <span className="inline-flex h-6 items-center gap-1 rounded-full bg-field px-2.5 font-semibold text-slate"><Icon name="lock" size={12} />Owner only</span>}
        <span>{when(r.updated_at)}{r.author ? ` · ${r.author.split(" ")[0]}` : ""}</span>
      </div>
      {err && <p role="alert" className="text-[12.5px] text-[#B42318]">{err}</p>}
    </div>
  );
}

function AddMemory({ owner, onDone }: { owner: boolean; onDone: () => void }) {
  const [state, action, pending] = useActionState(async (s: AgentState, fd: FormData) => { const r = await addMemory(s, fd); if (r.ok) onDone(); return r; }, {});
  return (
    <motion.form action={action} initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} transition={{ duration: 0.25, ease: EASE }} className="overflow-hidden">
      <div className="flex flex-col gap-3 rounded-[22px] bg-white p-4 md:p-5">
        <label className="flex flex-col gap-1.5"><span className="text-[13px] font-bold">What should the agent remember?</span>
          <textarea name="content" autoFocus rows={2} required placeholder="e.g. Ada at Bright Homes prefers afternoon calls." className="w-full resize-none rounded-[14px] border border-line px-3 py-2.5 text-[14.5px] outline-none focus:border-forest-300" />
        </label>
        <div className="flex flex-wrap items-center gap-2">
          <select name="category" defaultValue="general" aria-label="Group" className="h-10 rounded-full border border-line bg-white px-3 text-[13px]">{GROUPS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
          {owner && <label className="inline-flex h-10 items-center gap-2 rounded-full bg-field px-3.5 text-[13px] font-semibold"><input type="checkbox" name="owner_only" className="accent-[#17603F]" />Owner only</label>}
          <button disabled={pending} className="ml-auto inline-flex h-10 items-center rounded-full bg-[#13241A] px-5 text-[13.5px] font-bold text-white disabled:opacity-60">{pending ? "Saving…" : "Save memory"}</button>
        </div>
        {state.error && <p role="alert" className="text-[13px] text-[#B42318]">{state.error}</p>}
      </div>
    </motion.form>
  );
}
