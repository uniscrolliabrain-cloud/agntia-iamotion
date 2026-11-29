import {z} from 'zod';
const Unit=z.number().finite().min(0).max(1);
const Id=z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,95}$/);
const Blend=z.enum(['normal','multiply','screen','overlay','soft-light','difference']);
const Common={id:Id,opacity:Unit,blend:Blend,maskRef:Id.optional(),invertMask:z.boolean().optional()};
const Layer=z.discriminatedUnion('kind',[
 z.strictObject({...Common,kind:z.literal('source'),sourceRef:Id}),
 z.strictObject({...Common,kind:z.literal('group'),children:z.array(Id).max(64)})
]);
export const OpticalCompositionSchema=z.strictObject({schemaVersion:z.literal(1),layers:z.array(Layer).min(1).max(256),roots:z.array(Id).min(1).max(64)});
type Pixel=[number,number,number,number];
const PixelSchema=z.tuple([Unit,Unit,Unit,Unit]);
type Mode=z.infer<typeof Blend>;
const clamp=(x:number)=>Math.max(0,Math.min(1,x));
function blend(b:number,s:number,mode:Mode){switch(mode){
 case 'multiply':return b*s;
 case 'screen':return b+s-b*s;
 case 'overlay':return b<=.5?2*b*s:1-2*(1-b)*(1-s);
 case 'difference':return Math.abs(b-s);
 case 'soft-light':{const d=b<=.25?((16*b-12)*b+4)*b:Math.sqrt(b);return s<=.5?b-(1-2*s)*b*(1-b):b+(2*s-1)*(d-b);}
 default:return s;
}}
export function compositeOpticalPixel(backdrop:Pixel,source:Pixel,mode:Mode):Pixel{
 const b=PixelSchema.parse(backdrop),s=PixelSchema.parse(source),m=Blend.parse(mode),ab=b[3],as=s[3],a=as+ab*(1-as);
 if(a===0)return [0,0,0,0];
 const channel=(i:0|1|2)=>clamp(((1-as)*ab*b[i]+(1-ab)*as*s[i]+ab*as*blend(b[i],s[i],m))/a);
 return [channel(0),channel(1),channel(2),a];
}
export function compileOpticalComposition(input:unknown,authority:{sources:ReadonlySet<string>;masks:ReadonlySet<string>}){
 const spec=OpticalCompositionSchema.parse(input),nodes=new Map(spec.layers.map(l=>[l.id,l]));
 if(nodes.size!==spec.layers.length)throw Error('OPTICAL_DUPLICATE_LAYER');
 const sources=new Set<string>(),masks=new Set<string>(),seen=new Set<string>(),active=new Set<string>();
 function visit(id:string,depth:number){if(depth>16)throw Error('OPTICAL_DEPTH_BUDGET');if(active.has(id))throw Error('OPTICAL_CYCLE');if(seen.has(id))throw Error('OPTICAL_MULTIPLE_PARENTS');const n=nodes.get(id);if(!n)throw Error('OPTICAL_UNKNOWN_LAYER');active.add(id);seen.add(id);
 if(n.maskRef){if(!authority.masks.has(n.maskRef))throw Error('OPTICAL_MASK_DENIED');masks.add(n.maskRef);}
 if(n.kind==='source'){if(!authority.sources.has(n.sourceRef))throw Error('OPTICAL_SOURCE_DENIED');sources.add(n.sourceRef);}else for(const child of n.children)visit(child,depth+1);active.delete(id);}
 for(const root of spec.roots)visit(root,0);if(seen.size!==nodes.size)throw Error('OPTICAL_UNREACHABLE_LAYER');
 function sample(input:{sources:ReadonlyMap<string,Pixel>;masks:ReadonlyMap<string,number>}){
 const pixels=new Map<string,Pixel>(),coverage=new Map<string,number>();
 for(const ref of sources)pixels.set(ref,PixelSchema.parse(input.sources.get(ref)));
 for(const ref of masks)coverage.set(ref,Unit.parse(input.masks.get(ref)));
 function draw(id:string,back:Pixel):Pixel{const n=nodes.get(id)!;let p:Pixel=[0,0,0,0];
 if(n.kind==='source')p=[...pixels.get(n.sourceRef)!];else for(const child of n.children)p=draw(child,p);
 const mask=n.maskRef?coverage.get(n.maskRef)!:1;p[3]*=n.opacity*(n.maskRef&&n.invertMask?1-mask:mask);
 return compositeOpticalPixel(back,p,n.blend);}
 let result:Pixel=[0,0,0,0];for(const id of spec.roots)result=draw(id,result);return result;
 }
 return {sample,snapshot:()=>structuredClone(spec)};
}
