import {z} from 'zod';
const Id=z.string().regex(/^[a-z][a-z0-9.-]{0,95}$/);
const Scope=z.strictObject({tenantId:Id,workspaceId:Id});
const Ms=z.number().int().min(0).max(Number.MAX_SAFE_INTEGER);
const Event=z.strictObject({id:Id,scope:Scope,revision:z.number().int().nonnegative(),type:Id,target:Id,atMs:Ms});
const Rule=z.strictObject({id:Id,eventType:Id,target:Id.optional(),compositionRef:Id,durationMs:z.number().int().min(120).max(600000),priority:z.number().int().min(0).max(100),cooldownMs:z.number().int().min(0).max(600000),mode:z.enum(['restart','ignore','replace'])});
export const VisualReactivitySchema=z.strictObject({schemaVersion:z.literal(1),scope:Scope,revision:z.number().int().nonnegative(),rules:z.array(Rule).max(128)});
type Authority={scope:z.infer<typeof Scope>;revision:number;eventTypes:ReadonlySet<string>;targets:ReadonlySet<string>;compositions:ReadonlySet<string>};
export function createVisualReactivity(input:unknown,authority:Authority){
 const spec=VisualReactivitySchema.parse(input),scope=Scope.parse(authority.scope);
 const same=(s:z.infer<typeof Scope>)=>s.tenantId===scope.tenantId&&s.workspaceId===scope.workspaceId;
 if(!same(spec.scope)||spec.revision!==authority.revision)throw Error('REACTIVITY_SCOPE_DENIED');
 const targets=new Set(authority.targets),types=new Set(authority.eventTypes),ids=new Set<string>();
 for(const r of spec.rules){if(ids.has(r.id))throw Error('DUPLICATE_REACTION');ids.add(r.id);
 if(!types.has(r.eventType)||(r.target&&!targets.has(r.target))||!authority.compositions.has(r.compositionRef))throw Error('REACTION_DENIED');}
 const rules=[...spec.rules].sort((a,b)=>b.priority-a.priority||(a.id<b.id?-1:a.id>b.id?1:0));
 type Cue={ruleId:string;eventId:string;target:string;compositionRef:string;startMs:number;endMs:number;priority:number};
 let now=0,active:Cue[]=[];const seen=new Map<string,string>(),last=new Map<string,number>();
 function dispatch(raw:unknown){
 const e=Event.parse(raw);if(!same(e.scope)||e.revision!==spec.revision||!types.has(e.type)||!targets.has(e.target))throw Error('VISUAL_EVENT_DENIED');
 const fingerprint=JSON.stringify(e),old=seen.get(e.id);if(old!==undefined){if(old!==fingerprint)throw Error('EVENT_ID_CONFLICT');return [];}
 if(e.atMs<now)throw Error('STALE_VISUAL_EVENT');if(seen.size>=4096)throw Error('VISUAL_EVENT_BUDGET');
 let next=active.filter(c=>c.endMs>e.atMs);const emitted:Cue[]=[],updates=new Map<string,number>();
 for(const r of rules){if(r.eventType!==e.type||(r.target&&r.target!==e.target))continue;
 const key=r.id+'|'+e.target,previous=last.get(key);if(previous!==undefined&&e.atMs-previous<r.cooldownMs)continue;
 const matching=(c:Cue)=>c.target===e.target&&c.ruleId===r.id;
 if(r.mode==='ignore'&&next.some(matching))continue;
 if(r.mode==='replace'){if(next.some(c=>c.target===e.target&&c.priority>r.priority))continue;next=next.filter(c=>c.target!==e.target||c.priority>r.priority);}
 else next=next.filter(c=>!matching(c));
 const endMs=e.atMs+r.durationMs;if(!Number.isSafeInteger(endMs))throw Error('INVALID_CUE_END');
 const cue={ruleId:r.id,eventId:e.id,target:e.target,compositionRef:r.compositionRef,startMs:e.atMs,endMs,priority:r.priority};next.push(cue);emitted.push(cue);updates.set(key,e.atMs);
 }
 if(next.length>256)throw Error('ACTIVE_CUE_BUDGET');
 now=e.atMs;active=next;seen.set(e.id,fingerprint);for(const [k,v] of updates)last.set(k,v);
 return structuredClone(emitted.filter(c=>active.includes(c)));
 }
 function advance(ms:number){const t=Ms.parse(ms);if(t<now)throw Error('STALE_VISUAL_CLOCK');now=t;active=active.filter(c=>c.endMs>now);return snapshot();}
 function snapshot(){return {timeMs:now,cues:active.map(c=>({...c,localMs:now-c.startMs}))};}
 return {dispatch,advance,snapshot};
}
