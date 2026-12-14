export type Thread<M> = {id:string; version:number; updated:number; archived:boolean; messages:M[]};
export function newThread<M>(version:number):Thread<M> {
  return {id:crypto.randomUUID(),version,updated:Date.now(),archived:false,messages:[]};
}
export function changeThread<M>(threads:Thread<M>[], id:string, action:"archive"|"restore"|"delete") {
  return action === "delete" ? threads.filter(t=>t.id!==id) : threads.map(t=>t.id===id?{...t,archived:action==="archive"}:t);
}
