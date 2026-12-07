"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Icon, initials } from "@/components/ui";
import { EASE } from "@/components/motion";
import { supabaseBrowser } from "@/lib/supabase/client";
import { AppLogo, TelegramLogo } from "./logos";
import { toggleApp, unlinkTelegram } from "@/app/(agent)/agent/actions";

type Linked = { member_id: string; name: string; username: string | null; linked_at: string };
type App = { toolkit: string; name: string; does: string; connected: boolean; enabled: boolean; logo?: string };

async function callAgent(body: Record<string, unknown>) {
  const { data, error } = await supabaseBrowser().functions.invoke("agent", { body });
  if (error) {
    let msg = "Couldn't reach the agent. Try again.";
    try { const j = await (error as { context?: Response }).context?.json(); if (j?.error) msg = j.error; } catch { /* default */ }
    throw new Error(msg);
  }
  if (data?.error) throw new Error(data.error);
  return data;
}

const fmtDay = (d: string) => new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "Africa/Lagos" });
function ago(d: string | null) {
  if (!d) return "None yet";
  const m = Math.round((Date.now() - new Date(d).getTime()) / 60000);
  return m < 1 ? "Just now" : m < 60 ? `${m} min` : m < 1440 ? `${Math.round(m / 60)} h` : `${Math.round(m / 1440)} d`;
}

