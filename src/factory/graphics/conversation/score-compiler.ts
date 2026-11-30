import {z} from 'zod';
const id=z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,95}$/);
const ms=z.number().int().min(0).max(60000);
const Cue=z.strictObject({id,slot:id,property:z.enum(['ornamental-opacity','translate-y','connection-progress','light-intensity']),durationMs:ms,offsetMs:ms,after:z.array(id).max(32),priority:z.number().int().min(0).max(3)});
export const ConversationScoreSchema=z.strictObject({version:z.literal(1),slots:z.array(id).max(4096),budgetMs:ms,cues:z.array(Cue).max(1024)});
export type ScoreCue=z.infer<typeof Cue>;
export type CompiledCue=ScoreCue & {startMs:number;endMs:number};
export function compileConversationScore(input:unknown){
 const s=ConversationScoreSchema.parse(input);
 const slots=new Set(s.slots), pending=new Map<string,ScoreCue>(), done=new Map<string,CompiledCue>();
 if(slots.size!==s.slots.length)throw Error('DUPLICATE_SLOT');
 for(const c of s.cues){
  if(pending.has(c.id))throw Error('DUPLICATE_CUE');
  if(!slots.has(c.slot))throw Error('UNKNOWN_SLOT');
  if(new Set(c.after).size!==c.after.length)throw Error('DUPLICATE_DEPENDENCY');
  pending.set(c.id,c);
 }
 for(const c of pending.values())for(const dep of c.after)if(!pending.has(dep))throw Error('UNKNOWN_DEPENDENCY');
 const channels=new Map<string,CompiledCue[]>();
 while(pending.size){
  const ready=[...pending.values()].filter(c=>c.after.every(d=>done.has(d))).sort((a,b)=>a.priority-b.priority||(a.id<b.id?-1:a.id>b.id?1:0));
  if(!ready.length)throw Error('CUE_CYCLE');
  for(const c of ready){
   const startMs=Math.max(0,...c.after.map(d=>done.get(d)!.endMs))+c.offsetMs,endMs=startMs+c.durationMs;
   if(endMs>s.budgetMs)throw Error('SCORE_BUDGET');
   const compiled={...c,startMs,endMs};
   const key=JSON.stringify([c.slot,c.property]),previous=channels.get(key)??[];
   if(previous.some(p=>p.startMs===startMs||p.startMs<endMs&&startMs<p.endMs))throw Error('CHANNEL_CONFLICT');
   previous.push(compiled);channels.set(key,previous);done.set(c.id,compiled);pending.delete(c.id);
  }
 }
 const cues=[...done.values()].sort((a,b)=>a.startMs-b.startMs||a.priority-b.priority||(a.id<b.id?-1:a.id>b.id?1:0));
 return {version:1 as const,cues,durationMs:Math.max(0,...cues.map(c=>c.endMs))};
}
