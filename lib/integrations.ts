/** Which settings each integration needs. Secrets are stored encrypted and never shown again. */
export type FieldDef = { key: string; label: string; secret: boolean; placeholder?: string; hint?: string; optional?: boolean };
export type IntegrationDef = { provider: "zoom" | "fathom" | "email"; name: string; does: string; fields: FieldDef[]; steps: string[]; docs: string; webhookUrl?: string; webhookSteps?: string[] };

export const LIVE_INTEGRATIONS: IntegrationDef[] = [
  {
    provider: "zoom",
    name: "Zoom",
    does: "Creates the meeting link automatically when someone books a call, and tells us when the call ends.",
    fields: [
      { key: "account_id", label: "Account ID", secret: false, placeholder: "e.g. Ab12Cd34Ef56" },
      { key: "client_id", label: "Client ID", secret: false, placeholder: "e.g. xYz123AbC456" },
      { key: "client_secret", label: "Client secret", secret: true, hint: "Stored encrypted. You won't be able to view it again." },
    ],
    steps: [
      "Go to marketplace.zoom.us, sign in with Kenny's Zoom account, then Develop > Build App.",
      "Choose Server-to-Server OAuth App and name it \"KN Agency Workspace\".",
      "Copy the Account ID, Client ID and Client secret into the fields here.",
      "Under Scopes, add meeting:write:meeting:admin and meeting:read:meeting:admin.",
      "Click Activate your app, then come back and press Test connection.",
    ],
    docs: "https://developers.zoom.us/docs/internal-apps/s2s-oauth/",
  },
  {
    provider: "fathom",
    name: "Fathom",
    does: "Brings in call recordings, summaries and transcripts so project briefs write themselves.",
    fields: [
      { key: "api_key", label: "API key", secret: true, hint: "Stored encrypted. You won't be able to view it again." },
      { key: "webhook_secret", label: "Webhook secret", secret: true, optional: true, placeholder: "whsec_…", hint: "Starts with whsec_. Lets recordings come in automatically." },
    ],
    steps: [
      "Open Fathom and go to Settings > API Access.",
      "Click Generate API key and copy it.",
      "Paste it here, save, and press Test connection.",
    ],
    webhookUrl: "https://anepzldzhsaykolcukbn.supabase.co/functions/v1/fathom-webhook",
    webhookSteps: [
      "In Fathom, go to Settings > API Access > Manage, then Add Webhook.",
      "Paste the webhook address below as the Destination URL.",
      "Choose which recordings to send (your own and those shared with you), and tick Summary, Transcript and Action items.",
      "Save it. Fathom shows a webhook secret starting with whsec_. Copy it.",
      "Paste it in the Webhook secret field here and press Save securely.",
    ],
    docs: "https://developers.fathom.ai/webhooks",
  },
];

export const EMAIL_INTEGRATION: IntegrationDef = {
  provider: "email",
  name: "Client email",
  does: "Sends milestone updates to clients when a project moves stage, in the KN Agency design. Kenny is copied (BCC) on every email.",
  fields: [
    { key: "from_email", label: "From address", secret: false, placeholder: "vov@kennynwokoye.com" },
    { key: "from_name", label: "From name", secret: false, placeholder: "KN Agency" },
    { key: "reply_to", label: "Replies go to", secret: false, optional: true, placeholder: "kennethnwokoye@gmail.com" },
    { key: "smtp_host", label: "SMTP host", secret: false, optional: true, placeholder: "email-smtp.us-east-1.amazonaws.com" },
    { key: "smtp_port", label: "SMTP port", secret: false, optional: true, placeholder: "465" },
    { key: "smtp_user", label: "SMTP username", secret: true, hint: "Stored encrypted. From Amazon SES > SMTP settings." },
    { key: "smtp_pass", label: "SMTP password", secret: true, hint: "Stored encrypted. You won't be able to view it again." },
  ],
  steps: [
    "Use the same Amazon SES SMTP username and password you put into Supabase for sign-in emails.",
    "Leave SMTP host and port blank to use US East (N. Virginia) on port 465, or fill them in if your SES is elsewhere.",
    "Set the From address to an address on your verified domain (vov@kennynwokoye.com).",
    "Save, then press Send me a test email to see exactly what clients will receive.",
    "When you're happy, switch on Send emails to clients.",
  ],
  docs: "https://docs.aws.amazon.com/ses/latest/dg/smtp-credentials.html",
};

export const LATER_INTEGRATIONS = [
  { name: "DeepSeek", note: "AI-written project briefs" },
  { name: "Telegram", note: "Alerts on your phone" },
];
