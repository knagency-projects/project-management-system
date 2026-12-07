"use client";
import { AnimatePresence, motion } from "motion/react";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { Icon } from "./ui";

/*
 * Autosaved drafts. A DraftForm saves what has been typed to this browser as you go, and
 * restores it when you come back. Plain inputs are restored directly; components that keep
 * their own state (money, phone, deliverables) read their saved value with useDraftValue.
 * Passwords and hidden fields are never saved.
 */

type Values = Record<string, string[]>;
type Stored = { values: Values; savedAt: number; submittedAt?: number };
type Ctx = { values: Values | null; version: number };

const DraftCtx = createContext<Ctx>({ values: null, version: 0 });
const PREFIX = "kn-draft:";

function read(key: string): Stored | null {
  try { const raw = localStorage.getItem(PREFIX + key); return raw ? (JSON.parse(raw) as Stored) : null; } catch { return null; }
}
function write(key: string, data: Stored | null) {
  try { if (data) localStorage.setItem(PREFIX + key, JSON.stringify(data)); else localStorage.removeItem(PREFIX + key); } catch { /* storage blocked: drafts just won't save */ }
}

/** For components that manage their own state: the saved values for a field name, and a counter that changes on restore or delete. */
export function useDraftValue(name: string) {
  const { values, version } = useContext(DraftCtx);
  return { saved: values?.[name] ?? null, version };
}

function ago(ts: number) {
  const m = Math.round((Date.now() - ts) / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  return h < 24 ? `${h} hour${h === 1 ? "" : "s"} ago` : new Date(ts).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

export function DraftForm({ draftKey, action, className, children }: { draftKey: string; action: (fd: FormData) => void | Promise<void>; className?: string; children: ReactNode }) {
  const form = useRef<HTMLFormElement>(null);
  const [ctx, setCtx] = useState<Ctx>({ values: null, version: 0 });
  const [restoredAt, setRestoredAt] = useState<number | null>(null);
  const [savedAt, setSavedAt] = useState<number | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Restore on arrival. A draft that was submitted is dropped, unless we came back with an error (the save failed).
  useEffect(() => {
    const d = read(draftKey);
    if (!d) return;
    const failed = new URLSearchParams(location.search).has("err");
    if (d.submittedAt && !failed) { write(draftKey, null); return; }
    if (d.submittedAt) write(draftKey, { values: d.values, savedAt: d.savedAt });
    const f = form.current;
    if (f) {
      const names = new Set(Array.from(f.querySelectorAll<HTMLElement>("[name]")).map((el) => el.getAttribute("name")!));
      names.forEach((name) => {
        const els = Array.from(f.querySelectorAll<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>(`[name="${CSS.escape(name)}"]`)).filter((el) => !el.closest("[data-draft-controlled]") && el.type !== "hidden" && el.type !== "password");
        const vals = d.values[name] ?? [];
        els.forEach((el, i) => {
          if (el instanceof HTMLInputElement && (el.type === "checkbox" || el.type === "radio")) el.checked = vals.includes(el.value);
          else if (vals[i] !== undefined) el.value = vals[i];
        });
      });
    }
    setCtx((c) => ({ values: d.values, version: c.version + 1 }));
    setRestoredAt(d.savedAt);
  }, [draftKey]);

  const save = useCallback(() => {
    const f = form.current;
    if (!f) return;
    const values: Values = {};
    const skip = new Set(Array.from(f.querySelectorAll<HTMLInputElement>('input[type="password"], input[type="hidden"]:not([data-draft-keep])')).map((el) => el.name));
    new FormData(f).forEach((v, k) => { if (typeof v === "string" && !skip.has(k)) (values[k] ||= []).push(v); });
    const hasText = Object.values(values).some((arr) => arr.some((v) => v.trim() && v !== "on"));
    if (!hasText) { write(draftKey, null); setSavedAt(null); return; }
    const now = Date.now();
    write(draftKey, { values, savedAt: now });
    setSavedAt(now);
  }, [draftKey]);

  const onEdit = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(save, 500);
  };

  const discard = () => {
    if (timer.current) clearTimeout(timer.current);
    write(draftKey, null);
    form.current?.reset();
    setCtx((c) => ({ values: null, version: c.version + 1 }));
    setRestoredAt(null);
    setSavedAt(null);
  };

  const onSubmit = () => {
    if (timer.current) clearTimeout(timer.current);
    save();
    const d = read(draftKey);
    if (d) write(draftKey, { ...d, submittedAt: Date.now() });
  };

  return (
    <DraftCtx.Provider value={ctx}>
      <AnimatePresence initial={false}>
        {(restoredAt || savedAt) && (
          <motion.div key="draft-bar" initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }}
            className={`flex flex-wrap items-center gap-x-3 gap-y-1 rounded-2xl px-4 py-2.5 text-[13px] ${restoredAt ? "bg-[#E8F0FE] text-[#1D4ED8]" : "bg-white text-slate"}`} role="status">
            <Icon name={restoredAt ? "file" : "check"} size={15} stroke={2} />
            <span className="font-semibold">{restoredAt ? `Draft restored from ${ago(restoredAt)}` : `Draft saved ${savedAt ? ago(savedAt) : ""}`}</span>
            <span className="hidden opacity-80 sm:inline">{restoredAt ? "Pick up where you left off." : "It stays here if you leave this page."}</span>
            <button type="button" onClick={discard} className="ml-auto inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-semibold text-[#B42318] transition hover:bg-[#FDECEC]">
              <Icon name="x" size={13} stroke={2.4} />Delete draft
            </button>
          </motion.div>
        )}
      </AnimatePresence>
      <form ref={form} action={action} onInput={onEdit} onChange={onEdit} onClick={onEdit} onSubmit={onSubmit} className={className}>
        {children}
      </form>
    </DraftCtx.Provider>
  );
}
