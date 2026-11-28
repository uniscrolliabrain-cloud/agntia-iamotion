import {z} from 'zod';
const Id=z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,95}$/);
const unit=z.number().finite().min(0).max(1);
const transform=z.strictObject({x:z.number().finite().min(-10000).max(10000),y:z.number().finite().min(-10000).max(10000),z:z.number().finite().min(-10000).max(10000),scale:z.number().finite().min(.001).max(100),yaw:z.number().finite().min(-Math.PI).max(Math.PI)});
const offset=z.number().finite().min(-10000).max(10000);
const Constraint=z.discriminatedUnion('kind',[
 z.strictObject({kind:z.literal('anchor'),target:Id,offset:z.tuple([offset,offset,offset]),space:z.enum(['world','target'])}),
 z.strictObject({kind:z.literal('align'),target:Id,axis:z.enum(['x','y','z']),offset}),
 z.strictObject({kind:z.literal('distance'),target:Id,distance:z.number().finite().min(0).max(10000),direction:z.tuple([offset,offset,offset])}),
 z.strictObject({kind:z.literal('orbit'),target:Id,radius:z.number().finite().min(0).max(10000),angle:z.number().finite().min(-Math.PI*2).max(Math.PI*2),height:offset}),
 z.strictObject({kind:z.literal('face'),target:Id,offset:z.number().finite().min(-Math.PI).max(Math.PI)})
]);
const node=z.strictObject({id:Id,parentId:Id.optional(),kind:z.enum(['group','object','mask','layer']),transform,opacity:unit,visible:z.boolean(),order:z.number().int().min(0).max(4096),maskId:Id.optional(),dependsOn:z.array(Id).max(32),resourceRef:Id.optional(),constraints:z.array(Constraint).max(8).optional()});
export const CompositionGraphSchema=z.strictObject({schemaVersion:z.literal(1),id:Id,nodes:z.array(node).min(1).max(512)});
type CachedPose={x:number;y:number;z:number;scale:number;yaw:number;opacity:number;visible:boolean;depth:number};
function compileGraph(input:unknown,allowedResources:ReadonlySet<string>,cache?:ReadonlyMap<string,CachedPose>,dirty?:ReadonlySet<string>){
 const spec=CompositionGraphSchema.parse(input),nodes=new Map(spec.nodes.map(n=>[n.id,n]));
 if(nodes.size!==spec.nodes.length)throw Error('COMPOSITION_DUPLICATE_ID');
 const edges=new Map<string,string[]>(),reverse=new Map<string,Set<string>>();
 for(const n of spec.nodes){
 if(n.resourceRef&&!allowedResources.has(n.resourceRef))throw Error('COMPOSITION_RESOURCE_DENIED');
 if(n.maskId&&nodes.get(n.maskId)?.kind!=='mask')throw Error('COMPOSITION_INVALID_MASK');
 if(n.parentId&&!['group','layer'].includes(nodes.get(n.parentId)?.kind??''))throw Error('COMPOSITION_INVALID_PARENT');
 const deps=[...new Set([n.parentId,n.maskId,...n.dependsOn,...(n.constraints??[]).map(c=>c.target)].filter((v):v is string=>v!==undefined))].sort();
 for(const d of deps){if(!nodes.has(d))throw Error('COMPOSITION_MISSING_DEPENDENCY');const r=reverse.get(d)??new Set<string>();r.add(n.id);reverse.set(d,r);}
 edges.set(n.id,deps);
 }
 const visiting=new Set<string>(),done=new Set<string>(),order:string[]=[];
 function visit(id:string){if(done.has(id))return;if(visiting.has(id))throw Error('COMPOSITION_CYCLE');visiting.add(id);for(const d of edges.get(id)!)visit(d);visiting.delete(id);done.add(id);order.push(id);}
 for(const id of [...nodes.keys()].sort())visit(id);
 type Pose={x:number;y:number;z:number;scale:number;yaw:number;opacity:number;visible:boolean;depth:number};
 const poses=new Map<string,Pose>();
 for(const id of order){const cached=cache?.get(id);if(cached&&!dirty?.has(id)){poses.set(id,{...cached});continue;}const n=nodes.get(id)!,t=n.transform,p=n.parentId?poses.get(n.parentId):undefined,c=Math.cos(p?.yaw??0),s=Math.sin(p?.yaw??0),k=p?.scale??1;
 const pose={x:(p?.x??0)+k*(t.x*c+t.z*s),y:(p?.y??0)+k*t.y,z:(p?.z??0)+k*(-t.x*s+t.z*c),scale:k*t.scale,yaw:(p?.yaw??0)+t.yaw,opacity:(p?.opacity??1)*n.opacity,visible:(p?.visible??true)&&n.visible,depth:(p?.depth??-1)+1};
 for(const constraint of n.constraints??[]){
 const target=poses.get(constraint.target)!;
 switch(constraint.kind){
 case 'anchor':{const [x,y,z]=constraint.offset,a=constraint.space==='target'?target.yaw:0,k=constraint.space==='target'?target.scale:1;pose.x=target.x+k*(x*Math.cos(a)+z*Math.sin(a));pose.y=target.y+k*y;pose.z=target.z+k*(-x*Math.sin(a)+z*Math.cos(a));break;}
 case 'align':pose[constraint.axis]=target[constraint.axis]+constraint.offset;break;
 case 'distance':{const [x,y,z]=constraint.direction,len=Math.hypot(x,y,z);if(len<1e-9)throw Error('COMPOSITION_ZERO_DIRECTION');pose.x=target.x+x/len*constraint.distance;pose.y=target.y+y/len*constraint.distance;pose.z=target.z+z/len*constraint.distance;break;}
 case 'orbit':pose.x=target.x+constraint.radius*Math.cos(constraint.angle);pose.z=target.z+constraint.radius*Math.sin(constraint.angle);pose.y=target.y+constraint.height;break;
 case 'face':{const x=target.x-pose.x,z=target.z-pose.z;if(Math.hypot(x,z)>1e-9)pose.yaw=Math.atan2(x,z)+constraint.offset;break;}
 }
 }
 if(pose.depth>16||pose.scale<1e-6||pose.scale>1e6||[pose.x,pose.y,pose.z].some(v=>!Number.isFinite(v)||Math.abs(v)>1e8))throw Error('COMPOSITION_WORLD_BUDGET');poses.set(id,pose);}
 function affected(ids:readonly string[]){const dirty=new Set<string>();const queue=[...ids];while(queue.length){const id=queue.pop()!;if(!nodes.has(id))throw Error('COMPOSITION_UNKNOWN_NODE');if(dirty.has(id))continue;dirty.add(id);queue.push(...(reverse.get(id)??[]));}return order.filter(id=>dirty.has(id));}
 return {id:spec.id,order:[...order],nodes:order.map(id=>({...structuredClone(nodes.get(id)!),world:{...poses.get(id)!}})),affected};
}

