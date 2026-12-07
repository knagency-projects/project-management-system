// Lists the models Kenny's ChatGPT plan can use, for the model dropdown on the Integrations page. Owner only.
import { createClient } from "npm:@supabase/supabase-js@2";

const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, content-type, apikey, x-client-info", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  const { data: u } = await admin.auth.getUser(token);
  if (!u?.user) return json({ error: "Please sign in again." }, 401);
  const { data: me } = await admin.from("members").select("role").eq("user_id", u.user.id).eq("status", "active").maybeSingle();
  if (me?.role !== "owner") return json({ error: "Only Kenny can see this." }, 403);
  const { data: c } = await admin.rpc("integration_config", { p_provider: "openai" });
  const access = (c as Record<string, string> | null)?.access_token;
  if (!access) return json({ models: [], note: "Connect with ChatGPT to see every model your plan can use." });
  const r = await fetch("https://api.openai.com/v1/models", { headers: { Authorization: `Bearer ${access}` } });
  if (!r.ok) return json({ models: [], note: r.status === 401 ? "The ChatGPT sign-in needs renewing, so the full list couldn't load. Press Test connection." : `OpenAI answered ${r.status}, so the full list couldn't load.` });
  const body = await r.json();
  // Plan usage: keep entries marked visible, use slug as the model and display_name as the label.
  const models = (body.data ?? body.models ?? [])
    .filter((m: Record<string, unknown>) => (m.visibility ?? "list") === "list")
    .map((m: Record<string, unknown>) => ({ id: String(m.slug ?? m.id), label: m.display_name ? String(m.display_name) : null, created: Number(m.created ?? 0) }))
    .filter((m: { id: string }) => m.id && m.id !== "undefined");
  return json({ models });
});
