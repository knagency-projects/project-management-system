import { requireMe } from "@/lib/data";
import { Sidebar, Rail, Topbar, MobileNav } from "@/components/nav";
import { buildNav } from "@/lib/nav-items";
import { redirect } from "next/navigation";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const me = await requireMe();
  if (!me.password_set) redirect("/create-password");
  if (!me.profile_done) redirect("/welcome");
  const { items, bell, role } = await buildNav(me);
  return (
    <div className="flex min-h-screen">
      <Sidebar items={items} />
      <Rail items={items} />
      <div className="flex min-w-0 flex-1 flex-col">
        <MobileNav items={items} name={me.full_name} role={role} avatar={me.avatar_url} bell={bell} />
        <div className="flex flex-col gap-4 p-3 md:p-3 xl:p-4">
          <Topbar name={me.full_name} role={role} avatar={me.avatar_url} bell={bell} />
          <main className="mx-auto flex w-full max-w-[1240px] flex-col gap-6 px-1 pb-28 pt-1 md:px-2 md:pb-10">{children}</main>
        </div>
      </div>
    </div>
  );
}
