// KN Agent: one agent for KN Agency, reachable from the dashboard and Telegram, with one shared memory.
// Reads happen on their own. Anything that sends, books, or moves a stage waits for a person's OK.
import { createClient } from "npm:@supabase/supabase-js@2";

const URL_ = Deno.env.get("SUPABASE_URL")!;
const admin = createClient(URL_, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const SITE = "https://kn-agency-workspace.vercel.app";
const COMPOSIO = "https://backend.composio.dev/api/v3.1";
const TZ = "Africa/Lagos";
const STAGES = ["Onboarding", "Context discovery", "Deploy on client server", "Building and configuration", "Testing and refinement", "First demo", "Feedback and revisions", "Final demo", "Payment clearance", "Training and handover", "Completed"];
const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, content-type, apikey, x-client-info", "Access-Control-Allow-Methods": "POST, OPTIONS" };

type Member = { id: string; full_name: string; email: string; role: "owner" | "team"; title: string | null };
type Cfg = Record<string, string>;

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
const bg = (p: Promise<unknown>) => { const r = (globalThis as any).EdgeRuntime; if (r?.waitUntil) r.waitUntil(p); else p.catch(() => {}); };

async function cfg(provider: string): Promise<Cfg> {
  const { data } = await admin.rpc("integration_config", { p_provider: provider });
  return (data ?? {}) as Cfg;
}
async function setStatus(provider: string, status: string, note: string) {
  await admin.rpc("set_integration_status", { p_provider: provider, p_status: status, p_note: note });
}
async function memberFromRequest(req: Request): Promise<Member | null> {
  const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!token) return null;
  const { data } = await admin.auth.getUser(token);
  if (!data?.user) return null;
  const { data: m } = await admin.from("members").select("id,full_name,email,role,title").eq("user_id", data.user.id).eq("status", "active").maybeSingle();
  return (m as Member) ?? null;
}
async function memberById(id: string): Promise<Member | null> {
  const { data } = await admin.from("members").select("id,full_name,email,role,title").eq("id", id).eq("status", "active").maybeSingle();
  return (data as Member) ?? null;
}
const first = (n: string) => n.split(" ")[0];
const lagosNow = () => new Date().toLocaleString("en-GB", { timeZone: TZ, weekday: "long", day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" });
const short = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1).trimEnd() + "…" : s);

// ---------------------------------------------------------------- what this person may see
async function visibleProjectIds(me: Member): Promise<string[] | "all"> {
  if (me.role === "owner") return "all";
  const [{ data: led }, { data: on }] = await Promise.all([
    admin.from("projects").select("id").eq("lead_id", me.id),
    admin.from("project_members").select("project_id").eq("member_id", me.id),
  ]);
  return [...new Set([...(led ?? []).map((r) => r.id), ...(on ?? []).map((r) => r.project_id)])];
}
async function canSee(me: Member, projectId: string) {
  const ids = await visibleProjectIds(me);
  return ids === "all" || ids.includes(projectId);
}
async function findProject(me: Member, ref: string) {
  const ids = await visibleProjectIds(me);
  let q = admin.from("projects").select("id,name,stage,version,health,lifecycle,final_date,preferred_date,next_action,waiting_on,waiting_reason,client_id,lead_id,clients(name),lead:members!projects_lead_id_fkey(full_name)").limit(5);
  if (/^[0-9a-f-]{36}$/i.test(ref)) q = q.eq("id", ref); else q = q.ilike("name", `%${ref}%`);
  const { data } = await q;
  return (data ?? []).filter((p) => ids === "all" || ids.includes(p.id));
}
async function memories(me: Member) {
  const { data } = await admin.from("agent_memories").select("id,content,category,project_id,owner_only,source,updated_at").order("updated_at", { ascending: false }).limit(150);
  const ids = await visibleProjectIds(me);
  return (data ?? []).filter((m) => me.role === "owner" || (!m.owner_only && (!m.project_id || (ids !== "all" && ids.includes(m.project_id)))));
}
async function enabledApps(): Promise<{ toolkit: string; name: string }[]> {
  const { data } = await admin.from("agent_apps").select("toolkit,name,enabled").eq("enabled", true);
  return (data ?? []).map((a) => ({ toolkit: a.toolkit, name: a.name }));
}

// ---------------------------------------------------------------- Composio
async function composio(path: string, init: RequestInit = {}) {
  const c = await cfg("composio");
  if (!c.api_key) throw new Error("Composio isn't set up yet. Add the Composio API key on the Integrations page.");
  const r = await fetch(COMPOSIO + path, { ...init, headers: { "x-api-key": c.api_key, "Content-Type": "application/json", ...(init.headers ?? {}) } });
  const text = await r.text();
  let body: any = null;
  try { body = JSON.parse(text); } catch { body = { raw: text }; }
  if (!r.ok) throw new Error(`Composio said ${r.status}: ${short(body?.error?.message ?? body?.message ?? text, 200)}`);
  return body;
}
const composioUser = async () => (await cfg("composio")).user_id || "kn-agency";
const WRITE_WORDS = /(SEND|CREATE|DELETE|UPDATE|POST|ADD|REMOVE|MOVE|ARCHIVE|MODIFY|INSERT|PATCH|REPLY|FORWARD|TRASH|INVITE|SHARE|UPLOAD|SET_|MARK|PUBLISH|SCHEDULE|CANCEL|EXECUTE|RUN|WRITE|EDIT|RENAME|COPY|APPEND|CLEAR|STAR|LABEL)/;
const READ_WORDS = /(GET|LIST|FETCH|SEARCH|FIND|READ|RETRIEVE|QUERY|LOOKUP|COUNT|DESCRIBE|CHECK)/;
const isReadTool = (slug: string) => READ_WORDS.test(slug) && !WRITE_WORDS.test(slug.replace(/^[A-Z0-9]+_/, ""));
const toolkitOf = (slug: string) => slug.split("_")[0].toLowerCase();
async function appAllowed(slug: string) {
  const apps = await enabledApps();
  const tk = toolkitOf(slug);
  return apps.find((a) => a.toolkit.replace(/_/g, "").toLowerCase() === tk.replace(/_/g, "") || slug.toLowerCase().startsWith(a.toolkit.toLowerCase() + "_"));
}
async function composioExecute(slug: string, args: Record<string, unknown>) {
  return await composio(`/tools/execute/${encodeURIComponent(slug)}`, { method: "POST", body: JSON.stringify({ user_id: await composioUser(), arguments: args }) });
}

