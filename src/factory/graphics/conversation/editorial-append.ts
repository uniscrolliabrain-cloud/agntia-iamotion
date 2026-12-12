import {z} from 'zod';
import {instantiateConversationPlan,type ConversationPlan} from './plan.js';

// Presenter supplies identity, representation choice and provenance; this is a
// bounded local projection of an append-only committed snapshot, not a reducer
// for canonical facts, a renderer, a scheduler or an authorization boundary.
const Id=z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,95}$/);
const Ref=z.string().min(1).max(200);
const Slot=z.strictObject({id:Id,sourceRefs:z.array(Ref).min(1).max(8),role:z.string().min(1).max(32),depth:z.number().int().min(0).max(16).optional(),group:z.number().int().min(0).max(127).optional()});
const Block=z.strictObject({id:Id,slots:z.array(Slot).min(1).max(128),family:z.enum(['flow','editorial','tree','comparison','table','bars','process']),budgetMs:z.number().int().min(0).max(1200),reducedMotion:z.boolean()});
const Snapshot=z.strictObject({schemaVersion:z.literal(1),messageId:Id,revision:z.number().int().min(0).max(Number.MAX_SAFE_INTEGER-1),blocks:z.array(Block).max(128)});
type Block=z.infer<typeof Block>;
type Snapshot=z.infer<typeof Snapshot>;
function validateSnapshot(raw:unknown):Snapshot{
 const s=Snapshot.parse(raw),ids=new Set<string>();let count=0;
 for(const b of s.blocks){
  if(ids.has(b.id))throw Error('EDITORIAL_DUPLICATE_BLOCK');ids.add(b.id);
  const local=new Set<string>();
  for(const slot of b.slots){
   if(local.has(slot.id))throw Error('EDITORIAL_DUPLICATE_SLOT');local.add(slot.id);
   if(new Set(slot.sourceRefs).size!==slot.sourceRefs.length)throw Error('EDITORIAL_DUPLICATE_SOURCE');
   if(b.family==='flow'){
    if(slot.depth!==undefined||slot.group!==undefined)throw Error('EDITORIAL_FLOW_FIELDS');
   }else if(b.family==='editorial'||b.family==='tree'){
    if(slot.depth===undefined||slot.group!==undefined)throw Error('EDITORIAL_SLOT_FIELDS');
   }else if(slot.group===undefined||slot.depth!==undefined)throw Error('EDITORIAL_SLOT_FIELDS');
  }
  count+=b.slots.length;if(count>512)throw Error('EDITORIAL_SLOT_LIMIT');
  if(b.family==='flow'&&b.budgetMs!==0)throw Error('EDITORIAL_FLOW_BUDGET');
 }
 return s;
}
export interface EditorialAdmission {
 blockId:string;generation:number;readingOrder:readonly string[];
 sourceMap:readonly {slotId:string;sourceRefs:readonly string[]}[];
 motion:ConversationPlan|null;
}
function admit(b:Block,revision:number):EditorialAdmission{
 const slots=b.slots.map(({id,role,depth,group})=>b.family==='editorial'||b.family==='tree'?{id,role,depth}:{id,role,group});
 const motion=b.family==='flow'?null:instantiateConversationPlan({version:1,family:b.family,slots,budgetMs:b.budgetMs,reducedMotion:b.reducedMotion});
 return {blockId:b.id,generation:revision,readingOrder:b.slots.map(s=>s.id),sourceMap:b.slots.map(s=>({slotId:s.id,sourceRefs:[...s.sourceRefs]})),motion};
}
/**
 * previous is the last accepted snapshot supplied by the host. A null previous
 * denotes a fresh surface, not replay/hydration of history.
 * No mutation, DOM, content storage or automatic selection. On rejection the
 * host retains its prior view; corrections and user edits use Presenter policy.
 */
export function projectEditorialAppend(previous:unknown,next:unknown){
 const n=validateSnapshot(next),p=previous===null?null:validateSnapshot(previous);
 if(!p&&n.revision!==0)throw Error('EDITORIAL_INITIAL_REVISION');
 if(p&&n.messageId!==p.messageId)throw Error('EDITORIAL_MESSAGE_MISMATCH');
 if(p&&n.revision===p.revision){
  if(JSON.stringify(n)!==JSON.stringify(p))throw Error('EDITORIAL_REVISION_CONFLICT');
  return {messageId:n.messageId,revision:n.revision,retainedBlockIds:p.blocks.map(b=>b.id),admissions:[] as EditorialAdmission[]};
 }
 if(p&&n.revision!==p.revision+1)throw Error('EDITORIAL_REVISION_GAP');
 const count=p?.blocks.length??0;
 if(n.blocks.length<count)throw Error('EDITORIAL_PREFIX_CHANGED');
 for(let i=0;i<count;i++)if(JSON.stringify(p!.blocks[i])!==JSON.stringify(n.blocks[i]))throw Error('EDITORIAL_PREFIX_CHANGED');
 // Only newly appended blocks get a motion plan; retained blocks are not replayed.
 const admissions=n.blocks.slice(count).map(b=>admit(b,n.revision));
 return {messageId:n.messageId,revision:n.revision,retainedBlockIds:n.blocks.slice(0,count).map(b=>b.id),admissions};
}
