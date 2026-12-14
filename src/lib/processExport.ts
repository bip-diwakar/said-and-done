import type { EnrichedDiagnosis, EnrichedStep } from "@/lib/schema";
import { roleColor, toolName } from "@/lib/ui";

const LABEL_W = 150;
const COL_W = 196;
const ROW_H = 112;
const LANE_PAD = 14;
const TASK_W = 156;
const TASK_H = 62;
const DIAMOND = 30;
const EVENT_R = 17;

type Placed = { step: EnrichedStep; x: number; y: number; lane: number; column: number; leftGap: number; rightGap: number };

export function branchCaption(value: string) {
  const text = value.length > 23 ? value.slice(0, 22) + "…" : value;
  return { text, width: 12 + text.length * 7 };
}

function esc(value: string): string {
  return value
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function wrap(text: string, max = 20): string[] {
  const words = text.split(" ");
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    if ((line + " " + word).trim().length > max && line) {
      lines.push(line);
      line = word;
    } else {
      line = (line + " " + word).trim();
    }
  }
  if (line) lines.push(line);
  if (lines.length > 2) return [lines[0], lines.slice(1).join(" ").slice(0, max - 1) + "…"];
  return lines;
}

export function computeLayout(diagnosis: EnrichedDiagnosis) {
  const steps = diagnosis.process.steps;
  const flows = diagnosis.process.flows.filter(
    (flow) => steps.some((s) => s.id === flow.from) && steps.some((s) => s.id === flow.to),
  );
  const forward = flows.filter((flow) => !flow.isLoopBack);

  const col = new Map<string, number>(steps.map((s) => [s.id, 0]));
  for (let pass = 0; pass < steps.length; pass++) {
    let changed = false;
    for (const flow of forward) {
      const next = (col.get(flow.from) ?? 0) + 1;
      if (next > (col.get(flow.to) ?? 0)) {
        col.set(flow.to, next);
        changed = true;
      }
    }
    if (!changed) break;
  }

  const actorIds = diagnosis.actors.map((a) => a.id);
  for (const step of steps) if (!actorIds.includes(step.actorId)) actorIds.push(step.actorId);

  const rowOf = new Map<string, number>();
  const rowsInLane = new Map<string, number>();
  const used = new Map<string, number>();
  for (const step of steps) {
    const key = `${step.actorId}:${col.get(step.id)}`;
    const row = used.get(key) ?? 0;
    used.set(key, row + 1);
    rowOf.set(step.id, row);
    rowsInLane.set(step.actorId, Math.max(rowsInLane.get(step.actorId) ?? 1, row + 1));
  }

  const laneTop = new Map<string, number>();
  let y = 0;
  const lanes = actorIds.map((id, index) => {
    const height = (rowsInLane.get(id) ?? 1) * ROW_H + LANE_PAD * 2;
    laneTop.set(id, y);
    const lane = { id, index, top: y, height };
    y += height;
    return lane;
  });

  const maxCol = Math.max(0, ...col.values());
  const spacing = Array<number>(maxCol + 1).fill(COL_W);
  for (const flow of flows) {
    if (!flow.label) continue;
    const column = col.get(flow.from)!;
    spacing[column] = Math.max(spacing[column], TASK_W + branchCaption(flow.label).width + 24);
  }
  const centers = [LABEL_W + 40 + TASK_W / 2];
  for (let column = 1; column <= maxCol; column++) {
    centers.push(centers[column - 1] + spacing[column - 1]);
  }
  const placed = new Map<string, Placed>();
  for (const step of steps) {
    const top = laneTop.get(step.actorId) ?? 0;
    const column = col.get(step.id) ?? 0;
    placed.set(step.id, {
      column, rightGap: spacing[column] / 2, leftGap: (spacing[column - 1] ?? COL_W) / 2,
      step,
      lane: actorIds.indexOf(step.actorId),
      x: centers[column],
      y: top + LANE_PAD + (rowOf.get(step.id) ?? 0) * ROW_H + ROW_H / 2 - 8,
    });
  }

  return { lanes, placed, flows, width: centers[maxCol] + spacing[maxCol] / 2 + 40, height: y + 56 + flows.length * 14 };
}

function edgeBox(p: Placed) {
  if (p.step.type === "task") return { w: TASK_W / 2, h: TASK_H / 2 };
  if (p.step.type === "decision") return { w: DIAMOND, h: DIAMOND };
  return { w: EVENT_R, h: EVENT_R };
}

