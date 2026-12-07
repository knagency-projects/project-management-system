"use client";
import { useRef, useState } from "react";

/** One box per digit of a one-time code (6 by default). Typing moves forward, Backspace moves back, pasting fills every box and adds boxes for longer codes. */
export function CodeInput({ name = "code", length: initial = 6, onComplete }: { name?: string; length?: number; onComplete?: () => void }) {
  const [length, setLength] = useState(initial);
  const [digits, setDigits] = useState<string[]>(Array(initial).fill(""));
  const refs = useRef<(HTMLInputElement | null)[]>([]);

  const fill = (start: number, text: string) => {
    const all = text.replace(/\D/g, "");
    // Codes can be 6 to 10 digits depending on the project setting: a longer pasted code adds boxes instead of being cut off.
    const size = start === 0 && all.length > length && all.length <= 10 ? all.length : length;
    if (size !== length) setLength(size);
    const clean = all.slice(0, size - start).split("");
    if (!clean.length) return;
    const next = [...digits, ...Array(size - digits.length).fill("")];
    clean.forEach((d, k) => (next[start + k] = d));
    setDigits(next);
    const last = Math.min(start + clean.length, size - 1);
    refs.current[last]?.focus();
    if (next.every(Boolean)) setTimeout(() => onComplete?.(), 60);
  };

  return (
    <div className="flex flex-col gap-2">
      <span id="code-label" className="text-xs text-[#6B7A70]">Code from the email</span>
      <div role="group" aria-labelledby="code-label" className="flex justify-between gap-2">
        {digits.map((d, i) => (
          <input
            key={i}
            ref={(el) => { refs.current[i] = el; }}
            value={d}
            inputMode="numeric"
            autoComplete={i === 0 ? "one-time-code" : "off"}
            aria-label={`Digit ${i + 1} of ${length}`}
            autoFocus={i === 0}
            maxLength={length}
            onChange={(e) => {
              const v = e.target.value;
              if (v === "") { const n = [...digits]; n[i] = ""; setDigits(n); return; }
              fill(i, v.length === 2 && d ? v.replace(d, "") || d : v);
            }}
            onPaste={(e) => { e.preventDefault(); fill(0, e.clipboardData.getData("text")); }}
            onKeyDown={(e) => {
              if (e.key === "Backspace" && !digits[i] && i > 0) { refs.current[i - 1]?.focus(); const n = [...digits]; n[i - 1] = ""; setDigits(n); e.preventDefault(); }
              if (e.key === "ArrowLeft" && i > 0) refs.current[i - 1]?.focus();
              if (e.key === "ArrowRight" && i < length - 1) refs.current[i + 1]?.focus();
            }}
            onFocus={(e) => e.target.select()}
            className={`h-[60px] w-full min-w-0 ${length > 6 ? "max-w-[44px] text-[22px]" : "max-w-[54px]"} rounded-2xl border-[1.5px] text-center font-sans text-[26px] font-bold focus-visible:outline-none text-[#13241A] caret-[#17603F] outline-none transition focus:border-[#13241A] focus:bg-white focus:shadow-[0_0_0_4px_rgba(23,96,63,0.12)] ${d ? "border-transparent bg-[#E3F4EA]" : "border-transparent bg-[#F1F3F0]"}`}
          />
        ))}
      </div>
      <input type="hidden" name={name} value={digits.join("")} />
    </div>
  );
}
