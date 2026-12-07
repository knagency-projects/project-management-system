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

/** Industries offered when adding a client. People can also type their own. */
export const INDUSTRIES = [
  "Accounting", "Advertising and Marketing", "Aerospace and Defence", "Agriculture", "Agritech", "Airlines and Aviation", "Apparel and Fashion",
  "Architecture and Planning", "Arts and Crafts", "Automotive", "Banking", "Beauty and Cosmetics", "Biotechnology", "Blockchain and Crypto",
  "Building Materials", "Business Consulting", "Call Centres and BPO", "Car Rental", "Catering", "Charity and Non-profit", "Chemicals",
  "Childcare", "Cleaning Services", "Coaching and Personal Development", "Commercial Real Estate", "Computer Hardware", "Computer Software",
  "Construction", "Consumer Electronics", "Consumer Goods (FMCG)", "Courier and Delivery", "Creator Economy", "Cybersecurity", "Dairy",
  "Data and Analytics", "Dental", "Design", "E-commerce", "E-learning", "Education", "Energy", "Engineering", "Entertainment",
  "Environmental Services", "Event Management", "Facilities Management", "Farming", "Film and Video Production", "Financial Services",
  "Fintech", "Fishing and Aquaculture", "Fitness and Gyms", "Food and Beverage", "Food Production", "Freight and Logistics", "Funeral Services",
  "Furniture", "Gaming", "Government", "Graphic Design", "Healthcare", "Health Tech", "Hospitality", "Hotels", "Human Resources",
  "Import and Export", "Industrial Automation", "Information Technology", "Insurance", "Interior Design", "Internet Services", "Investment Management",
  "Jewellery", "Journalism and Media", "Laboratories", "Law and Legal Services", "Leisure and Tourism", "Luxury Goods", "Machinery",
  "Management Consulting", "Manufacturing", "Maritime and Shipping", "Medical Devices", "Mental Health", "Microfinance", "Mining and Metals",
  "Mobile Apps", "Mortgage and Lending", "Music", "Nursing and Care Homes", "Oil and Gas", "Online Media", "Outsourcing", "Packaging",
  "Paper and Printing", "Payments", "Pet Services", "Pharmaceuticals", "Photography", "Plastics", "Podcasting", "Political Organisation",
  "Power and Utilities", "Printing", "Private Equity", "Professional Training", "Property Management", "Public Relations", "Publishing",
  "Quick Service Restaurants", "Radio and Television", "Railways", "Real Estate", "Recruitment and Staffing", "Religious Organisation",
  "Renewable Energy", "Research", "Restaurants", "Retail", "Robotics", "SaaS", "Salons and Spas", "Security Services", "Semiconductors",
  "Social Media", "Solar Energy", "Sports", "Supermarkets", "Supply Chain", "Telecommunications", "Textiles", "Ticketing", "Tobacco",
  "Transportation", "Travel Agencies", "Veterinary", "Venture Capital", "Warehousing", "Waste Management", "Water", "Web Design and Development",
  "Wedding Services", "Wellness", "Wholesale", "Wine and Spirits", "Writing and Editing",
];
