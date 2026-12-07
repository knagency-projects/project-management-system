export const STAGES = [
  "Onboarding",
  "Context discovery",
  "Deploy on client server",
  "Building and configuration",
  "Testing and refinement",
  "First demo",
  "Feedback and revisions",
  "Final demo",
  "Payment clearance",
  "Training and handover",
  "Completed",
] as const;

export const SHORT_STAGES = ["Onboarding", "Discovery", "Deploy", "Building", "Testing", "First demo", "Revisions", "Final demo", "Payment", "Handover", "Completed"];

export const BOARD_GROUPS = [
  { name: "Discovery", stages: [1, 2] },
  { name: "Deploy and build", stages: [3, 4] },
  { name: "Testing", stages: [5] },
  { name: "Demos and revisions", stages: [6, 7, 8] },
  { name: "Payment and handover", stages: [9, 10] },
  { name: "Completed", stages: [11] },
];

/** One meaning per colour: red late/blocked, amber needs attention, blue waiting on someone, green on track, gray info. */
export type Tone = "red" | "amber" | "blue" | "green" | "gray";
export const TONES: Record<Tone, { bg: string; fg: string }> = {
  red: { bg: "#FDECEC", fg: "#B42318" },
  amber: { bg: "#FFF4E0", fg: "#9A4A00" },
  blue: { bg: "#E8F0FE", fg: "#1D4ED8" },
  green: { bg: "#E3F4EA", fg: "#17603F" },
  gray: { bg: "#F1F2F4", fg: "#374151" },
};

export const HEALTH: Record<string, { label: string; tone: Tone }> = {
  on_track: { label: "On track", tone: "green" },
  at_risk: { label: "At risk", tone: "amber" },
  blocked: { label: "Blocked", tone: "red" },
};

export const GLOSSARY: { term: string; meaning: string }[] = [
  { term: "Stage", meaning: "Where a project is on its journey, from onboarding to handover. There are 11 stages." },
  { term: "Next step", meaning: "The one thing that moves the project forward right now. Always shown at the top of a project." },
  { term: "Waiting on client", meaning: "We need something from the client. The deadline clock keeps running while we wait." },
  { term: "Quick win", meaning: "The first useful agent, delivered within 24 to 48 hours of the discovery call." },
  { term: "Estimate", meaning: "Our own planning date. It becomes the real deadline only when the client agrees in writing." },
  { term: "Preferred finish", meaning: "Working day 14 after the deposit. The date we aim for." },
  { term: "Final date", meaning: "Working day 21 after the deposit, or a date agreed with the client." },
  { term: "Working day", meaning: "Monday to Friday. The day the deposit is confirmed is day zero." },
  { term: "Payment clearance", meaning: "Kenny confirms the final balance is paid. Training and handover cannot start before this." },
  { term: "Extension", meaning: "A new final date. It only counts once the client agrees and we save their agreement." },
];

/** Honorifics offered for client contacts. */
export const TITLES = ["Mr", "Mrs", "Ms", "Miss", "Dr", "Prof", "Engr", "Barr", "Chief", "Pastor"];
