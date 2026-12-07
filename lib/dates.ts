export const TZ = "Africa/Lagos";

/** YYYY-MM-DD for an instant, in WAT. */
export function watDate(d: Date | string): string {
  const date = typeof d === "string" ? new Date(d) : d;
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
}

function parse(ymd: string): Date {
  const [y, m, d] = ymd.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}
function fmt(d: Date): string {
  return d.toISOString().slice(0, 10);
}
function isWeekday(d: Date) {
  const w = d.getUTCDay();
  return w !== 0 && w !== 6;
}

/** Day zero is `start`; counts the next Monday to Friday dates. No holiday calendar. */
export function addWorkingDays(start: string, n: number): string {
  const d = parse(start);
  let count = 0;
  while (count < n) {
    d.setUTCDate(d.getUTCDate() + 1);
    if (isWeekday(d)) count++;
  }
  return fmt(d);
}

/** Working days elapsed after `start` up to and including `today`. */
export function workingDaysUsed(start: string, today: string): number {
  const d = parse(start);
  const end = parse(today);
  let count = 0;
  while (d < end) {
    d.setUTCDate(d.getUTCDate() + 1);
    if (isWeekday(d)) count++;
  }
  return count;
}

/** Working days from `today` until `target` (0 if today, negative if past). */
export function workingDaysUntil(today: string, target: string): number {
  if (target === today) return 0;
  if (target < today) return -workingDaysUsed(target, today);
  return workingDaysUsed(today, target);
}

export function standardTargets(depositInstant: string) {
  const day0 = watDate(depositInstant);
  return { day0, preferred: addWorkingDays(day0, 14), final: addWorkingDays(day0, 21) };
}

/** Elapsed hours since the discovery call ended (quick-win clock). */
export function hoursSince(instant: string, now = new Date()): number {
  return Math.floor((now.getTime() - new Date(instant).getTime()) / 3_600_000);
}

export function niceDate(ymd: string | null | undefined, opts: Intl.DateTimeFormatOptions = { weekday: "short", day: "numeric", month: "short" }): string {
  if (!ymd) return "Not set";
  return new Intl.DateTimeFormat("en-GB", { ...opts, timeZone: "UTC" }).format(parse(ymd));
}

export function niceTime(instant: string): string {
  return new Intl.DateTimeFormat("en-GB", { timeZone: TZ, weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(instant)) + " WAT";
}

export function todayWAT() {
  return watDate(new Date());
}
