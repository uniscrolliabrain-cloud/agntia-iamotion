import {z} from 'zod';
import {planCascade} from './temporal-core.js';
const Id=z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,95}$/);
const Track=z.strictObject({role:Id,property:z.enum(['ornamental-opacity','translate-y','connection-progress','light-intensity']),offsetMs:z.number().int().min(0).max(1200),durationMs:z.number().int().min(0).max(1200)});
export const TemplateArtifactSchema=z.strictObject({schemaVersion:z.literal(1),id:Id,version:z.number().int().positive().max(2147483647),roles:z.array(Id).min(1).max(32),durationMs:z.number().int().min(0).max(1200),staggerMs:z.number().int().min(0).max(200),budgetMs:z.number().int().min(0).max(1200),maxSlots:z.number().int().min(1).max(128),tracks:z.array(Track).max(128).optional()});
type Artifact=z.infer<typeof TemplateArtifactSchema>;
export function createTemplateRegistry(inputs:readonly unknown[]){
 if(inputs.length>256)throw Error('REGISTRY_CAPACITY');
 const registry=new Map<string,Artifact>();
 // Bounded LRU across exact template versions and cardinalities. Compile only on binding,
 // never on a frame; admission is O(slot count), and cached arrays are never exposed.
 const timelines=new Map<string,ReturnType<typeof planCascade>>();
 const cacheLimit=256;
 for(const input of inputs){
 const a=TemplateArtifactSchema.parse(input),key=a.id+'@'+a.version;
 if(registry.has(key)||new Set(a.roles).size!==a.roles.length)throw Error('DUPLICATE_TEMPLATE');
 const channels=new Set<string>();
 for(const t of a.tracks??[]){const k=t.role+':'+t.property;if(!a.roles.includes(t.role)||channels.has(k)||t.offsetMs+t.durationMs>a.durationMs)throw Error('INVALID_TEMPLATE_TRACK');channels.add(k);}
 registry.set(key,a);
 }
 return {bind(id:string,version:number,slots:readonly {id:string;role:string}[],reduced=false){
 const key=id+'@'+version,a=registry.get(key);
 const fallback=()=>({kind:'static' as const,slots:slots.map(s=>s.id)});
 if(!a||reduced||slots.length>a.maxSlots||new Set(slots.map(s=>s.id)).size!==slots.length||slots.some(s=>!a.roles.includes(s.role)||!Id.safeParse(s.id).success))return fallback();
 const cacheKey=key+':'+slots.length;
 let cached=timelines.get(cacheKey);
 if(cached){timelines.delete(cacheKey);}else{
  cached=planCascade(slots.length,a.durationMs,a.staggerMs,a.budgetMs);
  if(timelines.size>=cacheLimit){const oldest=timelines.keys().next().value;if(oldest!==undefined)timelines.delete(oldest);}
 }
 timelines.set(cacheKey,cached);
 const p=structuredClone(cached);
 return {kind:'compiled' as const,templateId:a.id,version:a.version,slots:slots.map(s=>s.id),timeline:p,tracks:structuredClone(a.tracks??[])};
 }};
}
