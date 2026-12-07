import type { Metadata } from "next";
import { requireMe } from "@/lib/data";
import { supabaseServer } from "@/lib/supabase/server";
import { Card, PageHead } from "@/components/ui";
import { ProfileForm } from "@/components/profile-form";
import { Flash } from "@/lib/flash";

export const metadata: Metadata = { title: "My profile" };

export default async function Profile({ searchParams }: { searchParams: Promise<{ ok?: string }> }) {
  const sp = await searchParams;
  const me = await requireMe();
  const supabase = await supabaseServer();
  const { data: claims } = await supabase.auth.getClaims();
  return (
    <>
      <Flash ok={sp.ok} />
      <PageHead title="My profile" sub="This is how you appear to the team across the workspace." />
      <Card className="max-w-[720px]">
        <ProfileForm userId={String(claims?.claims?.sub ?? "")} fullName={me.full_name} title={me.title} avatarUrl={me.avatar_url} email={me.email} />
      </Card>
    </>
  );
}
