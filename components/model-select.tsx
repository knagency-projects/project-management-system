"use client";
import { useEffect, useMemo, useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { PrettySelect, type Option } from "./pretty-select";
import { Icon } from "./ui";

export const DEFAULT_MODEL = "gpt-6.2-sol";

/** Plain-English notes for the models people will most likely pick. Anything else from the account still shows. */
const KNOWN: { id: string; note: string }[] = [
  { id: "gpt-6.2-sol", note: "Recommended. Fast and sharp for everyday agent work" },
  { id: "gpt-6.2-astra", note: "Deepest thinking. Slower and costs more" },
  { id: "gpt-6.1-terra", note: "Quick and cheaper. A good balance" },
  { id: "gpt-6-luna", note: "Cheapest. Fine for simple questions" },
  { id: "gpt-6.1-sol", note: "Previous Sol" },
  { id: "gpt-6-astra", note: "Previous Astra" },
  { id: "gpt-5.6-sol", note: "Older generation" },
];

function pretty(id: string) {
  if (!id.startsWith("gpt-")) return id;
  const [num, ...rest] = id.slice(4).split("-");
  return ["GPT-" + num, ...rest.map((w) => (/^\d/.test(w) ? w : w.charAt(0).toUpperCase() + w.slice(1)))].join(" ");
}

function Badge({ star }: { star?: boolean }) {
  return (
    <span className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-[9px] ${star ? "bg-forest-700 text-white" : "bg-forest-50 text-forest-700"}`}>
      <Icon name={star ? "spark" : "brain"} size={14} stroke={2} />
    </span>
  );
}

/** The model picker on the ChatGPT card. Loads every model Kenny's ChatGPT plan can use. Submits under `name`. */
export function ModelSelect({ name, label, saved, hasKey }: { name: string; label: string; saved: string | null; hasKey: boolean }) {
  const [value, setValue] = useState(saved || DEFAULT_MODEL);
  const [live, setLive] = useState<{ id: string; created: number; label?: string | null }[] | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!hasKey) return;
    let off = false;
    setLoading(true);
    supabaseBrowser().functions.invoke("openai-models", { body: {} })
      .then(({ data, error }) => {
        if (off) return;
        if (error || data?.error) setNote("Couldn't load your account's models, so this is the main list.");
        else { setLive(data.models ?? []); if (data.note) setNote(data.note); }
      })
      .finally(() => { if (!off) setLoading(false); });
    return () => { off = true; };
  }, [hasKey]);

  const options = useMemo<Option[]>(() => {
    const known = new Map(KNOWN.map((k) => [k.id, k.note]));
    const ids = live && live.length ? live.map((m) => m.id) : KNOWN.map((k) => k.id);
    // Known models first in our order, then the rest newest first.
    const ordered = [...KNOWN.map((k) => k.id).filter((id) => ids.includes(id)), ...ids.filter((id) => !known.has(id))];
    if (value && !ordered.includes(value)) ordered.unshift(value);
    const created = new Map((live ?? []).map((m) => [m.id, m.created]));
    return ordered.map((id) => {
      const when = created.get(id);
      return {
        value: id,
        label: (live ?? []).find((m) => m.id === id)?.label || pretty(id),
        meta: known.get(id) ?? (when ? `Added ${new Date(when * 1000).toLocaleDateString("en-GB", { month: "short", year: "numeric" })}` : "Available on your plan"),
        keywords: id,
        icon: <Badge star={id === DEFAULT_MODEL} />,
      };
    });
  }, [live, value]);

  return (
    <div className="flex min-w-0 flex-col gap-2 sm:col-span-2">
      <span className="flex items-center gap-2 text-[13px] font-bold">{label}
        {loading && <span className="inline-flex items-center gap-1.5 text-[12px] font-medium text-faint"><span className="h-3 w-3 animate-spin rounded-full border-2 border-forest-100 border-t-forest-700" />Loading your models</span>}
        {!loading && live && live.length > 0 && <span className="text-[12px] font-medium text-faint">{live.length} available on your plan</span>}
      </span>
      <div className="h-14 rounded-2xl border-[1.5px] border-transparent bg-field transition-colors focus-within:border-forest-700 focus-within:bg-white">
        <PrettySelect value={value} onChange={setValue} options={options} label={label} searchable searchPlaceholder="Search models" metaBelow className="h-full px-3.5" menuClassName="w-full min-w-[300px]"
          renderValue={(o) => o ? (
            <span className="flex w-full min-w-0 items-center gap-2.5 overflow-hidden">
              <Badge star={o.value === DEFAULT_MODEL} />
              <span className="flex min-w-0 flex-1 flex-col items-start overflow-hidden leading-tight"><span className="w-full truncate text-left font-semibold">{o.label}</span><span className="w-full truncate text-left text-[12px] text-faint">{o.meta}</span></span>
            </span>
          ) : <span className="text-faint">Choose a model</span>} />
      </div>
      <input type="hidden" name={name} value={value} />
      <span className="text-[12px] text-faint">{note ?? (hasKey ? "Bigger models think better but use up the plan's allowance faster." : "Connect with ChatGPT to see every model your plan can use.")}</span>
    </div>
  );
}
