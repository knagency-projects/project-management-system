import Link from "next/link";
import type { Metadata } from "next";
import { getMembers, listProjects, reasons, requireMe } from "@/lib/data";
import { supabaseServer } from "@/lib/supabase/server";
import { AttentionList, ProjectCard } from "@/components/project";
import { Btn, Card, Chip, Empty, Icon, PageHead, TextLink } from "@/components/ui";
import { niceTime, todayWAT, workingDaysUntil } from "@/lib/dates";
import { Flash } from "@/lib/flash";
import { CountUp, Stagger, StaggerItem } from "@/components/motion";

export const metadata: Metadata = { title: "Home" };

function greet() {
  const h = Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Lagos", hour: "numeric", hourCycle: "h23" }).format(new Date()));
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

export default async function Home({ searchParams }: { searchParams: Promise<{ ok?: string; err?: string }> }) {
  const sp = await searchParams;
  const me = await requireMe();
  const [projects, members] = await Promise.all([listProjects(), getMembers()]);
  const supabase = await supabaseServer();
  const nowIso = new Date().toISOString();
  const { data: calls } = await supabase.from("meetings").select("id,purpose,starts_at,host_id,project:projects(id,name)").gte("starts_at", nowIso).order("starts_at").limit(5);
  const active = projects.filter((p) => p.lifecycle === "active");
  const today = todayWAT();
  const first = me.full_name.split(" ")[0];

  if (me.role !== "owner") {
    const mine = active.filter((p) => p.lead_id === me.id || p.project_members.some((m) => m.member_id === me.id));
    const todo = mine.filter((p) => p.next_action && (p.next_action_owner === me.id || (!p.next_action_owner && p.lead_id === me.id)));
    const waiting = mine.filter((p) => p.waiting_on === "client");
    const myCalls = (calls ?? []).filter((c) => c.host_id === me.id);
    return (
      <>
        <Flash ok={sp.ok} err={sp.err} />
        <PageHead title={`${greet()}, ${first}`} sub={todo.length ? `You have ${todo.length} thing${todo.length === 1 ? "" : "s"} to do. Start with the first one.` : "Nothing waiting on you right now."} />
        {mine.length === 0 ? (
          <Empty title="No projects yet" text="When Kenny adds you to a project, it shows up here with your next step at the top." action={<Btn href="/help" kind="secondary" icon="help">Read the 2-minute guide</Btn>} />
        ) : (
          <div className="grid gap-6 lg:grid-cols-[1.7fr_1fr]">
            <div className="flex min-w-0 flex-col gap-7">
              <section className="flex flex-col gap-3.5">
                <div className="flex items-baseline justify-between"><h2 className="text-xl font-extrabold">To do</h2><span className="text-[13px] text-slate">{todo.length} left</span></div>
                {todo.length === 0 && <p className="rounded-[20px] bg-white p-5 text-sm text-slate">You are all caught up.</p>}
                {todo.map((p) => {
                  const r = reasons(p)[0];
                  return (
                    <Link key={p.id} href={`/projects/${p.id}`} className="flex items-center gap-4 rounded-[20px] bg-white px-5 py-4">
                      <span className="inline-flex h-6 w-6 shrink-0 rounded-md border-2 border-[#D1D5DB]" aria-hidden="true" />
                      <div className="flex min-w-0 flex-1 flex-col gap-1"><span className="text-base font-bold">{p.next_action}</span><span className="text-[13px] text-faint">{p.name} · {p.client?.name}</span></div>
                      {r && r.weight >= 50 && <Chip tone={r.tone}>{r.label}</Chip>}
                      <span className="text-faint"><Icon name="chev" size={18} stroke={2} /></span>
                    </Link>
                  );
                })}
              </section>
              <section className="flex flex-col gap-3.5">
                <div className="flex items-baseline justify-between"><h2 className="text-xl font-extrabold">My projects</h2><TextLink href="/projects">All projects</TextLink></div>
                <Stagger className="grid gap-3.5 sm:grid-cols-2">{mine.map((p) => <StaggerItem key={p.id}><ProjectCard p={p} members={members} /></StaggerItem>)}</Stagger>
              </section>
            </div>
            <div className="flex min-w-0 flex-col gap-4">
              <div className="flex items-center gap-3.5 rounded-[22px] bg-forest-50 p-4">
                <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] bg-white text-forest-700"><Icon name="help" size={20} /></span>
                <div className="flex flex-1 flex-col"><span className="text-sm font-bold">New here?</span><span className="text-[13px] text-slate">See what each word means.</span></div>
                <TextLink href="/help">Open guide</TextLink>
              </div>
              <Card title="My calls">
                {myCalls.length === 0 ? <p className="text-sm text-slate">No calls booked.</p> : myCalls.map((c) => <div key={c.id} className="flex flex-col"><span className="text-sm font-bold">{c.purpose}</span><span className="text-[13px] text-faint">{niceTime(c.starts_at)}</span></div>)}
              </Card>
              <Card title="Waiting on clients">
                {waiting.length === 0 ? <p className="text-sm text-slate">Nothing outstanding.</p> : waiting.map((p) => <div key={p.id} className="flex items-center justify-between gap-2 text-sm"><span>{p.waiting_reason ?? p.name}</span><Chip tone="blue">{p.client?.name ?? ""}</Chip></div>)}
              </Card>
            </div>
          </div>
        )}
      </>
    );
  }

  const attention = active.filter((p) => reasons(p).some((r) => r.weight >= 50)).length;
  const dueWeek = active.filter((p) => p.final_date && p.final_date_agreed && workingDaysUntil(today, p.final_date) >= 0 && workingDaysUntil(today, p.final_date) <= 5).length;
  const waitingClient = active.filter((p) => p.waiting_on === "client").length;
  const tiles = [
    { label: "Active projects", value: active.length, note: waitingClient ? `${waitingClient} waiting on clients` : "None waiting on clients", href: "/projects", hero: true },
    { label: "Need attention", value: attention, note: "Each one shows why below", href: "/projects?filter=attention" },
    { label: "Due this week", value: dueWeek, note: "Client-agreed dates", href: "/projects?filter=due" },
  ];
  const finished = projects.filter((p) => p.lifecycle === "completed").slice(0, 3);
  return (
    <>
      <Flash ok={sp.ok} err={sp.err} />
      <PageHead title={`${greet()}, ${first}`} sub={attention ? `${attention} project${attention === 1 ? "" : "s"} need you today.` : "Everything is on track."} actions={<Btn href="/projects/new" icon="plus">New project</Btn>} />
      {projects.length === 0 ? (
        <Empty title="Open your first project" text="Projects start once a deposit is confirmed. Add the client, the deliverables and the lead, and the delivery clock starts." action={<Btn href="/projects/new" icon="plus">New project</Btn>} />
      ) : (
        <>
          <Stagger className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {tiles.map((t) => (
              <StaggerItem key={t.label} className={t.hero ? "sm:col-span-2 lg:col-span-1" : ""}>
              <Link href={t.href} className={`flex h-full flex-col gap-3 rounded-[24px] p-5 transition duration-300 hover:-translate-y-0.5 hover:shadow-[0_12px_30px_rgba(17,24,39,0.10)] sm:p-6 ${t.hero ? "bg-forest-700 text-white" : "bg-white"}`}>
                <div className="flex items-center justify-between"><span className="text-[15px] font-semibold">{t.label}</span><span className={`inline-flex h-9 w-9 items-center justify-center rounded-full ${t.hero ? "bg-white text-forest-700" : "border border-line"}`}><Icon name="arrow" size={16} stroke={2} /></span></div>
                <CountUp value={t.value} className="text-[44px] font-extrabold leading-none" />
                <span className="text-[13px] opacity-80">{t.note}</span>
              </Link>
              </StaggerItem>
            ))}
          </Stagger>
          <Card title="Needs attention" right={<span className="text-[13px] text-slate">Most urgent first</span>}>
            <AttentionList projects={active} members={members} />
          </Card>
          <div className="grid gap-4 lg:grid-cols-2">
            <Card title="Upcoming calls">
              {(calls ?? []).length === 0 ? <p className="text-sm text-slate">No calls booked. Book one from a project.</p> :
                (calls ?? []).map((c) => {
                  const proj = c.project as unknown as { id: string; name: string } | null;
                  return (
                    <Link key={c.id} href={proj ? `/projects/${proj.id}` : "/projects"} className="flex items-center gap-3">
                      <span className="inline-flex h-11 w-11 items-center justify-center rounded-[14px] bg-forest-50 text-forest-700"><Icon name="video" size={19} /></span>
                      <div className="flex flex-col"><span className="text-sm font-bold">{c.purpose} · {proj?.name}</span><span className="text-[13px] text-faint">{niceTime(c.starts_at)}</span></div>
                    </Link>
                  );
                })}
            </Card>
            <Card title="Recently finished" right={<TextLink href="/projects?filter=completed">All</TextLink>}>
              {finished.length === 0 ? <p className="text-sm text-slate">No completed projects yet.</p> : finished.map((p) => (
                <div key={p.id} className="flex items-center gap-3"><span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-forest-50 text-forest-700"><Icon name="check" size={16} stroke={2.4} /></span><div className="flex flex-col"><span className="text-sm font-bold">{p.name}</span><span className="text-[13px] text-faint">{p.client?.name}</span></div></div>
              ))}
            </Card>
          </div>
        </>
      )}
    </>
  );
}
