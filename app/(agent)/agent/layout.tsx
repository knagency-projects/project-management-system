import type { Metadata } from "next";
import { requireMe } from "@/lib/data";
import { supabaseServer } from "@/lib/supabase/server";
import { buildNav } from "@/lib/nav-items";
import { AgentShell, type ThreadRow } from "@/components/agent/shell";

export const metadata: Metadata = { title: { default: "KN Agent", template: "%s · KN Agent" } };

export default async function AgentLayout({ children }: { children: React.ReactNode }) {
  const me = await requireMe();
  const supabase = await supabaseServer();
  const [{ data: threads }, { count: memoryCount }, { count: appsOn }, { data: link }, nav] = await Promise.all([
    supabase.from("agent_threads").select("id,title,source,status,updated_at,project_id").order("updated_at", { ascending: false }).limit(150),
    supabase.from("agent_memories").select("id", { count: "exact", head: true }),
    supabase.from("agent_apps").select("toolkit", { count: "exact", head: true }).eq("enabled", true),
    supabase.from("agent_telegram_links").select("member_id").eq("member_id", me.id).maybeSingle(),
    buildNav(me),
  ]);
  const data = {
    me: { id: me.id, name: me.full_name, role: me.role === "owner" ? "Owner" : me.title || "Team member", avatar: me.avatar_url ?? null },
    threads: (threads ?? []) as ThreadRow[],
    memoryCount: memoryCount ?? 0,
    appsOn: appsOn ?? 0,
    telegram: Boolean(link),
    nav: nav.items,
  };
  return <AgentShell data={data}>{children}</AgentShell>;
}
