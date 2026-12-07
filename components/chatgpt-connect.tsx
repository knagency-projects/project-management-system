"use client";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Icon } from "./ui";
import { disconnectChatGPT, startChatGPT } from "@/app/(app)/integrations/actions";

const REASONS: Record<string, string> = {
  expired: "That sign-in took too long. Press Connect with ChatGPT again.",
  access_denied: "The sign-in was cancelled on ChatGPT.",
  plan: "ChatGPT signed you in, but plan usage wasn't allowed. Connect again and tick the option to use your ChatGPT plan.",
  exchange: "OpenAI didn't accept the sign-in. Check the client ID (and secret) and that the callback address is registered exactly.",
  id_token: "OpenAI's sign-in couldn't be verified. Check the client ID and try again.",
  nonce: "The sign-in couldn't be verified. Try again.",
  no_code: "OpenAI didn't send the sign-in back. Try again.",
};

/** The Sign in with ChatGPT block on the ChatGPT card: callback address, account status, connect and disconnect. */
export function ChatGPTConnect({ callbackUrl, hasClient, connected, email, name }: { callbackUrl: string; hasClient: boolean; connected: boolean; email?: string | null; name?: string | null }) {
  const router = useRouter();
  const params = useSearchParams();
  const [copied, setCopied] = useState(false);
  const [busy, start] = useTransition();
  const [msg, setMsg] = useState<{ ok?: string; error?: string } | null>(null);

  useEffect(() => {
    const r = params.get("chatgpt");
    if (r === "connected") setMsg({ ok: "ChatGPT is connected. Press Test connection to check it end to end." });
    else if (r === "error") setMsg({ error: REASONS[params.get("reason") ?? ""] ?? `ChatGPT sign-in didn't finish (${params.get("reason")}).` });
    if (r) router.replace("/integrations#openai", { scroll: false });
  }, [params, router]);

  const copy = async () => { try { await navigator.clipboard.writeText(callbackUrl); setCopied(true); setTimeout(() => setCopied(false), 1800); } catch { /* clipboard blocked */ } };
  const connect = () => start(async () => { setMsg(null); const r = await startChatGPT(); if (r.url) window.location.href = r.url; else setMsg({ error: r.error }); });
  const disconnect = () => { if (confirm("Disconnect ChatGPT? KN Agent stops answering until you connect again.")) start(async () => setMsg(await disconnectChatGPT())); };

  return (
    <div className="flex flex-col gap-4 rounded-2xl border border-line p-4">
      <div className="flex items-center gap-3">
        <span className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full ${connected ? "bg-forest-700 text-white" : "bg-field text-slate"}`}>
          <Icon name={connected ? "check" : "lock"} size={19} stroke={2.2} />
        </span>
        <span className="min-w-0 flex-1">
          <b className="block text-[15px]">{connected ? "Connected to ChatGPT" : "Not connected yet"}</b>
          <span className="block truncate text-[13px] text-faint">{connected ? (email || name || "Kenny's ChatGPT account") : hasClient ? "Sign in with the ChatGPT account whose plan the agent should use." : "Save the client ID from OpenAI first."}</span>
        </span>
      </div>

      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={!hasClient || busy} onClick={connect} title={hasClient ? undefined : "Save the client ID first"}
          className="inline-flex h-11 items-center gap-2 rounded-full bg-[#13241A] px-5 text-sm font-bold text-white transition hover:bg-forest-900 disabled:bg-[#D5DBD6]">
          {busy ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" /> : <Icon name="spark" size={16} stroke={2} />}
          {connected ? "Reconnect ChatGPT" : "Connect with ChatGPT"}
        </button>
        {connected && <button type="button" disabled={busy} onClick={disconnect} className="inline-flex h-11 items-center rounded-full px-4 text-sm font-bold text-[#B42318] hover:bg-[#FEF3F2]">Disconnect</button>}
      </div>

      <AnimatePresence>
        {msg && (msg.ok || msg.error) && (
          <motion.p initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} role={msg.error ? "alert" : "status"}
            className={`rounded-[14px] px-4 py-2.5 text-[13px] ${msg.error ? "bg-[#FEF3F2] text-[#912018]" : "bg-forest-50 text-forest-900"}`}>{msg.error ?? msg.ok}</motion.p>
        )}
      </AnimatePresence>

      <div className="flex flex-col gap-2">
        <span className="text-[13px] font-bold">Callback address <span className="font-medium text-faint">(register this in OpenAI)</span></span>
        <div className="flex items-center gap-2 rounded-2xl bg-field p-1.5 pl-4">
          <code className="min-w-0 flex-1 truncate text-[13px] text-slate">{callbackUrl}</code>
          <button type="button" onClick={copy} className={`inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-bold transition ${copied ? "bg-forest-700 text-white" : "bg-white text-forest-700 hover:bg-forest-50"}`}>
            <Icon name={copied ? "check" : "copy"} size={14} stroke={2.2} />{copied ? "Copied" : "Copy"}
          </button>
        </div>
      </div>
    </div>
  );
}
