"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useMemo, useState, useTransition } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Avatar, Icon, Logo } from "@/components/ui";
import { EASE } from "@/components/motion";
import { supabaseBrowser } from "@/lib/supabase/client";
import { TelegramLogo } from "./logos";
import { deleteThread, renameThread } from "@/app/(agent)/agent/actions";
import type { NavItem } from "@/components/nav";

export type ThreadRow = { id: string; title: string; source: "dashboard" | "telegram"; status: string; updated_at: string; project_id: string | null };
type Me = { id: string; name: string; role: string; avatar: string | null };
type ShellData = { me: Me; threads: ThreadRow[]; memoryCount: number; appsOn: number; telegram: boolean; nav: NavItem[] };

const Ctx = createContext<{ open: () => void }>({ open: () => {} });
export const useAgentShell = () => useContext(Ctx);

export function AgentShell({ data, children }: { data: ShellData; children: React.ReactNode }) {
  const [drawer, setDrawer] = useState(false);
  const path = usePathname();
  const router = useRouter();
  useEffect(() => setDrawer(false), [path]);

  // New chat with Ctrl/Cmd + K.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); router.push("/agent"); } };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [router]);

  // Keep the chat list fresh when a Telegram chat starts or a title changes.
  useEffect(() => {
    const sb = supabaseBrowser();
    let t: ReturnType<typeof setTimeout> | undefined;
    const ch = sb.channel(`agent-threads-${data.me.id}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "agent_threads", filter: `member_id=eq.${data.me.id}` }, () => { clearTimeout(t); t = setTimeout(() => router.refresh(), 400); })
      .subscribe();
    return () => { clearTimeout(t); sb.removeChannel(ch); };
  }, [data.me.id, router]);

  useEffect(() => {
    if (!drawer) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setDrawer(false);
    document.addEventListener("keydown", onKey);
    return () => { document.body.style.overflow = prev; document.removeEventListener("keydown", onKey); };
  }, [drawer]);

  return (
    <Ctx.Provider value={{ open: () => setDrawer(true) }}>
      <div className="flex h-dvh min-w-0 flex-1">
        <aside className="my-3 ml-3 hidden w-[288px] shrink-0 flex-col rounded-[24px] bg-white lg:flex xl:my-4 xl:ml-4">
          <History data={data} />
        </aside>
        <section className="relative m-0 flex min-w-0 flex-1 flex-col overflow-hidden bg-white md:m-3 md:rounded-[24px] xl:m-4">{children}</section>
      </div>
      <AnimatePresence>
        {drawer && (
          <motion.div className="fixed inset-0 z-50 lg:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
            <button type="button" aria-label="Close chats" onClick={() => setDrawer(false)} className="absolute inset-0 bg-[#0B1A12]/40 backdrop-blur-[2px]" />
            <motion.aside className="absolute inset-y-0 left-0 flex w-[min(330px,88vw)] flex-col rounded-r-[28px] bg-white pt-[env(safe-area-inset-top)]"
              initial={{ x: "-100%" }} animate={{ x: 0 }} exit={{ x: "-100%" }} transition={{ duration: 0.32, ease: EASE }}>
              <History data={data} onClose={() => setDrawer(false)} withNav />
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>
    </Ctx.Provider>
  );
}

function group(threads: ThreadRow[]) {
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const day = 86400000;
  const g: { label: string; rows: ThreadRow[] }[] = [
    { label: "Today", rows: [] }, { label: "Yesterday", rows: [] }, { label: "Previous 7 days", rows: [] }, { label: "Older", rows: [] },
  ];
  for (const t of threads) {
    const ts = new Date(t.updated_at).getTime();
    g[ts >= start ? 0 : ts >= start - day ? 1 : ts >= start - 7 * day ? 2 : 3].rows.push(t);
  }
  return g.filter((x) => x.rows.length);
}

function History({ data, onClose, withNav }: { data: ShellData; onClose?: () => void; withNav?: boolean }) {
  const path = usePathname();
  const [q, setQ] = useState("");
  const list = useMemo(() => data.threads.filter((t) => t.title.toLowerCase().includes(q.trim().toLowerCase())), [data.threads, q]);
  const groups = group(list);
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3.5 px-3.5 pb-3.5 pt-[18px]">
      <div className="flex items-center justify-between px-1">
        <Link href="/agent" className="flex items-center gap-2.5 text-[17px] font-extrabold"><Logo size={28} />KN Agent</Link>
        {onClose && <button type="button" onClick={onClose} aria-label="Close" className="inline-flex h-10 w-10 items-center justify-center rounded-full text-slate hover:bg-field"><Icon name="x" size={19} /></button>}
      </div>
      <Link href="/agent" className="flex h-[46px] items-center gap-2.5 rounded-full bg-[#13241A] px-4 text-sm font-bold text-white transition hover:bg-forest-900">
        <Icon name="plus" size={17} stroke={2.2} />New chat<span className="ml-auto hidden text-[11px] font-semibold opacity-60 sm:inline">Ctrl K</span>
      </Link>
      <label className="flex h-[42px] items-center gap-2.5 rounded-full bg-field px-3.5 text-faint">
        <Icon name="search" size={16} />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search chats" aria-label="Search chats" className="min-w-0 flex-1 bg-transparent text-sm text-ink outline-none placeholder:text-faint" />
      </label>
      <nav aria-label="Chats" className="-mx-1 flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto px-1 no-scrollbar">
        {!groups.length && <p className="px-3 py-6 text-center text-[13px] text-faint">{q ? "No chats match." : "Your chats will show up here, including ones you start on Telegram."}</p>}
        {groups.map((g) => (
          <div key={g.label} className="flex flex-col gap-0.5">
            <div className="px-2.5 pb-0.5 pt-2 text-[11px] font-extrabold uppercase tracking-[0.08em] text-[#9CA3AF]">{g.label}</div>
            {g.rows.map((t) => <ThreadLink key={t.id} t={t} active={path === `/agent/c/${t.id}`} />)}
          </div>
        ))}
      </nav>
      {withNav && (
        <div className="flex flex-wrap gap-1.5 border-t border-[#EEF0EE] pt-3">
          {data.nav.filter((n) => n.href !== "/agent").map((n) => (
            <Link key={n.href} href={n.href} className="inline-flex h-9 items-center gap-1.5 rounded-full bg-field px-3 text-[13px] font-semibold text-slate"><Icon name={n.icon} size={15} />{n.short}</Link>
          ))}
        </div>
      )}
      <div className="flex flex-col gap-2.5 border-t border-[#EEF0EE] pt-3">
        <div className="grid grid-cols-2 gap-2">
          <Tile href="/agent/memory" icon="brain" big={String(data.memoryCount)} small={data.memoryCount === 1 ? "Memory" : "Memories"} on={path === "/agent/memory"} />
          <Tile href="/agent/connections" icon="plug" big={`${data.appsOn} on`} small="Connections" on={path === "/agent/connections"} />
        </div>
        <Link href="/agent/connections" className="flex items-center gap-3 rounded-[16px] border border-[#E6ECE8] px-3 py-2.5 transition hover:bg-[#F7F8F7]">
          <TelegramLogo size={32} />
          <span className="min-w-0 flex-1"><b className="block text-[13.5px] font-bold">Telegram</b><small className="block truncate text-xs text-faint">{data.telegram ? "Same memory as here" : "Chat from your phone"}</small></span>
          {data.telegram
            ? <span className="inline-flex h-6 items-center gap-1.5 rounded-full bg-forest-50 px-2.5 text-[11.5px] font-extrabold text-forest-700"><i className="h-1.5 w-1.5 rounded-full bg-[#22A06B]" />Live</span>
            : <span className="inline-flex h-6 items-center rounded-full bg-field px-2.5 text-[11.5px] font-bold text-slate">Link</span>}
        </Link>
        <Link href="/profile" className="flex items-center gap-2.5 rounded-[14px] px-1 py-1 transition hover:bg-field">
          <Avatar name={data.me.name} src={data.me.avatar} size={36} />
          <span className="min-w-0 flex-1"><b className="block truncate text-sm font-bold">{data.me.name}</b><small className="block text-xs text-faint">{data.me.role}</small></span>
        </Link>
      </div>
    </div>
  );
}

function Tile({ href, icon, big, small, on }: { href: string; icon: string; big: string; small: string; on: boolean }) {
  return (
    <Link href={href} className={`flex flex-col gap-2.5 rounded-[16px] p-3 transition ${on ? "bg-forest-50" : "bg-[#F7F8F7] hover:bg-[#EFF2EF]"}`}>
      <span className="inline-flex h-8 w-8 items-center justify-center rounded-[10px] bg-white text-forest-700 shadow-[0_1px_2px_rgba(16,24,20,.06)]"><Icon name={icon} size={17} /></span>
      <span><b className="block text-[17px] font-extrabold leading-tight tracking-tight">{big}</b><small className="mt-0.5 block text-xs font-semibold text-faint">{small}</small></span>
    </Link>
  );
}

function ThreadLink({ t, active }: { t: ThreadRow; active: boolean }) {
  const [menu, setMenu] = useState(false);
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(t.title);
  const [pending, start] = useTransition();
  useEffect(() => setTitle(t.title), [t.title]);
  if (editing) {
    return (
      <form className="flex items-center gap-1 rounded-[14px] bg-field px-2 py-1.5" onSubmit={(e) => { e.preventDefault(); start(async () => { await renameThread(t.id, title); setEditing(false); }); }}>
        <input autoFocus value={title} onChange={(e) => setTitle(e.target.value)} onKeyDown={(e) => e.key === "Escape" && setEditing(false)} aria-label="Chat name" className="min-w-0 flex-1 bg-transparent px-1 text-sm outline-none" />
        <button disabled={pending} className="rounded-full px-2.5 py-1 text-xs font-bold text-forest-700">Save</button>
      </form>
    );
  }
  return (
    <div className={`group relative flex items-center rounded-[14px] ${active ? "bg-[#F2F6F3]" : "hover:bg-[#F7F8F7]"}`}>
      <Link href={`/agent/c/${t.id}`} className={`flex min-w-0 flex-1 items-center gap-2.5 px-3 py-2.5 text-sm ${active ? "font-bold text-forest-900" : "font-medium text-[#374151]"}`}>
        <span className="min-w-0 flex-1 truncate">{t.title}</span>
        {t.status === "thinking" && <span className="h-2 w-2 shrink-0 animate-pulse rounded-full bg-forest-500" aria-label="Working" />}
        {t.source === "telegram" && <TelegramLogo size={17} title="Started on Telegram" />}
      </Link>
      <button type="button" aria-label="Chat options" onClick={() => setMenu((m) => !m)} className={`mr-1 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-faint hover:bg-white ${menu ? "flex" : "lg:hidden lg:group-hover:inline-flex"}`}>
        <Icon name="dots" size={16} />
      </button>
      {menu && (
        <>
          <button type="button" aria-label="Close" className="fixed inset-0 z-10 cursor-default" onClick={() => setMenu(false)} />
          <div className="absolute right-1 top-10 z-20 flex w-40 flex-col rounded-[14px] border border-line bg-white p-1 shadow-[0_12px_32px_rgba(16,24,20,.14)]">
            <button type="button" onClick={() => { setMenu(false); setEditing(true); }} className="flex items-center gap-2 rounded-[10px] px-3 py-2 text-left text-sm hover:bg-field"><Icon name="edit" size={15} />Rename</button>
            <button type="button" disabled={pending} onClick={() => { if (confirm("Delete this chat? This can't be undone.")) start(() => deleteThread(t.id, active)); setMenu(false); }} className="flex items-center gap-2 rounded-[10px] px-3 py-2 text-left text-sm text-[#B42318] hover:bg-[#FEF3F2]"><Icon name="trash" size={15} />Delete</button>
          </div>
        </>
      )}
    </div>
  );
}

/** The bar at the top of every agent page. On small screens it opens the chat list. */
export function AgentTopBar({ title, children, right }: { title: string; children?: React.ReactNode; right?: React.ReactNode }) {
  const { open } = useAgentShell();
  return (
    <header className="flex shrink-0 items-center gap-2 border-b border-[#EEF0EE] px-3 pb-2.5 pt-[max(10px,env(safe-area-inset-top))] md:gap-3 md:px-5 md:py-3.5">
      <button type="button" onClick={open} aria-label="Open chats" className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-field text-slate lg:hidden">
        <Icon name="menu" size={20} stroke={2} />
      </button>
      <div className="flex min-w-0 flex-1 flex-col items-center gap-0.5 md:flex-row md:items-center md:gap-3">
        <h1 className="max-w-full truncate text-[16px] font-extrabold md:text-[17px]">{title}</h1>
        {children}
      </div>
      <div className="flex shrink-0 items-center gap-1.5">
        {right}
        <Link href="/agent" aria-label="New chat" className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-field text-slate lg:hidden"><Icon name="edit" size={18} /></Link>
      </div>
    </header>
  );
}
