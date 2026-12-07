import Link from "next/link";
import type { Metadata } from "next";
import { getMembers, listProjects, requireMe } from "@/lib/data";
import { Avatar, Btn, Chip, PageHead } from "@/components/ui";
import { Flash } from "@/lib/flash";

export const metadata: Metadata = { title: "Team" };

export default async function Team({ searchParams }: { searchParams: Promise<{ ok?: string; err?: string }> }) {
  const sp = await searchParams;
  const me = await requireMe();
  const [members, projects] = await Promise.all([getMembers(), listProjects()]);
  const active = projects.filter((p) => p.lifecycle === "active");
  return (
    <>
      <Flash ok={sp.ok} err={sp.err} />
      <PageHead title="Team" sub="Who is working on what." actions={me.role === "owner" ? <Btn href="/team/invite" icon="plus">Invite someone</Btn> : undefined} />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {members.map((m) => {
          const leads = active.filter((p) => p.lead_id === m.id).length;
          const on = active.filter((p) => p.project_members.some((x) => x.member_id === m.id)).length;
          return (
            <Link key={m.id} href={`/team/${m.id}`} className="flex flex-col items-center gap-3 rounded-[24px] bg-white p-6 text-center hover:shadow-[0_8px_24px_rgba(17,24,39,0.08)]">
              <Avatar name={m.full_name} size={64} />
              <div className="flex flex-col gap-0.5"><span className="text-lg font-extrabold">{m.full_name}</span><span className="text-[13px] text-faint">{m.title ?? (m.role === "owner" ? "Founder" : "Team member")}</span></div>
              <div className="flex flex-wrap justify-center gap-1.5">{m.role === "owner" && <Chip tone="green">Owner</Chip>}{m.status === "invited" && <Chip tone="blue">Invite sent</Chip>}{m.status === "deactivated" && <Chip tone="gray">Deactivated</Chip>}</div>
              <div className="grid w-full grid-cols-2 gap-2 border-t border-line pt-4"><span className="flex flex-col"><span className="text-xl font-extrabold">{leads}</span><span className="text-xs text-faint">Leading</span></span><span className="flex flex-col"><span className="text-xl font-extrabold">{on}</span><span className="text-xs text-faint">Working on</span></span></div>
            </Link>
          );
        })}
      </div>
    </>
  );
}
