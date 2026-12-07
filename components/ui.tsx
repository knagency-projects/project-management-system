import Link from "next/link";
import type { ReactNode } from "react";
import { TONES, type Tone } from "@/lib/constants";
import { SubmitButton } from "./pending";

const PATHS: Record<string, string> = {
  brain: "M9 4a3 3 0 0 0-3 3v.5A3 3 0 0 0 4 10.3a3 3 0 0 0 1 5.2A3 3 0 0 0 9 20a2.5 2.5 0 0 0 3-1.5V5.5A2.5 2.5 0 0 0 9 4z M15 4a3 3 0 0 1 3 3v.5a3 3 0 0 1 2 2.8 3 3 0 0 1-1 5.2A3 3 0 0 1 15 20a2.5 2.5 0 0 1-3-1.5",
  send: "M12 19V5 M6 11l6-6 6 6",
  sidebar: "M4 5h16v14H4z M10 5v14",
  edit: "M4 20h4L19 9l-4-4L4 16z M14 6l4 4",
  trash: "M5 7h14 M10 11v6 M14 11v6 M6 7l1 13h10l1-13 M9 7V4h6v3",
  copy: "M8 8h11v11H8z M5 16V5h11",
  refresh: "M20 11a8 8 0 1 0-2.3 5.7 M20 5v6h-6",
  at: "M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0z M16 12v1.5a2.5 2.5 0 0 0 5 0V12a9 9 0 1 0-3.5 7.1",
  stop: "M7 7h10v10H7z",
  grid: "M4 4h7v7H4z M13 4h7v7h-7z M4 13h7v7H4z M13 13h7v7h-7z",
  folder: "M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z",
  clients: "M4 21V5a1 1 0 0 1 1-1h9a1 1 0 0 1 1 1v16 M15 9h4a1 1 0 0 1 1 1v11 M8 8h3 M8 12h3 M8 16h3 M3 21h18",
  users: "M12.2 8a3.2 3.2 0 1 1-6.4 0 3.2 3.2 0 0 1 6.4 0z M3 20c0-3.3 2.7-5.5 6-5.5s6 2.2 6 5.5 M16 4.5a3 3 0 0 1 0 6 M18 14.5c1.8.6 3 2.3 3 4.5",
  bot: "M6 8h12a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2z M12 4v4 M9 13h.01 M15 13h.01",
  plug: "M9 3v5 M15 3v5 M6 8h12v3a6 6 0 0 1-12 0z M12 17v4",
  tool: "M14 7l3-3 3 3-3 3 M17 7L7 17 M4 20l3-3",
  search: "M11 18a7 7 0 1 1 0-14 7 7 0 0 1 0 14z M20 20l-4-4",
  bell: "M6 16v-5a6 6 0 0 1 12 0v5l1.5 2h-15z M10 20a2 2 0 0 0 4 0",
  mail: "M4 6h16v12H4z M4 7l8 6 8-6",
  plus: "M12 5v14 M5 12h14",
  cal: "M4 6h16v14H4z M4 10h16 M8 3v4 M16 3v4",
  video: "M3 7h12v10H3z M15 11l6-3v8l-6-3",
  clock: "M12 21a9 9 0 1 1 0-18 9 9 0 0 1 0 18z M12 7v5l3 2",
  check: "M5 12l4 4 10-10",
  alert: "M12 3l10 18H2z M12 10v4 M12 17h.01",
  lock: "M6 11h12v9H6z M8 11V8a4 4 0 0 1 8 0v3",
  file: "M7 3h7l5 5v13H7z M14 3v5h5",
  chev: "M9 6l6 6-6 6",
  back: "M15 6l-6 6 6 6",
  arrow: "M7 17L17 7 M9 7h8v8",
  arrowr: "M5 12h14 M13 6l6 6-6 6",
  flag: "M5 21V4 M5 4h11l-2 4 2 4H5",
  spark: "M12 3v4 M12 17v4 M3 12h4 M17 12h4 M6 6l2.5 2.5 M15.5 15.5L18 18 M6 18l2.5-2.5 M15.5 8.5L18 6",
  help: "M12 21a9 9 0 1 1 0-18 9 9 0 0 1 0 18z M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6v.6 M12 17h.01",
  cog: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z M19 12a7 7 0 0 0-.1-1.2l2-1.6-2-3.4-2.4 1a7 7 0 0 0-2-1.2L14 3h-4l-.5 2.6a7 7 0 0 0-2 1.2l-2.4-1-2 3.4 2 1.6A7 7 0 0 0 5 12c0 .4 0 .8.1 1.2l-2 1.6 2 3.4 2.4-1a7 7 0 0 0 2 1.2L10 21h4l.5-2.6a7 7 0 0 0 2-1.2l2.4 1 2-3.4-2-1.6c.1-.4.1-.8.1-1.2z",
  logout: "M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3 M10 17l-5-5 5-5 M5 12h11",
  menu: "M4 7h16 M4 12h16 M4 17h10",
  x: "M6 6l12 12 M18 6L6 18",
  dots: "M5 12h.01 M12 12h.01 M19 12h.01",
};

