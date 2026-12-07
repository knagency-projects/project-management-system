"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Icon, Logo } from "@/components/ui";
import { EASE } from "@/components/motion";
import { supabaseBrowser } from "@/lib/supabase/client";
import { Markdown } from "./markdown";
import { TelegramLogo } from "./logos";
import { AgentTopBar } from "./shell";

export type Msg = { id: string; role: "user" | "assistant"; content: string; source: "dashboard" | "telegram"; meta: { steps?: string[]; memory?: string[]; actions?: string[]; error?: boolean; action_result?: string }; created_at: string };
export type Action = { id: string; kind: string; title: string; details: string[]; preview: string | null; status: string; result: string | null; created_at: string };
export type Thread = { id: string; title: string; status: string; status_note: string | null; project_id: string | null };
export type ProjectOpt = { id: string; name: string; client: string | null };

const SUGGESTIONS = [
  { icon: "alert", text: "What's overdue or due this week?" },
  { icon: "cal", text: "Book a demo call for one of my projects" },
  { icon: "file", text: "Summarise yesterday's client calls" },
  { icon: "users", text: "Who on the team has the most on their plate?" },
];

async function callAgent(body: Record<string, unknown>) {
  const sb = supabaseBrowser();
  const { data, error } = await sb.functions.invoke("agent", { body });
  if (error) {
    let msg = "The agent couldn't be reached. Try again.";
    try { const j = await (error as { context?: Response }).context?.json(); if (j?.error) msg = j.error; } catch { /* keep default */ }
    throw new Error(msg);
  }
  if (data?.error) throw new Error(data.error);
  return data;
}

