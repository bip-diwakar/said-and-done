import type { EnrichedDiagnosis } from "@/lib/schema";
import { toolName } from "@/lib/ui";

// Numbers the dashboard draws, all derived from one diagnosis.

// Validated categorical slots (light surface): blue, orange, aqua, yellow, magenta, green, violet.
export const series = ["#257DE0", "#F47230", "#00B894", "#F2A600", "#EE7FAC", "#008A17", "#6A4CE2"];

export const categoryColor: Record<string, string> = {
  existing_tool: "#00B894",
  ai_or_custom: "#257DE0",
  digitise_first: "#F47230",
};

export const severityColor: Record<string, string> = { high: "#E5484D", medium: "#F2A600", low: "#8E8E93" };

export function metrics(d: EnrichedDiagnosis) {
  const work = d.process.steps.filter((s) => s.type === "task" || s.type === "decision");
  const actorOf = new Map(d.process.steps.map((s) => [s.id, s.actorId]));
  const manual = work.filter((s) => s.isManual).length;
  const handoffs = d.process.flows.filter((f) => !f.isLoopBack && actorOf.get(f.from) !== actorOf.get(f.to)).length;
  const loops = d.process.flows.filter((f) => f.isLoopBack).length;
  const waits = work.filter((s) => s.waitTime).length;

  const tools = new Map<string, number>();
  for (const s of work) {
    const key = s.tool === "none" || s.tool === "unknown" ? "other" : s.tool;
    tools.set(key, (tools.get(key) ?? 0) + 1);
  }
  const toolMix = [...tools.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([tool, n]) => ({ tool, label: tool === "other" ? "Other" : toolName[tool] || tool, n, share: n / Math.max(1, work.length) }));
  const digital = work.filter((s) => s.tool === "software" || s.tool === "email" || s.tool === "excel").length;

  const problemSteps = new Map<string, number>();
  for (const p of d.problems) for (const id of p.relatedStepIds) problemSteps.set(id, (problemSteps.get(id) ?? 0) + 1);
  const roles = d.actors.map((a) => {
    const mine = work.filter((s) => s.actorId === a.id);
    return {
      id: a.id,
      role: a.role,
      steps: mine.length,
      manual: mine.filter((s) => s.isManual).length,
      problems: d.problems.filter((p) => p.relatedStepIds.some((id) => actorOf.get(id) === a.id)).length,
    };
  });

  const evidence = [
    ...d.process.steps.flatMap((s) => s.evidence),
    ...d.problems.flatMap((p) => p.evidence),
    ...d.contradictions.flatMap((c) => [...c.statementA.evidence, ...c.statementB.evidence]),
  ];

  return {
    steps: work.length,
    manual,
    manualShare: manual / Math.max(1, work.length),
    handoffs,
    roleCount: d.actors.length,
    loops,
    waits,
    toolMix,
    digitalShare: digital / Math.max(1, work.length),
    roles,
    high: d.contradictions.filter((c) => c.severity === "high").length,
    verified: evidence.filter((e) => e.verified).length,
    evidence: evidence.length,
    problemSteps,
  };
}
