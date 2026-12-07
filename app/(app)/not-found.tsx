import { Btn, Empty } from "@/components/ui";
export default function NotFound() {
  return <Empty title="We couldn't find that" text="It may have been removed, or you may not have access to it." action={<Btn href="/" kind="secondary">Go home</Btn>} />;
}
