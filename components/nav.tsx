"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Avatar, Icon, Logo } from "./ui";
import { NavIcon } from "./pending";
import { AlertBell } from "./alert-bell";
import { InstallButton } from "./install-app";
import type { Alert } from "@/lib/alerts";
import { AnimatePresence, motion } from "motion/react";
import { SPRING, EASE } from "./motion";

export type NavItem = { href: string; label: string; icon: string; short: string; badge?: string; badgeTone?: "amber" | "green" };
const GENERAL = [
  { href: "/notifications", label: "Notifications", icon: "bell" },
  { href: "/profile", label: "My profile", icon: "users" },
  { href: "/help", label: "Help and glossary", icon: "help" },
  { href: "/settings", label: "Settings", icon: "cog" },
];

function isActive(path: string, href: string) {
  return href === "/" ? path === "/" : path === href || path.startsWith(href + "/");
}

function Badge({ item }: { item: NavItem }) {
  if (!item.badge) return null;
  const amber = item.badgeTone === "amber";
  return (
    <span className={`ml-auto inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[11px] font-extrabold ${amber ? "bg-[#FFF4E0] text-[#9A4A00]" : "bg-forest-700 text-white"}`}>{item.badge}</span>
  );
}

function SoonRow() {
  return (
    <div className="flex shrink-0 flex-col gap-2 rounded-2xl bg-canvas px-3.5 py-3 [@media(max-height:720px)]:hidden">
      <span className="text-[11px] font-bold uppercase tracking-[0.08em] text-faint">Coming soon</span>
      <div className="flex flex-wrap gap-1.5">
        <Link href="/agents" className="inline-flex items-center gap-1.5 rounded-full bg-white px-2.5 py-1 text-xs font-semibold text-slate"><Icon name="bot" size={13} />Agents</Link>
        <Link href="/maintenance" className="inline-flex items-center gap-1.5 rounded-full bg-white px-2.5 py-1 text-xs font-semibold text-slate"><Icon name="tool" size={13} />Maintenance</Link>
      </div>
    </div>
  );
}

function SignOut({ className = "" }: { className?: string }) {
  return (
    <form action="/auth/sign-out" method="post">
      <button className={`flex h-10 w-full items-center gap-3 rounded-full px-3.5 text-sm font-medium text-slate hover:bg-field ${className}`}>
        <Icon name="logout" size={19} />Log out
      </button>
    </form>
  );
}

export function Sidebar({ items }: { items: NavItem[] }) {
  const path = usePathname();
  return (
    <aside className="sticky top-4 m-4 mr-0 hidden h-[calc(100dvh-32px)] w-[248px] shrink-0 flex-col gap-5 overflow-y-auto overscroll-contain rounded-[24px] bg-white px-4 py-6 no-scrollbar xl:flex [@media(max-height:760px)]:gap-4 [@media(max-height:760px)]:py-5">
      <Link href="/" className="flex items-center gap-2.5 px-1.5"><Logo /><span className="text-[19px] font-bold tracking-tight">KN Agency</span></Link>
      <nav aria-label="Main" className="flex shrink-0 flex-col gap-0.5">
        <p className="mb-1.5 ml-3.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-faint">Menu</p>
        {items.map((it) => {
          const on = isActive(path, it.href);
          return (
            <Link key={it.href} href={it.href} aria-current={on ? "page" : undefined} className={`relative isolate flex h-11 items-center gap-3 rounded-full px-3.5 text-sm transition-colors ${on ? "font-semibold text-forest-700" : "font-medium text-slate hover:bg-field"}`}>
              {on && <motion.span layoutId="side-pill" transition={SPRING} className="absolute inset-0 -z-10 rounded-full bg-forest-50" />}
              <span className={on ? "text-forest-700" : "text-faint"}><NavIcon name={it.icon} size={19} /></span>
              {it.label}
              <Badge item={it} />
            </Link>
          );
        })}
      </nav>
      <SoonRow />
      <nav aria-label="General" className="mt-auto flex shrink-0 flex-col gap-0.5 pt-2">
        {GENERAL.map((g) => (
          <Link key={g.href} href={g.href} className={`flex h-10 items-center gap-3 rounded-full px-3.5 text-sm ${isActive(path, g.href) ? "bg-forest-50 font-semibold text-forest-700" : "font-medium text-slate hover:bg-field"}`}>
            <span className="text-faint"><NavIcon name={g.icon} size={19} /></span>{g.label}
          </Link>
        ))}
        <InstallButton />
        <SignOut />
      </nav>
    </aside>
  );
}

