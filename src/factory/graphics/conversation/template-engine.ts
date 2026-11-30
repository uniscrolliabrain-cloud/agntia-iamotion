import {z} from 'zod';
import {planCascade} from './temporal-core.js';
import {compileConversationScore} from './score-compiler.js';
const id=z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,95}$/);
const Slot=z.strictObject({id,role:z.enum(['heading','paragraph','root','node','edge']),depth:z.number().int().min(0).max(16)});
export const ConversationTemplateInput=z.strictObject({version:z.literal(1),family:z.enum(['editorial','tree']),slots:z.array(Slot).min(1).max(128),budgetMs:z.number().int().min(0).max(1200),reducedMotion:z.boolean()});
export function instantiateConversationTemplate(input:unknown){
 const s=ConversationTemplateInput.parse(input);
 const ids=s.slots.map(x=>x.id);
 if(new Set(ids).size!==ids.length)throw Error('DUPLICATE_SLOT');
 if(s.family==='editorial'&&s.slots.some(x=>!['heading','paragraph'].includes(x.role)||x.depth!==0))throw Error('INVALID_EDITORIAL_SLOT');
 if(s.family==='tree'&&(s.slots.filter(x=>x.role==='root'&&x.depth===0).length!==1||s.slots.some(x=>!['root','node','edge'].includes(x.role)||(x.role==='root'?x.depth!==0:x.depth===0))))throw Error('INVALID_TREE_SLOT');
 const ordered=s.family==='tree'?[...s.slots].sort((a,b)=>a.depth-b.depth||Number(a.role!=='edge')-Number(b.role!=='edge')):s.slots;
 const groupKeys=ordered.map((x,i)=>s.family==='tree'?x.depth:Math.floor(i/4));
 const groups=[...new Set(groupKeys)];
 const p=planCascade(groups.length,160,45,s.budgetMs);
 const cues=s.reducedMotion||p.durationMs===0?[]:ordered.map((x,i)=>({id:'cue-'+i,slot:x.id,property:x.role==='edge'?'connection-progress':'ornamental-opacity',durationMs:p.durationMs,offsetMs:p.startsMs[groups.indexOf(groupKeys[i])],after:[],priority:1}));
 const arrival=compileConversationScore({version:1,slots:ids,budgetMs:s.budgetMs,cues});
 const discovery=ordered.map((x,i)=>({slot:x.id,group:groupKeys[i],property:x.role==='edge'?'connection-progress' as const:'ornamental-opacity' as const}));
 return {family:s.family,slots:ids,arrival,discovery,reducedMotion:s.reducedMotion,groupCount:groups.length};
}
