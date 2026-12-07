/* eslint-disable @next/next/no-img-element */
const LOCAL: Record<string, string> = {
  gmail: "gmail", googlecalendar: "google-calendar", googledrive: "google-drive", slack: "slack", notion: "notion", hubspot: "hubspot", telegram: "telegram",
};

/** The official app logo when we have it, Composio's logo next, a plain letter last. */
export function AppLogo({ toolkit, name, logo, size = 26 }: { toolkit: string; name: string; logo?: string | null; size?: number }) {
  const src = LOCAL[toolkit] ? `/logos/${LOCAL[toolkit]}.svg` : logo;
  if (src) return <img src={src} alt="" width={size} height={size} style={{ width: size, height: size, objectFit: "contain" }} />;
  return <span className="font-extrabold text-slate" style={{ fontSize: size * 0.7 }}>{name.charAt(0)}</span>;
}

export function TelegramLogo({ size = 18, title }: { size?: number; title?: string }) {
  return <img src="/logos/telegram.svg" alt={title ?? ""} title={title} width={size} height={size} className="shrink-0" style={{ width: size, height: size }} />;
}
