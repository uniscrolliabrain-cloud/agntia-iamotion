import {z} from 'zod';
const Id=z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,95}$/);
const Ref=z.string().min(1).max(256);
const Scope=z.strictObject({tenantId:Id,workspaceId:Id});
const Desk=z.enum(['composition','choreography','optics','sculpture','spatial','direction']);
const Mode=z.enum(['original','live','compare','geometry','isolated','context','revision','camera']);
const Resource=z.strictObject({id:Id,kind:z.enum(['icon','image','component','scene','infographic','video']),label:z.string().min(1).max(160),originalRef:Ref,contextRefs:z.array(Ref).max(32)});
const Monitor=z.strictObject({mode:Mode,contextRef:Ref.optional(),revision:z.number().int().nonnegative().optional()});
const Parameter=z.union([z.number().finite(),z.boolean(),z.string().max(512)]);
const Change=z.strictObject({instrument:Id,parameters:z.record(Id,Parameter),instruction:z.string().max(4000).optional(),actorId:Id,atMs:z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER),resultRef:Ref.optional()});
export const StudioProjectSchema=z.strictObject({schemaVersion:z.literal(1),id:Id,scope:Scope,resources:z.array(Resource).min(1).max(64),activeResourceId:Id});
type Authority={scope:z.infer<typeof Scope>;refs:ReadonlySet<string>;actors:ReadonlySet<string>;instruments:ReadonlySet<string>};
export function createStudioProjectSession(input:unknown,authority:Authority){
 const spec=StudioProjectSchema.parse(input);
 if(spec.scope.tenantId!==authority.scope.tenantId||spec.scope.workspaceId!==authority.scope.workspaceId)throw Error('STUDIO_SCOPE_DENIED');
 const refs=new Set(authority.refs),actors=new Set(authority.actors),instruments=new Set(authority.instruments);
 const resources=new Map(spec.resources.map(r=>[r.id,r]));
 if(resources.size!==spec.resources.length||!resources.has(spec.activeResourceId))throw Error('INVALID_STUDIO_RESOURCES');
 for(const r of resources.values())for(const ref of [r.originalRef,...r.contextRefs])if(!refs.has(ref))throw Error('STUDIO_REFERENCE_DENIED');
 type Entry=z.infer<typeof Change>&{revision:number;resourceId:string;desk:z.infer<typeof Desk>};
 const history:Entry[]=[];let active=spec.activeResourceId,revision=0,closed=false;
 const monitors=new Map(Desk.options.map(d=>[d,{mode:'live'} as z.infer<typeof Monitor>]));
 const guard=()=>{if(closed)throw Error('STUDIO_CLOSED');};
 function snapshot(){guard();return structuredClone({projectId:spec.id,scope:spec.scope,revision,resource:resources.get(active)!,monitors:Object.fromEntries(monitors),history:history.filter(h=>h.resourceId===active)});}
 function selectResource(id:string){guard();if(!resources.has(id))throw Error('STUDIO_RESOURCE_DENIED');active=id;for(const d of Desk.options)monitors.set(d,{mode:'live'});return snapshot();}
 function setMonitor(desk:unknown,input:unknown){guard();const d=Desk.parse(desk),m=Monitor.parse(input),r=resources.get(active)!;
 if(m.contextRef&&!r.contextRefs.includes(m.contextRef))throw Error('MONITOR_CONTEXT_DENIED');
 if(m.mode==='context'&&!m.contextRef)throw Error('MONITOR_CONTEXT_REQUIRED');
 if(m.mode==='revision'&&(m.revision===undefined||m.revision!==0&&!history.some(h=>h.resourceId===active&&h.revision===m.revision)))throw Error('MONITOR_REVISION_DENIED');
 monitors.set(d,m);return snapshot();}
 function commit(expectedRevision:number,resourceId:string,desk:unknown,input:unknown){guard();if(expectedRevision!==revision||resourceId!==active)throw Error('STUDIO_STALE_EDIT');
 const d=Desk.parse(desk),c=Change.parse(input);
 if(!actors.has(c.actorId)||!instruments.has(c.instrument)||c.resultRef&&!refs.has(c.resultRef))throw Error('STUDIO_CHANGE_DENIED');
 if(Object.keys(c.parameters).length>128||history.length>=4096)throw Error('STUDIO_HISTORY_BUDGET');
 if(history.length&&c.atMs<history[history.length-1].atMs)throw Error('STUDIO_STALE_CLOCK');
 history.push({...c,resourceId:active,desk:d,revision:++revision});return snapshot();}
 function exportProject(){guard();return structuredClone({spec:{...spec,activeResourceId:active},revision,history,monitors:Object.fromEntries(monitors)});}
 return {snapshot,selectResource,setMonitor,commit,exportProject,dispose(){closed=true;history.length=0;monitors.clear();resources.clear();}};
}
