"use client";
import { AnimatePresence, motion } from "motion/react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { supabaseBrowser } from "@/lib/supabase/client";
import { ALERT_ICON, timeAgo, type Alert } from "@/lib/alerts";
import { TONES } from "@/lib/constants";
import { Icon } from "./ui";
import { EASE } from "./motion";

function AlertIcon({ a, size = 36 }: { a: Alert; size?: number }) {
  const t = TONES[a.tone] ?? TONES.gray;
  return <span className="inline-flex shrink-0 items-center justify-center rounded-full" style={{ width: size, height: size, background: t.bg, color: t.fg }}><Icon name={ALERT_ICON[a.kind] ?? "bell"} size={Math.round(size * 0.45)} stroke={2} /></span>;
}

export function AlertRow({ a, onOpen, compact }: { a: Alert; onOpen: (a: Alert) => void; compact?: boolean }) {
  return (
    <button type="button" onClick={() => onOpen(a)} className={`group flex w-full items-start gap-3 rounded-2xl text-left transition-colors hover:bg-field ${compact ? "p-2.5" : "p-3.5"}`}>
      <AlertIcon a={a} />
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className={`text-sm leading-snug ${a.read_at ? "font-medium text-slate" : "font-bold text-ink"}`}>{a.title}</span>
        {a.body && <span className="line-clamp-2 text-[13px] leading-snug text-faint">{a.body}</span>}
        <span className="text-[11px] font-semibold text-faint">{timeAgo(a.created_at)}</span>
      </span>
      {!a.read_at && <span className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full bg-forest-500" aria-label="Unread" />}
    </button>
  );
}

/** Bell with unread count, a dropdown of recent alerts, and live pop-up toasts as new alerts arrive. */
export function AlertBell({ memberId, initial, unread: initialUnread, variant = "desktop" }: { memberId: string; initial: Alert[]; unread: number; variant?: "desktop" | "mobile" }) {
  const router = useRouter();
  const [alerts, setAlerts] = useState<Alert[]>(initial);
  const [unread, setUnread] = useState(initialUnread);
  const [open, setOpen] = useState(false);
  const [toasts, setToasts] = useState<Alert[]>([]);
  const root = useRef<HTMLDivElement>(null);
  const [, tick] = useState(0);
  const mobile = variant === "mobile";
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    if (!(open && mobile)) return;
    const prev = document.body.style.overflow; document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
  }, [open, mobile]);
  useEffect(() => setMounted(true), []);

  // Keep "5m ago" labels fresh.
  useEffect(() => { const t = setInterval(() => tick((n) => n + 1), 60000); return () => clearInterval(t); }, []);

  // Live: new alerts arrive instantly.
  useEffect(() => {
    const sb = supabaseBrowser();
    const channel = sb.channel(`alerts-${memberId}-${variant}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "alerts", filter: `member_id=eq.${memberId}` }, (payload) => {
        const a = payload.new as Alert;
        setAlerts((list) => (list.some((x) => x.id === a.id) ? list : [a, ...list].slice(0, 30)));
        setUnread((n) => n + 1);
        // Both bells exist (desktop and mobile layouts); only the visible one shows the toast.
        if ((variant === "desktop") === (window.innerWidth >= 768)) {
          setToasts((t) => [a, ...t].slice(0, 3));
          setTimeout(() => setToasts((t) => t.filter((x) => x.id !== a.id)), 7000);
        }
        router.refresh();
      })
      .subscribe();
    return () => { sb.removeChannel(channel); };
  }, [memberId, variant, router]);

  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => { if (!mobile && !root.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", away); document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", away); document.removeEventListener("keydown", esc); };
  }, [open]);

  const openAlert = useCallback(async (a: Alert) => {
    setOpen(false);
    setToasts((t) => t.filter((x) => x.id !== a.id));
    if (!a.read_at) {
      setAlerts((list) => list.map((x) => (x.id === a.id ? { ...x, read_at: new Date().toISOString() } : x)));
      setUnread((n) => Math.max(0, n - 1));
      await supabaseBrowser().from("alerts").update({ read_at: new Date().toISOString() }).eq("id", a.id);
    }
    if (a.link) router.push(a.link);
  }, [router]);

  const markAll = async () => {
    setAlerts((list) => list.map((x) => ({ ...x, read_at: x.read_at ?? new Date().toISOString() })));
    setUnread(0);
    await supabaseBrowser().rpc("mark_all_alerts_read");
    router.refresh();
  };

  return (
    <div ref={root} className="relative h-fit self-center">
      <button type="button" onClick={() => setOpen(!open)} aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"} aria-expanded={open}
        className={`relative inline-flex h-11 w-11 items-center justify-center rounded-full text-slate transition hover:text-ink ${mobile ? "bg-white" : "border border-line hover:bg-field"}`}>
        <motion.span key={unread} animate={unread ? { rotate: [0, -14, 12, -8, 5, 0] } : {}} transition={{ duration: 0.6 }} className="inline-flex"><Icon name="bell" size={19} /></motion.span>
        <AnimatePresence>
          {unread > 0 && (
            <motion.span key="badge" initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }} transition={{ type: "spring", stiffness: 500, damping: 24 }}
              className="absolute -right-0.5 -top-0.5 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[#D92D20] px-1 text-[11px] font-extrabold text-white ring-2 ring-white">
              {unread > 99 ? "99+" : unread}
            </motion.span>
          )}
        </AnimatePresence>
      </button>

      <AnimatePresence>
        {open && !mobile && (
          <motion.div initial={{ opacity: 0, y: -8, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -6, scale: 0.98 }} transition={{ duration: 0.2, ease: EASE }}
            style={{ transformOrigin: "top right" }}
            className="absolute right-0 top-[calc(100%+10px)] z-50 flex max-h-[min(560px,calc(100vh-120px))] w-[400px] max-w-[calc(100vw-32px)] flex-col overflow-hidden rounded-[22px] border border-line bg-white shadow-[0_24px_60px_rgba(17,24,39,0.18)]">
            <div className="flex items-center justify-between gap-2 border-b border-line px-4 py-3.5">
              <span className="text-base font-extrabold">Notifications{unread ? <span className="ml-2 rounded-full bg-[#FDECEC] px-2 py-0.5 text-xs font-bold text-[#B42318]">{unread} new</span> : null}</span>
              <span className="flex items-center gap-1">
                {unread > 0 && <button type="button" onClick={markAll} className="rounded-full px-2.5 py-1 text-[13px] font-bold text-forest-700 hover:bg-forest-50">Mark all read</button>}
                {mobile && <button type="button" onClick={() => setOpen(false)} aria-label="Close notifications" className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-field text-slate"><Icon name="x" size={15} stroke={2.2} /></button>}
              </span>
            </div>
            <div className="no-scrollbar min-h-0 flex-1 overflow-y-auto overscroll-contain p-1.5">
              {alerts.length === 0 ? (
                <div className="flex flex-col items-center gap-2 px-6 py-12 text-center"><span className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-forest-50 text-forest-700"><Icon name="bell" size={22} /></span><span className="text-sm font-bold">You&apos;re all caught up</span><span className="text-[13px] text-faint">New assignments, stage moves and deadlines show up here.</span></div>
              ) : alerts.slice(0, mobile ? 20 : 12).map((a) => <AlertRow key={a.id} a={a} onOpen={openAlert} compact />)}
            </div>
            <button type="button" onClick={() => { setOpen(false); router.push("/notifications"); }} className="border-t border-line px-4 py-3.5 text-center text-[13px] font-bold text-forest-700 hover:bg-field">See all notifications</button>
          </motion.div>
        )}
      </AnimatePresence>


      {mounted && createPortal(
        <AnimatePresence>
          {open && mobile && (
            <motion.div key="sheet" className="fixed inset-0 z-[95] md:hidden" role="dialog" aria-modal="true" aria-label="Notifications">
              <motion.button type="button" aria-label="Close notifications" onClick={() => setOpen(false)}
                className="absolute inset-0 bg-[rgba(14,26,20,0.35)] backdrop-blur-[6px]"
                initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }} />
              <motion.div
                className="absolute inset-x-0 bottom-0 flex max-h-[82dvh] flex-col overflow-hidden rounded-t-[28px] bg-white shadow-[0_-20px_60px_rgba(17,24,39,0.22)]"
                style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
                initial={{ y: "100%" }} animate={{ y: 0 }} exit={{ y: "100%" }} transition={{ duration: 0.35, ease: EASE }}
                drag="y" dragConstraints={{ top: 0, bottom: 0 }} dragElastic={{ top: 0, bottom: 0.6 }}
                onDragEnd={(_, info) => { if (info.offset.y > 90 || info.velocity.y > 500) setOpen(false); }}>
                <div className="flex justify-center pb-1 pt-2.5" aria-hidden="true"><span className="h-1.5 w-11 rounded-full bg-[#D9DEDA]" /></div>
                <div className="flex items-center justify-between gap-2 border-b border-line px-4 py-3.5">
              <span className="text-base font-extrabold">Notifications{unread ? <span className="ml-2 rounded-full bg-[#FDECEC] px-2 py-0.5 text-xs font-bold text-[#B42318]">{unread} new</span> : null}</span>
              <span className="flex items-center gap-1">
                {unread > 0 && <button type="button" onClick={markAll} className="rounded-full px-2.5 py-1 text-[13px] font-bold text-forest-700 hover:bg-forest-50">Mark all read</button>}
                {mobile && <button type="button" onClick={() => setOpen(false)} aria-label="Close notifications" className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-field text-slate"><Icon name="x" size={15} stroke={2.2} /></button>}
              </span>
            </div>
                <div className="no-scrollbar min-h-0 flex-1 overflow-y-auto overscroll-contain p-1.5">
              {alerts.length === 0 ? (
                <div className="flex flex-col items-center gap-2 px-6 py-12 text-center"><span className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-forest-50 text-forest-700"><Icon name="bell" size={22} /></span><span className="text-sm font-bold">You&apos;re all caught up</span><span className="text-[13px] text-faint">New assignments, stage moves and deadlines show up here.</span></div>
              ) : alerts.slice(0, mobile ? 20 : 12).map((a) => <AlertRow key={a.id} a={a} onOpen={openAlert} compact />)}
            </div>
            <button type="button" onClick={() => { setOpen(false); router.push("/notifications"); }} className="border-t border-line px-4 py-3.5 text-center text-[13px] font-bold text-forest-700 hover:bg-field">See all notifications</button>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>,
        document.body,
      )}

      {/* Pop-up toasts for alerts that arrive while you're working */}
      <div className="pointer-events-none fixed bottom-24 right-3 z-[90] flex w-[calc(100vw-24px)] max-w-[360px] flex-col gap-2.5 md:bottom-6 md:right-6" aria-live="polite">
        <AnimatePresence>
          {toasts.map((a) => (
            <motion.div key={a.id} layout initial={{ opacity: 0, x: 40, scale: 0.96 }} animate={{ opacity: 1, x: 0, scale: 1 }} exit={{ opacity: 0, x: 40, scale: 0.96 }} transition={{ duration: 0.3, ease: EASE }}
              className="pointer-events-auto flex items-start gap-1 rounded-[20px] border border-line bg-white p-1.5 shadow-[0_18px_44px_rgba(17,24,39,0.18)]">
              <div className="min-w-0 flex-1"><AlertRow a={a} onOpen={openAlert} compact /></div>
              <button type="button" onClick={() => setToasts((t) => t.filter((x) => x.id !== a.id))} aria-label="Dismiss" className="mr-1 mt-2 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-faint hover:bg-field"><Icon name="x" size={13} stroke={2.2} /></button>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </div>
  );
}
