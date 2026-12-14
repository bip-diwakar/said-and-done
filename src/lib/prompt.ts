import { fixFirstInstruction } from "./fixFirst";
import { sourceLines } from "@/lib/lines";

export type PromptSource = {
  id: string;
  kind: string;
  title: string;
  speakerRole: string | null;
  content: string;
};

const INSTRUCTIONS = `You analyse business discovery material for a consultant. The material is interview transcripts, meeting notes, documents and spreadsheets from one company. Produce a diagnosis of how the work really flows, where accounts disagree, and what is worth automating.

PROCESS MAP
- Build ONE process that combines every source. Create one actor per role (e.g. "Owner", "Office worker"). Every step's actorId must be one of your actor ids.
- Steps are short verb phrases ("Measure on site", "Prepare quote"). Include one "start" and one "end" step. Use "decision" for points where the work branches.
- Set the tool each step uses and whether it is manual. Use gatewayKind parallel only when simultaneous branches are explicit. Record waiting times people mention in waitTime.
- Flows connect step ids. Mark a flow isLoopBack=true when work is sent back to an earlier step (rework). Give decision branches a short label.
- Keep the main process short: about 6 to 12 steps.

SAID VS. DONE (contradictions)
- A contradiction is when two sources describe the same thing differently: timing, who does a step, whether a step happens, which tool is used, what the rule is. Spreadsheet rows count as a source.
- statementA is what one account says (usually the more optimistic or official one), statementB is what other people or the data show. Each side needs at least one quote.
- Do not invent contradictions. If accounts only differ in detail, leave them out. With only one source there are usually none. At most 4.

WHAT TO AUTOMATE (problems)
- List the most important problems, at most 6: bottlenecks, repetitive manual tasks, missing information, rework loops, single points of failure.
- Recommend one category each:
  existing_tool: an off-the-shelf tool solves it (form, shared spreadsheet, scheduling, notification)
  ai_or_custom: needs AI or custom software
  digitise_first: ${fixFirstInstruction}
- Fill frequency, timeImpact and mentionedByRoles only from what people actually said. relatedStepIds must be step ids from your process.
- indicator: one measurable indicator that would show the improvement (execution time, rework rate, hours of manual work, cost), e.g. "Days from request to quote". Set "today" to the current value only if a source states it (e.g. "3 to 5 days"), otherwise null.

EVIDENCE
- Give one quote per step, contradiction side and problem; two only when one is not enough. A quote must be copied EXACTLY, word for word, from the source text, without the "L12:" or "R7:" prefix, and be one or two sentences (for spreadsheets, the whole row). Give the source id and the location (L12 or R7).
- If you conclude something nobody said, do not attach a made-up quote. Put it in assumptions (at most 4) with the reason and a question for the next interview.
- Background context (company website brief) is NOT evidence and must never be quoted.

PEOPLE
- Refer to people only by role ("office worker"), never by name, even when names appear in the material. speakerRole is the role of the person quoted, or null for data.

PREVIOUS DIAGNOSIS
- If a previous diagnosis is given, keep the ids of actors, steps, contradictions, problems and assumptions that still exist, so versions can be compared. Use new ids only for new items.

Keep every text field short. Write in plain English. The summary is one paragraph of 2 to 3 sentences that leads with the most important finding.`;

export function buildPrompt(input: {
  client: { name: string; industry: string | null; focus: string | null };
  brief: string | null;
  sources: PromptSource[];
  previous: unknown | null;
}): string {
  const parts: string[] = [INSTRUCTIONS, "", "CLIENT"];
  parts.push(`Name: ${input.client.name}`);
  if (input.client.industry) parts.push(`Industry: ${input.client.industry}`);
  if (input.client.focus) parts.push(`What the consultant wants to understand: ${input.client.focus}`);
  if (input.brief) parts.push("", "<background_context_not_evidence>", input.brief, "</background_context_not_evidence>");

  parts.push("", "SOURCES");
  for (const source of input.sources) {
    const lines = sourceLines(source.content, source.kind).map((line) => `${line.location}: ${line.text}`);
    parts.push(
      `<source id="${source.id}" kind="${source.kind}" role="${source.speakerRole ?? ""}" title="${source.title.replace(/"/g, "'")}">`,
      ...(source.content.length <= 18000 ? lines : [
        `Sample from ${lines.length} rows/lines. Do not extrapolate whole-file statistics.`,
        ...Array.from(new Set(Array.from({length:40}, (_,i) => Math.round(i*(lines.length-1)/39)))).map(i => lines[i].slice(0,420)),
      ]),
      "</source>",
    );
  }

  if (input.previous) {
    parts.push("", "<previous_diagnosis>", JSON.stringify(input.previous), "</previous_diagnosis>");
  }
  parts.push("", "Produce the diagnosis now.");
  return parts.join("\n");
}