export function compileCompositionGraph(input:unknown,allowedResources:ReadonlySet<string>){return compileGraph(input,allowedResources);}
const Patch=z.strictObject({id:Id,transform:transform.partial().strict().optional(),opacity:unit.optional(),visible:z.boolean().optional(),order:z.number().int().min(0).max(4096).optional(),constraints:z.array(Constraint).max(8).optional()});
const Update=z.strictObject({expectedRevision:z.number().int().nonnegative(),patches:z.array(Patch).min(1).max(512)});
export function createIncrementalComposition(input:unknown,allowedResources:ReadonlySet<string>){
 const authority=new Set(allowedResources);let spec=CompositionGraphSchema.parse(input),plan=compileGraph(spec,authority),revision=0,closed=false;
 let versions=new Map(plan.order.map(id=>[id,0]));
 const guard=()=>{if(closed)throw Error('COMPOSITION_CLOSED');};
 function snapshot(){guard();return {revision,nodes:structuredClone(plan.nodes),nodeRevisions:Object.fromEntries(versions)};}
 function update(input:unknown){guard();const batch=Update.parse(input);if(batch.expectedRevision!==revision)throw Error('COMPOSITION_STALE_REVISION');
 const next=structuredClone(spec),byId=new Map(next.nodes.map(n=>[n.id,n])),seen=new Set<string>(),changed:string[]=[];
 for(const p of batch.patches){const n=byId.get(p.id);if(!n||seen.has(p.id))throw Error('COMPOSITION_INVALID_PATCH');seen.add(p.id);const before=JSON.stringify(n);if(p.transform)n.transform={...n.transform,...p.transform};if(p.opacity!==undefined)n.opacity=p.opacity;if(p.visible!==undefined)n.visible=p.visible;if(p.order!==undefined)n.order=p.order;if(p.constraints!==undefined)n.constraints=p.constraints;if(before!==JSON.stringify(n))changed.push(p.id);}
 if(!changed.length)return {...snapshot(),evaluated:[],reused:plan.order.length};
 const affected=plan.affected(changed),dirty=new Set(affected),cache=new Map(plan.nodes.map(n=>[n.id,n.world]));
 const topologyChanged=batch.patches.some(p=>p.constraints!==undefined&&changed.includes(p.id));
 const candidate=topologyChanged?compileGraph(next,authority):compileGraph(next,authority,cache,dirty);
 if(topologyChanged){affected.splice(0,affected.length,...candidate.order);}
 spec=next;plan=candidate;revision++;for(const id of affected)versions.set(id,revision);
 return {...snapshot(),evaluated:affected,reused:plan.order.length-affected.length};}
 return {snapshot,update,dispose(){closed=true;versions.clear();}};
}
