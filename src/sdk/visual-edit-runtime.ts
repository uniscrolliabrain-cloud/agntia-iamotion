import {z} from 'zod';
import {createNonDestructiveRuntime,type EditInstrument} from './non-destructive-runtime.js';
const unit=z.number().finite().min(0).max(1);
const Id=z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,95}$/);
const rgb=z.tuple([unit,unit,unit]);
const Transform=z.strictObject({x:z.number().finite().min(-10000).max(10000),y:z.number().finite().min(-10000).max(10000),z:z.number().finite().min(-10000).max(10000),scale:z.number().finite().min(.001).max(100),rotation:z.number().finite().min(-360).max(360)});
const Material=z.strictObject({color:rgb,roughness:unit,metalness:unit,coat:unit,opacity:unit});
const Node=z.strictObject({id:Id,transform:Transform,material:Material,visible:z.boolean(),depth:z.number().finite().min(.01).max(10)});
export const VisualEditStateSchema=z.strictObject({nodes:z.array(Node).min(1).max(256)});
type State=z.infer<typeof VisualEditStateSchema>;
function instrument<P>(schema:z.ZodType<P>,apply:(node:State['nodes'][number],params:P)=>void):EditInstrument<State>{
 return {validate(params){schema.parse(params);},apply(state,op){const node=state.nodes.find(n=>n.id===op.target);if(!node)throw Error('VISUAL_TARGET_MISSING');apply(node,schema.parse(op.parameters));return VisualEditStateSchema.parse(state);}};
}
export function createVisualEditRuntime(input:unknown){
 const source=VisualEditStateSchema.parse(input),targets=new Set(source.nodes.map(n=>n.id));
 if(targets.size!==source.nodes.length)throw Error('DUPLICATE_VISUAL_TARGET');
 const registry=new Map<string,EditInstrument<State>>([
 ['transform',instrument(Transform.partial().strict(),(n,p)=>{n.transform={...n.transform,...p};})],
 ['material',instrument(z.strictObject({red:unit.optional(),green:unit.optional(),blue:unit.optional(),roughness:unit.optional(),metalness:unit.optional(),coat:unit.optional(),opacity:unit.optional()}),(n,p)=>{const {red,green,blue,...rest}=p;n.material={...n.material,...rest,color:[red??n.material.color[0],green??n.material.color[1],blue??n.material.color[2]]};})],
 ['visibility',instrument(z.strictObject({visible:z.boolean()}),(n,p)=>{n.visible=p.visible;})],
 ['depth',instrument(z.strictObject({factor:z.number().finite().min(.1).max(10)}),(n,p)=>{n.depth*=p.factor;})],
 ['translate',instrument(z.strictObject({dx:z.number().finite().min(-1000).max(1000),dy:z.number().finite().min(-1000).max(1000),dz:z.number().finite().min(-1000).max(1000)}),(n,p)=>{n.transform.x+=p.dx;n.transform.y+=p.dy;n.transform.z+=p.dz;})]
 ]);
 return createNonDestructiveRuntime(source,targets,registry);
}
