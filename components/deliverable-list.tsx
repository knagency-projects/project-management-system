"use client";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { useDraftValue } from "./draft";
import { Icon } from "./ui";
import { EASE } from "./motion";

type Row = { id: number; value: string };

/** Numbered deliverable fields: "+ Add deliverable" adds a row, Enter jumps to a new row, the x removes one. */
export function DeliverableList({ name = "deliverable" }: { name?: string }) {
  const next = useRef(2);
  const [rows, setRows] = useState<Row[]>([{ id: 1, value: "" }]);
  const refs = useRef<Map<number, HTMLInputElement>>(new Map());
  const { saved, version } = useDraftValue(name);
  useEffect(() => {
    if (!version) return;
    const vals = saved?.length ? saved : [""];
    setRows(vals.map((value) => ({ id: next.current++, value })));
  }, [version]); // eslint-disable-line react-hooks/exhaustive-deps

  const add = () => {
    const id = next.current++;
    // Render the new row right away so the very next keystroke lands in it.
    flushSync(() => setRows((r) => [...r, { id, value: "" }]));
    refs.current.get(id)?.focus();
  };
  const remove = (id: number) => setRows((r) => (r.length === 1 ? [{ id: r[0].id, value: "" }] : r.filter((x) => x.id !== id)));

  return (
    <div className="flex flex-col gap-3" data-draft-controlled>
      <span className="text-[13px] font-bold">Deliverables</span>
      <ul className="flex flex-col gap-2.5">
        <AnimatePresence initial={false}>
          {rows.map((row, i) => (
            <motion.li key={row.id} layout initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, height: 0 }} transition={{ duration: 0.25, ease: EASE }} className="flex items-center gap-2.5">
              <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-forest-50 text-[13px] font-extrabold text-forest-700">{i + 1}</span>
              <input
                ref={(el) => { if (el) refs.current.set(row.id, el); else refs.current.delete(row.id); }}
                name={name}
                value={row.value}
                onChange={(e) => setRows((r) => r.map((x) => (x.id === row.id ? { ...x, value: e.target.value } : x)))}
                onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); if (row.value.trim()) add(); } }}
                aria-label={`Deliverable ${i + 1}`}
                placeholder={`Deliverable ${i + 1}, e.g. ${["Lead qualifier agent", "CRM sync", "Weekly report", "WhatsApp follow-up"][i % 4]}`}
                className="h-12 min-w-0 flex-1 rounded-2xl border-[1.5px] border-transparent bg-field px-4 text-[15px] outline-none focus:border-forest-700 focus:bg-white"
              />
              <button type="button" onClick={() => remove(row.id)} aria-label={`Remove deliverable ${i + 1}`} className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-faint transition hover:bg-[#FDECEC] hover:text-[#B42318]">
                <Icon name="x" size={16} stroke={2} />
              </button>
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>
      <button type="button" onClick={add} className="inline-flex h-11 w-fit items-center gap-2 rounded-full border-[1.5px] border-dashed border-forest-300 px-4 text-sm font-semibold text-forest-700 transition hover:bg-forest-50">
        <Icon name="plus" size={16} stroke={2.2} />Add deliverable
      </button>
      <span className="text-xs text-faint">Press Enter to add the next one. Empty rows are skipped.</span>
    </div>
  );
}
