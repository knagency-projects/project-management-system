import type { Metadata } from "next";
import { requireMe } from "@/lib/data";
import { GLOSSARY, STAGES, TONES, type Tone } from "@/lib/constants";
import { Card, Chip, PageHead } from "@/components/ui";
export const metadata: Metadata = { title: "Help" };
const COLOURS: [Tone, string][] = [["red", "Late or blocked. Act today."], ["amber", "Needs attention soon."], ["blue", "Waiting on someone else."], ["green", "On track or done."], ["gray", "Just information."]];
export default async function Help() {
  await requireMe();
  return (
    <>
      <PageHead title="Help and glossary" sub="Everything you need in two minutes." />
      <div className="grid gap-5 lg:grid-cols-2">
        <Card title="How a day works">
          <ol className="flex flex-col gap-3 text-sm leading-relaxed">
            {["Open Home. Your to-do list is at the top.", "Open a project. The green box says the one thing to do next.", "Do it, then press “Done, set next” and write what happens next.", "Tick checklist items as you go. When the list is done, move to the next stage."].map((t, i) => (
              <li key={t} className="flex gap-3"><span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-forest-50 text-[13px] font-extrabold text-forest-700">{i + 1}</span><span className="pt-1">{t}</span></li>
            ))}
          </ol>
        </Card>
        <Card title="What the colours mean">
          {COLOURS.map(([t, m]) => <div key={t} className="flex items-center gap-3"><span className="h-3 w-3 rounded-full" style={{ background: TONES[t].fg }} /><span className="text-sm">{m}</span></div>)}
        </Card>
        <Card title="Words we use" className="lg:col-span-2">
          <dl className="grid gap-4 sm:grid-cols-2">{GLOSSARY.map((g) => <div key={g.term} className="flex flex-col gap-1 rounded-2xl bg-field p-4"><dt className="text-sm font-extrabold">{g.term}</dt><dd className="text-[13px] leading-relaxed text-slate">{g.meaning}</dd></div>)}</dl>
        </Card>
        <Card title="The 11 stages" className="lg:col-span-2">
          <div className="flex flex-wrap gap-2">{STAGES.map((s, i) => <Chip key={s} tone="gray">{i + 1}. {s}</Chip>)}</div>
        </Card>
      </div>
    </>
  );
}
