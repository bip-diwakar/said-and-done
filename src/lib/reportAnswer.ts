import type { EnrichedDiagnosis } from "./schema";

/** Only facts already presented in the client report. Sources and internal notes are excluded. */
export function reportPassages(d:EnrichedDiagnosis, question:string, focus:string) {
  const role = new Map(d.actors.map(a=>[a.id,a.role]));
  const items = [
    {id:"summary",text:d.summary},
    ...d.process.steps.map(s=>({id:s.id,text:`${s.label}: ${role.get(s.actorId) ?? "Team"}. ${s.description} Tool: ${s.tool}. ${s.waitTime ?? ""} ${s.evidence.some(e=>e.verified)?"":"Assumption; needs confirmation."}`})),
    ...d.problems.map(p=>({id:p.id,text:`#${p.rank} ${p.title}: ${p.description} ${p.recommendation.suggestedSolution}`})),
    ...d.contradictions.map(c=>({id:c.id,text:`${c.topic}: ${c.statementA.claim} / ${c.statementB.claim}. Status: ${c.resolutionStatus ?? "open"}.`})),
  ];
  const words = question.toLowerCase().match(/[\p{L}\d]{3,}/gu) ?? [];
  return items.map(item=>({...item,score:(focus && focus===item.id?5:0)+words.filter(w=>item.text.toLowerCase().includes(w)).length}))
    .sort((a,b)=>b.score-a.score).slice(0,5);
}
