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
 const discovery=s.slots.map((x,i)=>({slot:x.id,group:i,property:x.role==='edge'?'connection-progress' as const:'ornamental-opacity' as const}));
 const cues:CompiledCue[]=bound.kind==='compiled'&&bound.timeline.durationMs>0?discovery.map((x,i)=>({id:'cue-'+i,slot:x.slot,property:x.property,priority:1,after:[],offsetMs:bound.timeline.startsMs[i],durationMs:bound.timeline.durationMs,startMs:bound.timeline.startsMs[i],endMs:bound.timeline.startsMs[i]+bound.timeline.durationMs})):[];
 return {family:s.templateId,slots:ids,arrival:{version:1,cues,durationMs:bound.kind==='compiled'?bound.timeline.totalMs:0},discovery,reducedMotion:bound.kind==='static',groupCount:ids.length};
}
