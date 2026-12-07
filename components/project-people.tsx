"use client";
import { AnimatePresence, motion } from "motion/react";
import { useState, useTransition } from "react";
import { addProjectPeople, removeProjectPerson } from "@/app/(app)/actions";
import { Avatar, Icon, Note } from "./ui";
import { Spinner } from "./pending";
import { EASE } from "./motion";

type Person = { id: string; full_name: string; title: string | null; avatar_url: string | null };

export function ProjectPeople({ projectId, lead, crew, candidates, canAdd, canRemove }: {
  projectId: string; lead: Person | null; crew: Person[]; candidates: Person[]; canAdd: boolean; canRemove: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);
  const [msg, setMsg] = useState<{ ok?: string; error?: string }>({});
  const [saving, startSave] = useTransition();
  const [removing, setRemoving] = useState<string | null>(null);
  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));

  const save = () => startSave(async () => {
    const r = await addProjectPeople(projectId, picked);
    setMsg(r);
    if (!r.error) { setPicked([]); setOpen(false); }
  });
  const remove = async (id: string) => {
    setRemoving(id);
    setMsg(await removeProjectPerson(projectId, id));
    setRemoving(null);
  };

  return (
    <section className="flex flex-col gap-4 rounded-[24px] bg-white p-5 sm:p-6">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-base font-extrabold">People</h2>
        {canAdd && candidates.length > 0 && (
          <button type="button" onClick={() => { setOpen(!open); setMsg({}); }} aria-expanded={open}
            className="inline-flex h-9 items-center gap-1.5 rounded-full bg-forest-50 px-3.5 text-[13px] font-bold text-forest-700 transition hover:bg-forest-100">
            <motion.span animate={{ rotate: open ? 45 : 0 }} transition={{ duration: 0.2 }} className="inline-flex"><Icon name="plus" size={14} stroke={2.4} /></motion.span>
            {open ? "Close" : "Add people"}
          </button>
        )}
      </div>

      <div className="flex items-center gap-3">
        {lead ? <Avatar name={lead.full_name} src={lead.avatar_url} size={40} /> : <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-[#FFF4E0] text-[#9A4A00]"><Icon name="alert" size={18} /></span>}
        <div className="flex flex-col"><span className="text-sm font-bold">{lead?.full_name ?? "No lead yet"}</span><span className="text-xs text-faint">Project lead{lead?.title ? ` · ${lead.title}` : ""}</span></div>
      </div>

      <ul className="flex flex-col gap-2.5">
        <AnimatePresence initial={false}>
          {crew.map((m) => (
            <motion.li key={m.id} layout initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, height: 0 }} transition={{ duration: 0.25, ease: EASE }} className="group flex items-center gap-3">
              <Avatar name={m.full_name} src={m.avatar_url} size={34} />
              <div className="flex min-w-0 flex-1 flex-col"><span className="truncate text-sm font-semibold">{m.full_name}</span>{m.title && <span className="truncate text-xs text-faint">{m.title}</span>}</div>
              {canRemove && (
                <button type="button" onClick={() => remove(m.id)} disabled={removing === m.id} aria-label={`Remove ${m.full_name} from this project`}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full text-faint opacity-100 transition hover:bg-[#FDECEC] hover:text-[#B42318] sm:opacity-0 sm:group-hover:opacity-100 sm:focus:opacity-100">
                  {removing === m.id ? <Spinner size={14} /> : <Icon name="x" size={14} stroke={2.2} />}
                </button>
              )}
            </motion.li>
          ))}
        </AnimatePresence>
        {crew.length === 0 && <li className="text-[13px] text-slate">Nobody else is on this project yet.</li>}
      </ul>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.3, ease: EASE }} className="overflow-hidden">
            <div className="flex flex-col gap-3 rounded-2xl bg-canvas p-3.5">
              <span className="text-[13px] font-bold">Who else is working on it?</span>
              <div className="flex flex-wrap gap-2">
                {candidates.map((p) => {
                  const on = picked.includes(p.id);
                  return (
                    <button key={p.id} type="button" onClick={() => toggle(p.id)} aria-pressed={on}
                      className={`inline-flex h-10 items-center gap-2 rounded-full pl-1.5 pr-3.5 text-sm font-semibold transition-colors ${on ? "bg-forest-700 text-white" : "bg-white text-ink hover:bg-field"}`}>
                      <Avatar name={p.full_name} src={p.avatar_url} size={28} />{p.full_name}{on && <Icon name="check" size={14} stroke={2.6} />}
                    </button>
                  );
                })}
              </div>
              <button type="button" onClick={save} disabled={!picked.length || saving}
                className="inline-flex h-10 w-fit items-center gap-2 rounded-full bg-forest-700 px-4 text-sm font-semibold text-white transition hover:bg-forest-900 disabled:opacity-50">
                {saving ? <Spinner size={14} /> : <Icon name="plus" size={14} stroke={2.4} />}
                {saving ? "Adding..." : picked.length > 1 ? `Add ${picked.length} people` : "Add to project"}
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {(msg.ok || msg.error) && <Note tone={msg.error ? "red" : "green"} icon={msg.error ? "alert" : "check"}>{msg.error ?? msg.ok}</Note>}
    </section>
  );
}
