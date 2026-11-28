import {z} from 'zod';
const Id=z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,95}$/);
const unit=z.number().finite().min(0).max(1);
const transform=z.strictObject({x:z.number().finite().min(-10000).max(10000),y:z.number().finite().min(-10000).max(10000),z:z.number().finite().min(-10000).max(10000),scale:z.number().finite().min(.001).max(100),yaw:z.number().finite().min(-Math.PI).max(Math.PI)});
const node=z.strictObject({id:Id,parentId:Id.optional(),kind:z.enum(['group','object','mask','layer']),transform,opacity:unit,visible:z.boolean(),order:z.number().int().min(0).max(4096),maskId:Id.optional(),dependsOn:z.array(Id).max(32),resourceRef:Id.optional()});
export const CompositionGraphSchema=z.strictObject({schemaVersion:z.literal(1),id:Id,nodes:z.array(node).min(1).max(512)});
export function compileCompositionGraph(input:unknown,allowedResources:ReadonlySet<string>){
 const spec=CompositionGraphSchema.parse(input),nodes=new Map(spec.nodes.map(n=>[n.id,n]));
 if(nodes.size!==spec.nodes.length)throw Error('COMPOSITION_DUPLICATE_ID');
 const edges=new Map<string,string[]>(),reverse=new Map<string,Set<string>>();
 for(const n of spec.nodes){
 if(n.resourceRef&&!allowedResources.has(n.resourceRef))throw Error('COMPOSITION_RESOURCE_DENIED');
 if(n.maskId&&nodes.get(n.maskId)?.kind!=='mask')throw Error('COMPOSITION_INVALID_MASK');
 if(n.parentId&&!['group','layer'].includes(nodes.get(n.parentId)?.kind??''))throw Error('COMPOSITION_INVALID_PARENT');
 const deps=[...new Set([n.parentId,n.maskId,...n.dependsOn].filter((v):v is string=>v!==undefined))].sort();
 for(const d of deps){if(!nodes.has(d))throw Error('COMPOSITION_MISSING_DEPENDENCY');const r=reverse.get(d)??new Set<string>();r.add(n.id);reverse.set(d,r);}
 edges.set(n.id,deps);
 }
 const visiting=new Set<string>(),done=new Set<string>(),order:string[]=[];
 function visit(id:string){if(done.has(id))return;if(visiting.has(id))throw Error('COMPOSITION_CYCLE');visiting.add(id);for(const d of edges.get(id)!)visit(d);visiting.delete(id);done.add(id);order.push(id);}
 for(const id of [...nodes.keys()].sort())visit(id);
 type Pose={x:number;y:number;z:number;scale:number;yaw:number;opacity:number;visible:boolean;depth:number};
 const poses=new Map<string,Pose>();
 for(const id of order){const n=nodes.get(id)!,t=n.transform,p=n.parentId?poses.get(n.parentId):undefined,c=Math.cos(p?.yaw??0),s=Math.sin(p?.yaw??0),k=p?.scale??1;
 const pose={x:(p?.x??0)+k*(t.x*c+t.z*s),y:(p?.y??0)+k*t.y,z:(p?.z??0)+k*(-t.x*s+t.z*c),scale:k*t.scale,yaw:(p?.yaw??0)+t.yaw,opacity:(p?.opacity??1)*n.opacity,visible:(p?.visible??true)&&n.visible,depth:(p?.depth??-1)+1};
 if(pose.depth>16||pose.scale<1e-6||pose.scale>1e6||[pose.x,pose.y,pose.z].some(v=>!Number.isFinite(v)||Math.abs(v)>1e8))throw Error('COMPOSITION_WORLD_BUDGET');poses.set(id,pose);}
 function affected(ids:readonly string[]){const dirty=new Set<string>();const queue=[...ids];while(queue.length){const id=queue.pop()!;if(!nodes.has(id))throw Error('COMPOSITION_UNKNOWN_NODE');if(dirty.has(id))continue;dirty.add(id);queue.push(...(reverse.get(id)??[]));}return order.filter(id=>dirty.has(id));}
 return {id:spec.id,order:[...order],nodes:order.map(id=>({...structuredClone(nodes.get(id)!),world:{...poses.get(id)!}})),affected};
}
