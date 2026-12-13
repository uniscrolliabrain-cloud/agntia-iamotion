import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdir,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {compileCinematicSequence,createProjectedFilmRenderer,renderCinematicFrames} from '../../dist/index.js';
const root=process.argv[2];if(!root)throw Error('OUTPUT_DIR_REQUIRED');
const width=540,height=960,fps=24,durationMs=2000;
const text={schemaVersion:1,sourceText:'Materia · forma · movimiento',locale:'es',direction:'ltr',writingMode:'horizontal-tb',spans:[]};
const cameraFrom={position:[3,4,10],target:[0,0,0],fov:36},cameraTo={position:[-3,3,9],target:[0,0,0],fov:36};
const common={startMs:0,durationMs};
const layers=[
 {...common,id:'ring',kind:'annular',geometry:{inner:1.04,outer:1.48,depth:.38,bevel:.07,start:.2,sweep:5.7,segments:24}},
 {...common,id:'ribbon',kind:'organic-mesh',geometry:{points:[[-1.4,-.6,.6],[-.7,.7,.5],[.6,-.6,.5],[1.4,.7,.6]],segments:24,sides:10,width:.15,depth:.08,twist:2,wave:.2,phase:0}},
 {...common,id:'particles',kind:'organic',form:'constellation',field:{seed:823,count:180,drag:2,speed:1.2,spring:7,flow:.6,vortex:1,frequency:4}},
 {...common,id:'surface',kind:'surface',stage:1},
 {...common,id:'title',kind:'editorial',textId:'title',motion:{durationMs:600,staggerMs:0,groups:[{start:0,end:text.sourceText.length}],displacementEm:.5,blurPx:0,opticalSize:[48,72],weight:[450,400],intensity:1}}
];
const spec={version:1,id:'av02',fps,shots:[{id:'one',overlapMs:0,cameraFrom,cameraTo,ambient:{base:[.08,.1,.16],lights:[{id:'key',color:[.2,.35,.55],x:.5,y:.3,radius:.8,strength:.8,drift:.12,phase:0}],periodMs:8000,intensity:1,reducedMotion:false,active:true},scene:{version:1,id:'matter',durationMs,layers}}]};
const policy={surface:{glass:true,spatial:true,reducedMotion:false,intensity:1},particles:true,maxParticles:200,maxVertices:3000,maxSculptureParts:0};
const plan=compileCinematicSequence(spec,policy,new Map([['title',text]]),new Set(['ambient','camera','surface','editorial','mesh','particles']));
const renderer=createProjectedFilmRenderer(plan,{width,height,maxTriangles:4000,maxParticles:200,quality:process.env.IAMOTION_RENDER_QUALITY==='smooth'?'smooth':'painter'});
const hash=s=>createHash('sha256').update(s).digest('hex');
const dir=join(root,'frames');await mkdir(dir,{recursive:true});
const hashes=[],counts=[];let closed=false;
const receipt=await renderCinematicFrames(plan,{async render(f){const r=renderer.render(f.frame);assert.ok(r.triangleCount>1000&&r.particleCount===180&&r.clipped===0);hashes.push(hash(r.svg));counts.push({triangles:r.triangleCount,particles:r.particleCount});await writeFile(join(dir,'frame-'+String(f.frame).padStart(3,'0')+'.svg'),r.svg);},async close(){closed=true;}},{maxFrames:48});
assert.equal(closed,true);assert.equal(receipt.rendered,48);assert.equal(new Set(hashes).size,48);
for(const i of [47,0,24,7,47])assert.equal(hash(renderer.render(i).svg),hashes[i]);
await writeFile(join(root,'manifest.json'),JSON.stringify({synthetic:true,renderer:process.env.IAMOTION_RENDER_QUALITY==='smooth'?'cpu-zbuffer-smooth':'cpu-svg-painter',width,height,fps,durationMs,hashes,counts,scope:'projected annular and organic mesh, particle positions, ambient and editorial; painter approximation'},null,2)+'\n');
console.log('AV02_PROJECTED_FRAMES_VERIFIED',receipt.rendered,counts[0]);