// Vertical channels sit in column gaps; long edges and return paths use separate bottom tracks.
export function routeFlow(a: Placed, b: Placed, loop: boolean, bottom: number, index:number) {
  const x1 = a.x + edgeBox(a).w, x2 = b.x - edgeBox(b).w;
  const exit = a.x + a.rightGap - 4, entry = b.x - b.leftGap + 4;
  if (!loop && b.column === a.column + 1) return [[x1,a.y],[exit,a.y],[exit,b.y],[x2,b.y]];
  const track = bottom + 24 + index*14;
  return [[x1,a.y],[exit,a.y],[exit,track],[entry,track],[entry,b.y],[x2,b.y]];
}

export function edgeLabel(points:number[][]) {
  const i = points.length===6 ? 2 : 1;
  return {x:(points[i][0]+points[i+1][0])/2,y:(points[i][1]+points[i+1][1])/2-5};
}

/** Standalone SVG diagram matching ProcessMap.tsx for client packages and offline viewing. */
export function renderProcessMapSvg(diagnosis: EnrichedDiagnosis): string {
  const { lanes, placed, flows, width, height } = computeLayout(diagnosis);
  const roleOf = new Map(diagnosis.actors.map((a) => [a.id, a.role]));
  const problemCount = new Map<string, number>();
  for (const p of diagnosis.problems) {
    for (const id of p.relatedStepIds) problemCount.set(id, (problemCount.get(id) ?? 0) + 1);
  }

  const parts: string[] = [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Arial, sans-serif">`,
    `<defs>`,
    `<marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="#8E8E93"/></marker>`,
    `<marker id="arrow-red" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="#FF3B30"/></marker>`,
    `</defs>`,
    `<rect x="0" y="0" width="${width}" height="${height}" fill="#FFFFFF"/>`,
  ];

  for (const lane of lanes) {
    const role = roleOf.get(lane.id) ?? lane.id;
    const color = roleColor(role);
    parts.push(
      `<g>`,
      `<rect x="0" y="${lane.top}" width="${width}" height="${lane.height}" fill="${lane.index % 2 ? "#F2F2F7" : "#FFFFFF"}"/>`,
      `<rect x="0" y="${lane.top}" width="${LABEL_W}" height="${lane.height}" fill="${color}" fill-opacity="0.07"/>`,
      `<rect x="0" y="${lane.top}" width="4" height="${lane.height}" fill="${color}"/>`,
      `<circle cx="26" cy="${lane.top + lane.height / 2}" r="5" fill="${color}"/>`,
      `<text x="40" y="${lane.top + lane.height / 2 + 5}" font-size="14" font-weight="600" fill="#1C1C1E">${esc(role)} · ${Array.from(placed.values()).filter(p=>p.step.actorId===lane.id).length}</text>`,
      `<line x1="0" x2="${width}" y1="${lane.top + lane.height}" y2="${lane.top + lane.height}" stroke="#E5E5EA"/>`,
      `</g>`,
    );
  }

  for (const flow of flows) {
    const a = placed.get(flow.from);
    const b = placed.get(flow.to);
    if (!a || !b) continue;
    const points = routeFlow(a,b,flow.isLoopBack,lanes.at(-1)!.top+lanes.at(-1)!.height,flows.indexOf(flow));
    const label = edgeLabel(points);
    parts.push(`<polyline points="${points.map(p=>p.join(",")).join(" ")}" fill="none" stroke="${flow.isLoopBack?"#B43B34":a.lane!==b.lane?"#47789B":"#969DA5"}" stroke-linejoin="round" ${flow.isLoopBack?'stroke-dasharray="6 5"':""} marker-end="url(#arrow)"/>`);
    if (flow.label) {
      const pill = branchCaption(flow.label);
      parts.push(`<g><title>${esc(flow.label)}</title><rect x="${label.x-pill.width/2}" y="${label.y-12}" width="${pill.width}" height="16" rx="8" fill="#FFF" stroke="#DED9D0"/><text x="${label.x}" y="${label.y}" text-anchor="middle" font-size="11">${esc(pill.text)}</text></g>`);
    }
  }

  for (const p of placed.values()) {
    const { step } = p;
    const color = roleColor(roleOf.get(step.actorId));
    const problems = problemCount.get(step.id) ?? 0;
    const rank = diagnosis.problems.find(p=>p.relatedStepIds.includes(step.id))?.rank;
    if(diagnosis.contradictions.some(c=>(!c.resolutionStatus || c.resolutionStatus==="open") && c.relatedStepIds.includes(step.id))) {
      parts.push(`<text x="${p.x}" y="${p.y-34}" fill="#985800" font-size="12">⚡</text>`);
    }
    const tool = toolName[step.tool];

    if (step.type === "start" || step.type === "end") {
      parts.push(
        `<g>`,
        `<circle cx="${p.x}" cy="${p.y}" r="${EVENT_R}" fill="white" stroke="${step.type==="start"?"#278052":"#28333B"}" stroke-width="${step.type==="end"?3:1.5}"/>`,
        step.type === "end" ? `<circle cx="${p.x}" cy="${p.y}" r="${EVENT_R - 5}" fill="none" stroke="#28333B"/>` : "",
        ...wrap(step.label, 18).map(
          (line, i) => `<text x="${p.x}" y="${p.y + EVENT_R + 16 + i * 14}" text-anchor="middle" font-size="12" fill="#3C3C43">${esc(line)}</text>`,
        ),
        `</g>`,
      );
      continue;
    }

    if (step.type === "decision") {
      const s = DIAMOND;
      parts.push(
        `<g>`,
        `<path d="M${p.x} ${p.y - s} L${p.x + s} ${p.y} L${p.x} ${p.y + s} L${p.x - s} ${p.y}Z" fill="#FFF8EC" stroke="${color}" stroke-width="2"/>`,
        `<text x="${p.x}" y="${p.y + 5}" text-anchor="middle" font-size="15" font-weight="700" fill="${color}">${step.gatewayKind==="parallel"?"+":"×"}</text>`,
        ...wrap(step.label, 22).map(
          (line, i) => `<text x="${p.x}" y="${p.y + s + 16 + i * 14}" text-anchor="middle" font-size="12" font-weight="500" fill="#1C1C1E">${esc(line)}</text>`,
        ),
        problems > 0
          ? `<circle cx="${p.x + s - 4}" cy="${p.y - s + 4}" r="10" fill="#FF3B30" stroke="#FFFFFF" stroke-width="2"/><text x="${p.x + s - 4}" y="${p.y - s + 8}" text-anchor="middle" font-size="11" font-weight="700" fill="#FFFFFF">#${rank}</text>`
          : "",
        `</g>`,
      );
      continue;
    }

    const left = p.x - TASK_W / 2;
    const top = p.y - TASK_H / 2;
    const lines = wrap(step.label);
    const meta = [(["email","whatsapp","phone"].includes(step.tool)?"✉ ":step.isManual?"✋ ":"⚙ ") + (tool || "Task"), step.waitTime ? `⏱ ${step.waitTime}` : ""].filter(Boolean).join("  ·  ");
    parts.push(
      `<g>`,
      `<rect x="${left}" y="${top}" width="${TASK_W}" height="${TASK_H}" rx="14" fill="#FFFFFF" stroke="${color}" stroke-width="1.6"${step.isManual ? ` stroke-dasharray="5 4"` : ""}/>`,
      `<rect x="${left}" y="${top}" width="6" height="${TASK_H}" rx="3" fill="${color}"/>`,
      ...lines.map(
        (line, i) => `<text x="${left + 16}" y="${top + 22 + i * 16}" font-size="13" font-weight="600" fill="#1C1C1E">${esc(line)}</text>`,
      ),
      meta ? `<text x="${left + 16}" y="${top + TASK_H - 10}" font-size="11" fill="${step.waitTime ? "#C93400" : "#8E8E93"}">${esc(meta)}</text>` : "",
      problems > 0
        ? `<circle cx="${left + TASK_W - 6}" cy="${top + 6}" r="10" fill="#FF3B30" stroke="#FFFFFF" stroke-width="2"/><text x="${left + TASK_W - 6}" y="${top + 10}" text-anchor="middle" font-size="11" font-weight="700" fill="#FFFFFF">#${rank}</text>`
        : "",
      `</g>`,
    );
  }

  parts.push(`</svg>`);
  return parts.join("\n");
}