export function Chat({ firstName, thread, initialMessages, initialActions, projects, presetProject }: {
  firstName: string; thread: Thread | null; initialMessages: Msg[]; initialActions: Action[]; projects: ProjectOpt[]; presetProject?: string | null;
}) {
  const router = useRouter();
  const [messages, setMessages] = useState<Msg[]>(initialMessages);
  const [actions, setActions] = useState<Action[]>(initialActions);
  const [status, setStatus] = useState(thread?.status ?? "idle");
  const [note, setNote] = useState<string | null>(thread?.status_note ?? null);
  const [projectId, setProjectId] = useState<string | null>(thread?.project_id ?? presetProject ?? null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const scroller = useRef<HTMLDivElement>(null);
  const threadId = thread?.id ?? null;
  const project = projects.find((p) => p.id === projectId) ?? null;
  const thinking = status === "thinking" || sending;

  const refresh = useCallback(async () => {
    if (!threadId) return;
    const sb = supabaseBrowser();
    const [m, a, t] = await Promise.all([
      sb.from("agent_messages").select("id,role,content,source,meta,created_at").eq("thread_id", threadId).in("role", ["user", "assistant"]).order("created_at"),
      sb.from("agent_actions").select("id,kind,title,details,preview,status,result,created_at").eq("thread_id", threadId).order("created_at"),
      sb.from("agent_threads").select("status,status_note").eq("id", threadId).maybeSingle(),
    ]);
    if (m.data) setMessages(m.data as Msg[]);
    if (a.data) setActions(a.data as Action[]);
    if (t.data) { setStatus(t.data.status); setNote(t.data.status_note); }
  }, [threadId]);

  // Live updates (replies, Telegram messages, approvals from the phone), with a gentle poll while the agent works.
  useEffect(() => {
    if (!threadId) return;
    const sb = supabaseBrowser();
    let t: ReturnType<typeof setTimeout> | undefined;
    const bump = () => { clearTimeout(t); t = setTimeout(refresh, 150); };
    const ch = sb.channel(`agent-chat-${threadId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "agent_messages", filter: `thread_id=eq.${threadId}` }, bump)
      .on("postgres_changes", { event: "*", schema: "public", table: "agent_actions", filter: `thread_id=eq.${threadId}` }, bump)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "agent_threads", filter: `id=eq.${threadId}` }, bump)
      .subscribe();
    return () => { clearTimeout(t); sb.removeChannel(ch); };
  }, [threadId, refresh]);
  useEffect(() => {
    if (status !== "thinking" || !threadId) return;
    const i = setInterval(refresh, 1500);
    return () => clearInterval(i);
  }, [status, threadId, refresh]);

  useLayoutEffect(() => {
    const el = scroller.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: messages.length > initialMessages.length ? "smooth" : "auto" });
  }, [messages.length, thinking, actions.length, initialMessages.length]);

  async function send(text: string) {
    const body = text.trim();
    if (!body || thinking) return;
    setError(null);
    setSending(true);
    setDraft("");
    const temp: Msg = { id: `tmp-${Date.now()}`, role: "user", content: body, source: "dashboard", meta: {}, created_at: new Date().toISOString() };
    setMessages((m) => [...m, temp]);
    setNote("Sending");
    let moving = false;
    try {
      const res = await callAgent({ op: "chat", text: body, thread_id: threadId, project_id: threadId ? null : projectId });
      setStatus("thinking");
      setNote("Reading your message");
      if (!threadId) {
        // The new chat page takes over and keeps showing progress, so the indicator never blinks off in between.
        moving = true;
        router.push(`/agent/c/${res.thread_id}`);
        return;
      }
      await refresh();
    } catch (e) {
      setMessages((m) => m.filter((x) => x.id !== temp.id));
      setDraft(body);
      setNote(null);
      setError((e as Error).message);
    } finally {
      if (!moving) setSending(false);
    }
  }

  async function retry() {
    if (!threadId) return;
    setError(null);
    try { setStatus("thinking"); await callAgent({ op: "retry", thread_id: threadId }); } catch (e) { setError((e as Error).message); setStatus("error"); }
  }

  const actionById = useMemo(() => new Map(actions.map((a) => [a.id, a])), [actions]);
  const empty = !threadId && messages.length === 0;

  return (
    <>
      <AgentTopBar title={thread?.title ?? (empty ? "KN Agent" : "New chat")}>
        <ProjectChip projects={projects} value={projectId} onChange={threadId ? undefined : setProjectId} />
      </AgentTopBar>

      <div ref={scroller} className="flex min-h-0 flex-1 justify-center overflow-y-auto">
        {empty ? (
          <div className="flex w-full max-w-[760px] flex-col items-center justify-center gap-7 px-4 py-10 md:px-8">
            <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, ease: EASE }} className="flex flex-col items-center gap-4 text-center">
              <Logo size={52} />
              <h2 className="text-[26px] font-extrabold tracking-tight md:text-[32px]">What can I help with, {firstName}?</h2>
              <p className="max-w-[440px] text-[14px] text-faint">Ask about projects, clients and calls. I share one memory with Telegram, and I always ask before sending or booking anything.</p>
            </motion.div>
            <div className="w-full"><Composer value={draft} onChange={setDraft} onSend={send} busy={thinking} projects={projects} projectId={projectId} onProject={setProjectId} big /></div>
            <div className="grid w-full gap-2.5 sm:grid-cols-2">
              {SUGGESTIONS.map((s, i) => (
                <motion.button key={s.text} type="button" onClick={() => send(s.text)} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.08 + i * 0.05, duration: 0.35, ease: EASE }}
                  className="flex items-center gap-3 rounded-[18px] border border-line px-4 py-3.5 text-left text-[14px] font-medium text-[#374151] transition hover:border-forest-100 hover:bg-[#F7FAF8]">
                  <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] bg-forest-50 text-forest-700"><Icon name={s.icon} size={16} /></span>{s.text}
                </motion.button>
              ))}
            </div>
          </div>
        ) : (
          <div className="flex w-full max-w-[800px] flex-col gap-7 px-4 pb-6 pt-6 md:px-7 md:pt-8">
            {messages.map((m) => m.role === "user"
              ? <UserBubble key={m.id} m={m} />
              : <AgentReply key={m.id} m={m} actions={(m.meta?.actions ?? []).map((id) => actionById.get(id)).filter(Boolean) as Action[]} onEdit={(t) => setDraft(t)} onChanged={refresh} />)}
            <AnimatePresence>{thinking && <Thinking key="thinking" note={status === "thinking" || sending ? note : null} />}</AnimatePresence>
            {status === "error" && !thinking && (
              <div className="ml-12 flex flex-wrap items-center gap-3 rounded-[16px] bg-[#FEF3F2] px-4 py-3 text-[13px] text-[#912018]">
                <span className="min-w-0 flex-1">{note ?? "Something went wrong."}</span>
                <button type="button" onClick={retry} className="inline-flex h-8 items-center gap-1.5 rounded-full bg-white px-3 font-bold"><Icon name="refresh" size={14} />Try again</button>
              </div>
            )}
          </div>
        )}
      </div>

      {!empty && (
        <div className="shrink-0 px-3 pb-[max(12px,env(safe-area-inset-bottom))] pt-2 md:px-6 md:pb-4">
          <div className="mx-auto max-w-[800px]">
            {error && <p role="alert" className="mb-2 rounded-[14px] bg-[#FEF3F2] px-4 py-2.5 text-[13px] text-[#912018]">{error}</p>}
            <Composer value={draft} onChange={setDraft} onSend={send} busy={thinking} projects={projects} projectId={projectId} onProject={threadId ? undefined : setProjectId} />
            <p className="mt-2 hidden text-center text-[11.5px] text-[#9CA3AF] md:block">KN Agent can make mistakes. Anything that sends, books or moves a stage waits for your OK.</p>
          </div>
        </div>
      )}
      {empty && error && <p role="alert" className="mx-auto mb-4 max-w-[760px] rounded-[14px] bg-[#FEF3F2] px-4 py-2.5 text-[13px] text-[#912018]">{error}</p>}
    </>
  );
}

function UserBubble({ m }: { m: Msg }) {
  return (
    <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25, ease: EASE }} className="flex flex-col items-end gap-1.5">
      <div className="max-w-[88%] whitespace-pre-wrap break-words rounded-[22px] rounded-br-[8px] bg-[#F2F4F2] px-[18px] py-3 text-[15px] leading-relaxed md:max-w-[75%]">{m.content}</div>
      <span className="flex items-center gap-1.5 text-[12px] text-[#9CA3AF]">
        {m.source === "telegram" && <><TelegramLogo size={15} />Sent from Telegram ·</>}
        {new Date(m.created_at).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Africa/Lagos" })}
      </span>
    </motion.div>
  );
}

function AgentReply({ m, actions, onEdit, onChanged }: { m: Msg; actions: Action[]; onEdit: (t: string) => void; onChanged: () => void }) {
  const [copied, setCopied] = useState(false);
  const [open, setOpen] = useState(false);
  const steps = m.meta?.steps ?? [];
  const isResult = Boolean(m.meta?.action_result);
  return (
    <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, ease: EASE }} className="flex gap-3">
      <span className="mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-forest-50"><Logo size={24} /></span>
      <div className="flex min-w-0 flex-1 flex-col gap-3">
        {steps.length > 0 && (
          <div className="flex flex-col items-start gap-1.5">
            <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="inline-flex max-w-full items-center gap-2 rounded-full border border-line px-3 py-1.5 text-[12.5px] font-semibold text-slate hover:bg-field">
              <Icon name="check" size={14} stroke={2.4} className="text-forest-700" />
              <span className="truncate">{steps.slice(0, 3).join(", ")}{steps.length > 3 ? ` and ${steps.length - 3} more` : ""}</span>
              <Icon name="chev" size={13} className={`shrink-0 transition ${open ? "rotate-90" : ""}`} />
            </button>
            <AnimatePresence>{open && (
              <motion.ul initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="ml-2 flex flex-col gap-1 overflow-hidden border-l-2 border-[#EEF0EE] pl-3 text-[12.5px] text-faint">
                {steps.map((s) => <li key={s}>{s}</li>)}
              </motion.ul>
            )}</AnimatePresence>
          </div>
        )}
        <div className={isResult ? "flex items-start gap-2 rounded-[16px] bg-[#F7F8F7] px-4 py-3" : m.meta?.error ? "rounded-[16px] bg-[#FEF3F2] px-4 py-3" : ""}>
          {isResult && <Icon name={m.content.startsWith("Done") ? "check" : "alert"} size={16} stroke={2.4} className={`mt-1 shrink-0 ${m.content.startsWith("Done") ? "text-forest-700" : "text-[#B42318]"}`} />}
          <Markdown text={m.content} />
        </div>
        {actions.map((a) => <ActionCard key={a.id} a={a} onEdit={onEdit} onChanged={onChanged} />)}
        {(m.meta?.memory ?? []).length > 0 && (
          <span className="inline-flex max-w-full items-center gap-2 self-start rounded-full bg-[#FFF8E6] px-3 py-1.5 text-[12.5px] font-bold text-[#7A4D00]">
            <Icon name="brain" size={14} /><span className="truncate">Memory updated: {m.meta.memory!.join("; ")}</span>
          </span>
        )}
        {!isResult && (
          <div className="flex gap-1 text-faint">
            <button type="button" aria-label="Copy reply" onClick={() => { navigator.clipboard?.writeText(m.content); setCopied(true); setTimeout(() => setCopied(false), 1500); }} className="inline-flex h-8 items-center gap-1.5 rounded-full px-2 text-[12px] font-semibold hover:bg-field">
              <Icon name={copied ? "check" : "copy"} size={15} />{copied && "Copied"}
            </button>
          </div>
        )}
      </div>
    </motion.div>
  );
}

function ActionCard({ a, onEdit, onChanged }: { a: Action; onEdit: (t: string) => void; onChanged: () => void }) {
  const [busy, setBusy] = useState<null | "ok" | "no">(null);
  const [err, setErr] = useState<string | null>(null);
  const pending = a.status === "pending";
  async function decide(approve: boolean) {
    setBusy(approve ? "ok" : "no");
    setErr(null);
    try { await callAgent({ op: "decide", action_id: a.id, approve }); onChanged(); }
    catch (e) { setErr((e as Error).message); }
    finally { setBusy(null); }
  }
  const icon = a.kind === "book_call" ? "video" : a.kind === "move_stage" ? "folder" : "spark";
  const badge: Record<string, [string, string]> = {
    pending: ["Needs your OK", "bg-[#FFF4E0] text-[#9A4A00]"], running: ["Working…", "bg-field text-slate"], done: ["Done", "bg-forest-50 text-forest-700"],
    failed: ["Didn't go through", "bg-[#FEF3F2] text-[#B42318]"], declined: ["Not sent", "bg-field text-faint"], expired: ["Expired", "bg-field text-faint"],
  };
  const [label, cls] = badge[a.status] ?? badge.pending;
  return (
    <div className={`overflow-hidden rounded-[20px] border ${pending ? "border-[#DCE8E0]" : "border-line"}`}>
      <div className={`flex items-center gap-3 px-4 py-3 md:px-5 ${pending ? "bg-[#F4F8F5]" : "bg-[#FAFAFA]"}`}>
        <Icon name={icon} size={18} className="shrink-0 text-forest-700" />
        <b className="min-w-0 flex-1 text-[14.5px] font-bold">{a.title}</b>
        <span className={`inline-flex h-6 shrink-0 items-center rounded-full px-2.5 text-[11.5px] font-extrabold ${cls}`}>{label}</span>
      </div>
      <div className="flex flex-col gap-2 px-4 py-3.5 text-[13.5px] text-slate md:px-5">
        {a.details.map((d, i) => <div key={i} className="flex items-start gap-2.5"><span className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-[#C9D3CC]" />{d}</div>)}
        {a.preview && <div className="mt-1 whitespace-pre-wrap rounded-[14px] bg-[#F7F8F7] px-4 py-3 text-[13.5px] leading-relaxed text-ink">{a.preview}</div>}
        {a.result && !pending && <p className="text-[13px] text-faint">{a.result}</p>}
        {err && <p role="alert" className="text-[13px] text-[#B42318]">{err}</p>}
      </div>
      {pending && (
        <div className="flex flex-wrap items-center gap-2 border-t border-[#EEF0EE] px-4 py-3 md:px-5">
          <button type="button" disabled={!!busy} onClick={() => decide(true)} className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-full bg-[#13241A] px-5 text-[14px] font-bold text-white transition hover:bg-forest-900 disabled:opacity-60 sm:flex-none">
            {busy === "ok" ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" /> : <Icon name="check" size={16} stroke={2.4} />}Approve{a.kind === "app" || a.title.toLowerCase().includes("email") ? " and send" : ""}
          </button>
          <button type="button" disabled={!!busy} onClick={() => onEdit(`Change "${a.title}": `)} className="inline-flex h-11 items-center gap-2 rounded-full border border-line px-4 text-[14px] font-bold hover:bg-field"><Icon name="edit" size={15} />Edit</button>
          <button type="button" disabled={!!busy} onClick={() => decide(false)} className="inline-flex h-11 items-center rounded-full px-3 text-[14px] font-bold text-[#B42318] hover:bg-[#FEF3F2]">Don&apos;t send</button>
        </div>
      )}
    </div>
  );
}

function Thinking({ note }: { note: string | null }) {
  const label = note && note !== "Sending" ? note : "Thinking";
  return (
    <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="flex items-center gap-3" role="status" aria-live="polite">
      <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-forest-50"><Logo size={24} /></span>
      <span className="flex items-center gap-1.5 rounded-full bg-[#F7F8F7] px-4 py-2.5 text-[13px] font-semibold text-faint">
        {[0, 1, 2].map((i) => <motion.i key={i} className="h-1.5 w-1.5 rounded-full bg-forest-500" animate={{ opacity: [0.25, 1, 0.25] }} transition={{ duration: 1.1, repeat: Infinity, delay: i * 0.18 }} />)}
        <AnimatePresence mode="wait" initial={false}>
          <motion.span key={label} className="ml-1" initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.18 }}>{label}…</motion.span>
        </AnimatePresence>
      </span>
    </motion.div>
  );
}

function Composer({ value, onChange, onSend, busy, projects, projectId, onProject, big }: {
  value: string; onChange: (v: string) => void; onSend: (t: string) => void; busy: boolean; projects: ProjectOpt[]; projectId: string | null; onProject?: (id: string | null) => void; big?: boolean;
}) {
  const ref = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "0px";
    el.style.height = Math.min(el.scrollHeight, 220) + "px";
  }, [value]);
  useEffect(() => { if (value && ref.current && document.activeElement !== ref.current) { ref.current.focus(); ref.current.setSelectionRange(value.length, value.length); } }, [value]);
  return (
    <form onSubmit={(e) => { e.preventDefault(); onSend(value); }} className={`flex flex-col gap-2 rounded-[26px] border border-line bg-white p-2.5 shadow-[0_2px_14px_rgba(16,24,20,.06)] transition focus-within:border-forest-100 ${big ? "md:p-3" : ""}`}>
      <textarea ref={ref} value={value} onChange={(e) => onChange(e.target.value)} rows={1} aria-label="Message KN Agent" placeholder={busy ? "Working on it…" : "Message KN Agent"}
        onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); onSend(value); } }}
        className={`w-full resize-none bg-transparent px-2.5 pt-1.5 outline-none placeholder:text-[#9CA3AF] ${big ? "min-h-[56px] text-[16px]" : "text-[15px]"}`} />
      <div className="flex items-center gap-1.5">
        {onProject && <ProjectPicker projects={projects} value={projectId} onChange={onProject} />}
        <button type="submit" disabled={busy || !value.trim()} aria-label="Send" className="ml-auto inline-flex h-10 w-10 items-center justify-center rounded-full bg-[#13241A] text-white transition disabled:bg-[#D5DBD6]">
          {busy ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" /> : <Icon name="send" size={19} stroke={2.2} />}
        </button>
      </div>
    </form>
  );
}

function ProjectPicker({ projects, value, onChange }: { projects: ProjectOpt[]; value: string | null; onChange: (id: string | null) => void }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const current = projects.find((p) => p.id === value);
  const list = projects.filter((p) => `${p.name} ${p.client ?? ""}`.toLowerCase().includes(q.toLowerCase()));
  if (!projects.length) return null;
  return (
    <div className="relative">
      {current ? (
        <span className="inline-flex h-9 items-center gap-1.5 rounded-full border border-forest-100 bg-forest-50 pl-3 pr-1.5 text-[13px] font-bold text-forest-700">
          <Icon name="folder" size={14} /><span className="max-w-[160px] truncate">{current.name}</span>
          <button type="button" aria-label="Remove project" onClick={() => onChange(null)} className="inline-flex h-6 w-6 items-center justify-center rounded-full hover:bg-white"><Icon name="x" size={13} /></button>
        </span>
      ) : (
        <button type="button" onClick={() => setOpen((o) => !o)} className="inline-flex h-9 items-center gap-1.5 rounded-full border border-line px-3 text-[13px] font-bold text-slate hover:bg-field"><Icon name="at" size={15} />Project</button>
      )}
      <AnimatePresence>
        {open && (
          <>
            <button type="button" aria-label="Close" className="fixed inset-0 z-10 cursor-default" onClick={() => setOpen(false)} />
            <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 6 }} transition={{ duration: 0.18 }}
              className="absolute bottom-11 left-0 z-20 flex max-h-[320px] w-[280px] flex-col overflow-hidden rounded-[18px] border border-line bg-white shadow-[0_16px_40px_rgba(16,24,20,.16)]">
              <div className="border-b border-[#EEF0EE] p-2"><input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find a project" className="h-9 w-full rounded-full bg-field px-3 text-[13px] outline-none" /></div>
              <div className="overflow-y-auto p-1">
                {list.map((p) => (
                  <button key={p.id} type="button" onClick={() => { onChange(p.id); setOpen(false); setQ(""); }} className="flex w-full flex-col rounded-[12px] px-3 py-2 text-left hover:bg-field">
                    <span className="text-[13.5px] font-semibold">{p.name}</span>{p.client && <span className="text-[12px] text-faint">{p.client}</span>}
                  </button>
                ))}
                {!list.length && <p className="px-3 py-4 text-center text-[13px] text-faint">No match.</p>}
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}

function ProjectChip({ projects, value, onChange }: { projects: ProjectOpt[]; value: string | null; onChange?: (id: string | null) => void }) {
  const p = projects.find((x) => x.id === value);
  if (!p) return null;
  return (
    <Link href={`/projects/${p.id}`} className="inline-flex h-7 max-w-full items-center gap-1.5 rounded-full bg-[#F2F6F3] px-2.5 text-[12px] font-bold text-forest-700 md:h-[34px] md:px-3 md:text-[13px]" onClick={(e) => { if (onChange) e.preventDefault(); }}>
      <Icon name="folder" size={14} /><span className="truncate">{p.name}</span>
    </Link>
  );
}
