import type { EnrichedDiagnosis } from "./schema";

export function snapshotIds(json: string): string[] {
  try {
    const ids: unknown = JSON.parse(json);
    return Array.isArray(ids) ? ids.filter((id): id is string => typeof id === "string") : [];
  } catch {
    return [];
  }
}

export function snapshotSources<T extends { id: string }>(sources: T[], json: string): T[] {
  const ids = new Set(snapshotIds(json));
  return sources.filter(source => ids.has(source.id));
}

export function assertConnected(process: EnrichedDiagnosis["process"]) {
  const { steps, flows } = process;
  const ids = new Set(steps.map(step => step.id));
  function reachable(reverse: boolean) {
    const queue = steps.filter(s => s.type === (reverse ? "end" : "start")).map(s => s.id);
    const visited = new Set(queue);
    for (const id of queue) {
      for (const edge of flows) {
        const [from, to] = reverse ? [edge.to, edge.from] : [edge.from, edge.to];
        if (from === id && !visited.has(to)) {
          visited.add(to);
          queue.push(to);
        }
      }
    }
    return visited.size === ids.size;
  }
  if (!ids.size || ids.size !== steps.length || flows.some(f => !ids.has(f.from) || !ids.has(f.to)) || !reachable(false) || !reachable(true)) {
    throw new Error("This change would disconnect the process. Every step needs a path from a start to an end.");
  }
}

export function markStepAssumptions(d: EnrichedDiagnosis) {
  const prefix = "review_step:";
  d.assumptions = d.assumptions.filter(a => !a.id.startsWith(prefix));
  for (const step of d.process.steps.filter(s => !s.evidence.some(e => e.verified))) {
    d.assumptions.push({
      id: prefix + step.id, statement: step.label, basis: "Step needs a verified source.",
      questionForNextInterview: `Can you walk me through “${step.label}” and show a record or example?`,
      editedBy: null,
    });
  }
  return d;
}

export function scopeDiagnosis(d: EnrichedDiagnosis, json: string) {
  const ids = new Set(snapshotIds(json));
  for (const finding of [
    ...d.process.steps, ...d.problems, ...d.contradictions.flatMap(c => [c.statementA, c.statementB]),
  ]) {
    finding.evidence = finding.evidence.filter(e => ids.has(e.sourceId));
  }
  return markStepAssumptions(d);
}
