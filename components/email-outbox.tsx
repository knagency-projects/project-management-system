"use client";
import { AnimatePresence, motion } from "motion/react";
import { useState, useTransition } from "react";
import { cancelEmail, retryEmail, setEmailEnabled } from "@/app/(app)/integrations/actions";
import { Chip, Icon, Note } from "./ui";
import { Spinner } from "./pending";
import { EASE } from "./motion";

export type OutboxEmail = {
  id: string; subject: string; body: string; status: string; created_at: string; sent_at: string | null; last_error: string | null; attempts: number;
  recipients: { full_name?: string; email?: string }[]; project: { id: string; name: string } | null;
};

const STATUS: Record<string, { label: string; tone: "green" | "amber" | "red" | "gray" | "blue" }> = {
  queued: { label: "Waiting", tone: "amber" }, sending: { label: "Sending", tone: "blue" }, submitted: { label: "Sent", tone: "green" },
  delivered: { label: "Delivered", tone: "green" }, failed: { label: "Failed", tone: "red" }, bounced: { label: "Bounced", tone: "red" }, cancelled: { label: "Cancelled", tone: "gray" }, unknown: { label: "Unknown", tone: "gray" },
};
const when = (iso: string) => new Date(iso).toLocaleString("en-GB", { timeZone: "Africa/Lagos", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

/** The owner's On/Off switch for client email. Off means emails wait in the outbox. */
export function EmailSwitch({ enabled, ready, waiting }: { enabled: boolean; ready: boolean; waiting: number }) {
  const [on, setOn] = useState(enabled);
  const [busy, start] = useTransition();
  const [msg, setMsg] = useState<{ ok?: string; error?: string }>({});
  const flip = () => start(async () => { const r = await setEmailEnabled(!on); setMsg(r); if (!r.error) setOn(!on); });
  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-line p-4">
      <div className="flex items-center gap-4">
        <div className="flex flex-1 flex-col gap-0.5">
          <span className="text-sm font-bold">Send emails to clients</span>
          <span className="text-[13px] text-slate">{on ? "On. Milestone emails go out within a minute of being queued." : `Off. Emails wait in the outbox${waiting ? ` (${waiting} waiting)` : ""} until you switch this on.`}</span>
        </div>
        <button type="button" role="switch" aria-checked={on} aria-label="Send emails to clients" onClick={flip} disabled={busy || (!on && !ready)}
          title={!on && !ready ? "Save the email settings and send yourself a test first" : undefined}
          className={`relative inline-flex h-8 w-14 shrink-0 items-center rounded-full transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${on ? "bg-forest-700" : "bg-[#D5DBD6]"}`}>
          <motion.span layout transition={{ type: "spring", stiffness: 500, damping: 32 }} className={`inline-flex h-6 w-6 items-center justify-center rounded-full bg-white shadow ${on ? "ml-7" : "ml-1"}`}>
            {busy && <Spinner size={12} />}
          </motion.span>
        </button>
      </div>
      {!on && !ready && <span className="text-xs text-faint">Save the settings below and send yourself a test email first.</span>}
      {(msg.ok || msg.error) && <Note tone={msg.error ? "red" : "green"} icon={msg.error ? "alert" : "check"}>{msg.error ?? msg.ok}</Note>}
    </div>
  );
}

function Row({ e }: { e: OutboxEmail }) {
  const [open, setOpen] = useState(false);
  const [busy, start] = useTransition();
  const [msg, setMsg] = useState("");
  const s = STATUS[e.status] ?? STATUS.unknown;
  const to = e.recipients.map((r) => r.full_name || r.email).filter(Boolean).join(", ");
  return (
    <li className="flex flex-col gap-2 border-t border-line py-3.5 first:border-t-0">
      <div className="flex items-start gap-3">
        <button type="button" onClick={() => setOpen(!open)} className="flex min-w-0 flex-1 flex-col gap-0.5 text-left">
          <span className="truncate text-sm font-bold">{e.subject}</span>
          <span className="truncate text-xs text-faint">{[e.project?.name, to && `To ${to}`, when(e.sent_at ?? e.created_at)].filter(Boolean).join(" · ")}</span>
        </button>
        <Chip tone={s.tone}>{s.label}</Chip>
      </div>
      {e.last_error && e.status !== "submitted" && <span className="text-xs text-[#B42318]">{e.last_error}</span>}
      <AnimatePresence initial={false}>
        {open && (
          <motion.pre initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.25, ease: EASE }}
            className="overflow-hidden whitespace-pre-wrap rounded-2xl bg-canvas p-4 font-sans text-[13px] leading-relaxed text-slate">{e.body}</motion.pre>
        )}
      </AnimatePresence>
      {(e.status === "queued" || e.status === "failed" || e.status === "cancelled") && (
        <div className="flex items-center gap-2">
          {(e.status === "queued" || e.status === "failed") && <button type="button" disabled={busy} onClick={() => start(async () => { const r = await cancelEmail(e.id); setMsg(r.error ?? r.ok ?? ""); })} className="h-8 rounded-full px-3 text-[13px] font-semibold text-[#B42318] hover:bg-[#FDECEC]">Cancel</button>}
          {(e.status === "failed" || e.status === "cancelled") && <button type="button" disabled={busy} onClick={() => start(async () => { const r = await retryEmail(e.id); setMsg(r.error ?? r.ok ?? ""); })} className="inline-flex h-8 items-center gap-1.5 rounded-full bg-forest-50 px-3 text-[13px] font-bold text-forest-700">{busy ? <Spinner size={12} /> : <Icon name="arrowr" size={13} stroke={2.2} />}Send again</button>}
          {msg && <span className="text-xs font-semibold text-slate">{msg}</span>}
        </div>
      )}
    </li>
  );
}

export function EmailOutbox({ emails }: { emails: OutboxEmail[] }) {
  return (
    <section className="flex flex-col gap-3 rounded-[24px] bg-white p-5 sm:p-7">
      <div className="flex flex-col gap-1"><h2 className="text-lg font-extrabold">Email outbox</h2><p className="text-sm text-slate">Every milestone email to a client, newest first. Tap one to read it.</p></div>
      {emails.length === 0 ? <p className="text-sm text-slate">No client emails yet. They&apos;re created when a project moves stage and &quot;Email the client&quot; is ticked.</p> : <ul className="flex flex-col">{emails.map((e) => <Row key={e.id} e={e} />)}</ul>}
    </section>
  );
}
