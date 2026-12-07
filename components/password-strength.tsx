"use client";

export type Strength = { score: 0 | 1 | 2 | 3 | 4; label: string; color: string; hint: string };

/** Scores a password from 0 (empty) to 4 (very strong). Under 10 characters is always Weak, since that is the minimum we accept. */
export function scorePassword(pw: string): Strength {
  if (!pw) return { score: 0, label: "", color: "#E5E7EB", hint: "Use at least 10 characters." };
  const variety = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((r) => r.test(pw)).length;
  const repeats = /(.)\1{2,}/.test(pw) || /^(?:password|qwerty|123456|abcdef)/i.test(pw);
  if (pw.length < 10) return { score: 1, label: "Weak", color: "#B42318", hint: `Add ${10 - pw.length} more character${10 - pw.length === 1 ? "" : "s"}.` };
  let points = 2;
  if (pw.length >= 14) points++;
  if (variety >= 3) points++;
  if (repeats) points--;
  if (points <= 1) return { score: 1, label: "Weak", color: "#B42318", hint: "Avoid repeated or common patterns." };
  if (points === 2) return { score: 2, label: "Fair", color: "#D97706", hint: "Mix in capitals, numbers or symbols to make it stronger." };
  if (points === 3) return { score: 3, label: "Strong", color: "#2E8A5C", hint: "Good password." };
  return { score: 4, label: "Very strong", color: "#17603F", hint: "Great password." };
}

export function PasswordStrength({ password }: { password: string }) {
  const s = scorePassword(password);
  return (
    <div className="flex flex-col gap-2" aria-live="polite">
      <div className="flex gap-1.5" aria-hidden="true">
        {[1, 2, 3, 4].map((i) => (
          <span key={i} className="h-1.5 flex-1 rounded-full transition-colors duration-300" style={{ background: i <= s.score ? s.color : "#E5E7EB" }} />
        ))}
      </div>
      <div className="flex items-center justify-between gap-3 text-xs">
        <span className="text-[#6B7A70]">{s.hint}</span>
        {s.label && <span className="shrink-0 font-semibold" style={{ color: s.color }}>{s.label}</span>}
      </div>
    </div>
  );
}
