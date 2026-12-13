import {z} from 'zod';
import {StudioLookSchema} from '../../sdk/studio-look.js';
import {createSmoothRaster} from './smooth-raster.js';
import {sampleCinematicFrame,type CinematicPlan} from '../graphics/cinematic-sequence.js';
import {createAestheticField} from '../graphics/aesthetic-runtime.js';
import type {OrganicField} from '../graphics/particles/organic-field.js';
type V=[number,number,number];
const sub=(a:readonly number[],b:readonly number[]):V=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const dot=(a:readonly number[],b:readonly number[])=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cross=(a:readonly number[],b:readonly number[]):V=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const norm=(a:V):V=>{const l=Math.hypot(...a);if(l<1e-8)throw Error('PROJECTED_CAMERA');return [a[0]/l,a[1]/l,a[2]/l];};
const Config=z.strictObject({width:z.number().int().min(120).max(1920),height:z.number().int().min(120).max(1920),maxTriangles:z.number().int().min(1).max(24000),maxParticles:z.number().int().min(0).max(4096),quality:z.enum(['painter','smooth']).default('painter'),look:StudioLookSchema.optional()});
type Point={x:number;y:number;z:number};
const fmt=(x:number)=>{if(!Number.isFinite(x))throw Error('PROJECTED_NONFINITE');return x.toFixed(3);};
const rgb=(c:readonly number[])=>'rgb('+c.map(v=>Math.round(Math.max(0,Math.min(1,v))*255)).join(',')+')';
const esc=(s:string)=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
/** Bounded CPU SVG projection of compiled geometry; no arbitrary markup or I/O.
 * Painter sorting approximates depth, does not implement a z-buffer or near-plane clipping.
 * Unsupported layers fail at construction. Independent seek is deterministic via fixed tick replay.
 */
