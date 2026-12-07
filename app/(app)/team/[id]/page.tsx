import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getMembers, listProjects, requireMe } from "@/lib/data";
import { setMemberStatusAction } from "../../actions";
import { ProjectCard } from "@/components/project";
import { Avatar, Btn, Card, Chip, PageHead, TextLink } from "@/components/ui";
import { Flash } from "@/lib/flash";
import { niceDate, watDate } from "@/lib/dates";

export const metadata: Metadata = { title: "Profile" };

export default async function Profile({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ ok?: string; err?: string }> }) {
  const { id } = await params;
  const sp = await searchParams;
  const me = await requireMe();
  const [members, projects] = await Promise.all([getMembers(), listProjects()]);
  const m = members.find((x) => x.id === id);
  if (!m) notFound();
  const mine = projects.filter((p) => p.lifecycle === "active" && (p.lead_id === id || p.project_members.some((x) => x.member_id === id)));
  return (
    <>
      <PageHead crumb={<TextLink href="/team">Team</TextLink>} title={m.full_name} />
      <Flash ok={sp.ok} err={sp.err} />
      <div className="grid gap-5 lg:grid-cols-[1fr_2fr]">
        <Card>
          <div className="flex flex-col items-center gap-3 py-2 text-center">
            <Avatar name={m.full_name} src={m.avatar_url} size={88} />
            <span className="text-xl font-extrabold">{m.full_name}</span>
            <span className="text-sm text-slate">{m.title ?? (m.role === "owner" ? "Founder" : "Team member")}</span>
            <div className="flex gap-1.5">{m.role === "owner" ? <Chip tone="green">Owner</Chip> : <Chip tone="gray">Team</Chip>}<Chip tone={m.status === "active" ? "green" : m.status === "invited" ? "blue" : "gray"}>{m.status === "invited" ? "Invite sent" : m.status === "active" ? "Active" : "Deactivated"}</Chip></div>
          </div>
          <dl className="flex flex-col gap-2.5 border-t border-line pt-4 text-sm">
            <div className="flex justify-between gap-2"><dt className="text-slate">Email</dt><dd className="truncate font-semibold">{m.email}</dd></div>
            <div className="flex justify-between gap-2"><dt className="text-slate">Joined</dt><dd className="font-semibold">{niceDate(watDate(m.created_at))}</dd></div>
          </dl>
          {m.id === me.id && <Btn href="/profile" kind="soft" icon="cog" className="w-full">Edit my profile</Btn>}
          {me.role === "owner" && m.role === "team" && (
            <form action={setMemberStatusAction}>
              <input type="hidden" name="member_id" value={m.id} />
              {m.status === "deactivated" ? <Btn type="submit" kind="soft" name="status" value="active" className="w-full">Reactivate</Btn> : <Btn type="submit" kind="danger" name="status" value="deactivated" className="w-full">Deactivate {m.full_name.split(" ")[0]}</Btn>}
            </form>
          )}
        </Card>
        <div className="flex min-w-0 flex-col gap-4">
          <h2 className="text-xl font-extrabold">Working on</h2>
          {mine.length === 0 ? <p className="rounded-[20px] bg-white p-5 text-sm text-slate">No active projects.</p> : <div className="grid gap-4 sm:grid-cols-2">{mine.map((p) => <ProjectCard key={p.id} p={p} members={members} />)}</div>}
        </div>
      </div>
    </>
  );
}
