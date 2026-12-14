import type { EnrichedDiagnosis } from "./schema";

// Pick a complete example path. The graph does not record how frequently a branch runs.
export function processStory({ steps, flows }: EnrichedDiagnosis["process"]) {
  const starts = steps.filter(s => s.type === "start");
  const parent = new Map<string, string | null>(starts.map(s => [s.id, null]));
  const queue = starts.map(s => s.id);
  const byId = new Map(steps.map(s => [s.id, s]));
  const route: string[] = [];
  for (const id of queue) {
    if (byId.get(id)?.type === "end") {
      let current: string | null = id;
      while (current !== null) {
        route.unshift(current);
        current = parent.get(current) ?? null;
      }
      break;
    }
    for (const flow of flows.filter(f => f.from === id && !f.isLoopBack)) {
      if (!byId.has(flow.to) || parent.has(flow.to)) continue;
      parent.set(flow.to, id);
      queue.push(flow.to);
    }
  }
  const routeSteps = route.flatMap(id => byId.get(id) ?? []).filter(s => s.type !== "start" && s.type !== "end");
  const alternate = flows.find(f => f.isLoopBack && byId.has(f.from) && byId.has(f.to))
    ?? flows.find(f => route.includes(f.from) && !route.includes(f.to) && byId.has(f.to));
  return { routeSteps, alternate: alternate ? { from: byId.get(alternate.from)!, to: byId.get(alternate.to)!, label: alternate.label } : null };
}