export function TelegramCard({ meId, owner, ready, linked, teamSize, chatsThisWeek, lastMessage }: {
  meId: string; owner: boolean; ready: boolean; linked: Linked[]; teamSize: number; chatsThisWeek: number; lastMessage: string | null;
}) {
  const router = useRouter();
  const [bot, setBot] = useState<string | null>(null);
  const [code, setCode] = useState<{ code: string; url: string | null } | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [pending, start] = useTransition();
  const mine = linked.some((l) => l.member_id === meId);

  useEffect(() => { if (ready) callAgent({ op: "bot" }).then((r) => setBot(r.bot)).catch(() => {}); }, [ready]);
  // While a code is showing, watch for the link to land.
  useEffect(() => {
    if (!code) return;
    const i = setInterval(async () => {
      const { data } = await supabaseBrowser().from("agent_telegram_links").select("member_id").eq("member_id", meId).maybeSingle();
      if (data) { clearInterval(i); setCode(null); router.refresh(); }
    }, 2500);
    const stop = setTimeout(() => clearInterval(i), 15 * 60 * 1000);
    return () => { clearInterval(i); clearTimeout(stop); };
  }, [code, meId, router]);

  async function getCode() {
    setBusy(true); setErr(null);
    try { const r = await callAgent({ op: "link_code" }); setCode({ code: r.code, url: r.url }); if (r.bot) setBot(r.bot); }
    catch (e) { setErr((e as Error).message); }
    finally { setBusy(false); }
  }

  return (
    <div className="relative flex flex-col overflow-hidden rounded-[24px] text-white" style={{ background: "linear-gradient(160deg,#124A32 0%,#0B2E1F 100%)" }}>
      <span aria-hidden className="pointer-events-none absolute -right-16 -top-16 h-52 w-52 rounded-full" style={{ background: "radial-gradient(circle,rgba(198,243,107,.18),rgba(198,243,107,0) 70%)" }} />
      <div className="relative flex items-center gap-3.5 px-5 pt-5 md:px-6 md:pt-6">
        <span className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-[16px] border border-white/10 bg-white/10"><TelegramLogo size={30} /></span>
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-2"><b className="text-[18px] tracking-tight">Telegram</b>
            {ready
              ? <span className="inline-flex h-[22px] items-center gap-1.5 rounded-full bg-lime/15 px-2.5 text-[11.5px] font-extrabold text-lime"><i className="h-1.5 w-1.5 rounded-full bg-lime" />Connected</span>
              : <span className="inline-flex h-[22px] items-center rounded-full bg-white/10 px-2.5 text-[11.5px] font-extrabold text-[#D6EEDF]">Not set up</span>}
          </span>
          <span className="mt-0.5 block truncate text-[13px] text-[#9FCBB0]">{bot ? `@${bot}` : "Chat with the agent from your phone"}</span>
        </span>
        {ready && bot && mine && <a href={`https://t.me/${bot}`} target="_blank" rel="noreferrer" className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-lime px-3.5 text-[13px] font-extrabold text-forest-900">Open bot<Icon name="chev" size={14} stroke={2.4} /></a>}
      </div>
      <p className="relative mx-5 mt-4 text-[14px] leading-relaxed text-[#D6EEDF] md:mx-6">One memory across your phone and the dashboard. Start on Telegram, finish here.</p>

      {!ready ? (
        <div className="relative mx-5 mb-5 mt-4 rounded-[18px] border border-white/10 bg-white/5 px-4 py-4 text-[13.5px] text-[#D6EEDF] md:mx-6">
          {owner ? <>Create a bot with BotFather, then add its token on the <Link href="/integrations#telegram" className="font-bold text-lime underline underline-offset-2">Integrations page</Link> and press Test connection.</> : "Kenny hasn't connected Telegram yet. Once he does, you can link your own Telegram here."}
        </div>
      ) : (
        <>
          <div className="relative mx-5 mt-4 rounded-[18px] border border-white/10 bg-white/[0.06] px-4 py-1 md:mx-6">
            <div className="flex items-center justify-between pb-1 pt-2.5 text-[11px] font-extrabold uppercase tracking-[0.08em] text-[#9FCBB0]">
              <span>Linked people</span><span>{owner ? `${linked.length} of ${teamSize}` : mine ? "You" : "Not linked"}</span>
            </div>
            {linked.length === 0 && <p className="py-3 text-[13px] text-[#9FCBB0]">Nobody has linked yet.</p>}
            {linked.map((l, i) => (
              <div key={l.member_id} className={`flex items-center gap-3 py-2.5 ${i ? "border-t border-white/[0.08]" : ""}`}>
                <span className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[13px] font-extrabold text-forest-900 ${l.member_id === meId ? "bg-lime" : "bg-forest-50"}`}>{initials(l.name)}</span>
                <span className="min-w-0 flex-1"><b className="block truncate text-[14px]">{l.name}</b><span className="block text-[12px] text-[#9FCBB0]">{l.username ? `@${l.username} · ` : ""}Linked {fmtDay(l.linked_at)}</span></span>
                {(owner || l.member_id === meId) && (
                  <button type="button" disabled={pending} onClick={() => { if (confirm(`Unlink ${l.member_id === meId ? "your" : l.name.split(" ")[0] + "'s"} Telegram?`)) start(async () => { const r = await unlinkTelegram(l.member_id); if (r.error) setErr(r.error); }); }}
                    className="rounded-full border border-white/15 px-2.5 py-1.5 text-[12.5px] font-bold text-[#B9E5C9] hover:bg-white/10">Unlink</button>
                )}
              </div>
            ))}
          </div>
          {!mine && (
            <AnimatePresence mode="wait">
              {code ? (
                <motion.div key="code" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.25, ease: EASE }} className="relative mx-5 mt-3 flex flex-col gap-3 rounded-[18px] bg-white px-4 py-4 text-ink md:mx-6">
                  <b className="text-[14px]">Link your Telegram</b>
                  {code.url && <a href={code.url} target="_blank" rel="noreferrer" className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-[#229ED9] text-[14px] font-bold text-white"><TelegramLogo size={20} />Open Telegram and press Start</a>}
                  <p className="text-[12.5px] text-faint">Or send this to {bot ? `@${bot}` : "the bot"}: <code className="select-all rounded-md bg-field px-1.5 py-0.5 font-bold text-ink">/link {code.code}</code>. It works for 15 minutes.</p>
                  <span className="flex items-center gap-2 text-[12.5px] text-faint"><span className="h-3 w-3 animate-spin rounded-full border-2 border-forest-100 border-t-forest-700" />Waiting for Telegram…</span>
                </motion.div>
              ) : (
                <motion.button key="btn" type="button" onClick={getCode} disabled={busy} initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="relative mx-5 mt-3 flex items-center gap-2.5 rounded-[16px] border border-dashed border-white/25 px-3.5 py-3 text-left text-[13.5px] text-[#D6EEDF] hover:bg-white/5 md:mx-6">
                  {busy ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-lime" /> : <Icon name="plus" size={15} stroke={2.2} className="text-lime" />}
                  <span className="flex-1 font-semibold">Link my Telegram</span><span className="text-[12px] text-[#9FCBB0]">You get a one-time code</span>
                </motion.button>
              )}
            </AnimatePresence>
          )}
          {err && <p role="alert" className="relative mx-5 mt-2 text-[12.5px] text-[#FECDCA] md:mx-6">{err}</p>}
          <div className="relative mt-5 grid grid-cols-3 border-t border-white/10">
            <Stat big={String(chatsThisWeek)} small="Chats this week" />
            <Stat big={ago(lastMessage)} small="Since last message" border />
            <Stat big="Shared" small="Memory with here" border />
          </div>
        </>
      )}
    </div>
  );
}

function Stat({ big, small, border }: { big: string; small: string; border?: boolean }) {
  return <span className={`px-4 py-3.5 md:px-6 ${border ? "border-l border-white/10" : ""}`}><b className="block text-[16px] md:text-[17px]">{big}</b><span className="text-[11.5px] text-[#9FCBB0] md:text-[12px]">{small}</span></span>;
}

export function ApprovalsCard() {
  const rows: [string, string][] = [["mail", "Sending email or messages"], ["cal", "Booking or moving calls"], ["folder", "Moving a project's stage"], ["lock", "Anything with money"]];
  return (
    <div className="flex flex-col gap-1 rounded-[24px] bg-white p-5 md:p-6">
      <b className="text-[17px]">What needs your OK</b>
      <span className="mb-2 text-[13px] text-faint">The agent asks before doing any of these, on the dashboard and on Telegram.</span>
      {rows.map(([i, t]) => (
        <div key={t} className="flex items-center gap-3 border-t border-[#EEF0EE] py-3 text-[14px]"><Icon name={i} size={17} className="text-slate" /><span className="flex-1">{t}</span><span className="inline-flex h-6 items-center rounded-full bg-forest-50 px-2.5 text-[11.5px] font-extrabold text-forest-700">Always ask</span></div>
      ))}
      <p className="mt-2 text-[12.5px] text-faint">Reading is free: the agent can look things up without asking. Money is never shown to team members.</p>
    </div>
  );
}

export function AppsSection({ owner, composioReady, justConnected }: { owner: boolean; composioReady: boolean; justConnected: string | null }) {
  const [apps, setApps] = useState<App[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [flash, setFlash] = useState<string | null>(justConnected ? "App connected. The agent can use it now." : null);
  const [busy, setBusy] = useState<string | null>(null);

  async function load() {
    try { const r = await callAgent({ op: "apps" }); setApps(r.apps); setErr(r.error); } catch (e) { setErr((e as Error).message); setApps([]); }
  }
  useEffect(() => { if (composioReady) load(); else setApps([]); }, [composioReady]);
  useEffect(() => { if (!flash) return; const t = setTimeout(() => setFlash(null), 5000); return () => clearTimeout(t); }, [flash]);

  async function connect(toolkit: string) {
    setBusy(toolkit); setErr(null);
    try { const r = await callAgent({ op: "connect_app", toolkit }); if (r.url) window.location.href = r.url; else setErr("Composio didn't give a sign-in link. Try again."); }
    catch (e) { setErr((e as Error).message); setBusy(null); }
  }
  async function flip(a: App) {
    setApps((list) => list?.map((x) => x.toolkit === a.toolkit ? { ...x, enabled: !a.enabled } : x) ?? null);
    const r = await toggleApp(a.toolkit, !a.enabled);
    if (r.error) { setErr(r.error); setApps((list) => list?.map((x) => x.toolkit === a.toolkit ? { ...x, enabled: a.enabled } : x) ?? null); }
  }

  const connected = (apps ?? []).filter((a) => a.connected);
  const more = (apps ?? []).filter((a) => !a.connected);
  return (
    <section className="flex flex-col gap-3.5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div><b className="text-[18px]">Apps the agent can use</b><p className="mt-1 text-[13px] text-faint">Connected through Composio. Each app is switched on or off for the agent.</p></div>
      </div>
      <AnimatePresence>{flash && <motion.p initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="rounded-[14px] bg-forest-50 px-4 py-2.5 text-[13px] font-semibold text-forest-900">{flash}</motion.p>}</AnimatePresence>
      {!composioReady && (
        <div className="rounded-[20px] border-2 border-dashed border-[#D5DCD7] px-5 py-5 text-[13.5px] text-slate">
          {owner ? <>Add the Composio API key on the <Link href="/integrations#composio" className="font-bold text-forest-700 underline underline-offset-2">Integrations page</Link> to connect Gmail, Calendar, Slack and more.</> : "Kenny hasn't connected any apps yet."}
        </div>
      )}
      {err && <p role="alert" className="rounded-[14px] bg-[#FEF3F2] px-4 py-2.5 text-[13px] text-[#912018]">{err}</p>}
      {composioReady && apps === null && <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{[0, 1, 2].map((i) => <div key={i} className="h-[84px] animate-pulse rounded-[20px] bg-white" />)}</div>}
      {connected.length > 0 && (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {connected.map((a) => (
            <div key={a.toolkit} className="flex items-center gap-3.5 rounded-[20px] border border-[#EEF0EE] bg-white p-4">
              <span className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-[14px] border border-[#EEF0EE] bg-white shadow-[0_1px_2px_rgba(16,24,20,.05)]"><AppLogo toolkit={a.toolkit} name={a.name} logo={a.logo} /></span>
              <span className="flex min-w-0 flex-1 flex-col"><b className="truncate text-[15px]">{a.name}</b><span className="truncate text-[13px] text-faint">{a.does || "Connected"}</span></span>
              {owner ? (
                <button type="button" role="switch" aria-checked={a.enabled} aria-label={`Let the agent use ${a.name}`} onClick={() => flip(a)} className={`relative h-[26px] w-[44px] shrink-0 rounded-full transition ${a.enabled ? "bg-forest-700" : "bg-[#D5DBD6]"}`}>
                  <motion.span layout transition={{ type: "spring", stiffness: 500, damping: 32 }} className={`absolute top-[3px] h-5 w-5 rounded-full bg-white shadow ${a.enabled ? "right-[3px]" : "left-[3px]"}`} />
                </button>
              ) : <span className={`text-[12px] font-bold ${a.enabled ? "text-forest-700" : "text-faint"}`}>{a.enabled ? "On" : "Off"}</span>}
            </div>
          ))}
        </div>
      )}
      {owner && composioReady && more.length > 0 && (
        <>
          <b className="mt-2 text-[14px] text-slate">Connect more</b>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {more.map((a) => (
              <div key={a.toolkit} className="flex items-center gap-3.5 rounded-[20px] border border-dashed border-[#D5DCD7] bg-white/60 p-4">
                <span className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-[14px] border border-[#EEF0EE] bg-white"><AppLogo toolkit={a.toolkit} name={a.name} logo={a.logo} /></span>
                <span className="flex min-w-0 flex-1 flex-col"><b className="truncate text-[15px]">{a.name}</b><span className="truncate text-[13px] text-faint">{a.does}</span></span>
                <button type="button" disabled={!!busy} onClick={() => connect(a.toolkit)} className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border border-line bg-white px-3.5 text-[13px] font-bold hover:bg-field disabled:opacity-60">
                  {busy === a.toolkit ? <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-forest-100 border-t-forest-700" /> : <Icon name="plus" size={14} stroke={2.2} />}Connect
                </button>
              </div>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
