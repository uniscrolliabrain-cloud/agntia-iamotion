import {z} from 'zod';
const Id=z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,95}$/);
const Value=z.union([z.number().finite(),z.boolean(),z.string().max(512)]);
const Params=z.record(Id,Value).refine(p=>Object.keys(p).length<=128,'EDIT_PARAMETER_BUDGET');
const Operation=z.strictObject({id:Id,instrument:Id,target:Id,parameters:Params,enabled:z.boolean()});
const Edit=z.discriminatedUnion('kind',[
 z.strictObject({kind:z.literal('insert'),operation:Operation,index:z.number().int().nonnegative()}),
 z.strictObject({kind:z.literal('remove'),id:Id}),
 z.strictObject({kind:z.literal('move'),id:Id,index:z.number().int().nonnegative()}),
 z.strictObject({kind:z.literal('update'),id:Id,parameters:Params}),
 z.strictObject({kind:z.literal('enable'),id:Id,enabled:z.boolean()})
]);
const Batch=z.strictObject({expectedRevision:z.number().int().nonnegative(),edits:z.array(Edit).min(1).max(128)});
type Op=z.infer<typeof Operation>;
export interface EditInstrument<State>{validate(parameters:Readonly<Op['parameters']>,target:string):void;apply(state:State,operation:Readonly<Op>):State}
export function createNonDestructiveRuntime<State>(original:State,targets:ReadonlySet<string>,instruments:ReadonlyMap<string,EditInstrument<State>>,validateState?:(state:State)=>void){
 const source=structuredClone(original),allowed=new Set(targets),registry=new Map([...instruments].map(([id,instrument])=>[id,{validate:instrument.validate.bind(instrument),apply:instrument.apply.bind(instrument)}]));
 let revision=0,stack:Op[]=[],closed=false,busy=false;const versions=new Map<number,Op[]>([[0,[]]]);
 const guard=()=>{if(closed)throw Error('EDIT_RUNTIME_CLOSED');if(busy)throw Error('EDIT_REENTRANT');};
 function evaluate(ops:Op[]){busy=true;try{let state=structuredClone(source);for(const op of ops){const instrument=registry.get(op.instrument);if(!instrument||!allowed.has(op.target))throw Error('EDIT_AUTHORITY_DENIED');if(Object.keys(op.parameters).length>128)throw Error('EDIT_PARAMETER_BUDGET');instrument.validate(structuredClone(op.parameters),op.target);if(op.enabled)state=instrument.apply(state,structuredClone(op));}validateState?.(structuredClone(state));return structuredClone(state);}finally{busy=false;}}
 evaluate([]);
 function commit(input:unknown){guard();const batch=Batch.parse(input);if(batch.expectedRevision!==revision)throw Error('EDIT_STALE_REVISION');if(versions.size>=256)throw Error('EDIT_HISTORY_BUDGET');const next=structuredClone(stack);
 for(const edit of batch.edits){if(edit.kind==='insert'){if(next.some(o=>o.id===edit.operation.id)||edit.index>next.length)throw Error('EDIT_INSERT_DENIED');next.splice(edit.index,0,edit.operation);continue;}const i=next.findIndex(o=>o.id===edit.id);if(i<0)throw Error('EDIT_UNKNOWN_OPERATION');if(edit.kind==='remove')next.splice(i,1);else if(edit.kind==='move'){if(edit.index>=next.length)throw Error('EDIT_INDEX');const [op]=next.splice(i,1);next.splice(edit.index,0,op!);}else if(edit.kind==='update')next[i]!.parameters=edit.parameters;else next[i]!.enabled=edit.enabled;}
 if(next.length>256)throw Error('EDIT_STACK_BUDGET');const state=evaluate(next);stack=next;versions.set(++revision,structuredClone(next));return {revision,state};}
 function sample(at=revision){guard();const ops=versions.get(at);if(!ops)throw Error('EDIT_UNKNOWN_REVISION');return evaluate(ops);}
 return {commit,sample,snapshot(){guard();return {revision,operations:structuredClone(stack)};},dispose(){if(busy)throw Error('EDIT_REENTRANT');closed=true;versions.clear();stack=[];}};
}
