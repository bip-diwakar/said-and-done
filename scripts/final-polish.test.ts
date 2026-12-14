import test from "node:test";
import assert from "node:assert/strict";
import fixture from "../demo/fixtures/diagnosis.v2.json";
import { EnrichedDiagnosis } from "../src/lib/schema";
import { wantsDraftEdit, buildCopilotPrompt } from "../src/lib/copilot";
import { computeLayout, routeFlow, renderBpmnXml } from "../src/lib/processExport";
import { newThread, changeThread } from "../src/lib/chatThreads";
import { reportPassages } from "../src/lib/reportAnswer";
import { readChat } from "../src/lib/readChat";
import { buildPrompt } from "../src/lib/prompt";

const diagnosis = EnrichedDiagnosis.parse(fixture);
test("fast questions and draft edits use different lanes",()=>{
  for (const q of ["Why is the quote delayed?", "Rewrite the second question","What happens if I remove the step?"]) assert.equal(wantsDraftEdit(q,"step_1"),false);
  for (const q of ["Please rename the step","Add a problem about missing measurements"]) assert.equal(wantsDraftEdit(q),true);
  const sources=Array.from({length:10},(_,i)=>({id:String(i),title:String(i),content:"record ".repeat(600),kind:"notes",speakerRole:null}));
  const prompt=buildCopilotPrompt({sources,diagnosis:null,client:{name:"Demo",industry:null,website:null,focus:null},briefJson:null,history:[],message:"Explain the record"});
  assert.equal(prompt.match(/<source /g)?.length,3);
  assert.ok(prompt.length<6000);
});
test("oversized sheets retain header, sample and record count",()=>{
  const content=Array.from({length:3000},(_,i)=>i===0?"Header":"Quote row "+i).join("\n");
  const prompt=buildPrompt({sources:[{content,id:"s",title:"log",kind:"spreadsheet",speakerRole:null}],brief:null,previous:null,client:{name:"Demo",focus:null,industry:null}});
  for(const s of ["Header","3000 rows/lines","Quote row 2999"])assert.ok(prompt.includes(s));
  assert.ok(prompt.length<18000);
});
test("threads survive serialization, archive, restore and delete independently",()=>{
  const one=newThread<string>(1), two=newThread<string>(2);
  one.messages.push("first turn");
  const saved=JSON.parse(JSON.stringify(changeThread([one,two],one.id,"archive")));
  assert.ok(saved[0].archived);
  assert.equal(changeThread(saved,one.id,"restore")[0].messages[0],"first turn");
  assert.deepEqual(changeThread(saved,one.id,"delete"),[two]);
});
test("map export has one orthogonal route per flow using the same geometry",()=>{
  const {flows,placed,lanes}=computeLayout(diagnosis);
  const xml=renderBpmnXml(diagnosis);
  assert.equal(xml.match(/<bpmndi:BPMNEdge /g)?.length,flows.length);
  for(const [i,f] of flows.entries()){
    const points=routeFlow(placed.get(f.from)!,placed.get(f.to)!,f.isLoopBack,lanes.at(-1)!.top+lanes.at(-1)!.height,i);
    for(const [j,[x,y]] of points.entries()){
      assert.ok(xml.includes(`<di:waypoint x="${x+20}" y="${y+20}"/>`));
      if(j)assert.ok(x===points[j-1][0] || y===points[j-1][1]);
    }
  }
});
test("portal context excludes source content, quotes and private review notes",()=>{
  const d=structuredClone(diagnosis);
  d.contradictions[0].resolutionNote="PRIVATE_SENTINEL";
  d.process.steps[1].evidence[0].quote="TRANSCRIPT_SENTINEL";
  assert.doesNotMatch(JSON.stringify(reportPassages(d,"measurements",d.process.steps[1].id)),/SENTINEL/);
});
test("stream parser handles split chunks and replacement on timeout",async()=>{
  const enc=new TextEncoder();
  const response=new Response(new ReadableStream({start(c){for(const p of ['{"delta":"Hel','lo"}\n{"replace":"Available report text","guided":true}\n'])c.enqueue(enc.encode(p));c.close();}}));
  const results:string[]=[];
  assert.equal(await readChat(response,(s,g)=>results.push(String(g)+s)),"Available report text");
  assert.deepEqual(results,["falseHello","trueAvailable report text"]);
});