export function Rail({ items, always = false }: { items: NavItem[]; always?: boolean }) {
  const path = usePathname();
  return (
    <aside className={`sticky top-3 m-3 mr-0 hidden h-[calc(100dvh-24px)] w-[88px] shrink-0 flex-col items-center gap-5 overflow-y-auto overscroll-contain no-scrollbar rounded-[24px] bg-white py-4 md:flex ${always ? "" : "xl:hidden"}`}>
      <Link href="/" aria-label="KN Agency home"><Logo /></Link>
      <nav aria-label="Main" className="flex flex-col items-center gap-1.5">
        {items.map((it) => {
          const on = isActive(path, it.href);
          return (
            <Link key={it.href} href={it.href} className={`relative isolate flex w-16 flex-col items-center gap-1 rounded-[18px] py-2.5 text-[11px] ${on ? "font-bold text-forest-700" : "font-semibold text-faint"}`}>
              {on && <motion.span layoutId="rail-pill" transition={SPRING} className="absolute inset-0 -z-10 rounded-[18px] bg-forest-50" />}
              <NavIcon name={it.icon} size={20} />{it.short}
            </Link>
          );
        })}
      </nav>
      <Link href="/help" className="mt-auto flex flex-col items-center gap-1 text-[11px] font-semibold text-faint"><Icon name="help" size={20} />Help</Link>
    </aside>
  );
}

export type BellData = { memberId: string; alerts: Alert[]; unread: number };

export function Topbar({ name, role, avatar, bell }: { name: string; role: string; avatar?: string | null; bell: BellData }) {
  return (
    <header className="hidden items-center gap-3 rounded-[20px] bg-white px-4 py-3 md:flex">
      <form action="/projects" className="flex h-11 max-w-[460px] flex-1 items-center gap-2.5 rounded-full border border-line bg-field px-3.5 text-faint">
        <Icon name="search" size={18} />
        <input name="q" type="search" aria-label="Search projects" placeholder="Search projects or clients" className="min-w-0 flex-1 bg-transparent text-sm text-ink outline-none" />
      </form>
      <div className="ml-auto flex items-center gap-2.5">
        <AlertBell memberId={bell.memberId} initial={bell.alerts} unread={bell.unread} />
        <Link href="/profile" aria-label="My profile" className="flex items-center gap-2.5 rounded-full py-1 pl-1.5 pr-3 transition hover:bg-field">
          <Avatar name={name} src={avatar} size={40} />
          <span className="hidden flex-col lg:flex"><span className="text-sm font-semibold">{name}</span><span className="text-xs text-faint">{role}</span></span>
        </Link>
      </div>
    </header>
  );
}

