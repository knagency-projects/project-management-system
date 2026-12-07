// Sends client milestone emails from the outbox through Amazon SES (SMTP over TLS, port 465).
// Called every minute by the database scheduler (with a private token), or by the owner to send a test.
// Kenny is BCC'd on every client email. Nothing is sent while client email is switched Off.
import { createClient } from "npm:@supabase/supabase-js@2";
import nodemailer from "npm:nodemailer@6.9.16";

const URL = Deno.env.get("SUPABASE_URL")!;
const admin = createClient(URL, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const reply = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

const STAGES = ["Onboarding", "Context discovery", "Deploy on client server", "Building and configuration", "Testing and refinement", "First demo", "Feedback and revisions", "Final demo", "Payment clearance", "Training and handover", "Completed"];
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export function renderEmail(opts: { project: string; client?: string; stage?: number | null; body: string }) {
  const paras = opts.body.trim().split(/\n{2,}/).map((p) => `<p style="margin:0 0 16px;font-size:16px;line-height:1.65;color:#2B3A31;">${esc(p).replace(/\n/g, "<br>")}</p>`).join("");
  const stage = opts.stage && opts.stage >= 1 && opts.stage <= 11 ? opts.stage : null;
  const bar = stage ? `
<tr><td style="padding:24px 40px 0;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F2F6F3;border-radius:18px;"><tr><td style="padding:18px 20px;">
<div style="font-size:12px;font-weight:700;letter-spacing:.5px;color:#17603F;text-transform:uppercase;">Stage ${stage} of 11</div>
<div style="font-size:18px;font-weight:800;color:#13241A;margin:4px 0 12px;">${esc(STAGES[stage - 1])}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>${Array.from({ length: 11 }, (_, i) => `<td style="padding:0 2px;"><div style="height:6px;border-radius:6px;background:${i < stage - 1 ? "#17603F" : i === stage - 1 ? "#7FD3A0" : "#DDE5DF"};font-size:0;line-height:0;">&nbsp;</div></td>`).join("")}</tr></table>
</td></tr></table>
</td></tr>` : "";
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>${esc(opts.project)}</title></head>
<body style="margin:0;padding:0;background:#E7E9E6;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#E7E9E6;"><tr><td align="center" style="padding:40px 16px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#FFFFFF;border-radius:28px;font-family:Urbanist,'Segoe UI',Helvetica,Arial,sans-serif;color:#13241A;">
<tr><td style="padding:36px 40px 0;"><table role="presentation" cellpadding="0" cellspacing="0"><tr>
<td style="vertical-align:middle;"><img src="https://kn-agency-workspace.vercel.app/email-logo.png" width="32" height="32" alt="" style="display:block;border:0;"></td>
<td style="vertical-align:middle;padding-left:10px;font-size:17px;font-weight:700;">KN Agency</td></tr></table></td></tr>
<tr><td style="padding:28px 40px 0;"><div style="font-size:13px;font-weight:600;color:#6B7A70;">${opts.client ? esc(opts.client) + " · " : ""}Project update</div>
<h1 style="margin:6px 0 0;font-size:28px;line-height:1.2;font-weight:800;letter-spacing:-.4px;">${esc(opts.project)}</h1></td></tr>
${bar}
<tr><td style="padding:24px 40px 8px;">${paras}</td></tr>
<tr><td style="padding:0 40px;"><div style="height:1px;background:#E5E7EB;line-height:1px;font-size:1px;">&nbsp;</div></td></tr>
<tr><td style="padding:18px 40px 36px;font-size:13px;line-height:1.6;color:#6B7280;">Questions? Just reply to this email and it will reach us.</td></tr>
</table>
<p style="margin:20px 0 0;font-family:Helvetica,Arial,sans-serif;font-size:12px;color:#6B7A70;">KN Agency</p>
</td></tr></table></body></html>`;
}

async function transport() {
  const { data: c } = await admin.rpc("integration_config", { p_provider: "email" });
  const cfg = (c ?? {}) as Record<string, string>;
  if (!cfg.smtp_user || !cfg.smtp_pass || !cfg.from_email) throw new Error("Email isn't set up yet: add the SMTP username, password and From address.");
  const port = Number(cfg.smtp_port || 465);
  const t = nodemailer.createTransport({ host: cfg.smtp_host || "email-smtp.us-east-1.amazonaws.com", port, secure: port === 465, auth: { user: cfg.smtp_user, pass: cfg.smtp_pass } });
  return { t, cfg };
}

async function ownerEmail() {
  const { data } = await admin.from("members").select("email").eq("role", "owner").single();
  return data?.email as string | undefined;
}

async function sendOutbox() {
  const { data: enabled } = await admin.from("integrations").select("enabled").eq("provider", "email").single();
  if (!enabled?.enabled) return { sent: 0, note: "Client email is switched off." };
  const { t, cfg } = await transport();
  const bcc = await ownerEmail();
  // Claim queued emails so a second run can't send the same one twice.
  const { data: batch } = await admin.from("notifications").update({ status: "sending" }).eq("status", "queued").lt("attempts", 5).select("id,project_id,recipients,subject,body,stage,attempts");
  let sent = 0;
  for (const n of batch ?? []) {
    const to = ((n.recipients ?? []) as { full_name?: string; email?: string }[]).filter((r) => r.email).map((r) => (r.full_name ? `"${r.full_name.replace(/"/g, "")}" <${r.email}>` : r.email!));
    if (!to.length) { await admin.from("notifications").update({ status: "failed", last_error: "No recipient email address." }).eq("id", n.id); continue; }
    const { data: p } = await admin.from("projects").select("name,client:clients(name)").eq("id", n.project_id).single();
    try {
      const info = await t.sendMail({
        from: `"${(cfg.from_name || "KN Agency").replace(/"/g, "")}" <${cfg.from_email}>`,
        to, bcc, replyTo: cfg.reply_to || bcc, subject: n.subject,
        text: `${n.body}\n\nQuestions? Just reply to this email.\n\nKN Agency`,
        html: renderEmail({ project: p?.name ?? "Your project", client: (p?.client as { name?: string } | null)?.name, stage: n.stage, body: n.body }),
      });
      await admin.from("notifications").update({ status: "submitted", provider_ref: info.messageId ?? null, sent_at: new Date().toISOString(), last_error: null, attempts: n.attempts + 1 }).eq("id", n.id);
      await admin.from("activity").insert({ project_id: n.project_id, summary: `Client update email sent: "${n.subject}"` });
      sent++;
    } catch (e) {
      const attempts = n.attempts + 1;
      await admin.from("notifications").update({ status: attempts >= 5 ? "failed" : "queued", attempts, last_error: String((e as Error).message ?? e).slice(0, 300) }).eq("id", n.id);
    }
  }
  return { sent };
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return reply(405, { error: "Use POST" });
  let body: Record<string, unknown> = {};
  try { body = await req.json(); } catch { /* empty */ }

  // Scheduler
  const token = req.headers.get("x-cron-token");
  if (token) {
    const { data: ok } = await admin.rpc("check_cron_token", { p_token: token });
    if (ok !== true) return reply(401, { error: "Bad token" });
    try { return reply(200, await sendOutbox()); } catch (e) { return reply(200, { sent: 0, error: (e as Error).message }); }
  }

  // Owner actions: send a test to themselves, or send the outbox now
  const asCaller = createClient(URL, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } } });
  const { data: owner } = await asCaller.rpc("is_owner");
  if (owner !== true) return reply(403, { error: "Only the owner can do this." });

  if (body.mode === "test") {
    try {
      const { t, cfg } = await transport();
      const to = await ownerEmail();
      await t.sendMail({
        from: `"${(cfg.from_name || "KN Agency").replace(/"/g, "")}" <${cfg.from_email}>`, to, replyTo: cfg.reply_to || to,
        subject: "Test: what clients will see",
        text: "This is a test of the KN Agency client update email.",
        html: renderEmail({ project: "Sales Follow-up Agent", client: "Sample Client Ltd", stage: 6, body: "Hi Ada,\n\nQuick update on your Sales Follow-up Agent: we've finished testing and moved on to your first demo.\n\nNo action needed from you right now. We'll send the demo invite shortly.\n\nKenny" }),
      });
      await admin.rpc("set_integration_status", { p_provider: "email", p_status: "connected", p_note: `Connected. Test email sent to ${to}.` });
      return reply(200, { ok: true, note: `Test email sent to ${to}. Check your inbox (and spam, the first time).` });
    } catch (e) {
      const msg = String((e as Error).message ?? e);
      const note = /auth|535|credentials/i.test(msg) ? "SES rejected the SMTP username or password. Copy them again from Amazon SES > SMTP settings." : /not verified|554|MessageRejected/i.test(msg) ? "SES won't send from that address yet. Make sure the From address's domain is verified in SES." : `The email didn't send: ${msg.slice(0, 160)}`;
      await admin.rpc("set_integration_status", { p_provider: "email", p_status: "error", p_note: note });
      return reply(200, { ok: false, note });
    }
  }
  try { return reply(200, await sendOutbox()); } catch (e) { return reply(200, { sent: 0, error: (e as Error).message }); }
});
