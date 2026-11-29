import {z} from 'zod';
import {buildOrganicMesh,type OrganicMeshSpec} from '../factory/graphics/organic-mesh.js';
import {buildAnnularMesh,AnnularSpec,type AnnularBuffers} from '../factory/graphics/annular-mesh.js';
import type {VisualTargetAdapter} from './visual-presenter.js';
type GeometrySink={write(buffers:AnnularBuffers):void;dispose?():void};
const Options=z.strictObject({maxVertices:z.number().int().min(1).max(100000),strength:z.number().finite().min(0).max(1)});
function checked(sink:GeometrySink,mesh:AnnularBuffers,budget:number){
 if(mesh.positions.length/3>budget)throw Error('GEOMETRY_BUDGET');
 sink.write(structuredClone(mesh));
}
export function createOrganicGeometryTarget(sink:GeometrySink,input:OrganicMeshSpec,options:unknown):VisualTargetAdapter{
 const o=Options.parse(options),base=structuredClone(input),original=buildOrganicMesh(base);
 if(original.positions.length/3>o.maxVertices)throw Error('GEOMETRY_BUDGET');
 let previous=-1,closed=false;
 const guard=()=>{if(closed)throw Error('GEOMETRY_TARGET_DISPOSED');};
 return {apply(cue){guard();const amount=cue.frame.effective.motion*o.strength;if(!Number.isFinite(amount)||amount<0||amount>1)throw Error('GEOMETRY_INVALID_AMOUNT');if(amount===previous)return;
 const mesh=buildOrganicMesh({...base,wave:base.wave+(.5-base.wave)*amount,twist:base.twist+(Math.min(10,base.twist+1)-base.twist)*amount});
 checked(sink,mesh,o.maxVertices);previous=amount;},reset(){guard();checked(sink,original,o.maxVertices);previous=-1;},dispose(){if(closed)return;closed=true;sink.dispose?.();}};
}
export function createAnnularGeometryTarget(sink:GeometrySink,input:unknown,options:unknown):VisualTargetAdapter{
 const o=Options.parse(options),base=AnnularSpec.parse(input),original=buildAnnularMesh(base);
 if(original.positions.length/3>o.maxVertices)throw Error('GEOMETRY_BUDGET');
 let previous=-1,closed=false;
 const guard=()=>{if(closed)throw Error('GEOMETRY_TARGET_DISPOSED');};
 return {apply(cue){guard();const amount=cue.frame.effective.depth*o.strength;if(!Number.isFinite(amount)||amount<0||amount>1)throw Error('GEOMETRY_INVALID_AMOUNT');if(amount===previous)return;
 // Never change angular extent or radial footprint of quantitative marks.
 const depth=base.depth+(Math.min(4,base.depth*1.5)-base.depth)*amount;
 checked(sink,buildAnnularMesh({...base,depth}),o.maxVertices);previous=amount;},reset(){guard();checked(sink,original,o.maxVertices);previous=-1;},dispose(){if(closed)return;closed=true;sink.dispose?.();}};
}
export function combineVisualTargets(adapters:readonly VisualTargetAdapter[]):VisualTargetAdapter{
 if(adapters.length<1||adapters.length>8||new Set(adapters).size!==adapters.length)throw Error('INVALID_TARGET_GROUP');
 const group=[...adapters];
 function cleanup(kind:'reset'|'dispose'){const errors:unknown[]=[];for(const a of [...group].reverse())try{a[kind]?.();}catch(e){errors.push(e);}if(errors.length)throw new AggregateError(errors,'GEOMETRY_TARGET_CLEANUP');}
 return {apply(cue){try{for(const a of group)a.apply(cue);}catch(e){try{cleanup('reset');}catch(reset){throw new AggregateError([e,reset],'TARGET_APPLY_FAILED');}throw e;}},reset(){cleanup('reset');},dispose(){cleanup('dispose');}};
}
