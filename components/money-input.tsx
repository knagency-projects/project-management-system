"use client";
import { useEffect, useState } from "react";
import { useDraftValue } from "./draft";

/** Groups digits with commas as you type (2500000 → 2,500,000). Allows up to 2 decimal places. */
export function formatMoney(raw: string) {
  const clean = raw.replace(/[^\d.]/g, "");
  const [whole, ...rest] = clean.split(".");
  const int = (whole || "").replace(/^0+(?=\d)/, "").replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  if (!rest.length) return int;
  return `${int || "0"}.${rest.join("").slice(0, 2)}`;
}

/** Spells a figure out in words, to double-check big numbers at a glance: 2,500,000 → "2.5 million". */
function inWords(raw: string) {
  const n = Number(raw.replace(/,/g, ""));
  if (!n || n < 1000) return "";
  const units: [number, string][] = [[1e9, "billion"], [1e6, "million"], [1e3, "thousand"]];
  for (const [v, w] of units) if (n >= v) return `${Number((n / v).toFixed(2)).toLocaleString("en-NG")} ${w} naira`;
  return "";
}

export function MoneyInput({ label, name, defaultValue, required, hint }: { label: string; name: string; defaultValue?: number | string | null; required?: boolean; hint?: string }) {
  const initial = defaultValue === null || defaultValue === undefined || defaultValue === "" ? "" : formatMoney(String(defaultValue));
  const [value, setValue] = useState(initial);
  const { saved, version } = useDraftValue(name);
  useEffect(() => { if (version) setValue(saved?.[0] ?? initial); }, [version]); // eslint-disable-line react-hooks/exhaustive-deps
  const words = inWords(value);
  return (
    <label className="flex min-w-0 flex-col gap-2" data-draft-controlled>
      <span className="text-[13px] font-bold">{label}</span>
      <span className="flex h-12 items-center gap-2 rounded-2xl border-[1.5px] border-transparent bg-field px-4 focus-within:border-forest-700 focus-within:bg-white">
        <span className="text-[15px] font-semibold text-faint" aria-hidden="true">₦</span>
        <input name={name} inputMode="decimal" autoComplete="off" required={required} value={value} placeholder="0"
          onChange={(e) => setValue(formatMoney(e.target.value))}
          className="min-w-0 flex-1 bg-transparent text-[15px] font-semibold tabular-nums outline-none" />
      </span>
      {(words || hint) && <span className="text-xs text-faint">{words || hint}</span>}
    </label>
  );
}
