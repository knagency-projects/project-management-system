import { requireMe } from "@/lib/data";
import { agentProjects } from "@/lib/agent-data";
import { Chat } from "@/components/agent/chat";

export default async function NewChat({ searchParams }: { searchParams: Promise<{ project?: string }> }) {
  const me = await requireMe();
  const { project } = await searchParams;
  const projects = await agentProjects(me);
  const preset = projects.some((p) => p.id === project) ? project! : null;
  return <Chat key={`new-${preset ?? ""}`} firstName={me.full_name.split(" ")[0]} thread={null} initialMessages={[]} initialActions={[]} projects={projects} presetProject={preset} />;
}
