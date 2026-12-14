// "Fix first" check. A process that runs on paper, chat or memory, or that people describe
// differently, has to be made consistent before it is automated. The model's recommendation
// is only overruled when at least two independent signs point that way; a single sign
// becomes a note in the rationale so the consultant can decide.

type Step = { id: string; type: string; tool: string; label: string };
type Contradiction = { severity: "high" | "medium" | "low"; relatedStepIds: string[] };
type Recommendation = { category: "existing_tool" | "ai_or_custom" | "digitise_first"; rationale: string };

const UNSTRUCTURED = new Set(["paper", "whatsapp", "phone"]);
const TOOL_WORD: Record<string, string> = { paper: "paper", whatsapp: "WhatsApp", phone: "phone calls" };

// Phrases that describe missing or inconsistent information, not just the channel used.
const CHAOS_TEXT =
  /\b(by memory|from memory|only in (?:his|her|their|my) head|verbal(?:ly)? only|sticky notes?|post-its?|conflicting accounts|nobody knows|no one knows|missing (?:site |wall )?(?:dimensions|measurements|information|details)|incomplete (?:measurements|information|details)|medidas em falta|de cabe[cç]a)\b/i;

export function applyFixFirst<R extends Recommendation>(input: {
  recommendation: R;
  linkedSteps: Step[];
  linkedContradictions: Contradiction[];
  text: string;
}): R {
  const { recommendation, linkedSteps, linkedContradictions, text } = input;
  if (recommendation.category === "digitise_first") return recommendation;

  const tasks = linkedSteps.filter((s) => s.type === "task" || s.type === "decision");
  const unstructured = tasks.filter((s) => UNSTRUCTURED.has(s.tool));
  const signs: string[] = [];
  if (tasks.length && unstructured.length * 2 >= tasks.length) {
    const tools = [...new Set(unstructured.map((s) => TOOL_WORD[s.tool]))].join(" and ");
    signs.push(`the affected steps run on ${tools}`);
  }
  if (linkedContradictions.some((c) => c.severity === "high")) signs.push("people describe these steps differently");
  const phrase = text.match(CHAOS_TEXT)?.[0];
  if (phrase) signs.push(`the evidence mentions "${phrase}"`);

  if (signs.length >= 2) {
    return {
      ...recommendation,
      category: "digitise_first",
      rationale: `Fix first: ${signs.join(", and ")}. Make the process consistent before automating it. ${recommendation.rationale}`.trim(),
    };
  }
  if (signs.length === 1 && !recommendation.rationale.includes(`Check first: ${signs[0]}.`)) {
    return { ...recommendation, rationale: `${recommendation.rationale} Check first: ${signs[0]}.`.trim() };
  }
  return recommendation;
}

export const fixFirstInstruction = "Use digitise_first when two independent signs coincide: at least half the linked tasks use paper, WhatsApp or phone; a high-severity conflict concerns those steps; or evidence describes missing or inconsistent information. A single sign warrants a check, not an automatic category change.";

export function priorityScore(points: {frequency: number; timeImpact: number; mentions: number}) {
  return Math.round((points.frequency + points.timeImpact + points.mentions) * 100 / 9) / 10;
}
