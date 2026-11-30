import {z} from 'zod';
import {planCascade} from './temporal-core.js';
const id=z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,95}$/);
const Block=z.strictObject({id,family:z.enum(['editorial','tree','comparison','table','bars','process']),intent:z.enum(['intro','explain','evidence','transition','conclusion']),weight:z.number().int().min(1).max(5),committedAtMs:z.number().finite().min(0)});
const Input=z.strictObject({version:z.literal(1),blocks:z.array(Block).max(128),budgetMs:z.number().int().min(0).max(1200),reducedMotion:z.boolean()});
export function planInterblockContinuity(input:unknown){
 const s=Input.parse(input);
 if(new Set(s.blocks.map(b=>b.id)).size!==s.blocks.length)throw Error('DUPLICATE_BLOCK');
 if(s.blocks.some((b,i)=>i>0&&b.committedAtMs<s.blocks[i-1].committedAtMs))throw Error('NON_MONOTONIC_COMMIT');
 const cascade=planCascade(s.blocks.length,180,35,s.reducedMotion?0:s.budgetMs);
 const origin=s.blocks[0]?.committedAtMs??0;
 return s.blocks.map((b,i)=>{
  const previous=s.blocks[i-1];
  const elapsed=b.committedAtMs-origin;
  const delayMs=Math.max(0,cascade.startsMs[i]-elapsed);
  const durationMs=Math.min(cascade.durationMs,Math.max(0,s.budgetMs-delayMs));
  const motif=b.intent==='evidence'?'precision':b.intent==='conclusion'?'resolution':'continuity';
  return {id:b.id,previousId:previous?.id??null,motif,delayMs,durationMs,accent:s.reducedMotion?0:b.weight/5,transition:s.reducedMotion?'static':previous?.family===b.family?'echo':'bridge',discoveryOrder:i};
 });
}
