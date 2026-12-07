import { redirect } from "next/navigation";
import { requireMe } from "@/lib/data";
import { Rail } from "@/components/nav";
import { buildNav } from "@/lib/nav-items";

export default async function AgentGroupLayout({ children }: { children: React.ReactNode }) {
  const me = await requireMe();
  if (!me.password_set) redirect("/create-password");
  if (!me.profile_done) redirect("/welcome");
  const { items } = await buildNav(me);
  return (
    <div className="flex h-dvh overflow-hidden">
      <Rail items={items} always />
      {children}
    </div>
  );
}