export function createProjectedFilmRenderer(plan:CinematicPlan,raw:unknown){
 const c=Config.parse(raw),compiled=structuredClone(plan);
 const fieldStates=new Map<string,{field:OrganicField;ticks:number}>();
 let worstTriangles=0,worstParticles=0;
 for(const shot of compiled.shots){
  let triangles=0,particles=0;
  for(const l of shot.plan.layers){
   if(l.kind==='annular'||l.kind==='organic-mesh')triangles+=l.buffers.indices.length/3;
   else if(l.kind==='organic')particles+=l.field.count;
   else if(l.kind!=='editorial'&&l.kind!=='surface')throw Error('PROJECTED_LAYER_UNSUPPORTED');
  }
  worstTriangles=Math.max(worstTriangles,triangles);worstParticles=Math.max(worstParticles,particles);
 }
 // At most two overlapping shots; conservative admission, not per-frame dropping.
 if(worstTriangles*Math.min(2,compiled.shots.length)>c.maxTriangles||worstParticles*Math.min(2,compiled.shots.length)>c.maxParticles)throw Error('PROJECTED_RENDER_BUDGET');
 function render(frameIndex:number){
  const f=sampleCinematicFrame(compiled,frameIndex);
  if(f.ended||!f.ambient)throw Error('PROJECTED_FRAME_ENDED');
  const lights=f.ambient.lights.map((l,i)=>'<radialGradient id="l'+i+'" cx="'+fmt(l.x)+'" cy="'+fmt(l.y)+'" r="'+fmt(l.radius)+'"><stop stop-color="'+rgb(l.color)+'" stop-opacity="'+fmt(l.strength)+'"/><stop offset="1" stop-color="'+rgb(l.color)+'" stop-opacity="0"/></radialGradient>').join('');
  const bg=f.ambient.lights.map((_,i)=>'<rect width="100%" height="100%" fill="url(#l'+i+')"/>').join('');
  let triangleCount=0,particleCount=0,clipped=0;
  const shots=f.shots.map(sf=>{
   const shot=compiled.shots.find(x=>x.id===sf.id)!;
   const camera=sf.camera,forward=norm(sub(camera.target,camera.position)),up:V=Math.abs(forward[1])>.98?[0,0,1]:[0,1,0];
   const right=norm(cross(forward,up)),vertical=norm(cross(right,forward)),focal=c.height/(2*Math.tan(camera.fov*Math.PI/360));
   const project=(v:readonly number[]):Point|null=>{const d=sub(v,camera.position),z=dot(d,forward);if(z<=.1)return null;return {x:c.width/2+dot(d,right)*focal/z,y:c.height/2-dot(d,vertical)*focal/z,z};};
   const marks:{z:number;markup:string}[]=[],overlay:string[]=[];
   const raster=c.quality==='smooth'?createSmoothRaster(c.width,c.height,forward.map(v=>-v),c.look):null;
   for(const sampled of sf.layers){
    const l=shot.plan.layers.find(x=>x.id===sampled.id)!;
    if(l.kind==='annular'||l.kind==='organic-mesh'){
     const b=l.buffers,points: (Point|null)[]=[];
     for(let i=0;i<b.positions.length;i+=3)points.push(project([b.positions[i],b.positions[i+1],b.positions[i+2]]));
     const light=norm([-.4,.8,.7]),base=l.kind==='annular'?(c.look?.gold??[.86,.68,.43]):(c.look?.accent??[.42,.78,.85]);
     for(let i=0;i<b.indices.length;i+=3){
      const ids=[b.indices[i],b.indices[i+1],b.indices[i+2]],ps=ids.map(x=>points[x]);
      if(ps.some(p=>!p)){clipped++;continue;}
      const [a,bp,d]=ps as Point[];
      // Average vertex normals, Lambert lighting, ambient floor.
      const shade=.32+.68*Math.max(0,ids.reduce((sum,k)=>sum+dot([b.normals[k*3],b.normals[k*3+1],b.normals[k*3+2]],light),0)/3);
      if(raster){const n=ids.map(k=>[b.normals[k*3],b.normals[k*3+1],b.normals[k*3+2]]);raster.triangle(a,bp,d,n[0],n[1],n[2],base);triangleCount++;continue;}
      const color=rgb(base.map(v=>v*shade));
      marks.push({z:(a.z+bp.z+d.z)/3,markup:'<polygon points="'+[a,bp,d].map(p=>fmt(p.x)+','+fmt(p.y)).join(' ')+'" fill="'+color+'" stroke="'+color+'" stroke-width=".28"/>'});triangleCount++;
     }
    }else if(l.kind==='organic'){
     const key=shot.id+'/'+l.id,ticks=shot.plan.policy.surface.reducedMotion?0:Math.floor(sampled.localMs*120/1000);
     let state=fieldStates.get(key);
     if(!state||ticks<state.ticks){state={field:createAestheticField(l),ticks:0};fieldStates.set(key,state);}
     while(state.ticks<ticks){const n=Math.min(240,ticks-state.ticks);state.field.advance(n,.85);state.ticks+=n;}
     const p=state.field.sample();
     for(let i=0;i<p.length;i+=3){const q=project([(p[i]-.5)*5,(p[i+1]-.5)*5,(p[i+2]-.5)*3]);if(!q){clipped++;continue;}const radius=Math.max(.6,Math.min(3.2,9/q.z));if(raster){raster.particle(q,radius);particleCount++;continue;}marks.push({z:q.z,markup:'<circle cx="'+fmt(q.x)+'" cy="'+fmt(q.y)+'" r="'+fmt(radius)+'" fill="#d2eaff" fill-opacity=".72"/>'});particleCount++;}
    }else if(sampled.kind==='surface'&&'pose' in sampled&&sampled.pose&&!Array.isArray(sampled.pose)){const p=sampled.pose;overlay.push('<rect x="8%" y="78%" width="84%" height="13%" rx="'+fmt(p.radiusPx)+'" fill="#ffffff" fill-opacity="'+fmt(p.opacity*.12)+'"/>');}
    else if(sampled.kind==='editorial'&&'pose' in sampled&&Array.isArray(sampled.pose)){for(const p of sampled.pose)overlay.push('<text x="50%" y="'+fmt(c.height*.85+p.translateEm*36)+'" text-anchor="middle" fill="#ffffff" opacity="'+fmt(p.opacity)+'" font-size="'+fmt(c.width*.045)+'" font-family="DejaVu Sans">'+esc(p.text)+'</text>');}
   }
   marks.sort((a,b)=>b.z-a.z);
   return '<g opacity="'+fmt(sf.opacity)+'">'+(raster?raster.image():marks.map(m=>m.markup).join(''))+overlay.join('')+'</g>';
  }).join('');
  const svg='<svg xmlns="http://www.w3.org/2000/svg" width="'+c.width+'" height="'+c.height+'" viewBox="0 0 '+c.width+' '+c.height+'"><defs>'+lights+'</defs><rect width="100%" height="100%" fill="'+rgb(f.ambient.base)+'"/>'+bg+shots+'</svg>\n';
  if(svg.length>8*1024*1024)throw Error('PROJECTED_OUTPUT_BUDGET');
  return {svg,frame:frameIndex,triangleCount,particleCount,clipped};
 }
 return {render,reset(){fieldStates.clear();}};
}
