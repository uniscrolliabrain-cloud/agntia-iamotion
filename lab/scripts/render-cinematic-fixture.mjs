import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {compileCinematicSequence,renderCinematicFrames} from '../../dist/index.js';
const root=process.argv[2];if(!root)throw Error('OUTPUT_DIR_REQUIRED');
const width=540,height=960,fps=24;
const text=(sourceText)=>({schemaVersion:1,sourceText,locale:'es',direction:'ltr',writingMode:'horizontal-tb',spans:[]});
const locked=new Map([['title',text('IAMOTION')],['subtitle',text('Materia en movimiento')]]);
const camera={position:[0,0,5],target:[0,0,0],fov:40};
const shot=(id,textId,overlapMs,base,color)=>({id,overlapMs,cameraFrom:camera,cameraTo:{...camera,position:[0,0,4]},ambient:{base,lights:[{id:'key',color,x:.25,y:.3,radius:.8,strength:.8,drift:.12,phase:0}],periodMs:8000,intensity:1,reducedMotion:false,active:true},scene:{version:1,id,durationMs:1000,layers:[{id:'surface',kind:'surface',stage:1,startMs:0,durationMs:1000},{id:'title',kind:'editorial',textId,motion:{durationMs:600,staggerMs:0,groups:[{start:0,end:locked.get(textId).sourceText.length}],displacementEm:.5,blurPx:0,opticalSize:[48,72],weight:[450,400],intensity:1},startMs:0,durationMs:1000}]}});
const spec={version:1,id:'av01-fixture',fps,shots:[shot('intro','title',0,[.1,.12,.19],[.62,.45,.9]),shot('outro','subtitle',250,[.13,.18,.2],[.24,.75,.66])]};
const policy={surface:{glass:true,spatial:true,reducedMotion:false,intensity:1},particles:false,maxParticles:0,maxVertices:0,maxSculptureParts:0};
const plan=compileCinematicSequence(spec,policy,locked,new Set(['ambient','camera','surface','editorial']));
const hash=b=>createHash('sha256').update(b).digest('hex');
const rgb=c=>'rgb('+c.map(v=>Math.round(Math.max(0,Math.min(1,v))*255)).join(',')+')';
const esc=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
function svg(f){
 assert.ok(f.ambient&&!f.ended);
 const lights=f.ambient.lights.map((l,i)=>'<radialGradient id="l'+i+'" cx="'+l.x+'" cy="'+l.y+'" r="'+l.radius+'"><stop stop-color="'+rgb(l.color)+'" stop-opacity="'+l.strength+'"/><stop offset="1" stop-color="'+rgb(l.color)+'" stop-opacity="0"/></radialGradient>').join('');
 const backgrounds=f.ambient.lights.map((_,i)=>'<rect width="540" height="960" fill="url(#l'+i+')"/>').join('');
 const shots=f.shots.map(s=>{
  const layers=s.layers.map(l=>{
   if(l.kind==='surface')return '<rect x="48" y="350" width="444" height="260" rx="'+l.pose.radiusPx+'" fill="#ffffff" fill-opacity="'+(l.pose.opacity*.16)+'"/>';
   if(l.kind==='editorial')return l.pose.map(p=>'<text x="270" y="'+(490+p.translateEm*48)+'" opacity="'+p.opacity+'" fill="#ffffff" text-anchor="middle" font-family="DejaVu Sans" font-size="'+(s.id==='intro'?48:29)+'">'+esc(p.text)+'</text>').join('');
   throw Error('UNSUPPORTED_FIXTURE_LAYER');
  }).join('');
  return '<g opacity="'+s.opacity+'">'+layers+'</g>';
 }).join('');
 return '<svg xmlns="http://www.w3.org/2000/svg" width="540" height="960" viewBox="0 0 540 960"><defs>'+lights+'</defs><rect width="540" height="960" fill="'+rgb(f.ambient.base)+'"/>'+backgrounds+shots+'<text x="48" y="78" fill="#ffffff" font-family="DejaVu Sans" font-size="16">IAMOTION / AV01</text></svg>\n';
}
async function run(dir){
 await mkdir(dir,{recursive:true});const frames=[];let closed=false;
 const receipt=await renderCinematicFrames(plan,{async render(f){const data=svg(f);await writeFile(join(dir,'frame-'+String(f.frame).padStart(3,'0')+'.svg'),data);frames.push(hash(data));},async close(){closed=true;}},{maxFrames:42});
 assert.equal(closed,true);assert.deepEqual(receipt,{rendered:42,fps});assert.ok(new Set(frames).size>10);return frames;
}
const a=await run(join(root,'frames')),b=await run(join(root,'repeat'));
assert.deepEqual(a,b);
await writeFile(join(root,'manifest.json'),JSON.stringify({synthetic:true,renderer:'av01-svg-fixture',scope:'surface/editorial/ambient only; camera sampled not projected',width,height,fps,frames:a,durationMs:plan.durationMs},null,2)+'\n');
console.log('AV01_FRAME_SEQUENCE_IDENTICAL',a.length);
