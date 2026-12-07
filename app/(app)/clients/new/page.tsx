import type { Metadata } from "next";
import { requireMe } from "@/lib/data";
import { createClientAction } from "../../actions";
import { Btn, Card, Field, PageHead, Select, TextLink } from "@/components/ui";
import { DraftForm } from "@/components/draft";
import { PhoneInput } from "@/components/phone-input";
import { TITLES } from "@/lib/constants";
import { Flash } from "@/lib/flash";

export const metadata: Metadata = { title: "Add client" };

export default async function NewClient({ searchParams }: { searchParams: Promise<{ err?: string }> }) {
  const sp = await searchParams;
  await requireMe();
  return (
    <>
      <PageHead crumb={<TextLink href="/clients">Clients</TextLink>} title="Add client" />
      <Flash err={sp.err} />
      <DraftForm draftKey="new-client" action={createClientAction} className="grid gap-5 lg:grid-cols-2">
        <Card title="Business">
          <Field label="Business name" name="name" required />
          <Field label="Industry" name="industry" placeholder="e.g. Real estate" />
          <Field label="Website (optional)" name="website" placeholder="e.g. acme.com" />
          <Field label="Notes" name="notes" textarea rows={3} />
        </Card>
        <Card title="Main contact">
          <div className="grid gap-4 sm:grid-cols-[130px_1fr]">
            <Select label="Title" name="contact_title" options={[{ value: "", label: "None" }, ...TITLES.map((t) => ({ value: t, label: t }))]} />
            <Field label="Full name" name="contact_name" />
          </div>
          <Field label="Role" name="contact_role" placeholder="e.g. Head of Sales" />
          <PhoneInput name="contact_phone" />
          <Field label="Email" name="contact_email" type="email" />
          <label className="flex items-center gap-2.5 text-sm"><input type="checkbox" name="decision_maker" defaultChecked className="accent-forest-700" />Makes the decisions</label>
          <label className="flex items-center gap-2.5 text-sm"><input type="checkbox" name="gets_updates" defaultChecked className="accent-forest-700" />Gets milestone emails</label>
          <Btn type="submit" icon="check">Save client</Btn>
        </Card>
      </DraftForm>
    </>
  );
}
