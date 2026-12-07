import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";
import { requireMe } from "@/lib/data";
import { supabaseServer } from "@/lib/supabase/server";
import { niceDate, todayWAT } from "@/lib/dates";
import { clearHandoverAction, recordPaymentAction, saveCommercialsAction } from "../../../actions";
import { Btn, Card, Chip, Field, Note, PageHead, Select, TextLink } from "@/components/ui";
import { Flash } from "@/lib/flash";
import { DraftForm } from "@/components/draft";
import { MoneyInput } from "@/components/money-input";

export const metadata: Metadata = { title: "Money" };
const naira = (minor: number) => "₦" + (minor / 100).toLocaleString("en-NG", { maximumFractionDigits: 2 });

export default async function Commercials({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ ok?: string; err?: string }> }) {
  const { id } = await params;
  const sp = await searchParams;
  const me = await requireMe();
  if (me.role !== "owner") redirect(`/projects/${id}`);
  const supabase = await supabaseServer();
  const [{ data: p }, { data: c }, { data: pays }] = await Promise.all([
    supabase.from("projects").select("id,name,handover_cleared,stage").eq("id", id).maybeSingle(),
    supabase.from("commercials").select("*").eq("project_id", id).maybeSingle(),
    supabase.from("payments").select("*").eq("project_id", id).order("received_on"),
  ]);
  if (!p) notFound();
  const value = c?.contract_value_minor ?? 0;
  const paid = (pays ?? []).reduce((a, x) => a + Number(x.amount_minor), 0);
  const balance = Math.max(0, value - paid);
  return (
    <>
      <PageHead crumb={<TextLink href={`/projects/${id}`}>{p.name}</TextLink>} title="Money" sub="Only you can see this page. The team never sees prices or payments." />
      <Flash ok={sp.ok} err={sp.err} />
      <div className="grid gap-4 sm:grid-cols-3">
        {[{ l: "Contract value", v: naira(value) }, { l: "Received", v: naira(paid) }, { l: "Balance", v: naira(balance), hero: true }].map((t) => (
          <div key={t.l} className={`flex flex-col gap-2 rounded-[24px] p-5 ${t.hero ? "bg-forest-700 text-white" : "bg-white"}`}><span className="text-sm font-semibold opacity-80">{t.l}</span><span className="text-3xl font-extrabold">{t.v}</span></div>
        ))}
      </div>
      <div className="grid gap-5 lg:grid-cols-2">
        <div className="flex flex-col gap-5">
          <Card title="Payment clearance" right={p.handover_cleared ? <Chip tone="green">Cleared</Chip> : <Chip tone="amber">Not cleared</Chip>}>
            <p className="text-sm text-slate">Training and handover can only start after you confirm the final balance is paid.</p>
            <form action={clearHandoverAction} className="flex gap-2.5">
              <input type="hidden" name="project_id" value={id} />
              {p.handover_cleared ? <Btn type="submit" kind="secondary" name="cleared" value="no">Mark as not cleared</Btn> : <Btn type="submit" name="cleared" value="yes" icon="check">Confirm balance is paid</Btn>}
            </form>
            {!p.handover_cleared && balance > 0 && <Note tone="amber">{naira(balance)} is still outstanding on record.</Note>}
          </Card>
          <Card title="Contract">
            <form action={saveCommercialsAction} className="flex flex-col gap-4">
              <input type="hidden" name="project_id" value={id} />
              <MoneyInput label="Contract value" name="contract_value" defaultValue={value / 100} />
              <Field label="Payment terms" name="terms" textarea rows={2} defaultValue={c?.terms} />
              <Field label="Maintenance terms" name="maintenance_terms" textarea rows={2} defaultValue={c?.maintenance_terms} />
              <Btn type="submit">Save</Btn>
            </form>
          </Card>
        </div>
        <div className="flex flex-col gap-5">
          <Card title="Payments received">
            {(pays ?? []).length === 0 ? <p className="text-sm text-slate">No payments recorded.</p> : (pays ?? []).map((x) => (
              <div key={x.id} className="flex items-center justify-between gap-2 border-t border-line pt-3 first:border-t-0 first:pt-0"><span className="flex flex-col"><span className="text-sm font-bold capitalize">{x.kind}</span><span className="text-xs text-faint">{niceDate(x.received_on)}{x.reference ? ` · ${x.reference}` : ""}</span></span><span className="font-extrabold">{naira(Number(x.amount_minor))}</span></div>
            ))}
          </Card>
          <Card title="Record a payment">
            <DraftForm draftKey={`payment-${id}`} action={recordPaymentAction} className="flex flex-col gap-4">
              <input type="hidden" name="project_id" value={id} />
              <div className="grid gap-4 sm:grid-cols-2">
                <MoneyInput label="Amount received" name="amount" required />
                <Select label="Type" name="kind" defaultValue="part" options={[{ value: "deposit", label: "Deposit" }, { value: "part", label: "Part payment" }, { value: "final", label: "Final balance" }]} />
                <Field label="Received on" name="received_on" type="date" required defaultValue={todayWAT()} />
                <Field label="Reference" name="reference" placeholder="Optional" />
              </div>
              <Btn type="submit" icon="plus">Record payment</Btn>
            </DraftForm>
          </Card>
        </div>
      </div>
    </>
  );
}
