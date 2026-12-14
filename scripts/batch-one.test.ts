import test from "node:test";
import assert from "node:assert/strict";
import fixture from "../demo/fixtures/diagnosis.v2.json";
import { EnrichedDiagnosis } from "../src/lib/schema";
import { recentTurns } from "../src/lib/conversation";
import { buildCopilotPrompt, localCopilotFallback, localInterviewFallback, applyCopilotEditsToDiagnosis } from "../src/lib/copilot";
import { scopeDiagnosis, snapshotSources, assertConnected } from "../src/lib/snapshot";
import { applyFixFirst, priorityScore } from "../src/lib/fixFirst";

const diagnosis = () => EnrichedDiagnosis.parse(fixture);
test("long conversation carries displayed questions, edits and confirmation into the next prompt", () => {
  const history = recentTurns([...Array(30).fill({ role: "user", text: "Earlier message" }), {
    role: "assistant", text: "Here are two", followUpQuestions: ["Who measures?", "Who checks sizes?"],
    proposedEdits: [{summary:"Rename the task"}], appliedMessage:"Saved in draft",
  }]);
  assert.equal(history.length,16);
  const prompt = buildCopilotPrompt({client:{name:"Demo",industry:null,website:null,focus:null},briefJson:null,sources:[],diagnosis:null,history,message:"Rewrite the second one"});
  for (const part of ["Question 2: Who checks sizes?", "Rename the task","Saved in draft"]) assert.ok(prompt.includes(part));
  const result = localCopilotFallback({clientName:"Demo",diagnosis:null,sourcesCount:0,history,message:"Rewrite the second one"});
  assert.match(result.reply,/Who checks sizes/);
});
test("guided answers use the employee's last answer and do not propose edits to answer a question", () => {
  const answer = localInterviewFallback({clientName:"Demo",role:"Office",history:[],message:"I phone the workshop if measurements are missing",userTurns:1,openQuestions:[]});
  assert.match(answer.reply,/detail is missing/);
  const options = {clientName:"Demo",diagnosis:diagnosis(),sourcesCount:3};
  assert.deepEqual(localCopilotFallback({...options,message:"Why do they use Excel?"}).proposedEdits,[]);
  assert.deepEqual(localCopilotFallback({...options,message:"Change the tool to Excel"}).proposedEdits,[]);
});
test("snapshot isolation fails closed and unpublished citations become explicit questions", () => {
  const d = diagnosis();
  assert.deepEqual(snapshotSources([{id:"a"},{id:"b"}],'["a"]'),[{id:"a"}]);
  assert.deepEqual(snapshotSources([{id:"a"}],"broken"),[]);
  scopeDiagnosis(d,"[]");
  assert.ok(d.process.steps.every(s => !s.evidence.length && d.assumptions.some(a => a.id === "review_step:"+s.id && a.questionForNextInterview)));
});
test("disconnecting an endpoint is rejected before draft changes are saved", () => {
  const d = diagnosis();
  assertConnected(d.process);
  assert.throws(() => applyCopilotEditsToDiagnosis(d,[{op:"delete_step",stepId:d.process.steps.find(s=>s.type==="start")!.id,summary:"Remove start"}],"Test"), /disconnect/);
});
test("two signals override, one prompts review, and rank uses only three inputs", () => {
  const args = {recommendation:{category:"existing_tool" as const,rationale:"Track requests."},linkedSteps:[{id:"s",type:"task",tool:"paper",label:"Intake"}],linkedContradictions:[],text:""};
  assert.equal(applyFixFirst(args).category,"existing_tool");
  assert.match(applyFixFirst(args).rationale,/Check first/);
  assert.equal(applyFixFirst({...args,text:"missing measurements"}).category,"digitise_first");
  assert.equal(applyFixFirst({...args,linkedSteps:[]}).rationale,args.recommendation.rationale);
  const points = {frequency:2,timeImpact:2,mentions:2,evidenceBonus:1};
  assert.equal(priorityScore(points),priorityScore(Object.assign({}, points, {evidenceBonus: 0})));
  assert.ok(priorityScore({...points,mentions:3})>priorityScore(points));
});
test("selected finding stays tied to approved evidence and recent relevant records win the excerpt budget", () => {
  const d = diagnosis();
  const sources = Array.from({length:10}, (_,i) => ({id:String(i),title:i===9?"Workshop interview":"Office "+i,kind:"notes",speakerRole:null,content:i===9?"latest measurements":"ordinary intake"}));
  const prompt = buildCopilotPrompt({client:{name:"Demo",industry:null,website:null,focus:null},briefJson:null,sources,diagnosis:d,history:[],message:"Explain the workshop measurements",focus:d.process.steps[1].id});
  assert.match(prompt,/latest measurements/);
  assert.ok(prompt.includes("Selected finding ID: "+d.process.steps[1].id));
});
test("editing a cited step retains the quote for review and creates a follow-up", () => {
  const d = diagnosis();
  const step = d.process.steps.find(s => s.evidence.some(e=>e.verified))!;
  const {next} = applyCopilotEditsToDiagnosis(d,[{op:"update_step",stepId:step.id,label:"Changed procedure",summary:"Change the label"}],"Reviewer");
  const changed = next.process.steps.find(s=>s.id===step.id)!;
  assert.equal(changed.evidence[0].quote,step.evidence[0].quote);
  assert.ok(changed.evidence.every(e=>!e.verified));
  assert.ok(next.assumptions.some(a=>a.statement==="Changed procedure" && a.questionForNextInterview));
});
