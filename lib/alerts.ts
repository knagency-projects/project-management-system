export type Alert = { id: string; kind: string; tone: "red" | "amber" | "blue" | "green" | "gray"; title: string; body: string | null; link: string | null; created_at: string; read_at: string | null };

export const ALERT_ICON: Record<string, string> = {
  assigned: "users", lead: "flag", stage: "arrowr", health: "alert", next_step: "flag", delivered: "check",
  extension: "cal", call: "video", due: "clock", overdue: "clock", quick_win: "spark", completed: "check", recording: "video",
};

export function timeAgo(iso: string, now = Date.now()) {
  const s = Math.max(0, Math.round((now - new Date(iso).getTime()) / 1000));
  if (s < 60) return "just now";
  const m = Math.round(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.round(h / 24);
  if (d < 7) return `${d}d ago`;
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "Africa/Lagos" });
}

export function dayGroup(iso: string) {
  const fmt = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: "Africa/Lagos" });
  const today = fmt(new Date());
  const yest = fmt(new Date(Date.now() - 86400000));
  const day = fmt(new Date(iso));
  return day === today ? "Today" : day === yest ? "Yesterday" : "Earlier";
}
