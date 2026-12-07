import type { Metadata } from "next";
import { requireMe } from "@/lib/data";
import { setPasswordAction } from "../actions";
import { Btn, Card, Note, PageHead } from "@/components/ui";
import { NewPasswordFields } from "@/components/new-password-fields";
import { MotionSetting } from "@/components/motion-setting";
import { InstallCard } from "@/components/install-app";
import { Flash } from "@/lib/flash";
export const metadata: Metadata = { title: "Settings" };
export default async function Settings({ searchParams }: { searchParams: Promise<{ ok?: string; err?: string }> }) {
  const sp = await searchParams;
  const me = await requireMe();
  return (
    <>
      <PageHead title="Settings" />
      <Flash ok={sp.ok} err={sp.err} />
      <div className="grid gap-5 lg:grid-cols-2">
        <Card title="Your account">
          <dl className="flex flex-col gap-2.5 text-sm">
            <div className="flex justify-between gap-2"><dt className="text-slate">Name</dt><dd className="font-semibold">{me.full_name}</dd></div>
            <div className="flex justify-between gap-2"><dt className="text-slate">Email</dt><dd className="truncate font-semibold">{me.email}</dd></div>
            <div className="flex justify-between gap-2"><dt className="text-slate">Role</dt><dd className="font-semibold">{me.role === "owner" ? "Owner" : "Team member"}</dd></div>
          </dl>
        </Card>
        <Card title="Password">
          <p className="text-sm text-slate">Set a password so you can log in without waiting for an email link.</p>
          <form action={setPasswordAction} className="flex flex-col gap-4">
            <NewPasswordFields />
            <Btn type="submit">Save password</Btn>
          </form>
          <Note tone="gray" icon="lock">Never share your password with anyone, including Kenny.</Note>
        </Card>
        <Card title="Install the app">
          <InstallCard />
        </Card>
        <Card title="Animations">
          <MotionSetting />
        </Card>
      </div>
    </>
  );
}
