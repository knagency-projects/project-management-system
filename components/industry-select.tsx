"use client";
import { useEffect, useMemo, useState } from "react";
import { INDUSTRIES } from "@/lib/constants";
import { useDraftValue } from "./draft";
import { PrettySelect, type Option } from "./pretty-select";

/** Searchable industry list; if it isn't there, type it and choose "Add …". Submits under `name`. */
export function IndustrySelect({ name = "industry", label = "Industry", defaultValue = "" }: { name?: string; label?: string; defaultValue?: string | null }) {
  const [value, setValue] = useState(defaultValue ?? "");
  const { saved, version } = useDraftValue(name);
  useEffect(() => { if (version) setValue(saved?.[0] ?? ""); }, [version]); // eslint-disable-line react-hooks/exhaustive-deps
  const options = useMemo<Option[]>(() => {
    const list = INDUSTRIES.map((i) => ({ value: i, label: i }));
    return value && !INDUSTRIES.includes(value) ? [{ value, label: value }, ...list] : list;
  }, [value]);
  return (
    <div className="flex min-w-0 flex-col gap-2" data-draft-controlled>
      <span className="text-[13px] font-bold">{label}</span>
      <div className="h-12 rounded-2xl border-[1.5px] border-transparent bg-field transition-colors focus-within:border-forest-700 focus-within:bg-white">
        <PrettySelect value={value} onChange={setValue} options={options} label={label} searchable creatable searchPlaceholder="Search industries or type your own"
          className="h-full px-4" menuClassName="w-full min-w-[280px]" placeholder="Choose or type an industry"
          renderValue={(o) => o ? <span className="truncate font-semibold">{o.label}</span> : <span className="text-faint">Choose or type an industry</span>} />
      </div>
      <input type="hidden" name={name} value={value} data-draft-keep />
    </div>
  );
}