// ---------------------------------------------------------------- Zoom
async function zoomCreate(topic: string, startsISO: string, minutes: number) {
  const c = await cfg("zoom");
  if (!c.account_id || !c.client_id || !c.client_secret) return null;
  const tok = await fetch(`https://zoom.us/oauth/token?grant_type=account_credentials&account_id=${encodeURIComponent(c.account_id)}`, {
    method: "POST", headers: { Authorization: "Basic " + btoa(`${c.client_id}:${c.client_secret}`) },
  });
  if (!tok.ok) throw new Error("Zoom refused the keys. Check them on the Integrations page.");
  const { access_token } = await tok.json();
  const r = await fetch("https://api.zoom.us/v2/users/me/meetings", {
    method: "POST", headers: { Authorization: `Bearer ${access_token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ topic, type: 2, start_time: startsISO, duration: minutes, timezone: TZ, settings: { join_before_host: false, waiting_room: true } }),
  });
  if (!r.ok) throw new Error(`Zoom couldn't create the meeting (${r.status}).`);
  const m = await r.json();
  return { id: String(m.id), join_url: m.join_url as string };
}

// ---------------------------------------------------------------- tools the agent can call
const TOOLS = [
  fn("list_projects", "List the projects this person can see, with stage, health, final date and next step. Use filter to narrow.", {
    filter: { type: "string", enum: ["active", "overdue", "due_this_week", "at_risk", "waiting_on_client", "all"], description: "Default active." },
  }),
  fn("get_project", "Full detail of one project: client, contacts, stage, deliverables, open checklist items, calls, recent history.", {
    project: { type: "string", description: "Project name (or part of it) or id." },
  }, ["project"]),
  fn("search_clients", "Find clients and their contacts by name, company or email.", { query: { type: "string" } }, ["query"]),
  fn("list_recordings", "Recent call recordings with their summaries, optionally for one project.", { project: { type: "string" }, query: { type: "string", description: "Words to look for in titles or summaries." } }),
  fn("team_workload", "How many active projects and open deliverables each team member has.", {}),
  fn("get_money", "Owner only. Contract value and payments for a project.", { project: { type: "string" } }, ["project"]),
  fn("remember", "Save a lasting fact to the shared memory (used on the dashboard and Telegram). Only save things that will matter later: preferences, how a client likes to work, decisions. Not small talk.", {
    content: { type: "string", description: "One short sentence." },
    category: { type: "string", enum: ["preference", "client", "project", "team", "general"] },
    project: { type: "string", description: "Project name or id, if the fact is about one project." },
    owner_only: { type: "boolean", description: "True for anything about money, contracts or pay." },
  }, ["content", "category"]),
  fn("find_app_tools", "Search the connected apps (through Composio) for a tool that can do something, e.g. 'send email' in gmail or 'list events' in googlecalendar.", {
    app: { type: "string", description: "App slug from the connected apps list." },
    query: { type: "string" },
  }, ["app", "query"]),
  fn("use_app_read", "Run a READ-ONLY app tool (list, get, search, fetch). Tools that send or change anything are refused here: use propose_app_action instead.", {
    tool_slug: { type: "string" }, arguments: { type: "object", description: "Arguments for the tool, per its input parameters." },
  }, ["tool_slug", "arguments"]),
  fn("propose_app_action", "Prepare an app action that sends or changes something (send an email, post to Slack, create an event, update a contact). It is NOT done until the person taps Approve.", {
    tool_slug: { type: "string" }, arguments: { type: "object" },
    title: { type: "string", description: "Short card title, e.g. 'Email Ada the demo invite'." },
    details: { type: "array", items: { type: "string" }, description: "2 to 4 short lines the person needs to check, e.g. 'To Ada Obi (ada@x.com)'." },
    preview: { type: "string", description: "The message text exactly as it will be sent, if any." },
  }, ["tool_slug", "arguments", "title", "details"]),
  fn("propose_book_call", "Prepare a Zoom call for a project (and optionally email the invite). It is NOT booked until the person taps Approve. Kenny's focus time is 07:00 to 12:00 Lagos time: never book him then.", {
    project: { type: "string" }, purpose: { type: "string", description: "e.g. First demo" },
    starts_at: { type: "string", description: "Local Lagos date and time, format YYYY-MM-DDTHH:MM" },
    minutes: { type: "number" },
    invite_emails: { type: "array", items: { type: "string" } },
    invite_message: { type: "string", description: "Short note for the invite email." },
  }, ["project", "purpose", "starts_at"]),
  fn("propose_move_stage", "Prepare moving a project to its next stage. Only possible when every checklist item in the current stage is done or not needed. Not done until the person taps Approve.", {
    project: { type: "string" }, notes: { type: "string" },
    email_client: { type: "boolean", description: "Queue the milestone email to the client's update contacts." },
    email_subject: { type: "string" }, email_body: { type: "string" },
  }, ["project"]),
];
function fn(name: string, description: string, properties: Record<string, unknown>, required: string[] = []) {
  return { type: "function", name, description, parameters: { type: "object", properties, required } };
}

type RunCtx = { me: Member; threadId: string; source: "dashboard" | "telegram"; steps: string[]; memory: string[]; actions: string[]; typedAt?: number };

async function runTool(ctx: RunCtx, name: string, a: any): Promise<unknown> {
  const { me } = ctx;
  switch (name) {
    case "list_projects": {
      const ids = await visibleProjectIds(me);
      let q = admin.from("projects").select("id,name,stage,health,lifecycle,final_date,next_action,waiting_on,waiting_reason,lead:members!projects_lead_id_fkey(full_name),clients(name)").order("final_date", { ascending: true, nullsFirst: false });
      const f = a.filter ?? "active";
      if (f !== "all") q = q.eq("lifecycle", "active");
      const { data, error } = await q;
      if (error) return { error: error.message };
      const today = new Date(new Date().toLocaleString("en-US", { timeZone: TZ })); today.setHours(0, 0, 0, 0);
      const week = new Date(today); week.setDate(week.getDate() + 7);
      let rows = (data ?? []).filter((p: any) => ids === "all" || ids.includes(p.id));
      if (f === "overdue") rows = rows.filter((p: any) => p.final_date && new Date(p.final_date) < today);
      if (f === "due_this_week") rows = rows.filter((p: any) => p.final_date && new Date(p.final_date) <= week);
      if (f === "at_risk") rows = rows.filter((p: any) => p.health !== "on_track");
      if (f === "waiting_on_client") rows = rows.filter((p: any) => p.waiting_on === "client");
      ctx.steps.push(`Checked ${rows.length} project${rows.length === 1 ? "" : "s"}`);
      return rows.map((p: any) => ({ id: p.id, name: p.name, client: p.clients?.name, stage: `${p.stage}. ${STAGES[p.stage - 1]}`, health: p.health, final_date: p.final_date, next_step: p.next_action, waiting_on: p.waiting_on === "none" ? null : `${p.waiting_on}${p.waiting_reason ? ": " + p.waiting_reason : ""}`, lead: p.lead?.full_name, status: p.lifecycle }));
    }
    case "get_project": {
      const [p] = await findProject(me, String(a.project ?? ""));
      if (!p) return { error: "No project by that name that this person can see." };
      const [contacts, dels, items, calls, events, people] = await Promise.all([
        admin.from("contacts").select("full_name,role,email,phone,is_decision_maker,gets_updates").eq("client_id", p.client_id),
        admin.from("deliverables").select("name,state,is_quick_win").eq("project_id", p.id).order("position"),
        admin.from("checklist_items").select("title,status,waiting_on_client").eq("project_id", p.id).eq("stage", p.stage),
        admin.from("meetings").select("purpose,starts_at,status,join_url").eq("project_id", p.id).order("starts_at", { ascending: false }).limit(5),
        admin.from("stage_events").select("from_stage,to_stage,created_at,notes").eq("project_id", p.id).order("created_at", { ascending: false }).limit(5),
        admin.from("project_members").select("members(full_name,title)").eq("project_id", p.id),
      ]);
      ctx.steps.push(`Opened ${p.name}`);
      return {
        id: p.id, name: p.name, client: (p as any).clients?.name, stage: `${p.stage}. ${STAGES[p.stage - 1]}`, next_stage: p.stage < 11 ? STAGES[p.stage] : null,
        health: p.health, status: p.lifecycle, final_date: p.final_date, next_step: p.next_action, waiting_on: p.waiting_on, waiting_reason: p.waiting_reason,
        contacts: contacts.data, deliverables: dels.data, open_checklist_this_stage: (items.data ?? []).filter((i) => i.status === "pending"),
        calls: calls.data, recent_moves: (events.data ?? []).map((e) => ({ to: STAGES[e.to_stage - 1], on: e.created_at, notes: e.notes })), lead: (p as any).lead?.full_name, collaborators: (people.data ?? []).map((x: any) => x.members?.full_name).filter(Boolean),
      };
    }
    case "search_clients": {
      const term = `%${String(a.query ?? "").trim()}%`;
      const [{ data: cl }, { data: co }] = await Promise.all([
        admin.from("clients").select("id,name,industry,website").ilike("name", term).limit(8),
        admin.from("contacts").select("full_name,role,email,phone,is_decision_maker,clients(name)").or(`full_name.ilike.${term},email.ilike.${term}`).limit(10),
      ]);
      ctx.steps.push("Looked up clients");
      return { clients: cl, contacts: co };
    }
    case "list_recordings": {
      let q = admin.from("recordings").select("id,title,started_at,summary,project_id,share_url").order("started_at", { ascending: false }).limit(8);
      if (a.project) { const [p] = await findProject(me, a.project); if (!p) return { error: "No such project." }; q = q.eq("project_id", p.id); }
      if (a.query) q = q.or(`title.ilike.%${a.query}%,summary.ilike.%${a.query}%`);
      const { data, error } = await q;
      if (error) return { error: error.message };
      const ids = await visibleProjectIds(me);
      const rows = (data ?? []).filter((r: any) => ids === "all" || (r.project_id && ids.includes(r.project_id)));
      ctx.steps.push(`Read ${rows.length} call recording${rows.length === 1 ? "" : "s"}`);
      return rows.map((r: any) => ({ ...r, summary: r.summary ? short(r.summary, 1500) : null }));
    }
    case "team_workload": {
      const { data: ms } = await admin.from("members").select("id,full_name,title").eq("status", "active");
      const { data: ps } = await admin.from("projects").select("id,lead_id").eq("lifecycle", "active");
      const { data: pm } = await admin.from("project_members").select("project_id,member_id");
      const { data: ds } = await admin.from("deliverables").select("owner_id,state");
      const active = new Set((ps ?? []).map((p) => p.id));
      ctx.steps.push("Checked team workload");
      return (ms ?? []).map((m) => ({
        name: m.full_name, title: m.title,
        leading: (ps ?? []).filter((p) => p.lead_id === m.id).length,
        on_projects: (pm ?? []).filter((x) => x.member_id === m.id && active.has(x.project_id)).length,
        open_deliverables: (ds ?? []).filter((d) => d.owner_id === m.id && !["delivered", "removed"].includes(d.state)).length,
      }));
    }
    case "get_money": {
      if (me.role !== "owner") return { error: "Money is owner-only. Tell the person you can't share it." };
      const [p] = await findProject(me, String(a.project ?? ""));
      if (!p) return { error: "No such project." };
      const [{ data: c }, { data: pay }] = await Promise.all([
        admin.from("commercials").select("contract_value_minor,currency,terms").eq("project_id", p.id).maybeSingle(),
        admin.from("payments").select("kind,amount_minor,currency,received_on,reference").eq("project_id", p.id).order("received_on"),
      ]);
      ctx.steps.push(`Checked money for ${p.name}`);
      const paid = (pay ?? []).reduce((s, x) => s + Number(x.amount_minor), 0);
      return { project: p.name, contract_value: c ? Number(c.contract_value_minor) / 100 : null, currency: c?.currency ?? "NGN", terms: c?.terms, payments: (pay ?? []).map((x) => ({ ...x, amount: Number(x.amount_minor) / 100 })), paid: paid / 100, balance: c ? (Number(c.contract_value_minor) - paid) / 100 : null };
    }
    case "remember": {
      const content = String(a.content ?? "").trim();
      if (content.length < 3) return { error: "Nothing to save." };
      let project_id: string | null = null, client_id: string | null = null;
      if (a.project) { const [p] = await findProject(me, a.project); if (p) { project_id = p.id; client_id = p.client_id; } }
      const owner_only = me.role === "owner" ? !!a.owner_only : false;
      const { data: dupe } = await admin.from("agent_memories").select("id").ilike("content", content).maybeSingle();
      if (dupe) return { ok: true, note: "Already remembered." };
      const { error } = await admin.from("agent_memories").insert({ content: short(content, 600), category: a.category ?? "general", source: ctx.source, project_id, client_id, owner_only, created_by: me.id });
      if (error) return { error: error.message };
      ctx.memory.push(content);
      return { ok: true };
    }
    case "find_app_tools": {
      const apps = await enabledApps();
      const app = String(a.app ?? "").toLowerCase();
      if (!apps.find((x) => x.toolkit.toLowerCase() === app)) return { error: `"${a.app}" isn't connected and switched on. Connected apps: ${apps.map((x) => x.toolkit).join(", ") || "none"}.` };
      const res = await composio(`/tools?toolkit_slug=${encodeURIComponent(app)}&query=${encodeURIComponent(String(a.query ?? ""))}&limit=6&toolkit_versions=latest`);
      return (res.items ?? []).map((t: any) => ({ slug: t.slug, description: short(t.description ?? "", 220), read_only: isReadTool(t.slug), input_parameters: trimSchema(t.input_parameters) }));
    }
    case "use_app_read": {
      const slug = String(a.tool_slug ?? "").toUpperCase();
      const app = await appAllowed(slug);
      if (!app) return { error: "That app isn't connected and switched on." };
      if (!isReadTool(slug)) return { error: "This tool changes or sends something. Use propose_app_action so the person can approve it." };
      const res = await composioExecute(slug, a.arguments ?? {});
      ctx.steps.push(`Read ${app.name}`);
      return { successful: res.successful, error: res.error, data: clip(res.data, 6000) };
    }
    case "propose_app_action": {
      const slug = String(a.tool_slug ?? "").toUpperCase();
      const app = await appAllowed(slug);
      if (!app) return { error: "That app isn't connected and switched on." };
      const id = await addAction(ctx, "app", a.title || `Use ${app.name}`, a.details ?? [], a.preview ?? null, { tool_slug: slug, arguments: a.arguments ?? {}, app: app.name });
      return { ok: true, action_id: id, note: "Card shown. Nothing happens until the person taps Approve. Tell them briefly what you prepared." };
    }
    case "propose_book_call": {
      const [p] = await findProject(me, String(a.project ?? ""));
      if (!p) return { error: "No such project." };
      const local = String(a.starts_at ?? "");
      if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(local)) return { error: "starts_at must look like 2026-12-10T14:00 (Lagos time)." };
      const hour = Number(local.slice(11, 13));
      const { data: owner } = await admin.from("members").select("id").eq("role", "owner").maybeSingle();
      if (hour >= 7 && hour < 12 && owner) return { error: "07:00 to 12:00 is Kenny's protected focus time. Suggest a time from 12:00 instead." };
      const starts = new Date(`${local}:00+01:00`);
      const minutes = Number(a.minutes) || 45;
      const emails: string[] = (a.invite_emails ?? []).filter((e: string) => /@/.test(e));
      const when = starts.toLocaleString("en-GB", { timeZone: TZ, weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
      const zoomOn = !!(await cfg("zoom")).client_secret;
      const details = [`${when} (Lagos time) · ${minutes} min · ${zoomOn ? "Zoom" : "Zoom not connected yet, call saved without a link"}`, `${p.name} · ${a.purpose}`];
      if (emails.length) details.push(`Invite to ${emails.join(", ")}`);
      const id = await addAction(ctx, "book_call", emails.length ? `Book ${a.purpose} call and email the invite` : `Book ${a.purpose} call`, details, a.invite_message ?? null,
        { project_id: p.id, project: p.name, purpose: a.purpose, starts_at: starts.toISOString(), minutes, invite_emails: emails, invite_message: a.invite_message ?? null });
      return { ok: true, action_id: id, note: "Card shown. Not booked until approved." };
    }
    case "propose_move_stage": {
      const [p] = await findProject(me, String(a.project ?? ""));
      if (!p) return { error: "No such project." };
      if (p.stage >= 11) return { error: "This project is already completed." };
      const { data: open } = await admin.from("checklist_items").select("title").eq("project_id", p.id).eq("stage", p.stage).eq("status", "pending");
      if (open?.length) return { error: "Can't move yet. These checklist items are still open: " + open.map((i) => i.title).join("; ") };
      const details = [`From ${STAGES[p.stage - 1]} to ${STAGES[p.stage]}`];
      if (a.email_client) details.push("Milestone email queued to the client's update contacts");
      const id = await addAction(ctx, "move_stage", `Move ${p.name} to ${STAGES[p.stage]}`, details, a.email_client ? a.email_body ?? null : null,
        { project_id: p.id, from: p.stage, version: p.version, notes: a.notes ?? null, email: a.email_client ? { subject: a.email_subject || `${p.name}: ${STAGES[p.stage]}`, body: a.email_body ?? "" } : null });
      return { ok: true, action_id: id, note: "Card shown. Not moved until approved." };
    }
  }
  return { error: `Unknown tool ${name}` };
}
function trimSchema(s: any) {
  if (!s?.properties) return s;
  const props: Record<string, unknown> = {};
  for (const [k, v] of Object.entries<any>(s.properties).slice(0, 14)) props[k] = { type: v.type, description: short(String(v.description ?? ""), 120) };
  return { required: s.required ?? [], properties: props };
}
function clip(v: unknown, n: number) {
  const s = JSON.stringify(v ?? null);
  return s.length > n ? s.slice(0, n) + "…(cut)" : v;
}
async function addAction(ctx: RunCtx, kind: string, title: string, details: string[], preview: string | null, payload: unknown) {
  const { data, error } = await admin.from("agent_actions").insert({ thread_id: ctx.threadId, member_id: ctx.me.id, kind, title: short(title, 120), details: details.slice(0, 5).map((d) => short(String(d), 200)), preview, payload }).select("id").single();
  if (error) throw new Error(error.message);
  ctx.actions.push(data.id);
  return data.id as string;
}

// ---------------------------------------------------------------- the brain
async function systemPrompt(me: Member, threadProject: any, source: string) {
  const mem = await memories(me);
  const apps = await enabledApps();
  const lines = mem.slice(0, 80).map((m) => `- [${m.category}${m.project_id ? ", project " + m.project_id : ""}] ${m.content}`).join("\n");
  return `You are KN Agent, the assistant for KN Agency, an agency in Lagos that builds AI agents for clients. Kenny Nwokoye is the owner.
You are talking to ${me.full_name} (${me.role === "owner" ? "the owner" : "a team member" + (me.title ? ", " + me.title : "")}) on ${source === "telegram" ? "Telegram" : "the dashboard"}.
Now: ${lagosNow()} (Lagos time). Dates you write are Lagos time.

How to work:
- Look things up with your tools before answering. Never invent projects, dates, people or numbers.
- Be short and plain, like a sharp colleague. Grade-5 English, no jargon, no emojis, no em dashes.
- Use a small markdown table when comparing 2 or more projects. Use **bold** sparingly.
- You may read anything this person can see without asking.
- You NEVER send, book, post, create, change or delete anything yourself. Use a propose_ tool: it shows a card, and only the person's tap on Approve does it. After proposing, say in one line what you prepared and that nothing goes out until they approve.
- Kenny's focus time is 07:00 to 12:00 Lagos time. Never book him in it.
- ${me.role === "owner" ? "You can discuss money with Kenny." : "Money, contracts and payments are owner-only. Never reveal them to this person."}
- Use remember for lasting facts worth knowing next time (preferences, how a client likes to work, decisions). Don't save small talk or things already in memory.
- Connected apps you can use through Composio: ${apps.length ? apps.map((a) => `${a.name} (${a.toolkit})`).join(", ") : "none yet"}. Find a tool with find_app_tools first, then use it.
${threadProject ? `\nThis chat is about the project "${threadProject.name}" (id ${threadProject.id}). Assume questions are about it unless told otherwise.` : ""}

What you remember (shared across the dashboard and Telegram):
${lines || "- Nothing yet."}`;
}

const DEFAULT_MODEL = "gpt-6.2-sol";
type Turn = { text: string; items: any[]; calls: { call_id: string; name: string; arguments: string }[] };

// ---- Sign in with ChatGPT: the agent thinks on Kenny's ChatGPT plan, no API key.
async function chatgptToken(): Promise<string> {
  const c = await cfg("openai");
  if (!c.access_token) throw new Error("ChatGPT isn't connected. On the Integrations page, press Connect with ChatGPT.");
  if (!c.expires_at || Date.parse(c.expires_at) - Date.now() > 120_000 || !c.refresh_token) return c.access_token;
  const headers: Record<string, string> = { "Content-Type": "application/x-www-form-urlencoded" };
  if (c.client_secret) headers.Authorization = "Basic " + btoa(`${encodeURIComponent(c.client_id)}:${encodeURIComponent(c.client_secret)}`);
  const r = await fetch("https://auth.openai.com/api/accounts/oauth/token", {
    method: "POST", headers,
    body: new URLSearchParams({ grant_type: "refresh_token", refresh_token: c.refresh_token, client_id: c.client_id, resource: "https://api.openai.com/v1" }),
  });
  if (!r.ok) {
    await setStatus("openai", "error", "The ChatGPT sign-in has expired. Press Connect with ChatGPT again.");
    throw new Error("The ChatGPT sign-in has expired. Kenny needs to press Connect with ChatGPT again on the Integrations page.");
  }
  const t = await r.json();
  const keep = (field: string, value: string, secret: boolean) => admin.rpc("service_save_integration_field", { p_provider: "openai", p_field: field, p_value: value, p_secret: secret });
  await keep("access_token", t.access_token, true);
  if (t.refresh_token) await keep("refresh_token", t.refresh_token, true);
  await keep("expires_at", new Date(Date.now() + (Number(t.expires_in) || 3600) * 1000).toISOString(), false);
  return t.access_token as string;
}

// Plan usage rules: stream on, store off, no previous_response_id (we resend the history), tools grouped in a namespace.
async function openai(body: Record<string, unknown>): Promise<Turn> {
  const c = await cfg("openai");
  const token = await chatgptToken();
  const r = await fetch("https://api.openai.com/v1/responses", {
    method: "POST", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", Accept: "text/event-stream" },
    body: JSON.stringify({
      model: c.model || DEFAULT_MODEL, store: false, stream: true, include: ["reasoning.encrypted_content"],
      tools: [{ type: "namespace", name: "kn", description: "KN Agency workspace and connected apps", tools: TOOLS }],
      ...body,
    }),
  });
  if (!r.ok) {
    const t = await r.text();
    let code = "", msg = "";
    try { const j = JSON.parse(t); code = j?.error?.code ?? ""; msg = j?.error?.message ?? ""; } catch { /* plain text */ }
    throw new Error(r.status === 401 || r.status === 403 ? "ChatGPT refused the sign-in. Kenny needs to press Connect with ChatGPT again." : r.status === 429 || code === "insufficient_quota" ? "The ChatGPT plan has hit its usage limit for now. Try again later." : r.status === 404 || code === "model_not_found" ? `The ChatGPT plan can't use the model "${c.model || DEFAULT_MODEL}". Pick another on the Integrations page.` : `ChatGPT error ${r.status}: ${short(msg || t, 160)}`);
  }
  // Read the event stream until the final response arrives.
  const reader = r.body!.getReader();
  const dec = new TextDecoder();
  let buf = "", done: any = null;
  for (;;) {
    const { value, done: end } = await reader.read();
    if (end) break;
    buf += dec.decode(value, { stream: true }).replace(/\r/g, "");
    let i: number;
    while ((i = buf.indexOf("\n\n")) >= 0) {
      const data = buf.slice(0, i).split("\n").filter((l) => l.startsWith("data:")).map((l) => l.slice(5).trim()).join("");
      buf = buf.slice(i + 2);
      if (!data || data === "[DONE]") continue;
      let ev: any;
      try { ev = JSON.parse(data); } catch { continue; }
      if (ev.type === "response.completed" || ev.type === "response.incomplete") done = ev.response;
      if (ev.type === "response.failed") throw new Error(`ChatGPT couldn't answer: ${short(ev.response?.error?.message ?? "unknown error", 160)}`);
      if (ev.type === "error") throw new Error(`ChatGPT error: ${short(ev.message ?? ev.error?.message ?? "unknown", 160)}`);
    }
  }
  if (!done) throw new Error("ChatGPT stopped before finishing. Try again.");
  const out: any[] = done.output ?? [];
  const text = out.filter((o) => o.type === "message").flatMap((o) => (o.content ?? []).filter((x: any) => x.type === "output_text").map((x: any) => x.text)).join("\n").trim();
  const calls = out.filter((o) => o.type === "function_call").map((o) => ({ call_id: o.call_id, name: String(o.name ?? "").replace(/^kn[.:_]+/, ""), arguments: o.arguments ?? "{}" }));
  return { text, items: out, calls };
}

// What the person sees under "Thinking", live, on the dashboard and as Telegram's typing dots.
const LABEL: Record<string, (a: any) => string> = {
  list_projects: () => "Checking your projects", get_project: (a) => `Opening ${a.project ?? "the project"}`, search_clients: () => "Looking up clients",
  list_recordings: () => "Reading call recordings", team_workload: () => "Checking the team's workload", get_money: () => "Checking payments",
  remember: () => "Saving to memory", find_app_tools: (a) => `Looking in ${a.app ?? "your apps"}`, use_app_read: (a) => `Reading ${String(a.tool_slug ?? "").split("_")[0].toLowerCase() || "an app"}`,
  propose_app_action: () => "Preparing it for your OK", propose_book_call: () => "Preparing the call", propose_move_stage: () => "Preparing the stage move",
};
async function progress(ctx: RunCtx, note: string) {
  await admin.from("agent_threads").update({ status_note: note }).eq("id", ctx.threadId).eq("status", "thinking");
  if (ctx.source === "telegram" && Date.now() - (ctx.typedAt ?? 0) > 4000) {
    ctx.typedAt = Date.now();
    const { data: link } = await admin.from("agent_telegram_links").select("chat_id").eq("member_id", ctx.me.id).maybeSingle();
    if (link) await tg("sendChatAction", { chat_id: link.chat_id, action: "typing" }).catch(() => {});
  }
}

async function runAgent(threadId: string, me: Member, source: "dashboard" | "telegram") {
  const ctx: RunCtx = { me, threadId, source, steps: [], memory: [], actions: [] };
  try {
    const { data: thread } = await admin.from("agent_threads").select("id,project_id,projects(id,name)").eq("id", threadId).single();
    const { data: hist } = await admin.from("agent_messages").select("role,content").eq("thread_id", threadId).in("role", ["user", "assistant"]).order("created_at", { ascending: false }).limit(24);
    const instructions = await systemPrompt(me, (thread as any)?.projects, source);
    const history = (hist ?? []).reverse().map((m) => ({ role: m.role, content: m.content }));
    await progress(ctx, "Reading your message");
    const input: any[] = [...history];
    let turn = await openai({ instructions, input });
    let answer = turn.text;
    for (let round = 0; turn.calls.length && round < 8; round++) {
      input.push(...turn.items);
      for (const c of turn.calls) {
        let args: any = {};
        try { args = JSON.parse(c.arguments || "{}"); } catch { /* bad JSON from the model */ }
        await progress(ctx, (LABEL[c.name] ?? (() => "Working on it"))(args));
        let out: unknown;
        try { out = await runTool(ctx, c.name, args); }
        catch (e) { out = { error: (e as Error).message }; }
        input.push({ type: "function_call_output", call_id: c.call_id, output: JSON.stringify(out).slice(0, 12000) });
      }
      await progress(ctx, "Writing the answer");
      turn = await openai({ instructions, input });
      answer = turn.text || answer;
      if (round === 7 && turn.calls.length) answer = "I did a lot of looking but couldn't finish. Try asking a narrower question.";
    }
    if (!answer && ctx.actions.length) answer = "I've prepared it below. Nothing goes out until you approve.";
    const meta = { steps: [...new Set(ctx.steps)], memory: ctx.memory, actions: ctx.actions };
    const { data: saved } = await admin.from("agent_messages").insert({ thread_id: threadId, role: "assistant", content: answer || "Done.", source, meta }).select("id").single();
    await admin.from("agent_threads").update({ status: "idle", status_note: null, updated_at: new Date().toISOString() }).eq("id", threadId);
    if (source === "telegram") await telegramDeliver(me, answer || "Done.", ctx);
    return saved?.id;
  } catch (e) {
    const note = (e as Error).message;
    await admin.from("agent_messages").insert({ thread_id: threadId, role: "assistant", content: `Something went wrong: ${note}`, source, meta: { error: true } });
    await admin.from("agent_threads").update({ status: "error", status_note: note, updated_at: new Date().toISOString() }).eq("id", threadId);
    if (source === "telegram") await telegramDeliver(me, `Something went wrong: ${note}`, ctx);
  }
}

async function startTurn(me: Member, text: string, opts: { threadId?: string | null; projectId?: string | null; source: "dashboard" | "telegram" }) {
  let threadId = opts.threadId ?? null;
  if (threadId) {
    const { data: t } = await admin.from("agent_threads").select("id,member_id,status").eq("id", threadId).maybeSingle();
    if (!t || t.member_id !== me.id) throw new Error("Chat not found.");
    if (t.status === "thinking") throw new Error("Still working on the last message.");
  } else {
    if (opts.projectId && !(await canSee(me, opts.projectId))) throw new Error("You're not on that project.");
    const { data: t, error } = await admin.from("agent_threads").insert({ member_id: me.id, project_id: opts.projectId ?? null, title: short(text.replace(/\s+/g, " "), 52), source: opts.source }).select("id").single();
    if (error) throw new Error(error.message);
    threadId = t.id;
  }
  await admin.from("agent_messages").insert({ thread_id: threadId, role: "user", content: text, source: opts.source });
  await admin.from("agent_threads").update({ status: "thinking", status_note: "Reading your message", updated_at: new Date().toISOString() }).eq("id", threadId);
  bg(runAgent(threadId!, me, opts.source));
  return threadId!;
}

// ---------------------------------------------------------------- approvals
async function decide(me: Member, actionId: string, approve: boolean) {
  const { data: act } = await admin.from("agent_actions").select("*").eq("id", actionId).maybeSingle();
  if (!act || act.member_id !== me.id) throw new Error("Only the person who asked can approve this.");
  if (act.status !== "pending") return { status: act.status, result: act.result };
  if (Date.now() - new Date(act.created_at).getTime() > 1000 * 60 * 60 * 48) {
    await admin.from("agent_actions").update({ status: "expired", decided_at: new Date().toISOString() }).eq("id", actionId);
    return { status: "expired", result: "This was prepared over 2 days ago. Ask again for a fresh one." };
  }
  if (!approve) {
    await admin.from("agent_actions").update({ status: "declined", decided_at: new Date().toISOString(), result: "Not sent." }).eq("id", actionId);
    return { status: "declined", result: "Not sent." };
  }
  // Claim it so a double tap can't run it twice.
  const { data: claimed } = await admin.from("agent_actions").update({ status: "running", decided_at: new Date().toISOString() }).eq("id", actionId).eq("status", "pending").select("id");
  if (!claimed?.length) return { status: "running" };
  let status = "done", result = "";
  try { result = await execute(me, act); }
  catch (e) { status = "failed"; result = (e as Error).message; }
  await admin.from("agent_actions").update({ status, result: short(result, 500) }).eq("id", actionId);
  await admin.from("agent_messages").insert({ thread_id: act.thread_id, role: "assistant", content: status === "done" ? `Done. ${result}` : `That didn't go through: ${result}`, source: "dashboard", meta: { action_result: actionId } });
  await admin.from("agent_threads").update({ updated_at: new Date().toISOString() }).eq("id", act.thread_id);
  return { status, result };
}

async function execute(me: Member, act: any): Promise<string> {
  const p = act.payload ?? {};
  if (act.kind === "app") {
    if (!(await appAllowed(p.tool_slug))) throw new Error(`${p.app} is switched off for the agent.`);
    const res = await composioExecute(p.tool_slug, p.arguments ?? {});
    if (!res.successful) throw new Error(short(String(res.error ?? "The app refused it."), 240));
    return `${act.title}.`;
  }
  if (act.kind === "book_call") {
    if (!(await canSee(me, p.project_id))) throw new Error("You're not on that project.");
    const z = await zoomCreate(`${p.project}: ${p.purpose}`, p.starts_at, p.minutes);
    const { error } = await admin.from("meetings").insert({ project_id: p.project_id, purpose: p.purpose, host_id: me.id, starts_at: p.starts_at, duration_min: p.minutes, status: z ? "booked" : "requested", zoom_meeting_id: z?.id ?? null, join_url: z?.join_url ?? null });
    if (error) throw new Error(error.message);
    await admin.from("activity").insert({ project_id: p.project_id, actor_id: me.id, summary: `${me.full_name} booked a ${String(p.purpose).toLowerCase()} call through KN Agent` });
    let mail = "";
    if (p.invite_emails?.length) {
      const gmail = (await enabledApps()).find((a) => a.toolkit === "gmail");
      if (!gmail) mail = " Gmail isn't connected, so send the invite yourself.";
      else {
        const when = new Date(p.starts_at).toLocaleString("en-GB", { timeZone: TZ, weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });
        const body = `${p.invite_message ? p.invite_message + "\n\n" : ""}${p.purpose}: ${when} (Lagos time), ${p.minutes} minutes.${z ? `\nJoin on Zoom: ${z.join_url}` : ""}`;
        for (const to of p.invite_emails) {
          const r = await composioExecute("GMAIL_SEND_EMAIL", { recipient_email: to, subject: `${p.project}: ${p.purpose}`, body });
          if (!r.successful) mail = ` The invite email to ${to} failed: ${short(String(r.error), 120)}`;
        }
        if (!mail) mail = ` Invite sent to ${p.invite_emails.join(", ")}.`;
      }
    }
    return `${z ? "Zoom call booked" : "Call saved (Zoom isn't connected, so add the link yourself)"}.${mail}`;
  }
  if (act.kind === "move_stage") {
    if (!(await canSee(me, p.project_id))) throw new Error("You're not on that project.");
    const { data: moved, error } = await admin.from("projects").update({ stage: p.from + 1 }).eq("id", p.project_id).eq("stage", p.from).eq("version", p.version).select("id,name,client_id");
    if (error) throw new Error(error.message);
    if (!moved?.length) throw new Error("Someone changed this project since. Ask me again and I'll check it fresh.");
    await admin.from("stage_events").insert({ project_id: p.project_id, from_stage: p.from, to_stage: p.from + 1, notes: p.notes, actor_id: me.id });
    await admin.from("activity").insert({ project_id: p.project_id, actor_id: me.id, summary: `${me.full_name} moved the project to ${STAGES[p.from]} through KN Agent` });
    let mail = "";
    if (p.email) {
      const { data: contacts } = await admin.from("contacts").select("full_name,email").eq("client_id", moved[0].client_id).eq("gets_updates", true);
      const recipients = (contacts ?? []).filter((c) => c.email);
      if (recipients.length) {
        await admin.from("notifications").upsert({ project_id: p.project_id, transition_key: `stage-${p.from + 1}`, stage: p.from + 1, recipients, subject: p.email.subject, body: p.email.body, created_by: me.id }, { onConflict: "project_id,transition_key", ignoreDuplicates: true });
        const { data: on } = await admin.from("integrations").select("enabled").eq("provider", "email").maybeSingle();
        mail = on?.enabled ? " Client email queued, Kenny copied." : " Client email saved in the outbox until client email is switched on.";
      } else mail = " No client contact gets updates, so no email was queued.";
    }
    return `Moved to ${STAGES[p.from]}.${mail}`;
  }
  throw new Error("Unknown action.");
}

// ---------------------------------------------------------------- Telegram
async function tg(method: string, body: unknown) {
  const { bot_token } = await cfg("telegram");
  if (!bot_token) throw new Error("Telegram isn't set up.");
  const r = await fetch(`https://api.telegram.org/bot${bot_token}/${method}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  return await r.json();
}
async function webhookSecret() {
  const { bot_token } = await cfg("telegram");
  if (!bot_token) return crypto.randomUUID(); // not set up: nothing can match
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`kn-agent:${bot_token}`));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, "0")).join("").slice(0, 48);
}
function plain(md: string) {
  return md
    .split("\n")
    .filter((l) => !/^\s*\|?\s*:?-{2,}/.test(l))
    .map((l) => (/^\s*\|.*\|\s*$/.test(l) ? "• " + l.trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim()).filter(Boolean).join(" · ") : l))
    .join("\n")
    .replace(/\*\*(.+?)\*\*/g, "$1").replace(/`([^`]+)`/g, "$1").replace(/^#+\s*/gm, "");
}
async function telegramDeliver(me: Member, text: string, ctx: RunCtx) {
  const { data: link } = await admin.from("agent_telegram_links").select("chat_id").eq("member_id", me.id).maybeSingle();
  if (!link) return;
  if (ctx.memory.length) text += `\n\nMemory updated: ${ctx.memory.join("; ")}`;
  await tg("sendMessage", { chat_id: link.chat_id, text: short(plain(text), 4000), disable_web_page_preview: true });
  for (const id of ctx.actions) await sendActionCard(link.chat_id, id);
}
async function sendActionCard(chatId: number, actionId: string) {
  const { data: a } = await admin.from("agent_actions").select("id,title,details,preview").eq("id", actionId).single();
  if (!a) return;
  const text = `Needs your OK: ${a.title}\n\n${(a.details ?? []).map((d: string) => "• " + d).join("\n")}${a.preview ? `\n\n"${short(a.preview, 1200)}"` : ""}`;
  const r = await tg("sendMessage", { chat_id: chatId, text, reply_markup: { inline_keyboard: [[{ text: "Approve", callback_data: `ok:${a.id}` }, { text: "Don't send", callback_data: `no:${a.id}` }]] } });
  if (r?.result?.message_id) await admin.from("agent_actions").update({ telegram_message_id: r.result.message_id }).eq("id", a.id);
}

async function telegramUpdate(u: any) {
  if (u.callback_query) {
    const q = u.callback_query;
    const [verb, id] = String(q.data ?? "").split(":");
    const { data: link } = await admin.from("agent_telegram_links").select("member_id,chat_id").eq("telegram_user_id", q.from.id).maybeSingle();
    const me = link ? await memberById(link.member_id) : null;
    if (!me) { await tg("answerCallbackQuery", { callback_query_id: q.id, text: "This Telegram isn't linked to the workspace." }); return; }
    await tg("answerCallbackQuery", { callback_query_id: q.id, text: verb === "ok" ? "Working on it…" : "OK, not sending." });
    let r: any;
    try { r = await decide(me, id, verb === "ok"); } catch (e) { r = { status: "failed", result: (e as Error).message }; }
    const label = r.status === "done" ? "Approved and done" : r.status === "declined" ? "Not sent" : r.status === "expired" ? "Expired" : r.status === "running" ? "Already running" : "Didn't go through";
    if (q.message) await tg("editMessageText", { chat_id: q.message.chat.id, message_id: q.message.message_id, text: `${q.message.text}\n\n${label}. ${r.result ?? ""}`.trim() });
    return;
  }
  const m = u.message;
  if (!m?.text || m.chat?.type !== "private") return;
  const text = String(m.text).trim();
  const { data: link } = await admin.from("agent_telegram_links").select("member_id,chat_id,current_thread_id").eq("telegram_user_id", m.from.id).maybeSingle();
  const code = text.match(/^\/(?:start|link)\s+([A-Z0-9-]{6,})/i)?.[1];
  if (code) {
    const { data: c } = await admin.from("agent_link_codes").select("member_id,expires_at").eq("code", code.toUpperCase()).maybeSingle();
    if (!c || new Date(c.expires_at) < new Date()) { await tg("sendMessage", { chat_id: m.chat.id, text: "That code has expired. Get a new one in the workspace: Agent > Connections > Link my Telegram." }); return; }
    await admin.from("agent_link_codes").delete().eq("code", code.toUpperCase());
    await admin.from("agent_telegram_links").delete().eq("telegram_user_id", m.from.id);
    await admin.from("agent_telegram_links").upsert({ member_id: c.member_id, telegram_user_id: m.from.id, chat_id: m.chat.id, username: m.from.username ?? null, linked_at: new Date().toISOString() });
    const who = await memberById(c.member_id);
    await tg("sendMessage", { chat_id: m.chat.id, text: `Linked. Hi ${who ? first(who.full_name) : "there"}, I'm KN Agent. Ask me anything about your projects. I share one memory with the dashboard, and I'll always ask before sending or booking anything.\n\nSend /new to start a fresh chat.` });
    return;
  }
  if (!link) { await tg("sendMessage", { chat_id: m.chat.id, text: "Hi, I'm KN Agent. This Telegram isn't linked yet. In the workspace, open Agent > Connections and tap Link my Telegram." }); return; }
  const me = await memberById(link.member_id);
  if (!me) { await tg("sendMessage", { chat_id: m.chat.id, text: "Your workspace account is not active." }); return; }
  if (/^\/new\b/i.test(text) || /^\/start$/i.test(text)) {
    await admin.from("agent_telegram_links").update({ current_thread_id: null }).eq("member_id", me.id);
    await tg("sendMessage", { chat_id: m.chat.id, text: "New chat started. What do you need?" });
    return;
  }
  await tg("sendChatAction", { chat_id: m.chat.id, action: "typing" });
  let threadId = link.current_thread_id as string | null;
  if (threadId) {
    const { data: t } = await admin.from("agent_threads").select("status,updated_at").eq("id", threadId).maybeSingle();
    if (!t || Date.now() - new Date(t.updated_at).getTime() > 1000 * 60 * 60 * 12) threadId = null;
    else if (t.status === "thinking") { await tg("sendMessage", { chat_id: m.chat.id, text: "Still working on your last message. One moment." }); return; }
  }
  const id = await startTurn(me, text, { threadId, source: "telegram" });
  if (id !== threadId) await admin.from("agent_telegram_links").update({ current_thread_id: id }).eq("member_id", me.id);
}

// ---------------------------------------------------------------- owner setup and tests
async function testProvider(provider: string) {
  if (provider === "openai") {
    const c = await cfg("openai");
    if (!c.access_token) return { ok: false, note: "Press Connect with ChatGPT first." };
    try {
      await openai({ input: [{ role: "user", content: "Reply with OK" }], tools: undefined });
      const note = `Connected to ChatGPT${c.account_email ? " as " + c.account_email : ""}. The agent thinks with ${c.model || DEFAULT_MODEL}.`;
      await setStatus("openai", "connected", note);
      return { ok: true, note };
    } catch (e) {
      const note = (e as Error).message;
      await setStatus("openai", "error", note);
      return { ok: false, note };
    }
  }
  if (provider === "telegram") {
    const c = await cfg("telegram");
    if (!c.bot_token) return { ok: false, note: "Add the bot token first." };
    const me = await tg("getMe", {});
    if (!me?.ok) { await setStatus("telegram", "error", "Telegram refused the bot token."); return { ok: false, note: "Telegram refused the bot token." }; }
    const hook = await tg("setWebhook", { url: `${URL_}/functions/v1/agent/telegram`, secret_token: await webhookSecret(), allowed_updates: ["message", "callback_query"], drop_pending_updates: true });
    const ok = !!hook?.ok;
    const note = ok ? `Connected as @${me.result.username}. Messages now reach the agent.` : `Couldn't set the webhook: ${hook?.description ?? "unknown error"}`;
    await tg("setMyCommands", { commands: [{ command: "new", description: "Start a fresh chat" }] });
    await setStatus("telegram", ok ? "connected" : "error", note);
    return { ok, note, bot: me.result.username };
  }
  if (provider === "composio") {
    try {
      const res = await composio(`/connected_accounts?user_ids=${encodeURIComponent(await composioUser())}&limit=50`);
      const n = (res.items ?? []).filter((x: any) => x.status === "ACTIVE").length;
      const note = `Connected. ${n} app${n === 1 ? "" : "s"} linked so far.`;
      await setStatus("composio", "connected", note);
      return { ok: true, note };
    } catch (e) {
      const note = (e as Error).message;
      await setStatus("composio", "error", note);
      return { ok: false, note };
    }
  }
  return { ok: false, note: "Unknown integration." };
}

const SUGGESTED = [
  ["gmail", "Gmail", "Read and draft email"], ["googlecalendar", "Google Calendar", "Check availability, add events"], ["slack", "Slack", "Post updates to channels"],
  ["notion", "Notion", "Read and write pages"], ["hubspot", "HubSpot", "Look up and update contacts"], ["googledrive", "Google Drive", "Find and read files"],
  ["googlesheets", "Google Sheets", "Read and update sheets"], ["whatsapp", "WhatsApp", "Message clients"], ["linear", "Linear", "Track issues"],
];
async function listApps() {
  const { data: rows } = await admin.from("agent_apps").select("toolkit,name,enabled");
  let connected: any[] = [];
  let error: string | null = null;
  try {
    const res = await composio(`/connected_accounts?user_ids=${encodeURIComponent(await composioUser())}&limit=100`);
    connected = (res.items ?? []).filter((x: any) => x.status === "ACTIVE");
  } catch (e) { error = (e as Error).message; }
  const bySlug = new Map<string, any>();
  for (const [slug, name, does] of SUGGESTED) bySlug.set(slug, { toolkit: slug, name, does, connected: false, enabled: false });
  for (const c of connected) {
    const slug = c.toolkit?.slug ?? c.toolkit_slug ?? c.appName;
    if (!slug) continue;
    const prev = bySlug.get(slug) ?? { toolkit: slug, name: c.toolkit?.name ?? slug, does: "" };
    bySlug.set(slug, { ...prev, connected: true, logo: c.toolkit?.logo ?? prev.logo });
  }
  for (const r of rows ?? []) { const prev = bySlug.get(r.toolkit); if (prev) prev.enabled = prev.connected && r.enabled; }
  // A newly connected app starts switched on.
  for (const a of bySlug.values()) if (a.connected && !(rows ?? []).find((r) => r.toolkit === a.toolkit)) { await admin.from("agent_apps").upsert({ toolkit: a.toolkit, name: a.name, enabled: true }); a.enabled = true; }
  return { apps: [...bySlug.values()].sort((a, b) => Number(b.connected) - Number(a.connected)), error };
}
async function connectApp(toolkit: string) {
  const slug = toolkit.toLowerCase().replace(/[^a-z0-9_]/g, "");
  let authId: string | null = null;
  const list = await composio(`/auth_configs?toolkit_slug=${slug}&limit=20`);
  authId = (list.items ?? []).find((a: any) => (a.toolkit?.slug ?? a.toolkit_slug) === slug && (a.status ?? "ENABLED") !== "DISABLED")?.id ?? null;
  if (!authId) {
    const made = await composio(`/auth_configs`, { method: "POST", body: JSON.stringify({ toolkit: { slug }, auth_config: { type: "use_composio_managed_auth" } }) });
    authId = made?.auth_config?.id ?? made?.id;
  }
  if (!authId) throw new Error("Composio couldn't set up this app.");
  const link = await composio(`/connected_accounts/link`, { method: "POST", body: JSON.stringify({ auth_config_id: authId, user_id: await composioUser(), callback_url: `${SITE}/agent/connections?connected=${slug}` }) });
  const name = SUGGESTED.find((s) => s[0] === slug)?.[1] ?? slug;
  await admin.from("agent_apps").upsert({ toolkit: slug, name, enabled: true });
  return { url: link.redirect_url };
}

// ---------------------------------------------------------------- entry
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const path = new URL(req.url).pathname;

  if (path.endsWith("/telegram")) {
    if (req.headers.get("x-telegram-bot-api-secret-token") !== (await webhookSecret())) return new Response("forbidden", { status: 403 });
    const update = await req.json().catch(() => null);
    if (update) bg(telegramUpdate(update).catch((e) => console.error("telegram", e)));
    return new Response("ok");
  }

  const me = await memberFromRequest(req);
  if (!me) return json({ error: "Please sign in again." }, 401);
  const body = await req.json().catch(() => ({}));
  try {
    switch (body.op) {
      case "chat": {
        const text = String(body.text ?? "").trim();
        if (!text) return json({ error: "Type a message first." }, 400);
        const threadId = await startTurn(me, short(text, 6000), { threadId: body.thread_id ?? null, projectId: body.project_id ?? null, source: "dashboard" });
        return json({ thread_id: threadId });
      }
      case "decide": return json(await decide(me, String(body.action_id), !!body.approve));
      case "retry": {
        const { data: t } = await admin.from("agent_threads").select("member_id").eq("id", body.thread_id).maybeSingle();
        if (!t || t.member_id !== me.id) return json({ error: "Chat not found." }, 404);
        await admin.from("agent_threads").update({ status: "thinking", status_note: null }).eq("id", body.thread_id);
        bg(runAgent(body.thread_id, me, "dashboard"));
        return json({ ok: true });
      }
      case "link_code": {
        const code = "KN-" + [...crypto.getRandomValues(new Uint8Array(6))].map((b) => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[b % 32]).join("");
        await admin.from("agent_link_codes").delete().eq("member_id", me.id);
        await admin.from("agent_link_codes").insert({ code, member_id: me.id });
        let bot: string | null = null;
        try { const r = await tg("getMe", {}); bot = r?.result?.username ?? null; } catch { /* not set up */ }
        return json({ code, bot, url: bot ? `https://t.me/${bot}?start=${code}` : null });
      }
      case "apps": return json(await listApps());
      case "connect_app":
        if (me.role !== "owner") return json({ error: "Only Kenny can connect apps." }, 403);
        return json(await connectApp(String(body.toolkit ?? "")));
      case "test":
        if (me.role !== "owner") return json({ error: "Only Kenny can test integrations." }, 403);
        return json(await testProvider(String(body.provider)));
      case "bot": {
        try { const r = await tg("getMe", {}); return json({ bot: r?.result?.username ?? null }); } catch { return json({ bot: null }); }
      }
    }
    return json({ error: "Unknown request." }, 400);
  } catch (e) {
    return json({ error: (e as Error).message }, 400);
  }
});
