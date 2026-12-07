import Link from "next/link";
import type { Metadata } from "next";
import { listProjects, requireMe } from "@/lib/data";
import { supabaseServer } from "@/lib/supabase/server";
import { Btn, Empty, Icon, PageHead } from "@/components/ui";
import { Flash } from "@/lib/flash";
import { Stagger, StaggerItem } from "@/components/motion";

export const metadata: Metadata = { title: "Clients" };

export default async function Clients({ searchParams }: { searchParams: Promise<{ ok?: string; err?: string }> }) {
  const sp = await searchParams;
  await requireMe();
  const supabase = await supabaseServer();
  const [{ data: clients }, projects] = await Promise.all([supabase.from("clients").select("id,name,industry,contacts(full_name,is_decision_maker)").order("name"), listProjects()]);
  return (
    <>
      <Flash ok={sp.ok} err={sp.err} />
      <PageHead title="Clients" sub="The businesses we build for and the people we talk to." actions={<Btn href="/clients/new" icon="plus">Add client</Btn>} />
      {(clients ?? []).length === 0 ? <Empty title="No clients yet" text="Add a client to keep their contacts in one place. You can also add one while opening a project." action={<Btn href="/clients/new" icon="plus">Add client</Btn>} /> : (
        <Stagger className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {(clients ?? []).map((c) => {
            const ps = projects.filter((p) => p.client_id === c.id);
            const active = ps.filter((p) => p.lifecycle === "active").length;
            const dm = (c.contacts as { full_name: string; is_decision_maker: boolean }[]).find((x) => x.is_decision_maker);
            return (
              <StaggerItem key={c.id}><Link href={`/clients/${c.id}`} className="flex h-full flex-col gap-4 rounded-[22px] bg-white p-5 transition duration-300 hover:-translate-y-0.5 hover:shadow-[0_12px_30px_rgba(17,24,39,0.10)]">
                <div className="flex items-center gap-3"><span className="inline-flex h-12 w-12 items-center justify-center rounded-[14px] bg-forest-50 text-lg font-extrabold text-forest-700">{c.name.slice(0, 1).toUpperCase()}</span><div className="flex flex-col"><span className="text-base font-bold">{c.name}</span><span className="text-[13px] text-faint">{c.industry ?? "No industry set"}</span></div></div>
                <div className="flex items-center justify-between border-t border-line pt-3.5 text-[13px] text-slate"><span className="inline-flex items-center gap-1.5"><Icon name="folder" size={15} />{active} active · {ps.length} total</span><span>{dm ? dm.full_name : "No decision maker"}</span></div>
              </Link></StaggerItem>
            );
          })}
        </Stagger>
      )}
    </>
  );
}
