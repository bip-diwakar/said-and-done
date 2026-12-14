export const toolLabel: Record<string, string> = {
  paper: "paper",
  excel: "Excel",
  whatsapp: "WhatsApp",
  email: "email",
  phone: "phone",
  in_person: "in person",
  software: "software",
  none: "none",
  unknown: "unknown",
};

export const categoryLabel: Record<string, string> = {
  existing_tool: "Existing tool",
  ai_or_custom: "AI or custom",
  digitise_first: "Digitise first",
};

export const categoryClass: Record<string, string> = {
  existing_tool: "bg-green-100 text-green-800",
  ai_or_custom: "bg-blue-100 text-blue-800",
  digitise_first: "bg-amber-100 text-amber-900",
};

export const problemTypeLabel: Record<string, string> = {
  bottleneck: "Bottleneck",
  repetitive_task: "Repetitive task",
  missing_information: "Missing information",
  rework_loop: "Rework loop",
  single_point_of_failure: "Single point of failure",
  other: "Other",
};

export function formatWhen(iso: string) {
  return new Date(iso).toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function durationLabel(model: string, durationMs: number) {
  if (model === "fixture") return "fixture";
  const seconds = Math.max(1, Math.round(durationMs / 1000));
  return `${seconds} s`;
}
