"use client";
import { useEffect, useState } from "react";
import { useDraftValue } from "./draft";

export const COUNTRIES: { code: string; dial: string; name: string }[] = [
  { code: "NG", dial: "+234", name: "Nigeria" },
  { code: "GH", dial: "+233", name: "Ghana" },
  { code: "KE", dial: "+254", name: "Kenya" },
  { code: "ZA", dial: "+27", name: "South Africa" },
  { code: "GB", dial: "+44", name: "United Kingdom" },
  { code: "US", dial: "+1", name: "United States / Canada" },
  { code: "AE", dial: "+971", name: "United Arab Emirates" },
  { code: "DE", dial: "+49", name: "Germany" },
  { code: "FR", dial: "+33", name: "France" },
  { code: "NL", dial: "+31", name: "Netherlands" },
  { code: "IE", dial: "+353", name: "Ireland" },
  { code: "IN", dial: "+91", name: "India" },
  { code: "SA", dial: "+966", name: "Saudi Arabia" },
  { code: "QA", dial: "+974", name: "Qatar" },
  { code: "RW", dial: "+250", name: "Rwanda" },
  { code: "EG", dial: "+20", name: "Egypt" },
  { code: "AU", dial: "+61", name: "Australia" },
];

/** Country code picker + number. Submits one value, e.g. "+234 803 123 4567", under `name`. */
export function PhoneInput({ label = "Phone", name }: { label?: string; name: string }) {
  const [country, setCountry] = useState("NG");
  const [num, setNum] = useState("");
  const code = useDraftValue(`${name}_country`);
  const saved = useDraftValue(`${name}_number`);
  useEffect(() => { if (code.version) { setCountry(code.saved?.[0] ?? "NG"); setNum(saved.saved?.[0] ?? ""); } }, [code.version]); // eslint-disable-line react-hooks/exhaustive-deps
  const dial = COUNTRIES.find((c) => c.code === country)?.dial ?? "+234";
  // People often type their local 0 (0803...); drop it once a country code is chosen.
  const digits = num.replace(/[^\d ]/g, "").trim().replace(/^0+/, "");
  return (
    <div className="flex min-w-0 flex-col gap-2" data-draft-controlled>
      <span className="text-[13px] font-bold">{label}</span>
      <div className="flex h-12 items-center rounded-2xl border-[1.5px] border-transparent bg-field focus-within:border-forest-700 focus-within:bg-white">
        <select name={`${name}_country`} value={country} onChange={(e) => setCountry(e.target.value)} aria-label="Country code"
          className="h-full rounded-l-2xl bg-transparent pl-3.5 pr-1 text-[15px] font-semibold outline-none">
          {COUNTRIES.map((c) => <option key={c.code} value={c.code}>{c.code} {c.dial}</option>)}
        </select>
        <span className="h-6 w-px bg-line" aria-hidden="true" />
        <input name={`${name}_number`} type="tel" inputMode="tel" autoComplete="tel-national" value={num} onChange={(e) => setNum(e.target.value)} placeholder="803 123 4567" aria-label={`${label} number`}
          className="h-full min-w-0 flex-1 bg-transparent px-3 text-[15px] outline-none" />
      </div>
      <input type="hidden" name={name} value={digits ? `${dial} ${digits}` : ""} />
    </div>
  );
}

