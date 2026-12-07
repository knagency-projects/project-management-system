import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getMembers, listProjects, requireMe } from "@/lib/data";
import { supabaseServer } from "@/lib/supabase/server";
import type { Contact } from "@/lib/types";
import { addContactAction } from "../../actions";
import { ProjectCard } from "@/components/project";
import { Avatar, Btn, Card, Chip, Field, PageHead, Select, TextLink } from "@/components/ui";
import { DraftForm } from "@/components/draft";
import { PhoneInput } from "@/components/phone-input";
import { TITLES } from "@/lib/constants";
import { Flash } from "@/lib/flash";

export const metadata: Metadata = { title: "Client" };

export default async function ClientPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ ok?: string; err?: string }> }) {
  const { id } = await params;
  const sp = await searchParams;
  const me = await requireMe();
  const supabase = await supabaseServer();
  const [{ data: c }, { data: contacts }, projects, members] = await Promise.all([
    supabase.from("clients").select("*").eq("id", id).maybeSingle(),
    supabase.from("contacts").select("*").eq("client_id", id).order("created_at"),
    listProjects(),
    getMembers(),
  ]);
  if (!c) notFound();
  const ps = projects.filter((p) => p.client_id === id);
  return (
    <>
      <PageHead crumb={<TextLink href="/clients">Clients</TextLink>} title={c.name} sub={[c.industry, c.website].filter(Boolean).join(" · ") || undefined} actions={me.role === "owner" ? <Btn href={`/projects/new?client=${id}`} icon="plus">New project</Btn> : undefined} />
      <Flash ok={sp.ok} err={sp.err} />
      <div className="grid gap-5 lg:grid-cols-[1.5fr_1fr]">
        <div className="flex min-w-0 flex-col gap-4">
          <h2 className="text-xl font-extrabold">Projects</h2>
          {ps.length === 0 ? <p className="rounded-[20px] bg-white p-5 text-sm text-slate">No projects yet.</p> : <div className="grid gap-4 sm:grid-cols-2">{ps.map((p) => <ProjectCard key={p.id} p={p} members={members} />)}</div>}
          {c.notes && <Card title="Notes"><p className="whitespace-pre-line text-sm leading-relaxed text-slate">{c.notes}</p></Card>}
        </div>
        <div className="flex min-w-0 flex-col gap-5">
          <Card title="Contacts">
            {((contacts ?? []) as Contact[]).map((x) => (
              <div key={x.id} className="flex items-start gap-3">
                <Avatar name={x.full_name} size={38} />
                <div className="flex flex-1 flex-col gap-1"><span className="text-sm font-bold">{x.title ? `${x.title} ` : ""}{x.full_name}{x.role ? <span className="font-normal text-faint"> · {x.role}</span> : null}</span><span className="text-[13px] text-slate">{[x.email, x.phone].filter(Boolean).join(" · ") || "No contact details"}</span>
                  <span className="flex flex-wrap gap-1.5">{x.is_decision_maker && <Chip tone="gray">Decision maker</Chip>}{x.gets_updates && <Chip tone="green" icon="mail">Gets updates</Chip>}</span></div>
              </div>
            ))}
            <details className="group border-t border-line pt-4">
              <summary className="cursor-pointer list-none text-sm font-bold text-forest-700">+ Add a contact</summary>
              <DraftForm draftKey={`contact-${id}`} action={addContactAction} className="mt-4 flex flex-col gap-3">
                <input type="hidden" name="client_id" value={id} />
                <div className="grid gap-3 sm:grid-cols-[120px_1fr]">
                  <Select label="Title" name="title" options={[{ value: "", label: "None" }, ...TITLES.map((t) => ({ value: t, label: t }))]} />
                  <Field label="Full name" name="full_name" required />
                </div>
                <Field label="Role" name="role" />
                <PhoneInput name="phone" />
                <Field label="Email" name="email" type="email" />
                <label className="flex items-center gap-2.5 text-sm"><input type="checkbox" name="decision_maker" className="accent-forest-700" />Makes the decisions</label>
                <label className="flex items-center gap-2.5 text-sm"><input type="checkbox" name="gets_updates" className="accent-forest-700" />Gets milestone emails</label>
                <Btn type="submit">Save contact</Btn>
              </DraftForm>
            </details>
          </Card>
        </div>
      </div>
    </>
  );
}
