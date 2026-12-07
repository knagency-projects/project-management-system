import type { Metadata } from "next";
import { requireMe } from "@/lib/data";
import { Soon } from "@/components/soon";
export const metadata: Metadata = { title: "Maintenance" };
export default async function Maintenance() {
  await requireMe();
  return <Soon icon="tool" title="Look after clients after handover" text="Track maintenance plans, support requests and renewals once a project is complete." points={["Maintenance plans per client", "Support requests with response times", "Renewal reminders"]} />;
}