export function Icon({ name, size = 18, stroke = 1.8, className }: { name: keyof typeof PATHS | string; size?: number; stroke?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={name === "dots" ? 3 : stroke} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
      <path d={PATHS[name] ?? ""} />
    </svg>
  );
}

export function Logo({ size = 34, light = false }: { size?: number; light?: boolean }) {
  const bg = light ? "#FFFFFF" : "#17603F";
  const fg = light ? "#17603F" : "#FFFFFF";
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <circle cx="32" cy="32" r="32" fill={bg} />
      <path d="M32 19 L20 42 L44 42 Z" fill="none" stroke={light ? "#7FD3A0" : "#B9E5C9"} strokeWidth="3.5" strokeLinejoin="round" />
      <circle cx="32" cy="19" r="7" fill={fg} />
      <circle cx="20" cy="42" r="7" fill={fg} />
      <circle cx="44" cy="42" r="7" fill={light ? "#3FAE74" : "#7FD3A0"} />
    </svg>
  );
}

export function Chip({ tone, children, icon }: { tone: Tone; children: ReactNode; icon?: string }) {
  const t = TONES[tone];
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold" style={{ background: t.bg, color: t.fg }}>
      {icon ? <Icon name={icon} size={13} stroke={2} /> : <span className="h-1.5 w-1.5 rounded-full" style={{ background: t.fg }} />}
      {children}
    </span>
  );
}

const AV_COLORS = [["#FDE7D6", "#8A3B0B"], ["#DCE8FF", "#1D3F91"], ["#F6DCEB", "#7A1F52"], ["#DDF2E5", "#14532D"], ["#EDE4FF", "#4B2A99"], ["#FFF1C2", "#7A5200"]];
export function initials(name: string) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("");
}
export function Avatar({ name, size = 32, src }: { name: string; size?: number; src?: string | null }) {
  if (src) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={src} alt={name} title={name} width={size} height={size} className="shrink-0 rounded-full object-cover" style={{ width: size, height: size }} />;
  }
  const h = [...name].reduce((a, c) => a + c.charCodeAt(0), 0) % AV_COLORS.length;
  const [bg, fg] = AV_COLORS[h];
  return (
    <span title={name} className="inline-flex shrink-0 items-center justify-center rounded-full font-bold" style={{ width: size, height: size, background: bg, color: fg, fontSize: Math.round(size * 0.38) }}>
      {initials(name)}
    </span>
  );
}

export function Card({ children, className = "", title, right }: { children: ReactNode; className?: string; title?: ReactNode; right?: ReactNode }) {
  return (
    <section className={`flex min-w-0 flex-col gap-4 rounded-[24px] bg-white p-5 sm:p-6 ${className}`}>
      {(title || right) && (
        <div className="flex items-center justify-between gap-3">
          {title && <h2 className="text-base font-extrabold">{title}</h2>}
          {right}
        </div>
      )}
      {children}
    </section>
  );
}

export function PageHead({ title, sub, actions, crumb }: { title: ReactNode; sub?: ReactNode; actions?: ReactNode; crumb?: ReactNode }) {
  return (
    <div className="flex flex-col gap-3">
      {crumb && <div className="text-sm text-faint">{crumb}</div>}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1.5">
          <h1 className="text-[28px] font-extrabold leading-tight tracking-tight sm:text-[34px]">{title}</h1>
          {sub && <p className="text-[15px] leading-relaxed text-slate">{sub}</p>}
        </div>
        {actions && <div className="flex flex-wrap gap-2.5">{actions}</div>}
      </div>
    </div>
  );
}

