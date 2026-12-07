export type Member = { id: string; user_id: string | null; email: string; full_name: string; role: "owner" | "team"; status: string; title: string | null; location: string | null; password_set: boolean; avatar_url: string | null; profile_done: boolean; created_at: string };
export type Client = { id: string; name: string; industry: string | null; website: string | null; notes: string | null };
export type Contact = { id: string; client_id: string; title: string | null; full_name: string; role: string | null; email: string | null; phone: string | null; is_decision_maker: boolean; gets_updates: boolean };
export type Deliverable = { id: string; project_id: string; name: string; state: string; is_quick_win: boolean; delivered_at: string | null; owner_id: string | null; position: number };
export type ChecklistItem = { id: string; project_id: string; stage: number; title: string; status: "pending" | "done" | "na"; na_reason: string | null; waiting_on_client: boolean; done_at: string | null; assignee_id: string | null };
export type Project = {
  id: string; client_id: string; name: string; kind: string; scope: string | null; lead_id: string | null; lifecycle: string; stage: number; health: string;
  waiting_on: string; waiting_reason: string | null; next_action: string | null; next_action_owner: string | null; deposit_confirmed_at: string;
  timeline_mode: string; preferred_date: string | null; final_date: string | null; final_date_agreed: boolean; context_call_completed_at: string | null;
  handover_cleared: boolean; completed_at: string | null; version: number; created_at: string; updated_at: string;
};
export type ProjectRow = Project & { client: { id: string; name: string } | null; deliverables: Pick<Deliverable, "state" | "is_quick_win" | "delivered_at">[]; project_members: { member_id: string }[] };
