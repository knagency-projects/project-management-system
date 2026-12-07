import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireMe } from "@/lib/data";
import { supabaseServer } from "@/lib/supabase/server";
import { agentProjects } from "@/lib/agent-data";
import { Chat, type Action, type Msg, type Thread } from "@/components/agent/chat";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const supabase = await supabaseServer();
  const { data } = await supabase.from("agent_threads").select("title").eq("id", id).maybeSingle();
  return { title: data?.title ?? "Chat" };
}

export default async function ChatPage({ params }: { params: Promise<{ id: string }> }) {
  const me = await requireMe();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const supabase = await supabaseServer();
  const [{ data: thread }, { data: messages }, { data: actions }, projects] = await Promise.all([
    supabase.from("agent_threads").select("id,title,status,status_note,project_id").eq("id", id).maybeSingle(),
    supabase.from("agent_messages").select("id,role,content,source,meta,created_at").eq("thread_id", id).in("role", ["user", "assistant"]).order("created_at"),
    supabase.from("agent_actions").select("id,kind,title,details,preview,status,result,created_at").eq("thread_id", id).order("created_at"),
    agentProjects(me),
  ]);
  if (!thread) notFound();
  return <Chat key={id} firstName={me.full_name.split(" ")[0]} thread={thread as Thread} initialMessages={(messages ?? []) as Msg[]} initialActions={(actions ?? []) as Action[]} projects={projects} />;
}
