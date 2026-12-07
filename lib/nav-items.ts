import { listProjects } from "@/lib/data";
import { supabaseServer } from "@/lib/supabase/server";
import type { Member } from "@/lib/types";
import type { NavItem, BellData } from "@/components/nav";
import type { Alert } from "@/lib/alerts";

/** The main menu and bell, shared by the dashboard and the KN Agent pages. */
export async function buildNav(me: Member): Promise<{ items: NavItem[]; bell: BellData; role: string }> {
  const owner = me.role === "owner";
  const projects = await listProjects();
  const mine = projects.filter((p) => p.lifecycle === "active" && (p.lead_id === me.id || p.project_members.some((m) => m.member_id === me.id))).length;
  const supabase = await supabaseServer();
  let setupIssues = 0;
  if (owner) {
    const { count } = await supabase.from("integrations").select("provider", { count: "exact", head: true }).in("provider", ["zoom", "fathom", "email", "deepseek", "telegram", "composio"]).in("status", ["needs_setup", "error"]);
    setupIssues = count ?? 0;
  }
  const [{ data: alerts }, { count: unread }] = await Promise.all([
    supabase.from("alerts").select("id,kind,tone,title,body,link,created_at,read_at").order("created_at", { ascending: false }).limit(20),
    supabase.from("alerts").select("id", { count: "exact", head: true }).is("read_at", null),
  ]);
  const active = projects.filter((p) => p.lifecycle === "active").length;
  const agent: NavItem = { href: "/agent", label: "KN Agent", short: "Agent", icon: "bot" };
  const items: NavItem[] = owner
    ? [
        { href: "/", label: "Overview", short: "Home", icon: "grid" },
        { href: "/projects", label: "Projects", short: "Projects", icon: "folder", badge: active ? String(active) : undefined },
        agent,
        { href: "/clients", label: "Clients", short: "Clients", icon: "clients" },
        { href: "/team", label: "Team", short: "Team", icon: "users" },
        { href: "/integrations", label: "Integrations", short: "Setup", icon: "plug", badge: setupIssues ? String(setupIssues) : undefined, badgeTone: "amber" },
      ]
    : [
        { href: "/", label: "My work", short: "My work", icon: "grid" },
        { href: "/projects", label: "Projects", short: "Projects", icon: "folder", badge: mine ? String(mine) : undefined },
        agent,
        { href: "/clients", label: "Clients", short: "Clients", icon: "clients" },
        { href: "/team", label: "Team", short: "Team", icon: "users" },
      ];
  return { items, bell: { memberId: me.id, alerts: (alerts ?? []) as Alert[], unread: unread ?? 0 }, role: owner ? "Owner" : "Team member" };
}
