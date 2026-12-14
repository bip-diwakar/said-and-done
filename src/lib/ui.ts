// Shared visual vocabulary: role colours, recommendation categories, tool names.

const rolePalette = ["#5856D6", "#007AFF", "#FF9500", "#34C759", "#FF2D55", "#AF52DE", "#30B0C7"];

// iOS system colours per role.
const knownRoles: [RegExp, string][] = [
  [/owner|founder|director|ceo/i, "#5856D6"],
  [/office|admin|sales|account/i, "#007AFF"],
  [/workshop|production|factory|floor|fitter/i, "#FF9500"],
  [/manager|lead|supervisor/i, "#34C759"],
];

export function roleColor(role: string | null | undefined): string {
  if (!role || /^data$/i.test(role)) return "#8E8E93";
  for (const [pattern, color] of knownRoles) if (pattern.test(role)) return color;
  let hash = 0;
  for (const char of role) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return rolePalette[hash % rolePalette.length];
}

// Roles inside the consultancy team (not the client's staff).
export const TEAM_ROLES = ["Lead consultant", "Consultant", "Product engineer", "Analyst"];

export function initials(text: string): string {
  return text
    .split(/\s+/)
    .filter((word) => /^[\p{L}\p{N}]/u.test(word))
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
}

export const categoryMeta: Record<string, { label: string; short: string; color: string; soft: string; text: string; hint: string }> = {
  existing_tool: {
    label: "Use an existing tool",
    short: "Existing tool",
    color: "#34C759",
    soft: "bg-[#34C759]/12",
    text: "text-[#248A3D]",
    hint: "Cheap and fast: an off-the-shelf tool solves it.",
  },
  ai_or_custom: {
    label: "AI or custom build",
    short: "AI / custom",
    color: "#007AFF",
    soft: "bg-[#007AFF]/12",
    text: "text-[#0058B8]",
    hint: "Needs AI or custom software.",
  },
  digitise_first: {
    label: "Digitise & fix first",
    short: "Fix first",
    color: "#FF9500",
    soft: "bg-[#FF9500]/14",
    text: "text-[#C93400]",
    hint: "Runs on paper or people disagree. Make it consistent before automating.",
  },
};

export const severityMeta: Record<string, { label: string; className: string }> = {
  high: { label: "High impact", className: "bg-[#FF3B30]/12 text-[#D70015]" },
  medium: { label: "Medium impact", className: "bg-[#FF9500]/14 text-[#C93400]" },
  low: { label: "Low impact", className: "bg-black/5 text-[#636366]" },
};

export const toolName: Record<string, string> = {
  paper: "Paper",
  excel: "Excel",
  whatsapp: "WhatsApp",
  email: "Email",
  phone: "Phone",
  in_person: "In person",
  software: "Software",
  none: "",
  unknown: "Unknown tool",
};

export const levelWord: Record<string, string> = {
  daily: "Daily",
  weekly: "Weekly",
  monthly: "Monthly",
  rare: "Rarely",
  unknown: "Unknown",
  high: "High",
  medium: "Medium",
  low: "Low",
};
