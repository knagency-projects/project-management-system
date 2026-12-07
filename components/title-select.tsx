"use client";
import { useEffect, useState } from "react";
import { TITLES } from "@/lib/constants";
import { useDraftValue } from "./draft";
import { PrettySelect, type Option } from "./pretty-select";

const OPTIONS: Option[] = [{ value: "", label: "None" }, ...TITLES.map((t) => ({ value: t, label: t }))];

/** Mr, Mrs, Dr... in the styled dropdown. Submits under `name`. */
export function TitleSelect({ name, label = "Title" }: { name: string; label?: string }) {
  const [value, setValue] = useState("");
  const { saved, version } = useDraftValue(name);
  useEffect(() => { if (version) setValue(saved?.[0] ?? ""); }, [version]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="flex min-w-0 flex-col gap-2" data-draft-controlled>
      <span className="text-[13px] font-bold">{label}</span>
      <div className="h-12 rounded-2xl border-[1.5px] border-transparent bg-field transition-colors focus-within:border-forest-700 focus-within:bg-white">
        <PrettySelect value={value} onChange={setValue} options={OPTIONS} label={label} className="h-full px-4" menuClassName="w-full min-w-[160px]"
          renderValue={(o) => <span className={o && o.value ? "font-semibold" : "text-faint"}>{o?.label ?? "None"}</span>} />
      </div>
      <input type="hidden" name={name} value={value} data-draft-keep />
    </div>
  );
}
