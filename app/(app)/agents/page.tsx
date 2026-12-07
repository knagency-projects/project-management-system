import type { Metadata } from "next";
import { requireMe } from "@/lib/data";
import { Soon } from "@/components/soon";
export const metadata: Metadata = { title: "Agents" };
export default async function Agents() {
  await requireMe();
  return <Soon icon="bot" title="Every agent we've shipped, in one place" text="See which agents run for which client, their health, and what changed, without digging through projects." points={["A live list of delivered agents per client", "Health and last-run status", "Links back to the project that built it"]} />;
}
