"use client";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useMemo, useState } from "react";
import { useDraftValue } from "./draft";
import { PrettySelect, type Option } from "./pretty-select";
import { Avatar, Icon } from "./ui";
import { EASE } from "./motion";

type Person = { id: string; full_name: string; title: string | null; avatar_url: string | null; role: "owner" | "team" };

/**
 * Project lead + "Also working on it".
 * The second list never shows the chosen lead, and never shows the owner (Kenny already sees every project).
 */
export function PeoplePicker({ people }: { people: Person[] }) {
  const [lead, setLead] = useState("");
  const [crew, setCrew] = useState<string[]>([]);
  const savedLead = useDraftValue("lead_id");
  const savedCrew = useDraftValue("collaborators");
  useEffect(() => {
    if (!savedLead.version) return;
    setLead(savedLead.saved?.[0] ?? "");
    setCrew(savedCrew.saved ?? []);
  }, [savedLead.version]); // eslint-disable-line react-hooks/exhaustive-deps

  const leadOptions = useMemo<Option[]>(() => [
    { value: "", label: "Choose later", icon: <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-field text-faint"><Icon name="users" size={14} /></span> },
    ...people.map((p) => ({ value: p.id, label: p.full_name, meta: p.role === "owner" ? "Owner" : p.title ?? undefined, icon: <Avatar name={p.full_name} src={p.avatar_url} size={28} />, keywords: p.title ?? "" })),
  ], [people]);

  const others = people.filter((p) => p.role !== "owner" && p.id !== lead);
  const pickLead = (id: string) => { setLead(id); setCrew((c) => c.filter((x) => x !== id)); };
  const toggle = (id: string) => setCrew((c) => (c.includes(id) ? c.filter((x) => x !== id) : [...c, id]));

  return (
    <div className="flex flex-col gap-5" data-draft-controlled>
      <div className="flex flex-col gap-2">
        <span className="text-[13px] font-bold">Project lead</span>
        <div className="h-12 rounded-2xl border-[1.5px] border-transparent bg-field transition-colors focus-within:border-forest-700 focus-within:bg-white">
          <PrettySelect value={lead} onChange={pickLead} options={leadOptions} label="Project lead" searchable searchPlaceholder="Search the team"
            className="h-full px-3" menuClassName="w-full min-w-[280px]"
            renderValue={(o) => o && o.value ? <>{o.icon}<span className="truncate font-semibold">{o.label}</span></> : <span className="text-faint">Choose later</span>} />
        </div>
        <input type="hidden" name="lead_id" value={lead} data-draft-keep />
      </div>

      <fieldset className="flex flex-col gap-2.5">
        <legend className="mb-2.5 text-[13px] font-bold">Also working on it</legend>
        {others.length === 0 ? (
          <p className="rounded-2xl bg-field px-4 py-3 text-[13px] text-slate">No other team members yet. Invite people from the Team page and they&apos;ll show up here.</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            <AnimatePresence initial={false}>
              {others.map((p) => {
                const on = crew.includes(p.id);
                return (
                  <motion.button key={p.id} type="button" layout initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }} transition={{ duration: 0.2, ease: EASE }}
                    onClick={() => toggle(p.id)} aria-pressed={on}
                    className={`inline-flex h-10 items-center gap-2 rounded-full pl-1.5 pr-3.5 text-sm font-semibold transition-colors ${on ? "bg-forest-700 text-white" : "bg-field text-ink hover:bg-[#E9ECEA]"}`}>
                    <Avatar name={p.full_name} src={p.avatar_url} size={28} />
                    {p.full_name}
                    {on && <Icon name="check" size={14} stroke={2.6} />}
                  </motion.button>
                );
              })}
            </AnimatePresence>
          </div>
        )}
        {crew.filter((id) => others.some((p) => p.id === id)).map((id) => <input key={id} type="hidden" name="collaborators" value={id} data-draft-keep />)}
      </fieldset>
    </div>
  );
}
