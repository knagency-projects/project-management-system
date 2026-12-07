import { requireMe, listProjects } from "@/lib/data";
import { Sidebar, Rail, Topbar, MobileNav, type NavItem } from "@/components/nav";
import { supabaseServer } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import type { Alert } from "@/lib/alerts";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const me = await requireMe();
  if (!me.password_set) redirect("/create-password");
  if (!me.profile_done) redirect("/welcome");
  const owner = me.role === "owner";
  const projects = await listProjects();
  const mine = projects.filter((p) => p.lifecycle === "active" && (p.lead_id === me.id || p.project_members.some((m) => m.member_id === me.id))).length;
  let setupIssues = 0;
  if (owner) {
    const supabase = await supabaseServer();
    const { count } = await supabase.from("integrations").select("provider", { count: "exact", head: true }).in("provider", ["zoom", "fathom", "email"]).in("status", ["needs_setup", "error"]);
    setupIssues = count ?? 0;
  }
  const supa = await supabaseServer();
  const [{ data: alerts }, { count: unread }] = await Promise.all([
    supa.from("alerts").select("id,kind,tone,title,body,link,created_at,read_at").order("created_at", { ascending: false }).limit(20),
    supa.from("alerts").select("id", { count: "exact", head: true }).is("read_at", null),
  ]);
  const bell = { memberId: me.id, alerts: (alerts ?? []) as Alert[], unread: unread ?? 0 };
  const active = projects.filter((p) => p.lifecycle === "active").length;
  const items: NavItem[] = owner
    ? [
        { href: "/", label: "Overview", short: "Home", icon: "grid" },
        { href: "/projects", label: "Projects", short: "Projects", icon: "folder", badge: active ? String(active) : undefined },
        { href: "/clients", label: "Clients", short: "Clients", icon: "clients" },
        { href: "/team", label: "Team", short: "Team", icon: "users" },
        { href: "/integrations", label: "Integrations", short: "Setup", icon: "plug", badge: setupIssues ? String(setupIssues) : undefined, badgeTone: "amber" },
      ]
    : [
        { href: "/", label: "My work", short: "My work", icon: "grid" },
        { href: "/projects", label: "Projects", short: "Projects", icon: "folder", badge: mine ? String(mine) : undefined },
        { href: "/clients", label: "Clients", short: "Clients", icon: "clients" },
        { href: "/team", label: "Team", short: "Team", icon: "users" },
      ];
  const role = owner ? "Owner" : "Team member";
  return (
    <div className="flex min-h-screen">
      <Sidebar items={items} />
      <Rail items={items} />
      <div className="flex min-w-0 flex-1 flex-col">
        <MobileNav items={items} name={me.full_name} role={role} avatar={me.avatar_url} bell={bell} />
        <div className="flex flex-col gap-4 p-3 md:p-3 xl:p-4">
          <Topbar name={me.full_name} role={role} avatar={me.avatar_url} bell={bell} />
          <main className="mx-auto flex w-full max-w-[1240px] flex-col gap-6 px-1 pb-28 pt-1 md:px-2 md:pb-10">{children}</main>
        </div>
      </div>
    </div>
  );
}
