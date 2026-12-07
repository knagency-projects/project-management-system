"use client";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { Icon } from "./ui";
import { EASE } from "./motion";

export type Option = { value: string; label: string; icon?: ReactNode; meta?: string; keywords?: string };

/**
 * A styled dropdown that replaces the browser's plain <select>.
 * Opens with a soft fade and scale, supports search, arrow keys, Enter, Escape and type-to-jump.
 * Controlled: the parent owns `value`; put a hidden input next to it to submit with a form.
 */
export function PrettySelect({ value, onChange, options, label, searchable, creatable, align = "left", searchPlaceholder = "Search country or code", renderValue, className = "", menuClassName = "", placeholder = "Choose", metaBelow = false }: {
  value: string; onChange: (v: string) => void; options: Option[]; label: string; searchable?: boolean;
  /** Offer "Add …" when the search finds no exact match, so people can type their own value. */
  creatable?: boolean; searchPlaceholder?: string;
  /** Open the menu lined up with the right edge (for controls near the right of the screen). */
  align?: "left" | "right";
  renderValue?: (o: Option | undefined) => ReactNode; className?: string; menuClassName?: string; placeholder?: string;
  /** Show each option's meta as a second line under its label (for longer notes). */
  metaBelow?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const id = useId();
  const selected = options.find((o) => o.value === value);

  const shown = useMemo<Option[]>(() => {
    const q = query.trim().toLowerCase().replace(/^\+/, "");
    const hits = !q ? options : options.filter((o) => `${o.label} ${o.meta ?? ""} ${o.keywords ?? ""}`.toLowerCase().replace(/\+/g, "").includes(q));
    const typed = query.trim();
    if (creatable && typed && !options.some((o) => o.label.toLowerCase() === typed.toLowerCase())) {
      return [...hits, { value: typed, label: `Add “${typed}”`, icon: <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-forest-50 text-forest-700"><Icon name="plus" size={14} stroke={2.4} /></span>, keywords: "__new__" }];
    }
    return hits;
  }, [options, query, creatable]);

  // Close when clicking anywhere else.
  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => { if (!root.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", away);
    return () => document.removeEventListener("mousedown", away);
  }, [open]);

  // On open: highlight the current choice and bring it into view.
  useEffect(() => {
    if (!open) { setQuery(""); return; }
    const i = Math.max(0, options.findIndex((o) => o.value === value));
    setActive(i);
    requestAnimationFrame(() => {
      if (searchable) search.current?.focus(); else list.current?.focus();
      list.current?.querySelector<HTMLElement>(`[data-i="${i}"]`)?.scrollIntoView({ block: "nearest" });
    });
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { list.current?.querySelector<HTMLElement>(`[data-i="${active}"]`)?.scrollIntoView({ block: "nearest" }); }, [active]);

  const choose = (o: Option | undefined) => {
    if (!o) return;
    onChange(o.value);
    setOpen(false);
    button.current?.focus();
  };

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") { e.preventDefault(); setActive((a) => Math.min(a + 1, shown.length - 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)); }
    else if (e.key === "Home") { e.preventDefault(); setActive(0); }
    else if (e.key === "End") { e.preventDefault(); setActive(shown.length - 1); }
    else if (e.key === "Enter") { e.preventDefault(); choose(shown[active]); }
    else if (e.key === "Escape" || e.key === "Tab") { setOpen(false); if (e.key === "Escape") button.current?.focus(); }
    else if (!searchable && e.key.length === 1) {
      const i = shown.findIndex((o) => o.label.toLowerCase().startsWith(e.key.toLowerCase()));
      if (i >= 0) setActive(i);
    }
  };

  return (
    <div ref={root} className={`relative ${className}`}>
      <button ref={button} type="button" aria-haspopup="listbox" aria-expanded={open} aria-controls={`${id}-list`} aria-label={label}
        onClick={() => setOpen((o) => !o)}
        onKeyDown={(e) => { if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); setOpen(true); } }}
        className="flex h-full w-full items-center gap-2 text-left text-[15px] outline-none">
        <span className="flex min-w-0 flex-1 items-center gap-2">{renderValue ? renderValue(selected) : selected ? <>{selected.icon}<span className="truncate font-semibold">{selected.label}</span></> : <span className="text-faint">{placeholder}</span>}</span>
        <motion.span animate={{ rotate: open ? 180 : 0 }} transition={{ duration: 0.25, ease: EASE }} className="shrink-0 text-faint">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
        </motion.span>
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -6, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -4, scale: 0.98 }}
            transition={{ duration: 0.2, ease: EASE }} style={{ transformOrigin: align === "right" ? "top right" : "top left" }}
            className={`absolute ${align === "right" ? "right-0" : "left-0"} top-[calc(100%+8px)] z-50 flex flex-col overflow-hidden rounded-[20px] border border-line bg-white p-1.5 shadow-[0_20px_50px_rgba(17,24,39,0.16)] ${menuClassName}`}>
            {searchable && (
              <div className="mb-1 flex h-11 shrink-0 items-center gap-2 rounded-[14px] bg-field px-3 text-faint">
                <Icon name="search" size={16} />
                <input ref={search} value={query} onChange={(e) => { setQuery(e.target.value); setActive(0); }} onKeyDown={onKey}
                  placeholder={searchPlaceholder} aria-label="Search" aria-controls={`${id}-list`} aria-activedescendant={shown[active] ? `${id}-${active}` : undefined}
                  className="min-w-0 flex-1 bg-transparent text-sm text-ink outline-none" />
              </div>
            )}
            <ul ref={list} id={`${id}-list`} role="listbox" aria-label={label} tabIndex={-1} onKeyDown={onKey}
              aria-activedescendant={shown[active] ? `${id}-${active}` : undefined}
              className={`no-scrollbar ${metaBelow ? "max-h-[340px]" : "max-h-[264px]"} overflow-y-auto outline-none`}>
              {shown.length === 0 && <li className="px-3 py-6 text-center text-sm text-faint">No match for “{query}”</li>}
              {shown.map((o, i) => {
                const isSel = o.value === value;
                return (
                  <li key={o.value || "none"} id={`${id}-${i}`} data-i={i} role="option" aria-selected={isSel}
                    onMouseEnter={() => setActive(i)} onMouseDown={(e) => e.preventDefault()} onClick={() => choose(o)}
                    className={`relative flex ${metaBelow && o.meta ? "min-h-[54px] py-2" : "h-11"} cursor-pointer items-center gap-3 rounded-[12px] px-3 text-sm transition-colors ${i === active ? "bg-field" : ""} ${isSel ? "font-bold text-forest-700" : o.keywords === "__new__" ? "font-semibold text-forest-700" : "text-ink"}`}>
                    {o.icon}
                    {metaBelow && o.meta ? (
                      <span className="flex min-w-0 flex-1 flex-col leading-tight"><span className="truncate">{o.label}</span><span className={`mt-1 truncate text-[12.5px] font-medium ${isSel ? "text-forest-700/80" : "text-faint"}`}>{o.meta}</span></span>
                    ) : <span className="min-w-0 flex-1 truncate">{o.label}</span>}
                    {o.meta && !metaBelow && <span className={`tabular-nums text-[13px] ${isSel ? "text-forest-700" : "text-faint"}`}>{o.meta}</span>}
                    <span className={`w-4 shrink-0 text-forest-700 transition-opacity ${isSel ? "opacity-100" : "opacity-0"}`}><Icon name="check" size={16} stroke={2.6} /></span>
                  </li>
                );
              })}
            </ul>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
