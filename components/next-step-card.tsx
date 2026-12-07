"use client";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { nextStepDoneAction, updateProjectAction } from "@/app/(app)/actions";
import { PrettySelect, type Option } from "./pretty-select";
import { SubmitButton } from "./pending";
import { Avatar, Icon } from "./ui";
import { EASE } from "./motion";

type Person = { id: string; full_name: string; avatar_url: string | null };

/** The green "Next step" box. Click the text (or the pencil) to edit it in place; "Done, set next" finishes it and sets the following one. */
export function NextStepCard({ projectId, version, nextAction, ownerId, people }: { projectId: string; version: number; nextAction: string | null; ownerId: string | null; people: Person[] }) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(nextAction ?? "");
  const [owner, setOwner] = useState(ownerId ?? "");
  const area = useRef<HTMLTextAreaElement>(null);
  const form = useRef<HTMLFormElement>(null);
  const ownerName = people.find((p) => p.id === ownerId)?.full_name;

  useEffect(() => { setText(nextAction ?? ""); setOwner(ownerId ?? ""); }, [nextAction, ownerId]);
  // Escape cancels from anywhere while editing (the owner menu included).
  useEffect(() => {
    if (!editing) return;
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape" && !document.querySelector("[role=listbox]")) cancel(); };
    document.addEventListener("keydown", esc);
    return () => document.removeEventListener("keydown", esc);
  }); // eslint-disable-line react-hooks/exhaustive-deps

  // The box appears after a short fade, so focus it when it actually mounts.
  const mountArea = (el: HTMLTextAreaElement | null) => {
    area.current = el;
    if (!el || document.activeElement === el) return;
    el.focus(); el.setSelectionRange(el.value.length, el.value.length);
    el.style.height = "auto"; el.style.height = `${el.scrollHeight}px`;
  };

  const cancel = () => { setText(nextAction ?? ""); setOwner(ownerId ?? ""); setEditing(false); };
  const options: Option[] = [
    { value: "", label: "Nobody yet", icon: <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-field text-faint"><Icon name="users" size={12} /></span> },
    ...people.map((p) => ({ value: p.id, label: p.full_name, icon: <Avatar name={p.full_name} src={p.avatar_url} size={24} /> })),
  ];

  return (
    <section className="flex flex-col gap-4 rounded-[24px] bg-forest-700 p-5 text-white sm:p-6">
      <div className="flex items-center gap-2 text-[13px] font-semibold uppercase tracking-wide text-forest-100">
        <Icon name="flag" size={15} stroke={2} />Next step{ownerName ? ` · ${ownerName}` : ""}
      </div>

      <AnimatePresence mode="wait" initial={false}>
        {editing ? (
          <motion.form key="edit" ref={form} action={updateProjectAction} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.18, ease: EASE }} className="flex flex-col gap-3">
            <input type="hidden" name="id" value={projectId} />
            <input type="hidden" name="version" value={version} />
            <input type="hidden" name="next_action_owner" value={owner} />
            <textarea ref={mountArea} name="next_action" value={text} rows={1} aria-label="Next step"
              onChange={(e) => { setText(e.target.value); e.target.style.height = "auto"; e.target.style.height = `${e.target.scrollHeight}px`; }}
              onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); form.current?.requestSubmit(); } }}
              placeholder="What happens next?"
              className="w-full resize-none rounded-2xl bg-white/10 px-4 py-3 text-xl font-extrabold leading-snug text-white outline-none ring-2 ring-white/30 placeholder:text-forest-100 focus:ring-lime sm:text-2xl" />
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="h-10 min-w-[200px] rounded-full bg-white text-ink">
                <PrettySelect value={owner} onChange={setOwner} options={options} label="Who owns this step" searchable searchPlaceholder="Search the team"
                  className="h-full px-3" menuClassName="w-[260px]"
                  renderValue={(o) => <>{o?.icon}<span className="truncate text-sm font-semibold">{o?.value ? o.label : "Who does it?"}</span></>} />
              </div>
              <SubmitButton icon="check" pendingText="Saving..." className="inline-flex h-10 items-center gap-2 rounded-full bg-lime px-4 text-sm font-bold text-forest-900">Save</SubmitButton>
              <button type="button" onClick={cancel} className="h-10 rounded-full px-3 text-sm font-semibold text-forest-100 hover:bg-white/10">Cancel</button>
              <span className="hidden text-xs text-forest-100 sm:inline">Enter to save · Esc to cancel</span>
            </div>
          </motion.form>
        ) : (
          <motion.button key="view" type="button" onClick={() => setEditing(true)} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }}
            aria-label="Edit the next step"
            className="group -mx-2 flex items-start gap-3 rounded-2xl px-2 py-1 text-left transition hover:bg-white/5">
            <span className={`flex-1 text-xl font-extrabold leading-snug sm:text-2xl ${nextAction ? "" : "text-forest-100"}`}>{nextAction ?? "No next step yet. Click here to add one."}</span>
            <span className="mt-1 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/10 text-forest-100 transition group-hover:bg-white/20 group-hover:text-white">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16v4z M13.5 6.5l4 4" /></svg>
            </span>
          </motion.button>
        )}
      </AnimatePresence>

      {!editing && (
        <form action={nextStepDoneAction} className="flex flex-col gap-3 border-t border-white/10 pt-4 sm:flex-row">
          <input type="hidden" name="id" value={projectId} />
          <input name="next_action" placeholder="Finished? Write the step after this one" aria-label="The step after this one" className="h-11 flex-1 rounded-full bg-white/10 px-4 text-sm text-white outline-none placeholder:text-forest-100 focus:bg-white/20" />
          <SubmitButton icon="check" pendingText="Saving..." className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-lime px-5 text-sm font-bold text-forest-900">Done, set next</SubmitButton>
        </form>
      )}
    </section>
  );
}
