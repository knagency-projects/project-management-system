"use server";
import { revalidatePath } from "next/cache";
import { supabaseServer } from "@/lib/supabase/server";
import { requireMe } from "@/lib/data";
import { AGENT_INTEGRATIONS, EMAIL_INTEGRATION, LIVE_INTEGRATIONS } from "@/lib/integrations";

export type IntState = { ok?: string; error?: string; tested?: boolean };

const clean = (m: string) => m.replace(/^.*?exception:?\s*/i, "");

export async function saveIntegration(_: IntState, fd: FormData): Promise<IntState> {
  const me = await requireMe();
  if (me.role !== "owner") return { error: "Only Kenny can change integrations." };
  const def = [...LIVE_INTEGRATIONS, EMAIL_INTEGRATION, ...AGENT_INTEGRATIONS].find((d) => d.provider === fd.get("provider"));
  if (!def) return { error: "Unknown integration." };
  const supabase = await supabaseServer();
  let changed = 0;
  for (const f of def.fields) {
    const v = String(fd.get(f.key) ?? "").trim();
    if (f.secret && !v) continue; // blank secret = keep the saved one
    const { error } = await supabase.rpc("save_integration_field", { p_provider: def.provider, p_field: f.key, p_value: v, p_secret: f.secret });
    if (error) return { error: clean(error.message) };
    changed++;
  }
  revalidatePath("/integrations");
  revalidatePath("/", "layout");
  return changed ? { ok: "Saved securely. Now press Test connection." } : { ok: "Nothing new to save." };
}

export async function clearIntegrationField(provider: string, field: string): Promise<IntState> {
  const me = await requireMe();
  if (me.role !== "owner") return { error: "Only Kenny can change integrations." };
  const supabase = await supabaseServer();
  const { error } = await supabase.rpc("clear_integration_field", { p_provider: provider, p_field: field });
  if (error) return { error: clean(error.message) };
  revalidatePath("/integrations");
  return { ok: "Removed." };
}

export async function testIntegration(provider: string): Promise<IntState> {
  const me = await requireMe();
  if (me.role !== "owner") return { error: "Only Kenny can test integrations." };
  const supabase = await supabaseServer();
  const { data, error } = provider === "email"
    ? await supabase.functions.invoke("send-client-emails", { body: { mode: "test" } })
    : ["deepseek", "telegram", "composio"].includes(provider)
      ? await supabase.functions.invoke("agent", { body: { op: "test", provider } })
      : await supabase.functions.invoke("integration-test", { body: { provider } });
  revalidatePath("/integrations");
  revalidatePath("/", "layout");
  if (error) return { error: "The test couldn't run. Try again in a minute.", tested: true };
  return data?.ok ? { ok: data.note, tested: true } : { error: data?.note ?? data?.error ?? "The test failed.", tested: true };
}

export async function setEmailEnabled(on: boolean): Promise<IntState> {
  const me = await requireMe();
  if (me.role !== "owner") return { error: "Only Kenny can switch client email on or off." };
  const supabase = await supabaseServer();
  const { error } = await supabase.rpc("set_integration_enabled", { p_provider: "email", p_enabled: on });
  if (error) return { error: clean(error.message) };
  if (on) await supabase.functions.invoke("send-client-emails", { body: { mode: "outbox" } });
  revalidatePath("/integrations");
  return { ok: on ? "Client email is on. Waiting emails are going out now." : "Client email is off. New emails will wait in the outbox." };
}

export async function cancelEmail(id: string): Promise<IntState> {
  const supabase = await supabaseServer();
  const { error } = await supabase.rpc("cancel_client_email", { p_id: id });
  revalidatePath("/integrations");
  return error ? { error: clean(error.message) } : { ok: "Cancelled. It won't be sent." };
}

export async function retryEmail(id: string): Promise<IntState> {
  const supabase = await supabaseServer();
  const { error } = await supabase.rpc("retry_client_email", { p_id: id });
  if (!error) await supabase.functions.invoke("send-client-emails", { body: { mode: "outbox" } });
  revalidatePath("/integrations");
  return error ? { error: clean(error.message) } : { ok: "Queued again." };
}