/** Standards-compliant BPMN 2.0 XML (.bpmn) openable in bpmn-js, Camunda, or Miro. */
export function renderBpmnXml(diagnosis: EnrichedDiagnosis): string {
  const { lanes, placed, flows, width, height } = computeLayout(diagnosis);
  const roleOf = new Map(diagnosis.actors.map((a) => [a.id, a.role]));
  const nodeIds = new Map(diagnosis.process.steps.map((s, i) => [s.id, `Node_${i}`]));
  const tagMap = {
    start: "startEvent",
    end: "endEvent",
    task: "task",
    decision: "exclusiveGateway",
  } as const;

  const laneXml: string[] = [];
  const diShapes: string[] = [];
  const poolX = 20;
  const poolY = 20;
  const poolH = Math.max(120, height - 36);

  diShapes.push(
    `<bpmndi:BPMNShape id="DI_Pool_1" bpmnElement="Pool_1" isHorizontal="true"><dc:Bounds x="${poolX}" y="${poolY}" width="${width}" height="${poolH}"/></bpmndi:BPMNShape>`,
  );

  for (const lane of lanes) {
    const laneId = `Lane_${lane.index}`;
    const role = roleOf.get(lane.id) ?? lane.id;
    const refs = diagnosis.process.steps
      .filter((s) => s.actorId === lane.id)
      .map((s) => `<bpmn:flowNodeRef>${nodeIds.get(s.id)}</bpmn:flowNodeRef>`)
      .join("");
    laneXml.push(`<bpmn:lane id="${laneId}" name="${esc(role)}">${refs}</bpmn:lane>`);
    diShapes.push(
      `<bpmndi:BPMNShape id="DI_${laneId}" bpmnElement="${laneId}" isHorizontal="true"><dc:Bounds x="${poolX + 30}" y="${poolY + lane.top}" width="${width - 30}" height="${lane.height}"/></bpmndi:BPMNShape>`,
    );
  }

  const processElements: string[] = [];
  for (const step of diagnosis.process.steps) {
    const nid = nodeIds.get(step.id)!;
    const p = placed.get(step.id)!;
    const box = edgeBox(p);
    processElements.push(`<bpmn:${step.type==="decision" && step.gatewayKind==="parallel"?"parallelGateway":tagMap[step.type]} id="${nid}" name="${esc(step.label)}"/>`);
    diShapes.push(
      `<bpmndi:BPMNShape id="DI_${nid}" bpmnElement="${nid}"><dc:Bounds x="${Math.round(poolX + p.x - box.w)}" y="${Math.round(poolY + p.y - box.h)}" width="${Math.round(box.w * 2)}" height="${Math.round(box.h * 2)}"/></bpmndi:BPMNShape>`,
    );
  }

  const diEdges: string[] = [];
  flows.forEach((flow, idx) => {
    const fid = `Flow_${idx}`;
    const a = placed.get(flow.from);
    const b = placed.get(flow.to);
    const fromId = nodeIds.get(flow.from);
    const toId = nodeIds.get(flow.to);
    if (!a || !b || !fromId || !toId) return;
    processElements.push(
      `<bpmn:sequenceFlow id="${fid}" sourceRef="${fromId}" targetRef="${toId}"${flow.label ? ` name="${esc(flow.label)}"` : ""}/>`,
    );
    const waypoints = routeFlow(a,b,flow.isLoopBack,lanes.at(-1)!.top+lanes.at(-1)!.height,idx)
      .map(([x,y])=>[x+poolX,y+poolY]);
    const wpXml = waypoints.map(([x, y]) => `<di:waypoint x="${x}" y="${y}"/>`).join("");
    diEdges.push(`<bpmndi:BPMNEdge id="DI_${fid}" bpmnElement="${fid}">${wpXml}</bpmndi:BPMNEdge>`);
  });

  return `<?xml version="1.0" encoding="UTF-8"?>
<bpmn:definitions xmlns:bpmn="http://www.omg.org/spec/BPMN/20100524/MODEL" xmlns:bpmndi="http://www.omg.org/spec/BPMN/20100524/DI" xmlns:dc="http://www.omg.org/spec/DD/20100524/DC" xmlns:di="http://www.omg.org/spec/DD/20100524/DI" id="Definitions_1" targetNamespace="urn:said-and-done">
  <bpmn:collaboration id="Collaboration_1">
    <bpmn:participant id="Pool_1" name="${esc(diagnosis.process.name)}" processRef="Process_1"/>
  </bpmn:collaboration>
  <bpmn:process id="Process_1" isExecutable="false">
    <bpmn:laneSet id="LaneSet_1">${laneXml.join("")}</bpmn:laneSet>
    ${processElements.join("\n    ")}
  </bpmn:process>
  <bpmndi:BPMNDiagram id="BPMNDiagram_1">
    <bpmndi:BPMNPlane id="BPMNPlane_1" bpmnElement="Collaboration_1">
      ${diShapes.join("\n      ")}
      ${diEdges.join("\n      ")}
    </bpmndi:BPMNPlane>
  </bpmndi:BPMNDiagram>
</bpmn:definitions>`;
}
