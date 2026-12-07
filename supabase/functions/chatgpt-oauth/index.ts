// Sign in with ChatGPT (official OpenAI OAuth). Lets KN Agent think on Kenny's ChatGPT plan instead of an API key.
// POST {op:"start"} and {op:"disconnect"} need the owner's session. GET /callback is where OpenAI sends the browser back.
import { createClient } from "npm:@supabase/supabase-js@2";
import { createRemoteJWKSet, jwtVerify } from "npm:jose@5";

const URL_ = Deno.env.get("SUPABASE_URL")!;
const admin = createClient(URL_, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const SITE = "https://kn-agency-workspace.vercel.app";
const ISSUER = "https://auth.openai.com";
const AUTHORIZE = `${ISSUER}/api/accounts/authorize`;
const TOKEN = `${ISSUER}/api/accounts/oauth/token`;
const JWKS = createRemoteJWKSet(new URL(`${ISSUER}/.well-known/jwks.json`));
const SCOPE = "openid profile email offline_access resource.invoke chatgpt.tokens.use.direct";
const RESOURCE = "https://api.openai.com/v1";
const REDIRECT = `${URL_}/functions/v1/chatgpt-oauth/callback`;
const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, content-type, apikey, x-client-info", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, "Content-Type": "application/json" } });
const back = (q: string) => Response.redirect(`${SITE}/integrations?${q}#openai`, 302);
const b64url = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const random = (n = 32) => b64url(crypto.getRandomValues(new Uint8Array(n)));

async function cfg(): Promise<Record<string, string>> {
  const { data } = await admin.rpc("integration_config", { p_provider: "openai" });
  return (data ?? {}) as Record<string, string>;
}
const save = (field: string, value: string | null, secret: boolean) =>
  admin.rpc("service_save_integration_field", { p_provider: "openai", p_field: field, p_value: value ?? "", p_secret: secret });
const status = (s: string, note: string) => admin.rpc("set_integration_status", { p_provider: "openai", p_status: s, p_note: note });

async function owner(req: Request) {
  const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!token) return null;
  const { data } = await admin.auth.getUser(token);
  if (!data?.user) return null;
  const { data: m } = await admin.from("members").select("id,role").eq("user_id", data.user.id).eq("status", "active").maybeSingle();
  return m?.role === "owner" ? m : null;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const url = new URL(req.url);

  // ---- OpenAI sends the browser back here
  if (req.method === "GET" && url.pathname.endsWith("/callback")) {
    const state = url.searchParams.get("state") ?? "";
    const { data: st } = await admin.from("oauth_states").select("*").eq("state", state).eq("provider", "openai").maybeSingle();
    if (st) await admin.from("oauth_states").delete().eq("state", state);
    if (!st || Date.now() - new Date(st.created_at).getTime() > 15 * 60 * 1000) return back("chatgpt=error&reason=expired");
    if (url.searchParams.get("error")) return back(`chatgpt=error&reason=${encodeURIComponent(url.searchParams.get("error") ?? "declined")}`);
    const code = url.searchParams.get("code");
    if (!code) return back("chatgpt=error&reason=no_code");
    const c = await cfg();
    const headers: Record<string, string> = { "Content-Type": "application/x-www-form-urlencoded" };
    if (c.client_secret) headers.Authorization = "Basic " + btoa(`${encodeURIComponent(c.client_id)}:${encodeURIComponent(c.client_secret)}`);
    const r = await fetch(TOKEN, {
      method: "POST", headers,
      body: new URLSearchParams({ grant_type: "authorization_code", code, redirect_uri: REDIRECT, client_id: c.client_id, code_verifier: st.verifier, resource: RESOURCE }),
    });
    if (!r.ok) { console.error("token exchange", r.status, await r.text()); return back("chatgpt=error&reason=exchange"); }
    const t = await r.json();
    let email = "", name = "";
    try {
      const { payload } = await jwtVerify(t.id_token, JWKS, { issuer: ISSUER, audience: c.client_id });
      if (payload.nonce !== st.nonce) return back("chatgpt=error&reason=nonce");
      email = String(payload.email ?? ""); name = String(payload.name ?? "");
    } catch (e) { console.error("id token", e); return back("chatgpt=error&reason=id_token"); }
    const scopes = String(t.scope ?? "");
    if (scopes && !scopes.includes("chatgpt.tokens.use.direct")) return back("chatgpt=error&reason=plan");
    await save("access_token", t.access_token, true);
    if (t.refresh_token) await save("refresh_token", t.refresh_token, true);
    await save("expires_at", new Date(Date.now() + (Number(t.expires_in) || 3600) * 1000).toISOString(), false);
    await save("account_email", email, false);
    await save("account_name", name, false);
    await status("connected", `Connected to ChatGPT as ${email || name || "your account"}. Press Test connection to check.`);
    return back("chatgpt=connected");
  }

  const me = await owner(req);
  if (!me) return json({ error: "Only Kenny can connect ChatGPT." }, 403);
  const body = await req.json().catch(() => ({}));

  if (body.op === "start") {
    const c = await cfg();
    if (!c.client_id) return json({ error: "Save the client ID from OpenAI first." }, 400);
    await admin.from("oauth_states").delete().lt("created_at", new Date(Date.now() - 15 * 60 * 1000).toISOString());
    const state = random(), verifier = random(48), nonce = random(16);
    const challenge = b64url(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier))));
    await admin.from("oauth_states").insert({ state, provider: "openai", verifier, nonce, member_id: me.id });
    const q = new URLSearchParams({ client_id: c.client_id, redirect_uri: REDIRECT, response_type: "code", scope: SCOPE, resource: RESOURCE, state, nonce, code_challenge: challenge, code_challenge_method: "S256" });
    return json({ url: `${AUTHORIZE}?${q}` });
  }

  if (body.op === "disconnect") {
    for (const f of ["access_token", "refresh_token"]) await save(f, null, true);
    for (const f of ["expires_at", "account_email", "account_name"]) await save(f, null, false);
    await status("needs_setup", "Disconnected from ChatGPT.");
    return json({ ok: true });
  }

  return json({ error: "Unknown request." }, 400);
});
