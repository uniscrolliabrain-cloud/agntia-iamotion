import {z} from 'zod';
import {planCascade} from './temporal-core.js';
import {compileConversationScore} from './score-compiler.js';
const roles={comparison:['heading','column','metric','note'],table:['heading','header','row','note'],bars:['heading','axis','bar','label','note'],process:['heading','step','edge','note']} as const;
const Input=z.strictObject({version:z.literal(1),family:z.enum(['comparison','table','bars','process']),slots:z.array(z.strictObject({id:z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,95}$/),role:z.enum(['heading','column','metric','note','header','row','axis','bar','label','step','edge']),group:z.number().int().min(0).max(127)})).min(1).max(128),budgetMs:z.number().int().min(0).max(1200),reducedMotion:z.boolean()});
export function instantiateExtendedTemplate(input:unknown){
 const s=Input.parse(input),allowed:readonly string[]=roles[s.family];
 if(s.slots.some(x=>!allowed.includes(x.role)))throw Error('INVALID_FAMILY_ROLE');
 const required={comparison:'column',table:'row',bars:'bar',process:'step'}[s.family];
 if(!s.slots.some(x=>x.role===required))throw Error('MISSING_FAMILY_CONTENT');
 const ids=s.slots.map(x=>x.id);
 if(new Set(ids).size!==ids.length)throw Error('DUPLICATE_SLOT');
 const groups=[...new Set(s.slots.map(x=>x.group))].sort((a,b)=>a-b);
 const p=planCascade(groups.length,160,40,s.budgetMs);
 const discovery=s.slots.map(x=>({slot:x.id,group:x.group,property:x.role==='edge'?'connection-progress' as const:'ornamental-opacity' as const}));
 const cues=s.reducedMotion||p.durationMs===0?[]:discovery.map((x,i)=>({id:'cue-'+i,slot:x.slot,property:x.property,durationMs:p.durationMs,offsetMs:p.startsMs[groups.indexOf(x.group)],after:[],priority:1}));
 return {family:s.family,slots:ids,arrival:compileConversationScore({version:1,slots:ids,budgetMs:s.budgetMs,cues}),discovery,reducedMotion:s.reducedMotion,groupCount:groups.length};
}
