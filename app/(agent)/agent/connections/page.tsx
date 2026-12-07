import type { Metadata } from "next";
import { requireMe } from "@/lib/data";
import { supabaseServer } from "@/lib/supabase/server";
import { AgentTopBar } from "@/components/agent/shell";
import { AppsSection, ApprovalsCard, TelegramCard } from "@/components/agent/connections";

export const metadata: Metadata = { title: "Connections" };

export default async function ConnectionsPage({ searchParams }: { searchParams: Promise<{ connected?: string }> }) {
  const me = await requireMe();
  const { connected } = await searchParams;
  const supabase = await supabaseServer();
  const weekAgo = new Date(Date.now() - 7 * 86400000).toISOString();
  const [{ data: ints }, { data: links }, { count: team }, { count: chats }, { data: last }] = await Promise.all([
    supabase.from("integrations").select("provider,status").in("provider", ["telegram", "composio"]),
    supabase.from("agent_telegram_links").select("member_id,username,linked_at,member:members(full_name)").order("linked_at"),
    supabase.from("members").select("id", { count: "exact", head: true }).eq("status", "active"),
    supabase.from("agent_threads").select("id", { count: "exact", head: true }).eq("source", "telegram").gte("updated_at", weekAgo),
    supabase.from("agent_messages").select("created_at").eq("source", "telegram").eq("role", "user").order("created_at", { ascending: false }).limit(1).maybeSingle(),
  ]);
  const status = (p: string) => ints?.find((i) => i.provider === p)?.status;
  const linked = (links ?? []).map((l) => {
    const r = l as unknown as { member_id: string; username: string | null; linked_at: string; member: { full_name: string } | null };
    return { member_id: r.member_id, username: r.username, linked_at: r.linked_at, name: r.member?.full_name ?? "Team member" };
  });
  return (
    <>
      <AgentTopBar title="Connections" />
      <div className="min-h-0 flex-1 overflow-y-auto bg-[#F7F8F7]">
        <div className="mx-auto flex max-w-[1000px] flex-col gap-6 px-4 py-6 md:px-8 md:py-8">
          <div>
            <h2 className="text-[26px] font-extrabold tracking-tight md:text-[32px]">Connections</h2>
            <p className="mt-1.5 text-[14.5px] text-faint">Where you can talk to the agent, and what it can use.</p>
          </div>
          <div className="grid items-start gap-5 lg:grid-cols-[1.1fr_1fr]">
            <TelegramCard meId={me.id} owner={me.role === "owner"} ready={status("telegram") === "connected"} linked={linked} teamSize={team ?? 0} chatsThisWeek={chats ?? 0} lastMessage={last?.created_at ?? null} />
            <ApprovalsCard />
          </div>
          <AppsSection owner={me.role === "owner"} composioReady={status("composio") === "connected"} justConnected={connected ?? null} />
        </div>
      </div>
    </>
  );
}
