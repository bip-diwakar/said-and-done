import test from "node:test";
import assert from "node:assert/strict";
import fixture from "../demo/fixtures/diagnosis.v2.json";
import { EnrichedDiagnosis } from "../src/lib/schema";
import { processStory } from "../src/lib/processStory";
import { redactPii } from "../src/lib/privacy";
import { localCopilotFallback } from "../src/lib/copilot";

test("the client walkthrough follows connected edges and identifies a separate rework path", () => {
  const {process} = EnrichedDiagnosis.parse(fixture);
  const {routeSteps, alternate} = processStory(process);
  assert.ok(routeSteps.length > 1);
  for (let i=1; i<routeSteps.length; i++) {
    assert.ok(process.flows.some(f=>f.from===routeSteps[i-1].id && f.to===routeSteps[i].id));
  }
  assert.ok(alternate);
  assert.ok(process.flows.some(f=>f.from===alternate.from.id && f.to===alternate.to.id));
});
test("guided investigation respects the selected conflict's resolution", () => {
  const d = EnrichedDiagnosis.parse(fixture);
  const conflict = d.contradictions[0];
  conflict.resolutionStatus = "both_true";
  conflict.resolutionNote = "Different order types";
  const answer = localCopilotFallback({clientName:"Demo",diagnosis:d,sourcesCount:4,focus:conflict.id,message:"What should I ask?"});
  assert.match(answer.reply,/Different order types/);
  assert.deepEqual(answer.followUpQuestions,[]);
});
test("mask supported text patterns in chat and metadata while preserving process timings", () => {
  const input = "demo@example.invalid +351 912 345 678 NIF: 123456789 within 3 days";
  const {text} = redactPii(input);
  assert.match(text,/REDACTED_EMAIL/);
  assert.match(text,/REDACTED_PHONE/);
  assert.match(text,/REDACTED_TAX_ID/);
  assert.match(text,/within 3 days/);
});
