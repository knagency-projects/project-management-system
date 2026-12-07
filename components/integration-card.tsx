"use client";
import { ModelSelect } from "./model-select";
import { ChatGPTConnect } from "./chatgpt-connect";
import { Suspense } from "react";
import { AnimatePresence, motion } from "motion/react";
import { useActionState, useState, useTransition } from "react";
import type { IntegrationDef } from "@/lib/integrations";
import { clearIntegrationField, saveIntegration, testIntegration, type IntState } from "@/app/(app)/integrations/actions";
import { Chip, Icon, Note } from "./ui";
import { Spinner } from "./pending";
import { EyeToggle } from "./eye-toggle";
import { EASE } from "./motion";

type Saved = { field: string; is_secret: boolean; value: string | null; last4: string | null; updated_at: string };
type Status = { status: string; note: string | null; tested_at: string | null };

const STATUS: Record<string, { label: string; tone: "green" | "amber" | "red" | "gray" | "blue" }> = {
  connected: { label: "Connected", tone: "green" }, needs_setup: { label: "Needs setup", tone: "amber" },
  error: { label: "Needs attention", tone: "red" }, syncing: { label: "Syncing", tone: "blue" }, disconnected: { label: "Disconnected", tone: "gray" },
};

const input = "h-12 w-full rounded-2xl border-[1.5px] border-transparent bg-field px-4 text-[15px] outline-none focus:border-forest-700 focus:bg-white";

function SecretField({ provider, def, saved }: { provider: string; def: IntegrationDef["fields"][number]; saved?: Saved }) {
  const [replacing, setReplacing] = useState(!saved);
  const [show, setShow] = useState(false);
  const [busy, start] = useTransition();
  return (
    <div className="flex flex-col gap-2">
      <span className="flex items-center gap-2 text-[13px] font-bold">{def.label}{def.optional && <span className="font-medium text-faint">(optional)</span>}<Icon name="lock" size={13} stroke={2} className="text-faint" /></span>
      {saved && !replacing ? (
        <div className="flex h-12 items-center gap-3 rounded-2xl bg-forest-50 px-4">
          <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-forest-700 text-white"><Icon name="check" size={13} stroke={3} /></span>
          <span className="flex-1 text-[15px] font-semibold tracking-wider text-forest-900">•••••••• {saved.last4}</span>
          <button type="button" onClick={() => setReplacing(true)} className="rounded-full px-3 py-1 text-[13px] font-bold text-forest-700 hover:bg-white">Replace</button>
          <button type="button" disabled={busy} onClick={() => start(async () => { await clearIntegrationField(provider, def.key); })} className="rounded-full px-3 py-1 text-[13px] font-semibold text-[#B42318] hover:bg-[#FDECEC] disabled:opacity-50">
            {busy ? <Spinner size={14} /> : "Remove"}
          </button>
        </div>
      ) : (
        <div className="flex items-center gap-2">
          <span className="flex h-12 flex-1 items-center rounded-2xl border-[1.5px] border-transparent bg-field pr-2 focus-within:border-forest-700 focus-within:bg-white">
            <input name={def.key} type={show ? "text" : "password"} autoComplete="off" spellCheck={false} placeholder={saved ? "Paste the new one here" : def.placeholder ?? "Paste it here"}
              className="h-full min-w-0 flex-1 bg-transparent px-4 font-mono text-[14px] outline-none" />
            <EyeToggle shown={show} onToggle={() => setShow(!show)} />
          </span>
          {saved && <button type="button" onClick={() => setReplacing(false)} className="h-12 rounded-full px-3 text-[13px] font-semibold text-slate hover:bg-field">Cancel</button>}
        </div>
      )}
      {def.hint && <span className="text-xs text-faint">{def.hint}</span>}
    </div>
  );
}

function WebhookBlock({ url, steps, connected }: { url: string; steps: string[]; connected: boolean }) {
  const [copied, setCopied] = useState(false);
  const [open, setOpen] = useState(!connected);
  const copy = async () => { try { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 1800); } catch { /* clipboard blocked */ } };
  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-line p-4">
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-2 text-sm font-bold"><Icon name="arrowr" size={15} stroke={2} />Automatic recordings{connected ? <Chip tone="green">On</Chip> : <Chip tone="gray">Off</Chip>}</span>
        <button type="button" onClick={() => setOpen(!open)} className="text-[13px] font-bold text-forest-700">{open ? "Hide steps" : "Show steps"}</button>
      </div>
      <span className="text-[13px] font-bold">Webhook address</span>
      <div className="flex items-center gap-2 rounded-2xl bg-field p-1.5 pl-4">
        <code className="min-w-0 flex-1 truncate text-[13px] text-slate">{url}</code>
        <button type="button" onClick={copy} className={`inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-bold transition ${copied ? "bg-forest-700 text-white" : "bg-white text-forest-700 hover:bg-forest-50"}`}>
          <Icon name={copied ? "check" : "file"} size={14} stroke={2.2} />{copied ? "Copied" : "Copy"}
        </button>
      </div>
      <AnimatePresence initial={false}>
        {open && (
          <motion.ol initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.3, ease: EASE }} className="flex flex-col gap-2.5 overflow-hidden">
            {steps.map((step, i) => (
              <li key={i} className="flex gap-3 text-[13px] leading-relaxed"><span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-forest-50 text-xs font-extrabold text-forest-700">{i + 1}</span><span className="pt-0.5">{step}</span></li>
            ))}
          </motion.ol>
        )}
      </AnimatePresence>
    </div>
  );
}

