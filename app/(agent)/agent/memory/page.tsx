import type { Metadata } from "next";
import { requireMe } from "@/lib/data";
import { supabaseServer } from "@/lib/supabase/server";
import { AgentTopBar } from "@/components/agent/shell";
import { MemoryBoard, type MemoryRow } from "@/components/agent/memory";

export const metadata: Metadata = { title: "Memory" };

export default async function MemoryPage() {
  const me = await requireMe();
  const supabase = await supabaseServer();
  const { data } = await supabase.from("agent_memories")
    .select("id,content,category,source,owner_only,created_by,updated_at,project:projects(name),author:members!agent_memories_created_by_fkey(full_name)")
    .order("updated_at", { ascending: false }).limit(500);
  const rows: MemoryRow[] = (data ?? []).map((m) => {
    const r = m as unknown as { id: string; content: string; category: string; source: string; owner_only: boolean; created_by: string | null; updated_at: string; project: { name: string } | null; author: { full_name: string } | null };
    return { id: r.id, content: r.content, category: r.category, source: r.source, owner_only: r.owner_only, created_by: r.created_by, updated_at: r.updated_at, project: r.project?.name ?? null, author: r.author?.full_name ?? null };
  });
  return (
    <>
      <AgentTopBar title="Memory" />
      <div className="min-h-0 flex-1 overflow-y-auto bg-[#F7F8F7]">
        <div className="mx-auto flex max-w-[960px] flex-col gap-6 px-4 py-6 md:px-8 md:py-8">
          <div>
            <h2 className="text-[26px] font-extrabold tracking-tight md:text-[32px]">Memory</h2>
            <p className="mt-1.5 text-[14.5px] text-faint">One memory for the agent, whether you talk to it here or on Telegram. Edit or forget anything.</p>
          </div>
          <MemoryBoard rows={rows} meId={me.id} owner={me.role === "owner"} />
        </div>
      </div>
    </>
  );
}
