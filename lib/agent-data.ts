import { listProjects } from "@/lib/data";
import type { Member } from "@/lib/types";
import type { ProjectOpt } from "@/components/agent/chat";

/** Projects this person can point the agent at: all for Kenny, their own for everyone else. */
export async function agentProjects(me: Member): Promise<ProjectOpt[]> {
  const all = await listProjects();
  return all
    .filter((p) => p.lifecycle === "active" || p.lifecycle === "on_hold")
    .filter((p) => me.role === "owner" || p.lead_id === me.id || p.project_members.some((m) => m.member_id === me.id))
    .map((p) => ({ id: p.id, name: p.name, client: p.client?.name ?? null }))
    .sort((a, b) => a.name.localeCompare(b.name));
}
