import {instantiateConversationTemplate} from './template-engine.js';
import {instantiateExtendedTemplate} from './extended-templates.js';
import {planInterblockContinuity} from './interblock.js';
const families=['editorial','tree','comparison','table','bars','process'] as const;
export function createConversationSpecimen(count:number,reducedMotion=false){
 if(!Number.isSafeInteger(count)||count<3||count>128)throw Error('INVALID_SPECIMEN_COUNT');
 const blocks=families.map((family,i)=>{
 const slots=Array.from({length:count},(_,j)=>({id:'s'+j,role:family==='editorial'?(j?'paragraph':'heading'):family==='tree'?(j?'node':'root'):family==='comparison'?'column':family==='table'?'row':family==='bars'?'bar':'step',...(family==='editorial'||family==='tree'?{depth:family==='tree'&&j?1+j%3:0}:{group:Math.floor(j/4)})}));
 const input={version:1,family,slots,budgetMs:350,reducedMotion};
 const plan=family==='editorial'||family==='tree'?instantiateConversationTemplate(input):instantiateExtendedTemplate(input);
 return {id:'block-'+i,family,input,plan,committedAtMs:i*90};
 });
 const continuity=planInterblockContinuity({version:1,budgetMs:350,reducedMotion,blocks:blocks.map((b,i)=>({id:b.id,family:b.family,committedAtMs:b.committedAtMs,intent:i===0?'intro':i===5?'conclusion':'explain',weight:3}))});
 return {blocks,continuity};
}
export function specimenScrollTrace(){return [0,.05,.15,.5,.85,.95,1,.95,.85,.5,.15,.05,0] as const;}
