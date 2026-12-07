"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { supabaseServer } from "@/lib/supabase/server";
import { requireMe } from "@/lib/data";
import { standardTargets } from "@/lib/dates";
import { STAGES } from "@/lib/constants";

const s = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const back = (path: string, kind: "ok" | "err", msg: string): never => redirect(`${path}${path.includes("?") ? "&" : "?"}${kind}=${encodeURIComponent(msg)}`);
const friendly = (m: string) => m.replace(/^.*?exception:?\s*/i, "");
/** Optional website: blank stays blank, "acme.com" becomes "https://acme.com". */
const site = (v: string) => (!v ? null : /^https?:\/\//i.test(v) ? v : `https://${v}`);

async function ctx() {
  const me = await requireMe();
  const supabase = await supabaseServer();
  return { me, supabase };
}
async function log(supabase: Awaited<ReturnType<typeof supabaseServer>>, project_id: string | null, actor_id: string, summary: string) {
  await supabase.from("activity").insert({ project_id, actor_id, summary });
}

// ---------- clients
export async function createClientAction(fd: FormData) {
  const { me, supabase } = await ctx();
  const name = s(fd, "name");
  if (!name) back("/clients/new", "err", "Add the business name.");
  const { data, error } = await supabase.from("clients").insert({ name, industry: s(fd, "industry") || null, website: site(s(fd, "website")), notes: s(fd, "notes") || null }).select("id").single();
  if (error || !data) return back("/clients/new", "err", friendly(error?.message ?? "Could not save"));
  const contact = s(fd, "contact_name");
  if (contact) {
    await supabase.from("contacts").insert({ client_id: data.id, title: s(fd, "contact_title") || null, full_name: contact, role: s(fd, "contact_role") || null, email: s(fd, "contact_email") || null, phone: s(fd, "contact_phone") || null, is_decision_maker: fd.get("decision_maker") === "on", gets_updates: fd.get("gets_updates") === "on" });
  }
  await log(supabase, null, me.id, `${me.full_name} added client ${name}`);
  revalidatePath("/clients");
  redirect(`/clients/${data.id}?ok=${encodeURIComponent("Client saved")}`);
}

export async function addContactAction(fd: FormData) {
  const { supabase } = await ctx();
  const client_id = s(fd, "client_id");
  const name = s(fd, "full_name");
  if (!name) back(`/clients/${client_id}`, "err", "Add the contact's name.");
  const { error } = await supabase.from("contacts").insert({ client_id, title: s(fd, "title") || null, full_name: name, role: s(fd, "role") || null, email: s(fd, "email") || null, phone: s(fd, "phone") || null, is_decision_maker: fd.get("decision_maker") === "on", gets_updates: fd.get("gets_updates") === "on" });
  if (error) back(`/clients/${client_id}`, "err", friendly(error.message));
  revalidatePath(`/clients/${client_id}`);
  back(`/clients/${client_id}`, "ok", "Contact added");
}

// ---------- projects
export async function createProjectAction(fd: FormData) {
  const { me, supabase } = await ctx();
  if (me.role !== "owner") back("/projects", "err", "Only Kenny can confirm a deposit and open a project.");
  let client_id = s(fd, "client_id");
  const newClient = s(fd, "new_client");
  if (!client_id && newClient) {
    const { data, error } = await supabase.from("clients").insert({ name: newClient }).select("id").single();
    if (error || !data) back("/projects/new", "err", "Could not create the client.");
    client_id = data!.id;
  }
  const name = s(fd, "name");
  const deposit = s(fd, "deposit_date");
  if (!client_id || !name || !deposit) back("/projects/new", "err", "Client, project name and deposit date are all needed.");
  const depositInstant = new Date(`${deposit}T12:00:00+01:00`).toISOString();
  const mode = s(fd, "timeline_mode") || "standard";
  const std = standardTargets(depositInstant);
  const preferred = mode === "custom" ? s(fd, "preferred_date") || null : std.preferred;
  const final = mode === "custom" ? s(fd, "final_date") || null : std.final;
  const lead_id = s(fd, "lead_id") || null;
  const { data: p, error } = await supabase
    .from("projects")
    .insert({ client_id, name, kind: s(fd, "kind") || "agent", lead_id, deposit_confirmed_at: depositInstant, timeline_mode: mode, preferred_date: preferred, final_date: final, final_date_agreed: fd.get("agreed") === "on", next_action: "Book the context discovery call", next_action_owner: lead_id, created_by: me.id })
    .select("id")
    .single();
  if (error || !p) return back("/projects/new", "err", friendly(error?.message ?? "Could not save"));
  // The owner sees every project already, so is never added as a collaborator; the lead isn't listed twice.
  const { data: ownerRow } = await supabase.from("members").select("id").eq("role", "owner").maybeSingle();
  const collaborators = fd.getAll("collaborators").map(String).filter((id) => id && id !== lead_id && id !== ownerRow?.id);
  const memberRows = [...new Set([lead_id, ...collaborators].filter(Boolean))].map((member_id) => ({ project_id: p.id, member_id }));
  if (memberRows.length) await supabase.from("project_members").insert(memberRows);
  const deliverables = fd.getAll("deliverable").map((x) => String(x).trim()).filter(Boolean);
  if (deliverables.length) await supabase.from("deliverables").insert(deliverables.map((n, i) => ({ project_id: p.id, name: n, position: i + 1 })));
  const value = Number(s(fd, "contract_value").replace(/[^0-9.]/g, ""));
  if (value > 0) await supabase.from("commercials").insert({ project_id: p.id, contract_value_minor: Math.round(value * 100), currency: "NGN" });
  const dep = Number(s(fd, "deposit_amount").replace(/[^0-9.]/g, ""));
  if (dep > 0) await supabase.from("payments").insert({ project_id: p.id, kind: "deposit", amount_minor: Math.round(dep * 100), currency: "NGN", received_on: deposit, confirmed_on: deposit, recorded_by: me.id });
  await supabase.from("checklist_items").insert([
    { project_id: p.id, stage: 1, title: "Confirm the deliverables with the client" },
    { project_id: p.id, stage: 1, title: "Add the client's update contact" },
    { project_id: p.id, stage: 2, title: "Hold the context discovery call" },
    { project_id: p.id, stage: 2, title: "Collect required client inputs and access" },
  ]);
  await log(supabase, p.id, me.id, `${me.full_name} opened the project after confirming the deposit`);
  revalidatePath("/", "layout");
  redirect(`/projects/${p.id}?ok=${encodeURIComponent("Project opened. The delivery clock has started.")}`);
}

export async function updateProjectAction(fd: FormData) {
  const { me, supabase } = await ctx();
  const id = s(fd, "id");
  const path = `/projects/${id}`;
  const version = Number(s(fd, "version"));
  const patch: Record<string, unknown> = {};
  for (const k of ["next_action", "health", "waiting_on", "waiting_reason", "lead_id", "next_action_owner", "scope"]) if (fd.has(k)) patch[k] = s(fd, k) || null;
  if (patch.health === null) delete patch.health;
  if (patch.waiting_on === null) patch.waiting_on = "none";
  const { data, error } = await supabase.from("projects").update(patch).eq("id", id).eq("version", version).select("id");
  if (error) back(path, "err", friendly(error.message));
  if (!data?.length) back(path, "err", "Someone else changed this project a moment ago. Your page has been refreshed; please try again.");
  await log(supabase, id, me.id, `${me.full_name} updated ${Object.keys(patch).join(", ").replaceAll("_", " ")}`);
  revalidatePath(path);
  back(path, "ok", "Saved");
}

export async function nextStepDoneAction(fd: FormData) {
  const { me, supabase } = await ctx();
  const id = s(fd, "id");
  const next = s(fd, "next_action");
  const { error } = await supabase.from("projects").update({ next_action: next || null, waiting_on: fd.get("clear_waiting") === "on" ? "none" : undefined }).eq("id", id);
  if (error) back(`/projects/${id}`, "err", friendly(error.message));
  await log(supabase, id, me.id, `${me.full_name} finished a step${next ? ` and set the next one: ${next}` : ""}`);
  revalidatePath(`/projects/${id}`);
  revalidatePath("/");
  back(`/projects/${id}`, "ok", "Nice. Next step updated.");
}

export async function contextCallDoneAction(fd: FormData) {
  const { me, supabase } = await ctx();
  const id = s(fd, "id");
  const when = s(fd, "ended_at");
  const instant = when ? new Date(`${when}:00+01:00`).toISOString() : new Date().toISOString();
  const { error } = await supabase.from("projects").update({ context_call_completed_at: instant }).eq("id", id);
  if (error) back(`/projects/${id}`, "err", friendly(error.message));
  await log(supabase, id, me.id, `${me.full_name} recorded the discovery call as done. The 48-hour quick-win clock started.`);
  revalidatePath(`/projects/${id}`);
  back(`/projects/${id}`, "ok", "Discovery call recorded. Quick-win clock started.");
}

// ---------- checklist
export async function addChecklistAction(fd: FormData) {
  const { supabase } = await ctx();
  const id = s(fd, "project_id");
  const title = s(fd, "title");
  if (!title) back(`/projects/${id}`, "err", "Write the checklist item first.");
  const { error } = await supabase.from("checklist_items").insert({ project_id: id, stage: Number(s(fd, "stage")), title, waiting_on_client: fd.get("client") === "on" });
  if (error) back(`/projects/${id}`, "err", friendly(error.message));
  revalidatePath(`/projects/${id}`);
  back(`/projects/${id}`, "ok", "Added to the checklist");
}

export async function setChecklistAction(fd: FormData) {
  const { me, supabase } = await ctx();
  const id = s(fd, "item_id");
  const project = s(fd, "project_id");
  const status = s(fd, "status") as "pending" | "done" | "na";
  const reason = s(fd, "na_reason");
  if (status === "na" && !reason) back(`/projects/${project}`, "err", "Say why it isn't needed.");
  const { error } = await supabase.from("checklist_items").update({ status, na_reason: status === "na" ? reason : null, done_by: status === "pending" ? null : me.id, done_at: status === "pending" ? null : new Date().toISOString() }).eq("id", id);
  if (error) back(`/projects/${project}`, "err", friendly(error.message));
  revalidatePath(`/projects/${project}`);
  redirect(`/projects/${project}`);
}

// ---------- deliverables
export async function addDeliverableAction(fd: FormData) {
  const { supabase } = await ctx();
  const id = s(fd, "project_id");
  const name = s(fd, "name");
  if (!name) back(`/projects/${id}`, "err", "Name the deliverable.");
  const { data: last } = await supabase.from("deliverables").select("position").eq("project_id", id).order("position", { ascending: false }).limit(1).maybeSingle();
  await supabase.from("deliverables").insert({ project_id: id, name, position: (last?.position ?? 0) + 1 });
  revalidatePath(`/projects/${id}`);
  back(`/projects/${id}`, "ok", "Deliverable added");
}

export async function setDeliverableAction(fd: FormData) {
  const { me, supabase } = await ctx();
  const id = s(fd, "deliverable_id");
  const project = s(fd, "project_id");
  const state = s(fd, "state");
  const quick = fd.get("quick_win") === "on";
  const patch: Record<string, unknown> = { state };
  if (state === "delivered") { patch.delivered_at = new Date().toISOString(); patch.is_quick_win = quick; }
  const { error } = await supabase.from("deliverables").update(patch).eq("id", id);
  if (error) back(`/projects/${project}`, "err", friendly(error.message));
  await log(supabase, project, me.id, `${me.full_name} set a deliverable to ${state.replace("_", " ")}${quick && state === "delivered" ? " (quick win)" : ""}`);
  revalidatePath(`/projects/${project}`);
  redirect(`/projects/${project}`);
}

// ---------- stage move (with client email queued in the outbox)
export async function moveStageAction(fd: FormData) {
  const { me, supabase } = await ctx();
  const id = s(fd, "project_id");
  const path = `/projects/${id}/move`;
  const { data: p } = await supabase.from("projects").select("stage,version,client_id,name").eq("id", id).single();
  if (!p) back("/projects", "err", "Project not found");
  const from = p!.stage;
  const to = from + 1;
  if (to > 11) back(`/projects/${id}`, "err", "This project is already completed.");
  for (const [k, v] of fd.entries()) {
    if (k.startsWith("item_")) {
      const itemId = k.slice(5);
      const choice = String(v);
      const reason = s(fd, `reason_${itemId}`);
      if (choice === "na" && !reason) back(path, "err", "Say why each 'Not needed' item isn't needed.");
      await supabase.from("checklist_items").update({ status: choice, na_reason: choice === "na" ? reason : null, done_by: me.id, done_at: new Date().toISOString() }).eq("id", itemId);
    }
  }
  const { data: moved, error } = await supabase.from("projects").update({ stage: to }).eq("id", id).eq("version", Number(s(fd, "version"))).select("id");
  if (error) back(path, "err", friendly(error.message));
  if (!moved?.length) back(`/projects/${id}`, "err", "Someone else changed this project a moment ago. Check it and try again.");
  await supabase.from("stage_events").insert({ project_id: id, from_stage: from, to_stage: to, notes: s(fd, "notes") || null, actor_id: me.id });
  let mail = "";
  if (fd.get("send_email") === "on") {
    const { data: contacts } = await supabase.from("contacts").select("full_name,email").eq("client_id", p!.client_id).eq("gets_updates", true);
    const recipients = (contacts ?? []).filter((c) => c.email);
    if (recipients.length) {
      await supabase.from("notifications").upsert({ project_id: id, transition_key: `stage-${to}`, stage: to, recipients, subject: s(fd, "subject") || `${p!.name}: ${STAGES[to - 1]}`, body: s(fd, "body"), created_by: me.id }, { onConflict: "project_id,transition_key", ignoreDuplicates: true });
      const { data: emailOn } = await supabase.from("integrations").select("enabled").eq("provider", "email").maybeSingle();
      mail = emailOn?.enabled ? " The client email goes out within a minute, with Kenny copied." : " The client email is saved in the outbox and will go out once Kenny switches client email on.";
    } else {
      mail = " No client contact is set to get updates, so no email was queued.";
    }
  }
  await log(supabase, id, me.id, `${me.full_name} moved the project to ${STAGES[to - 1]}`);
  revalidatePath("/", "layout");
  redirect(`/projects/${id}?ok=${encodeURIComponent(`Moved to ${STAGES[to - 1]}.${mail}`)}`);
}

// ---------- extensions
export async function requestExtensionAction(fd: FormData) {
  const { me, supabase } = await ctx();
  const id = s(fd, "project_id");
  const proposed = s(fd, "proposed_date");
  const reason = s(fd, "reason");
  if (!proposed || !reason) back(`/projects/${id}/extension`, "err", "Add the new date and the reason.");
  const { data: p } = await supabase.from("projects").select("final_date").eq("id", id).single();
  const { error } = await supabase.from("extensions").insert({ project_id: id, prior_date: p?.final_date, proposed_date: proposed, reason, evidence: s(fd, "evidence") || null, requested_by: me.id });
  if (error) back(`/projects/${id}/extension`, "err", friendly(error.message));
  await log(supabase, id, me.id, `${me.full_name} requested an extension to ${proposed}`);
  revalidatePath(`/projects/${id}`);
  back(`/projects/${id}`, "ok", "Extension saved as pending. The final date changes only once the client agrees.");
}

export async function decideExtensionAction(fd: FormData) {
  const { me, supabase } = await ctx();
  const id = s(fd, "extension_id");
  const project = s(fd, "project_id");
  const status = s(fd, "status");
  const evidence = s(fd, "evidence");
  const patch: Record<string, unknown> = { status, decided_by: me.id };
  if (evidence) patch.evidence = evidence;
  const { error } = await supabase.from("extensions").update(patch).eq("id", id);
  if (error) back(`/projects/${project}`, "err", friendly(error.message));
  await log(supabase, project, me.id, `${me.full_name} marked an extension as ${status}`);
  revalidatePath(`/projects/${project}`);
  back(`/projects/${project}`, "ok", status === "agreed" ? "Extension agreed. The final date is updated." : "Extension updated.");
}

// ---------- meetings
export async function bookCallAction(fd: FormData) {
  const { me, supabase } = await ctx();
  const id = s(fd, "project_id");
  const date = s(fd, "date");
  const time = s(fd, "time");
  if (!date || !time) back(`/projects/${id}/call`, "err", "Pick a day and a time.");
  const starts = new Date(`${date}T${time}:00+01:00`);
  const hour = Number(time.slice(0, 2));
  const { data: owner } = await supabase.from("members").select("id").eq("role", "owner").single();
  const host = s(fd, "host_id") || me.id;
  if (owner && (host === owner.id || fd.get("invite_owner") === "on") && hour >= 7 && hour < 12 && fd.get("override") !== "on") {
    back(`/projects/${id}/call`, "err", "Kenny is on this call, and 07:00 to 12:00 is his protected focus time. Pick a time after 12:00.");
  }
  const { error } = await supabase.from("meetings").insert({ project_id: id, purpose: s(fd, "purpose"), host_id: host, starts_at: starts.toISOString(), duration_min: Number(s(fd, "duration")) || 45, status: "requested" });
  if (error) back(`/projects/${id}/call`, "err", friendly(error.message));
  await log(supabase, id, me.id, `${me.full_name} requested a ${s(fd, "purpose").toLowerCase()} call`);
  revalidatePath(`/projects/${id}`);
  back(`/projects/${id}`, "ok", "Call saved. Zoom isn't connected yet, so create the meeting in Zoom and paste the link on the call.");
}

// ---------- money (owner only; the database refuses anyone else)
export async function saveCommercialsAction(fd: FormData) {
  const { supabase } = await ctx();
  const id = s(fd, "project_id");
  const path = `/projects/${id}/commercials`;
  const value = Number(s(fd, "contract_value").replace(/[^0-9.]/g, ""));
  if (!(value >= 0)) back(path, "err", "Enter the contract value as a number.");
  const { error } = await supabase.from("commercials").upsert({ project_id: id, contract_value_minor: Math.round(value * 100), currency: "NGN", terms: s(fd, "terms") || null, maintenance_terms: s(fd, "maintenance_terms") || null, updated_at: new Date().toISOString() });
  if (error) back(path, "err", friendly(error.message));
  revalidatePath(path);
  back(path, "ok", "Saved");
}

export async function recordPaymentAction(fd: FormData) {
  const { me, supabase } = await ctx();
  const id = s(fd, "project_id");
  const path = `/projects/${id}/commercials`;
  const amount = Number(s(fd, "amount").replace(/[^0-9.]/g, ""));
  if (!(amount > 0)) back(path, "err", "Enter the amount received.");
  const { error } = await supabase.from("payments").insert({ project_id: id, kind: s(fd, "kind"), amount_minor: Math.round(amount * 100), currency: "NGN", received_on: s(fd, "received_on"), confirmed_on: s(fd, "confirmed_on") || s(fd, "received_on"), reference: s(fd, "reference") || null, recorded_by: me.id });
  if (error) back(path, "err", friendly(error.message));
  revalidatePath(path);
  back(path, "ok", "Payment recorded");
}

export async function clearHandoverAction(fd: FormData) {
  const { me, supabase } = await ctx();
  const id = s(fd, "project_id");
  const path = `/projects/${id}/commercials`;
  const cleared = s(fd, "cleared") === "yes";
  const { error } = await supabase.from("projects").update({ handover_cleared: cleared }).eq("id", id);
  if (error) back(path, "err", friendly(error.message));
  await log(supabase, id, me.id, cleared ? "Kenny confirmed the final balance is cleared" : "Kenny marked payment as not cleared");
  revalidatePath(path);
  revalidatePath(`/projects/${id}`);
  back(path, "ok", cleared ? "Cleared. Training and handover can start." : "Marked as not cleared.");
}

// ---------- team
export async function inviteAction(fd: FormData) {
  const { me, supabase } = await ctx();
  if (me.role !== "owner") back("/team", "err", "Only Kenny can invite people.");
  const email = s(fd, "email").toLowerCase();
  const name = `${s(fd, "first_name")} ${s(fd, "last_name")}`.trim();
  if (!email || !name) back("/team/invite", "err", "Add a name and work email.");
  const { error } = await supabase.from("members").insert({ email, full_name: name, role: "team", status: "invited", title: s(fd, "title") || null, invited_by: me.id });
  if (error) back("/team/invite", "err", error.message.includes("duplicate") ? "That email is already on the team." : friendly(error.message));
  revalidatePath("/team");
  back("/team", "ok", `${name} is invited. Ask them to open the sign-in page and choose "Email me a sign-in link".`);
}

export async function setMemberStatusAction(fd: FormData) {
  const { me, supabase } = await ctx();
  const id = s(fd, "member_id");
  if (me.role !== "owner" || id === me.id) back(`/team/${id}`, "err", "You can't change this member.");
  const { error } = await supabase.from("members").update({ status: s(fd, "status") }).eq("id", id).eq("role", "team");
  if (error) back(`/team/${id}`, "err", friendly(error.message));
  revalidatePath("/team");
  back(`/team/${id}`, "ok", "Updated");
}

export async function setPasswordAction(fd: FormData) {
  const { supabase } = await ctx();
  const pw = s(fd, "password");
  if (pw.length < 10) back("/settings", "err", "Use at least 10 characters.");
  if (pw !== s(fd, "confirm")) back("/settings", "err", "The two passwords don't match.");
  const { error } = await supabase.auth.updateUser({ password: pw });
  if (error) back("/settings", "err", error.message);
  await supabase.rpc("mark_password_set");
  back("/settings", "ok", "Password saved. Use it next time you log in.");
}

// ---------- project people (owner or the project's lead can add; only the owner removes)
export async function addProjectPeople(projectId: string, memberIds: string[]): Promise<{ error?: string; ok?: string }> {
  const { me, supabase } = await ctx();
  const { data: p } = await supabase.from("projects").select("lead_id,name").eq("id", projectId).single();
  if (!p) return { error: "Project not found." };
  if (me.role !== "owner" && p.lead_id !== me.id) return { error: "Only Kenny or the project lead can add people." };
  const { data: owner } = await supabase.from("members").select("id").eq("role", "owner").maybeSingle();
  const ids = [...new Set(memberIds)].filter((id) => id && id !== owner?.id && id !== p.lead_id);
  if (!ids.length) return { error: "Pick at least one person." };
  const { error } = await supabase.from("project_members").upsert(ids.map((member_id) => ({ project_id: projectId, member_id })), { onConflict: "project_id,member_id", ignoreDuplicates: true });
  if (error) return { error: friendly(error.message) };
  const { data: names } = await supabase.from("members").select("full_name").in("id", ids);
  await log(supabase, projectId, me.id, `${me.full_name} added ${(names ?? []).map((n) => n.full_name).join(", ")} to the project`);
  revalidatePath(`/projects/${projectId}`);
  revalidatePath("/", "layout");
  return { ok: ids.length === 1 ? "Added to the project." : `${ids.length} people added.` };
}

export async function removeProjectPerson(projectId: string, memberId: string): Promise<{ error?: string; ok?: string }> {
  const { me, supabase } = await ctx();
  if (me.role !== "owner") return { error: "Only Kenny can remove people from a project." };
  const { error } = await supabase.from("project_members").delete().eq("project_id", projectId).eq("member_id", memberId);
  if (error) return { error: friendly(error.message) };
  const { data: m } = await supabase.from("members").select("full_name").eq("id", memberId).maybeSingle();
  await log(supabase, projectId, me.id, `${me.full_name} removed ${m?.full_name ?? "someone"} from the project`);
  revalidatePath(`/projects/${projectId}`);
  revalidatePath("/", "layout");
  return { ok: "Removed from the project." };
}

// ---------- recordings (owner files a recording under a project)
export async function fileRecording(recordingId: string, projectId: string | null): Promise<{ error?: string; ok?: string }> {
  const { me, supabase } = await ctx();
  if (me.role !== "owner") return { error: "Only Kenny can move recordings." };
  const { error } = await supabase.from("recordings").update({ project_id: projectId, match_note: projectId ? `Filed by ${me.full_name.split(" ")[0]}.` : null }).eq("id", recordingId);
  if (error) return { error: friendly(error.message) };
  revalidatePath("/integrations");
  revalidatePath("/", "layout");
  if (projectId) revalidatePath(`/projects/${projectId}`);
  return { ok: projectId ? "Filed." : "Removed from the project." };
}

// ---------- deliverable status, saved instantly from the status pill
export async function setDeliverableState(projectId: string, deliverableId: string, state: string, quickWin: boolean): Promise<{ error?: string }> {
  const { me, supabase } = await ctx();
  if (!["not_started", "building", "testing", "delivered", "removed"].includes(state)) return { error: "Unknown status." };
  const patch: Record<string, unknown> = { state };
  if (state === "delivered") { patch.delivered_at = new Date().toISOString(); patch.is_quick_win = quickWin; }
  else { patch.delivered_at = null; patch.is_quick_win = false; }
  const { data: d, error } = await supabase.from("deliverables").update(patch).eq("id", deliverableId).eq("project_id", projectId).select("name").single();
  if (error) return { error: friendly(error.message) };
  const label = { not_started: "not started", building: "building", testing: "testing", delivered: quickWin ? "delivered (quick win)" : "delivered", removed: "removed" }[state];
  await log(supabase, projectId, me.id, `${me.full_name} set "${d?.name}" to ${label}`);
  revalidatePath(`/projects/${projectId}`);
  revalidatePath("/", "layout");
  return {};
}
