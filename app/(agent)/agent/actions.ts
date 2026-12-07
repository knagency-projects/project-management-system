"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { supabaseServer } from "@/lib/supabase/server";
import { requireMe } from "@/lib/data";

export type AgentState = { ok?: string; error?: string };
const clean = (m: string) => m.replace(/^.*?exception:?\s*/i, "").replace(/new row violates row-level security policy.*/i, "You can't change that one.");
const CATS = ["preference", "client", "project", "team", "general"];

export async function addMemory(_: AgentState, fd: FormData): Promise<AgentState> {
  const me = await requireMe();
  const content = String(fd.get("content") ?? "").trim();
  if (content.length < 3) return { error: "Write the thing to remember first." };
  const category = CATS.includes(String(fd.get("category"))) ? String(fd.get("category")) : "general";
  const supabase = await supabaseServer();
  const { error } = await supabase.from("agent_memories").insert({ content: content.slice(0, 600), category, source: "manual", created_by: me.id, owner_only: me.role === "owner" && fd.get("owner_only") === "on" });
  if (error) return { error: clean(error.message) };
  revalidatePath("/agent", "layout");
  return { ok: "Saved. The agent will use it on the dashboard and Telegram." };
}

export async function updateMemory(id: string, content: string, category: string): Promise<AgentState> {
  await requireMe();
  const text = content.trim();
  if (text.length < 3) return { error: "A memory needs a few words." };
  const supabase = await supabaseServer();
  const { data, error } = await supabase.from("agent_memories").update({ content: text.slice(0, 600), category: CATS.includes(category) ? category : "general", updated_at: new Date().toISOString() }).eq("id", id).select("id");
  if (error) return { error: clean(error.message) };
  if (!data?.length) return { error: "Only Kenny or the person who added it can change this one." };
  revalidatePath("/agent", "layout");
  return { ok: "Updated." };
}

export async function deleteMemory(id: string): Promise<AgentState> {
  await requireMe();
  const supabase = await supabaseServer();
  const { data, error } = await supabase.from("agent_memories").delete().eq("id", id).select("id");
  if (error) return { error: clean(error.message) };
  if (!data?.length) return { error: "Only Kenny or the person who added it can forget this one." };
  revalidatePath("/agent", "layout");
  return { ok: "Forgotten." };
}

export async function renameThread(id: string, title: string): Promise<AgentState> {
  await requireMe();
  const t = title.trim().slice(0, 80);
  if (!t) return { error: "Give the chat a name." };
  const supabase = await supabaseServer();
  const { error } = await supabase.from("agent_threads").update({ title: t }).eq("id", id);
  if (error) return { error: clean(error.message) };
  revalidatePath("/agent", "layout");
  return { ok: "Renamed." };
}

export async function deleteThread(id: string, current: boolean) {
  await requireMe();
  const supabase = await supabaseServer();
  await supabase.from("agent_threads").delete().eq("id", id);
  revalidatePath("/agent", "layout");
  if (current) redirect("/agent");
}

export async function toggleApp(toolkit: string, enabled: boolean): Promise<AgentState> {
  const me = await requireMe();
  if (me.role !== "owner") return { error: "Only Kenny can switch apps on or off." };
  const supabase = await supabaseServer();
  const { error } = await supabase.from("agent_apps").update({ enabled, updated_at: new Date().toISOString() }).eq("toolkit", toolkit);
  if (error) return { error: clean(error.message) };
  revalidatePath("/agent/connections");
  return { ok: enabled ? "Switched on for the agent." : "Switched off. The agent can't use it now." };
}

export async function unlinkTelegram(memberId: string): Promise<AgentState> {
  await requireMe();
  const supabase = await supabaseServer();
  const { data, error } = await supabase.from("agent_telegram_links").delete().eq("member_id", memberId).select("member_id");
  if (error) return { error: clean(error.message) };
  if (!data?.length) return { error: "You can only unlink your own Telegram." };
  revalidatePath("/agent", "layout");
  return { ok: "Unlinked." };
}
