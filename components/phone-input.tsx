"use client";
import { useEffect, useState } from "react";
import type { FlagComponent } from "country-flag-icons/react/3x2";
import NG from "country-flag-icons/react/3x2/NG";
import GH from "country-flag-icons/react/3x2/GH";
import KE from "country-flag-icons/react/3x2/KE";
import ZA from "country-flag-icons/react/3x2/ZA";
import GB from "country-flag-icons/react/3x2/GB";
import US from "country-flag-icons/react/3x2/US";
import AE from "country-flag-icons/react/3x2/AE";
import DE from "country-flag-icons/react/3x2/DE";
import FR from "country-flag-icons/react/3x2/FR";
import NL from "country-flag-icons/react/3x2/NL";
import IE from "country-flag-icons/react/3x2/IE";
import IN from "country-flag-icons/react/3x2/IN";
import SA from "country-flag-icons/react/3x2/SA";
import QA from "country-flag-icons/react/3x2/QA";
import RW from "country-flag-icons/react/3x2/RW";
import EG from "country-flag-icons/react/3x2/EG";
import AU from "country-flag-icons/react/3x2/AU";
import CA from "country-flag-icons/react/3x2/CA";
import CM from "country-flag-icons/react/3x2/CM";
import BJ from "country-flag-icons/react/3x2/BJ";
import TG from "country-flag-icons/react/3x2/TG";
import SN from "country-flag-icons/react/3x2/SN";
import CI from "country-flag-icons/react/3x2/CI";
import UG from "country-flag-icons/react/3x2/UG";
import TZ from "country-flag-icons/react/3x2/TZ";
import ES from "country-flag-icons/react/3x2/ES";
import IT from "country-flag-icons/react/3x2/IT";
import CN from "country-flag-icons/react/3x2/CN";
import SG from "country-flag-icons/react/3x2/SG";
import { useDraftValue } from "./draft";
import { PrettySelect, type Option } from "./pretty-select";

type Country = { code: string; name: string; dial: string; Flag: FlagComponent };

/** Nigeria first, then the rest of Africa and common client countries. */
export const COUNTRIES: Country[] = [
  { code: "NG", name: "Nigeria", dial: "+234", Flag: NG },
  { code: "GH", name: "Ghana", dial: "+233", Flag: GH },
  { code: "KE", name: "Kenya", dial: "+254", Flag: KE },
  { code: "ZA", name: "South Africa", dial: "+27", Flag: ZA },
  { code: "GB", name: "United Kingdom", dial: "+44", Flag: GB },
  { code: "US", name: "United States", dial: "+1", Flag: US },
  { code: "AE", name: "United Arab Emirates", dial: "+971", Flag: AE },
  { code: "DE", name: "Germany", dial: "+49", Flag: DE },
  { code: "FR", name: "France", dial: "+33", Flag: FR },
  { code: "NL", name: "Netherlands", dial: "+31", Flag: NL },
  { code: "IE", name: "Ireland", dial: "+353", Flag: IE },
  { code: "IN", name: "India", dial: "+91", Flag: IN },
  { code: "SA", name: "Saudi Arabia", dial: "+966", Flag: SA },
  { code: "QA", name: "Qatar", dial: "+974", Flag: QA },
  { code: "RW", name: "Rwanda", dial: "+250", Flag: RW },
  { code: "EG", name: "Egypt", dial: "+20", Flag: EG },
  { code: "AU", name: "Australia", dial: "+61", Flag: AU },
  { code: "CA", name: "Canada", dial: "+1", Flag: CA },
  { code: "CM", name: "Cameroon", dial: "+237", Flag: CM },
  { code: "BJ", name: "Benin", dial: "+229", Flag: BJ },
  { code: "TG", name: "Togo", dial: "+228", Flag: TG },
  { code: "SN", name: "Senegal", dial: "+221", Flag: SN },
  { code: "CI", name: "Côte d'Ivoire", dial: "+225", Flag: CI },
  { code: "UG", name: "Uganda", dial: "+256", Flag: UG },
  { code: "TZ", name: "Tanzania", dial: "+255", Flag: TZ },
  { code: "ES", name: "Spain", dial: "+34", Flag: ES },
  { code: "IT", name: "Italy", dial: "+39", Flag: IT },
  { code: "CN", name: "China", dial: "+86", Flag: CN },
  { code: "SG", name: "Singapore", dial: "+65", Flag: SG },
];

export function FlagIcon({ code, size = 22 }: { code: string; size?: number }) {
  const c = COUNTRIES.find((x) => x.code === code);
  if (!c) return null;
  const F = c.Flag;
  return (
    <span className="inline-flex shrink-0 overflow-hidden rounded-[4px] shadow-[0_0_0_1px_rgba(17,24,39,0.08)]" style={{ width: size, height: Math.round(size * 2 / 3) }}>
      <F title={c.name} style={{ width: "100%", height: "100%", display: "block" }} />
    </span>
  );
}

const OPTIONS: Option[] = COUNTRIES.map((c) => ({ value: c.code, label: c.name, meta: c.dial, icon: <FlagIcon code={c.code} />, keywords: c.code }));

/** Flag + dial code picker joined to the number field. Submits one value, e.g. "+234 803 123 4567", under `name`. */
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
      <div className="flex h-12 items-center rounded-2xl border-[1.5px] border-transparent bg-field transition-colors focus-within:border-forest-700 focus-within:bg-white">
        <PrettySelect value={country} onChange={setCountry} options={OPTIONS} label="Country code" searchable
          className="h-full shrink-0 pl-3.5 pr-2.5" menuClassName="w-[320px] max-w-[calc(100vw-48px)]"
          renderValue={(o) => <><FlagIcon code={o?.value ?? "NG"} /><span className="font-semibold tabular-nums">{dial}</span></>} />
        <span className="h-6 w-px bg-[#D9DEDA]" aria-hidden="true" />
        <input name={`${name}_number`} type="tel" inputMode="tel" autoComplete="tel-national" value={num} onChange={(e) => setNum(e.target.value)} placeholder="803 123 4567" aria-label={`${label} number`}
          className="h-full min-w-0 flex-1 rounded-r-2xl bg-transparent px-3 text-[15px] tabular-nums outline-none" />
      </div>
      <input type="hidden" name={`${name}_country`} value={country} data-draft-keep />
      <input type="hidden" name={name} value={digits ? `${dial} ${digits}` : ""} />
    </div>
  );
}
