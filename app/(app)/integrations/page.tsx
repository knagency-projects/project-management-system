import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { requireMe } from "@/lib/data";
import { supabaseServer } from "@/lib/supabase/server";
import { Card, Chip, Icon, Note, PageHead } from "@/components/ui";

export const metadata: Metadata = { title: "Integrations" };

const INFO: Record<string, { name: string; icon: string; does: string; needs: string }> = {
  zoom: { name: "Zoom", icon: "video", does: "Creates meeting links when you book a call and tells us when calls end.", needs: "A Zoom Server-to-Server app: account ID, client ID and client secret." },
  fathom: { name: "Fathom", icon: "file", does: "Brings in call recordings and transcripts so briefs write themselves.", needs: "A Fathom API key and a webhook secret." },
  email: { name: "Client email", icon: "mail", does: "Sends milestone emails to clients, with Kenny copied on each one.", needs: "Amazon SES keys and a verified sending address." },
  telegram: { name: "Telegram", icon: "bell", does: "Sends you alerts and lets you check projects from your phone.", needs: "Coming in a later release." },
};
const STATUS: Record<string, { label: string; tone: "green" | "amber" | "red" | "gray" | "blue" }> = {
  connected: { label: "Connected", tone: "green" }, syncing: { label: "Syncing", tone: "blue" }, needs_setup: { label: "Needs setup", tone: "amber" },
  error: { label: "Error", tone: "red" }, disconnected: { label: "Disconnected", tone: "gray" }, coming_soon: { label: "Coming soon", tone: "gray" },
};

export default async function Integrations() {
  const me = await requireMe();
  if (me.role !== "owner") redirect("/");
  const supabase = await supabaseServer();
  const { data } = await supabase.from("integrations").select("*");
  const order = ["zoom", "fathom", "email", "telegram"];
  const rows = (data ?? []).sort((a, b) => order.indexOf(a.provider) - order.indexOf(b.provider));
  return (
    <>
      <PageHead title="Integrations" sub="The tools this workspace talks to. Everything else works while these are being set up." />
      <Note tone="blue">Keys are added in Vercel&apos;s environment settings, never pasted into the app or a chat.</Note>
      <div className="grid gap-4 md:grid-cols-2">
        {rows.map((r) => {
          const i = INFO[r.provider];
          const s = STATUS[r.status];
          return (
            <Card key={r.provider}>
              <div className="flex items-center gap-3.5"><span className="inline-flex h-12 w-12 items-center justify-center rounded-[14px] bg-forest-50 text-forest-700"><Icon name={i.icon} size={22} /></span><span className="flex-1 text-lg font-extrabold">{i.name}</span><Chip tone={s.tone}>{s.label}</Chip></div>
              <p className="text-sm leading-relaxed text-slate">{i.does}</p>
              <div className="rounded-2xl bg-field p-3.5 text-[13px]"><span className="font-bold">What it needs: </span>{i.needs}</div>
              {r.note && <p className="text-[13px] text-faint">{r.note}</p>}
            </Card>
          );
        })}
      </div>
    </>
  );
}