export function MobileNav({ items, name, role, avatar, bell }: { items: NavItem[]; name: string; role: string; avatar?: string | null; bell: BellData }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const tabs = items.slice(0, 4);
  return (
    <>
      <header className="flex items-center gap-2.5 px-4 pb-1.5 pt-[max(14px,env(safe-area-inset-top))] md:hidden">
        <button type="button" aria-label="Open menu" onClick={() => setOpen(true)} className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-white"><Icon name="menu" size={22} stroke={2} /></button>
        <Logo size={30} /><span className="text-[17px] font-extrabold">KN Agency</span>
        <div className="ml-auto flex items-center gap-2"><Link href="/projects" aria-label="Search" className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-white text-slate"><Icon name="search" size={19} /></Link><AlertBell memberId={bell.memberId} initial={bell.alerts} unread={bell.unread} variant="mobile" /></div>
      </header>
      <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-30 flex min-h-[84px] border-t border-line bg-white pb-[max(14px,env(safe-area-inset-bottom))] md:hidden">
        {tabs.map((it) => {
          const on = isActive(path, it.href);
          return (
            <Link key={it.href} href={it.href} className={`flex flex-1 flex-col items-center gap-1 pt-2.5 text-[11px] ${on ? "font-bold text-forest-700" : "font-semibold text-faint"}`}>
              <span className="relative isolate inline-flex rounded-full px-4 py-1">{on && <motion.span layoutId="tab-pill" transition={SPRING} className="absolute inset-0 -z-10 rounded-full bg-forest-50" />}<NavIcon name={it.icon} size={20} /></span>{it.short}
            </Link>
          );
        })}
        <button type="button" onClick={() => setOpen(true)} className="flex flex-1 flex-col items-center gap-1 pt-2.5 text-[11px] font-semibold text-faint">
          <span className="inline-flex rounded-full px-4 py-1"><Icon name="dots" size={20} /></span>More
        </button>
      </nav>
      <AnimatePresence>
      {open && (
        <motion.div key="menu" className="fixed inset-0 z-40 md:hidden" role="dialog" aria-label="Menu" initial={{ opacity: 1 }} exit={{ opacity: 1 }}>
          <motion.button aria-label="Close menu" className="absolute inset-0 bg-[rgba(14,26,20,0.5)]" onClick={() => setOpen(false)} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }} />
          <motion.aside className="absolute inset-y-0 left-0 flex w-[310px] flex-col gap-5 overflow-y-auto rounded-r-[28px] bg-white px-3.5 pb-6 pt-4" initial={{ x: "-100%" }} animate={{ x: 0 }} exit={{ x: "-100%" }} transition={{ duration: 0.35, ease: EASE }}>
            <div className="flex items-center gap-2.5 px-1.5"><Logo /><span className="text-lg font-extrabold">KN Agency</span>
              <button aria-label="Close menu" onClick={() => setOpen(false)} className="ml-auto inline-flex h-11 w-11 items-center justify-center rounded-full bg-field"><Icon name="x" size={18} stroke={2} /></button></div>
            <Link href="/profile" onClick={() => setOpen(false)} className="flex items-center gap-3 rounded-[20px] bg-field p-3.5"><Avatar name={name} src={avatar} size={44} /><div className="flex flex-1 flex-col"><span className="text-[15px] font-extrabold">{name}</span><span className="text-xs text-faint">{role}</span></div><span className="text-xs font-bold text-forest-700">Edit</span></Link>
            <nav className="flex flex-col gap-0.5">
              {items.map((it) => {
                const on = isActive(path, it.href);
                return (
                  <Link key={it.href} href={it.href} onClick={() => setOpen(false)} className={`flex h-[52px] items-center gap-3.5 rounded-full px-4 text-base ${on ? "bg-forest-50 font-bold text-forest-700" : "font-semibold"}`}>
                    <span className={on ? "text-forest-700" : "text-faint"}><NavIcon name={it.icon} size={21} /></span>{it.label}<Badge item={it} />
                  </Link>
                );
              })}
            </nav>
            <SoonRow />
            <nav className="mt-auto flex flex-col">
              {GENERAL.map((g) => (
                <Link key={g.href} href={g.href} onClick={() => setOpen(false)} className="flex h-12 items-center gap-3.5 px-4 text-[15px] font-semibold text-slate"><span className="text-faint"><NavIcon name={g.icon} size={20} /></span>{g.label}</Link>
              ))}
              <InstallButton className="h-12 px-4 text-[15px]" />
              <SignOut className="h-12 px-4 text-[15px] font-semibold" />
            </nav>
          </motion.aside>
        </motion.div>
      )}
      </AnimatePresence>
    </>
  );
}
