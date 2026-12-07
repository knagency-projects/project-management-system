/** Which settings each integration needs. Secrets are stored encrypted and never shown again. */
export type FieldDef = { key: string; label: string; secret: boolean; placeholder?: string; hint?: string; optional?: boolean };
export type IntegrationDef = { provider: "zoom" | "fathom"; name: string; does: string; fields: FieldDef[]; steps: string[]; docs: string; webhookUrl?: string; webhookSteps?: string[] };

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

export const LATER_INTEGRATIONS = [
  { name: "Client email", note: "Milestone emails to clients" },
  { name: "DeepSeek", note: "AI-written project briefs" },
  { name: "Telegram", note: "Alerts on your phone" },
];