type BtnProps = { children: ReactNode; href?: string; kind?: "primary" | "secondary" | "dark" | "soft" | "danger"; icon?: string; type?: "button" | "submit"; className?: string; name?: string; value?: string; disabled?: boolean; formAction?: (fd: FormData) => void | Promise<void> };
export function Btn({ children, href, kind = "primary", icon, type = "button", className = "", name, value, disabled, formAction }: BtnProps) {
  const styles: Record<string, string> = {
    primary: "bg-forest-700 text-white hover:bg-forest-900",
    secondary: "border border-line bg-white text-ink hover:bg-field",
    dark: "bg-[#13241A] text-white",
    soft: "bg-forest-50 text-forest-700",
    danger: "bg-[#FDECEC] text-[#B42318]",
  };
  const cls = `inline-flex h-11 items-center justify-center gap-2 whitespace-nowrap rounded-full px-5 text-sm font-semibold transition disabled:opacity-50 ${styles[kind]} ${className}`;
  const inner = (
    <>
      {icon && <Icon name={icon} size={16} stroke={2} />}
      {children}
    </>
  );
  if (href) return <Link href={href} className={cls}>{inner}</Link>;
  if (type === "submit") return <SubmitButton className={cls} name={name} value={value} disabled={disabled} formAction={formAction} icon={icon}>{children}</SubmitButton>;
  return <button type={type} className={cls} name={name} value={value} disabled={disabled} formAction={formAction}>{inner}</button>;
}

export function TextLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="inline-flex items-center gap-1 text-[13px] font-bold text-forest-700 hover:underline">
      {children}
      <Icon name="chev" size={14} stroke={2} />
    </Link>
  );
}

export function Field({ label, name, defaultValue, type = "text", placeholder, required, hint, textarea, rows = 3 }: { label: string; name: string; defaultValue?: string | number | null; type?: string; placeholder?: string; required?: boolean; hint?: string; textarea?: boolean; rows?: number }) {
  const cls = "w-full rounded-2xl border-[1.5px] border-transparent bg-field px-4 text-[15px] outline-none focus:border-forest-700 focus:bg-white";
  return (
    <label className="flex min-w-0 flex-col gap-2">
      <span className="text-[13px] font-bold">{label}</span>
      {textarea ? (
        <textarea name={name} defaultValue={defaultValue ?? ""} rows={rows} placeholder={placeholder} required={required} className={`${cls} py-3 leading-relaxed`} />
      ) : (
        <input name={name} type={type} defaultValue={defaultValue ?? ""} placeholder={placeholder} required={required} className={`${cls} h-12`} />
      )}
      {hint && <span className="text-xs text-faint">{hint}</span>}
    </label>
  );
}

export function Select({ label, name, options, defaultValue, required }: { label: string; name: string; options: { value: string; label: string }[]; defaultValue?: string | null; required?: boolean }) {
  return (
    <label className="flex min-w-0 flex-col gap-2">
      <span className="text-[13px] font-bold">{label}</span>
      <select name={name} defaultValue={defaultValue ?? ""} required={required} className="h-12 w-full rounded-2xl border-[1.5px] border-transparent bg-field px-4 text-[15px] outline-none focus:border-forest-700">
        {options.map((o) => (
          <option key={o.value} value={o.value}>{o.label}</option>
        ))}
      </select>
    </label>
  );
}

export function Info({ text }: { text: string }) {
  return (
    <span title={text} aria-label={`What this means: ${text}`} className="inline-flex h-4 w-4 shrink-0 cursor-help items-center justify-center rounded-full border-[1.5px] border-faint text-[10px] font-extrabold text-faint">
      i
    </span>
  );
}

export function Note({ tone = "blue", children, icon = "alert" }: { tone?: Tone; children: ReactNode; icon?: string }) {
  const t = TONES[tone];
  return (
    <div className="flex items-start gap-2.5 rounded-2xl px-4 py-3 text-[13px] font-semibold leading-relaxed" style={{ background: t.bg, color: t.fg }}>
      <span className="mt-0.5 inline-flex"><Icon name={icon} size={16} stroke={2} /></span>
      <span>{children}</span>
    </div>
  );
}

export function Empty({ title, text, action }: { title: string; text: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-[24px] border-2 border-dashed border-[#C9D3CC] bg-white/50 px-6 py-12 text-center">
      <span className="inline-flex h-14 w-14 items-center justify-center rounded-full bg-white text-forest-700"><Icon name="spark" size={24} /></span>
      <span className="text-lg font-extrabold">{title}</span>
      <span className="max-w-md text-sm leading-relaxed text-slate">{text}</span>
      {action}
    </div>
  );
}

export function StageBar({ stage }: { stage: number }) {
  return (
    <div className="flex gap-[3px]">
      {Array.from({ length: 11 }, (_, k) => (
        <span key={k} className="h-2 flex-1 rounded-full" style={{ background: k < stage - 1 ? "#17603F" : k === stage - 1 ? "#7FD3A0" : "#E5E7EB" }} />
      ))}
    </div>
  );
}
