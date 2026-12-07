import Link from "next/link";
import type { Metadata } from "next";
import { requireMe } from "@/lib/data";
import { supabaseServer } from "@/lib/supabase/server";
import type { Alert } from "@/lib/alerts";
import { AlertList, MarkAllRead } from "@/components/alert-list";
import { ActivePill } from "@/components/motion";
import { Empty, PageHead } from "@/components/ui";

export const metadata: Metadata = { title: "Notifications" };

export default async function Notifications({ searchParams }: { searchParams: Promise<{ show?: string }> }) {
  const sp = await searchParams;
  await requireMe();
  const unreadOnly = sp.show === "unread";
  const supabase = await supabaseServer();
  let q = supabase.from("alerts").select("id,kind,tone,title,body,link,created_at,read_at").order("created_at", { ascending: false }).limit(150);
  if (unreadOnly) q = q.is("read_at", null);
  const [{ data }, { count }] = await Promise.all([q, supabase.from("alerts").select("id", { count: "exact", head: true }).is("read_at", null)]);
  const alerts = (data ?? []) as Alert[];
  return (
    <>
      <PageHead title="Notifications" sub={count ? `${count} unread` : "You're all caught up."} actions={count ? <MarkAllRead /> : undefined} />
      <div className="flex w-fit rounded-full bg-white p-1">
        {[["all", "All"], ["unread", `Unread${count ? ` (${count})` : ""}`]].map(([k, label]) => {
          const on = (k === "unread") === unreadOnly;
          return (
            <Link key={k} href={k === "all" ? "/notifications" : "/notifications?show=unread"} className={`relative isolate rounded-full px-4 py-1.5 text-[13px] font-semibold ${on ? "text-forest-700" : "text-slate"}`}>
              {on && <ActivePill id="notif-pill" className="rounded-full bg-forest-50" />}{label}
            </Link>
          );
        })}
      </div>
      {alerts.length === 0 ? (
        <Empty title={unreadOnly ? "No unread notifications" : "No notifications yet"} text="When you're added to a project, a project moves stage, or a deadline is close, it shows up here." />
      ) : <AlertList key={sp.show ?? "all"} alerts={alerts} />}
    </>
  );
}
