import {z} from 'zod';
import type {ConversationPlan} from './plan.js';
import type {createTemplateRegistry} from './template-registry.js';
import type {CompiledCue} from './score-compiler.js';
const id=z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,95}$/);
const Request=z.strictObject({templateId:id,templateVersion:z.number().int().positive(),slots:z.array(z.strictObject({id,role:id})).max(128),reducedMotion:z.boolean()});
export function bindPrecompiledPlan(registry:ReturnType<typeof createTemplateRegistry>,input:unknown):ConversationPlan{
 const s=Request.parse(input),ids=s.slots.map(x=>x.id);
 if(new Set(ids).size!==ids.length)throw Error('DUPLICATE_SLOT');
 const bound=registry.bind(s.templateId,s.templateVersion,s.slots,s.reducedMotion);
 const discovery:ConversationPlan['discovery'][number][]=[];
 const cues:CompiledCue[]=[];
 for(const [i,x] of s.slots.entries()){
 const tracks=bound.kind==='compiled'?bound.tracks.filter(t=>t.role===x.role):[];
 const selected=tracks.length?tracks:[{property:x.role==='edge'?'connection-progress' as const:'ornamental-opacity' as const,offsetMs:0,durationMs:bound.kind==='compiled'?bound.timeline.durationMs:0}];
 for(const t of selected){
 discovery.push({slot:x.id,group:i,property:t.property});
 if(bound.kind!=='compiled'||bound.timeline.durationMs===0)continue;
 const offset=Math.min(t.offsetMs,bound.timeline.durationMs),durationMs=Math.min(t.durationMs,bound.timeline.durationMs-offset);
 const startMs=bound.timeline.startsMs[i]+offset;
 cues.push({id:'cue-'+cues.length,slot:x.id,property:t.property,priority:1,after:[],offsetMs:startMs,durationMs,startMs,endMs:startMs+durationMs});
 }
 }
 return {family:s.templateId,slots:ids,arrival:{version:1,cues,durationMs:Math.max(0,...cues.map(c=>c.endMs))},discovery,reducedMotion:bound.kind==='static',groupCount:ids.length};
}
