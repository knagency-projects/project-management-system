// Lists the chat models the saved OpenAI key can use, for the model dropdown on the Integrations page. Owner only.
import { createClient } from "npm:@supabase/supabase-js@2";

const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, content-type, apikey, x-client-info", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, "Content-Type": "application/json" } });
// Not chat models: images, audio, voice, embeddings, special-access and fine-tune leftovers.
const SKIP = /(image|audio|realtime|transcribe|tts|search|embedding|moderation|whisper|dall-e|davinci|babbage|instruct|healthcare|cyber|live|ft:|vision-preview|computer-use)/i;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  const { data: u } = await admin.auth.getUser(token);
  if (!u?.user) return json({ error: "Please sign in again." }, 401);
  const { data: me } = await admin.from("members").select("role").eq("user_id", u.user.id).eq("status", "active").maybeSingle();
  if (me?.role !== "owner") return json({ error: "Only Kenny can see this." }, 403);
  const { data: c } = await admin.rpc("integration_config", { p_provider: "openai" });
  const key = (c as Record<string, string> | null)?.api_key;
  if (!key) return json({ models: [], note: "Save the API key to load every model your account can use." });
  const r = await fetch("https://api.openai.com/v1/models", { headers: { Authorization: `Bearer ${key}` } });
  if (!r.ok) return json({ models: [], note: r.status === 401 ? "OpenAI refused the saved key, so the full list couldn't load." : `OpenAI answered ${r.status}, so the full list couldn't load.` });
  const body = await r.json();
  const models = (body.data ?? [])
    .filter((m: { id: string }) => /^(gpt-|o\d|chat-latest)/.test(m.id) && !SKIP.test(m.id))
    .map((m: { id: string; created: number }) => ({ id: m.id, created: m.created }))
    .sort((a: { created: number }, b: { created: number }) => b.created - a.created);
  return json({ models });
});
