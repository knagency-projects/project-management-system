import { Note } from "@/components/ui";
export function Flash({ ok, err }: { ok?: string; err?: string }) {
  if (err) return <Note tone="red">{err}</Note>;
  if (ok) return <Note tone="green" icon="check">{ok}</Note>;
  return null;
}
