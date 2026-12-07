"use client";
import { useEffect, useState } from "react";
import { ActivePill, readMotionPref, saveMotionPref, type MotionPref } from "./motion";

const OPTIONS: { value: MotionPref; label: string; note: string }[] = [
  { value: "device", label: "Follow my device", note: "Animations turn off if your phone or computer is set to reduce motion." },
  { value: "always", label: "Always animate", note: "Animations play even if your device is set to reduce motion." },
];

export function MotionSetting() {
  const [pref, setPref] = useState<MotionPref>("device");
  useEffect(() => setPref(readMotionPref()), []);
  const pick = (p: MotionPref) => { setPref(p); saveMotionPref(p); };
  return (
    <div className="flex flex-col gap-3">
      <div role="radiogroup" aria-label="Animations" className="grid grid-cols-2 rounded-full bg-field p-1">
        {OPTIONS.map((o) => (
          <button key={o.value} type="button" role="radio" aria-checked={pref === o.value} onClick={() => pick(o.value)}
            className={`relative isolate h-10 rounded-full text-sm font-semibold transition-colors ${pref === o.value ? "text-forest-700" : "text-slate"}`}>
            {pref === o.value && <ActivePill id="motion-pill" className="rounded-full bg-white shadow-sm" />}
            {o.label}
          </button>
        ))}
      </div>
      <p className="text-[13px] text-slate">{OPTIONS.find((o) => o.value === pref)?.note} This only applies in this browser.</p>
    </div>
  );
}
