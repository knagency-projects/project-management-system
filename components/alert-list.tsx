"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { dayGroup, type Alert } from "@/lib/alerts";
import { AlertRow } from "./alert-bell";
import { Stagger, StaggerItem } from "./motion";

/** Full list of alerts grouped Today / Yesterday / Earlier. Opening one marks it read. */
export function AlertList({ alerts: initial }: { alerts: Alert[] }) {
  const router = useRouter();
  const [alerts, setAlerts] = useState(initial);
  const open = async (a: Alert) => {
    if (!a.read_at) {
      setAlerts((l) => l.map((x) => (x.id === a.id ? { ...x, read_at: new Date().toISOString() } : x)));
      await supabaseBrowser().from("alerts").update({ read_at: new Date().toISOString() }).eq("id", a.id);
    }
    if (a.link) router.push(a.link); else router.refresh();
  };
  const groups = ["Today", "Yesterday", "Earlier"].map((g) => ({ g, items: alerts.filter((a) => dayGroup(a.created_at) === g) })).filter((x) => x.items.length);
  return (
    <div className="flex flex-col gap-6">
      {groups.map(({ g, items }) => (
        <section key={g} className="flex flex-col gap-2">
          <h2 className="px-1 text-xs font-bold uppercase tracking-[0.08em] text-faint">{g}</h2>
          <Stagger className="flex flex-col gap-1 rounded-[24px] bg-white p-2">
            {items.map((a) => <StaggerItem key={a.id}><AlertRow a={a} onOpen={open} /></StaggerItem>)}
          </Stagger>
        </section>
      ))}
    </div>
  );
}

export function MarkAllRead() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <button type="button" disabled={busy} onClick={async () => { setBusy(true); await supabaseBrowser().rpc("mark_all_alerts_read"); router.refresh(); setBusy(false); }}
      className="inline-flex h-11 items-center gap-2 rounded-full border border-line bg-white px-5 text-sm font-semibold transition hover:bg-field disabled:opacity-60">
      Mark all as read
    </button>
  );
}