export function IntegrationCard({ def, saved, status, extra }: { def: IntegrationDef; saved: Saved[]; status: Status; extra?: React.ReactNode }) {
  const [state, save, saving] = useActionState<IntState, FormData>(saveIntegration, {});
  const [test, setTest] = useState<IntState>({});
  const [testing, startTest] = useTransition();
  const [help, setHelp] = useState(!saved.length);
  const byKey = Object.fromEntries(saved.map((s) => [s.field, s]));
  const complete = def.fields.filter((f) => !f.optional).every((f) => byKey[f.key]);
  const s = STATUS[status.status] ?? STATUS.needs_setup;
  const message = test.ok || test.error ? test : state;

  return (
    <section id={def.provider} className="flex scroll-mt-6 flex-col gap-5 rounded-[24px] bg-white p-5 sm:p-7">
      <div className="flex items-start gap-4">
        <span className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-[14px] bg-forest-50 text-forest-700">{def.provider === "telegram" ? <img src="/logos/telegram.svg" alt="" width={28} height={28} /> : <Icon name={def.provider === "zoom" ? "video" : def.provider === "email" ? "mail" : def.provider === "openai" ? "spark" : def.provider === "composio" ? "plug" : "file"} size={22} />}</span>
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2.5"><h2 className="text-lg font-extrabold">{def.name}</h2><Chip tone={s.tone}>{s.label}</Chip></div>
          <p className="text-sm leading-relaxed text-slate">{def.does}</p>
        </div>
      </div>

      {status.note && !message.ok && !message.error && (
        <Note tone={status.status === "connected" ? "green" : status.status === "error" ? "red" : "gray"} icon={status.status === "connected" ? "check" : "alert"}>{status.note}</Note>
      )}

      {extra}

      <div className="rounded-2xl bg-canvas p-4">
        <button type="button" onClick={() => setHelp(!help)} aria-expanded={help} className="flex w-full items-center justify-between text-sm font-bold">
          <span className="inline-flex items-center gap-2"><Icon name="help" size={16} />How to get these</span>
          <motion.span animate={{ rotate: help ? 90 : 0 }} transition={{ duration: 0.2 }}><Icon name="chev" size={16} stroke={2} /></motion.span>
        </button>
        <AnimatePresence initial={false}>
          {help && (
            <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.3, ease: EASE }} className="overflow-hidden">
              <ol className="mt-3 flex flex-col gap-2.5">
                {def.steps.map((step, i) => (
                  <li key={i} className="flex gap-3 text-[13px] leading-relaxed"><span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white text-xs font-extrabold text-forest-700">{i + 1}</span><span className="pt-0.5">{step}</span></li>
                ))}
              </ol>
              <a href={def.docs} target="_blank" rel="noreferrer" className="mt-3 inline-flex items-center gap-1 text-[13px] font-bold text-forest-700 hover:underline">{def.name}&apos;s setup guide<Icon name="arrow" size={13} stroke={2} /></a>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {def.callbackUrl && (
        <Suspense>
          <ChatGPTConnect callbackUrl={def.callbackUrl} hasClient={Boolean(byKey.client_id?.value)} connected={Boolean(byKey.access_token)} email={byKey.account_email?.value} name={byKey.account_name?.value} />
        </Suspense>
      )}

      {def.webhookUrl && <WebhookBlock url={def.webhookUrl} steps={def.webhookSteps ?? []} connected={Boolean(byKey.webhook_secret)} />}

      <form action={save} className="flex flex-col gap-4" autoComplete="off">
        <input type="hidden" name="provider" value={def.provider} />
        <div className="grid gap-4 sm:grid-cols-2">
          {def.fields.map((f) => f.secret ? (
            <div key={f.key} className="sm:col-span-2"><SecretField provider={def.provider} def={f} saved={byKey[f.key]} /></div>
          ) : f.picker === "openai_model" ? (
            <ModelSelect key={f.key} name={f.key} label={f.label} saved={byKey[f.key]?.value ?? null} hasKey={Boolean(byKey.access_token)} />
          ) : (
            <label key={f.key} className="flex flex-col gap-2">
              <span className="text-[13px] font-bold">{f.label}</span>
              <input name={f.key} defaultValue={byKey[f.key]?.value ?? ""} placeholder={f.placeholder} spellCheck={false} className={`${input} font-mono text-[14px]`} />
            </label>
          ))}
        </div>

        <AnimatePresence>
          {(message.ok || message.error) && (
            <motion.div key={message.ok ?? message.error} initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
              <Note tone={message.error ? "red" : "green"} icon={message.error ? "alert" : "check"}>{message.error ?? message.ok}</Note>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="flex flex-wrap gap-2.5">
          <button disabled={saving} className="inline-flex h-11 items-center gap-2 rounded-full bg-forest-700 px-5 text-sm font-semibold text-white transition hover:bg-forest-900 disabled:opacity-60">
            {saving ? <Spinner /> : <Icon name="lock" size={15} stroke={2} />}{saving ? "Saving..." : "Save securely"}
          </button>
          <button type="button" disabled={!complete || testing} onClick={() => startTest(async () => setTest(await testIntegration(def.provider)))}
            title={complete ? undefined : "Save every field first"}
            className="inline-flex h-11 items-center gap-2 rounded-full border border-line bg-white px-5 text-sm font-semibold transition hover:bg-field disabled:cursor-not-allowed disabled:opacity-50">
            {testing ? <Spinner /> : <Icon name={def.provider === "email" ? "mail" : "plug"} size={15} stroke={2} />}{testing ? (def.provider === "email" ? "Sending..." : "Testing...") : def.provider === "email" ? "Send me a test email" : "Test connection"}
          </button>
        </div>
      </form>
    </section>
  );
}
