import { cache } from "react";
import { redirect } from "next/navigation";
import { supabaseServer } from "./supabase/server";
import type { Member, ProjectRow } from "./types";
import { hoursSince, todayWAT, workingDaysUntil } from "./dates";
import type { Tone } from "./constants";

export const getMe = cache(async (): Promise<Member | null> => {
  const supabase = await supabaseServer();
  const { data: claims } = await supabase.auth.getClaims();
  const uid = claims?.claims?.sub;
  if (!uid) return null;
  const { data } = await supabase.from("members").select("*").eq("user_id", uid).eq("status", "active").maybeSingle();
  return (data as Member) ?? null;
});

export async function requireMe() {
  const me = await getMe();
  if (!me) redirect("/sign-in?error=not-a-member");
  return me;
}

export const getMembers = cache(async (): Promise<Member[]> => {
  const supabase = await supabaseServer();
  const { data } = await supabase.from("members").select("*").order("created_at");
  return (data as Member[]) ?? [];
});

export const listProjects = cache(async (): Promise<ProjectRow[]> => {
  const supabase = await supabaseServer();
  const { data, error } = await supabase
    .from("projects")
    .select("*, client:clients(id,name), deliverables(state,is_quick_win,delivered_at), project_members(member_id)")
    .order("updated_at", { ascending: false });
  if (error) throw new Error(error.message);
  return (data as unknown as ProjectRow[]) ?? [];
});

export type Reason = { tone: Tone; label: string; detail: string; weight: number };

/** Why a project needs attention, most urgent first. */
export function reasons(p: ProjectRow, today = todayWAT()): Reason[] {
  const out: Reason[] = [];
  if (p.lifecycle !== "active" && p.lifecycle !== "on_hold") return out;
  if (p.final_date && p.final_date_agreed && p.final_date < today) {
    out.push({ tone: "red", label: "Overdue", detail: `Agreed date ${p.final_date} has passed`, weight: 100 });
  } else if (p.final_date && !p.final_date_agreed && p.final_date < today) {
    out.push({ tone: "amber", label: "Past planning date", detail: "Our estimate has passed; no client date was agreed", weight: 60 });
  }
  if (p.health === "blocked") out.push({ tone: "red", label: "Blocked", detail: p.waiting_reason ?? "Marked as blocked", weight: 90 });
  const qwDelivered = p.deliverables.some((d) => d.is_quick_win && d.state === "delivered");
  if (p.context_call_completed_at && !qwDelivered) {
    const h = hoursSince(p.context_call_completed_at);
    if (h >= 48) out.push({ tone: "red", label: "Quick win late", detail: `${h} hours since the discovery call`, weight: 85 });
    else if (h >= 30) out.push({ tone: "amber", label: "Quick win at risk", detail: `${h} of 48 hours used`, weight: 80 });
  }
  if (p.waiting_on === "client") out.push({ tone: "blue", label: "Waiting on client", detail: p.waiting_reason ?? "Waiting for client input", weight: 50 });
  if (!p.lead_id) out.push({ tone: "amber", label: "No lead", detail: "Nobody owns this project yet", weight: 70 });
  if (p.health === "at_risk" && !out.some((r) => r.weight >= 80)) out.push({ tone: "amber", label: "At risk", detail: "Marked at risk", weight: 55 });
  if (!p.final_date_agreed) out.push({ tone: "gray", label: "No agreed date", detail: p.final_date ? `Estimate only: ${p.final_date}` : "No date yet", weight: 20 });
  if (p.final_date && p.final_date_agreed) {
    const d = workingDaysUntil(today, p.final_date);
    if (d >= 0 && d <= 3) out.push({ tone: "amber", label: "Due soon", detail: `Due in ${d} working day${d === 1 ? "" : "s"}`, weight: 65 });
  }
  return out.sort((a, b) => b.weight - a.weight);
}

export function topReason(p: ProjectRow) {
  return reasons(p).find((r) => r.weight >= 50) ?? null;
}
