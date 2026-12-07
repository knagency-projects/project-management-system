import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { requireMe } from "@/lib/data";
import { inviteAction } from "../../actions";
import { Btn, Card, Field, Note, PageHead, TextLink } from "@/components/ui";
import { Flash } from "@/lib/flash";
import { DraftForm } from "@/components/draft";

export const metadata: Metadata = { title: "Invite" };

export default async function Invite({ searchParams }: { searchParams: Promise<{ err?: string }> }) {
  const sp = await searchParams;
  const me = await requireMe();
  if (me.role !== "owner") redirect("/team");
  return (
    <>
      <PageHead crumb={<TextLink href="/team">Team</TextLink>} title="Invite someone" sub="Only people you invite can sign in." />
      <Flash err={sp.err} />
      <div className="grid gap-5 lg:grid-cols-[1.3fr_1fr]">
        <Card>
          <DraftForm draftKey="invite" action={inviteAction} className="flex flex-col gap-4">
            <div className="grid gap-4 sm:grid-cols-2"><Field label="First name" name="first_name" required /><Field label="Last name" name="last_name" /></div>
            <Field label="Work email" name="email" type="email" required />
            <Field label="Role or title" name="title" placeholder="e.g. Automation engineer" />
            <Btn type="submit" icon="mail">Add to team</Btn>
          </DraftForm>
        </Card>
        <div className="flex flex-col gap-3">
          <Note tone="blue">They sign in with this email using “Email me a sign-in link”. Anyone else is turned away.</Note>
          <Note tone="gray" icon="lock">Team members never see prices, payments or the Money pages.</Note>
        </div>
      </div>
    </>
  );
}
