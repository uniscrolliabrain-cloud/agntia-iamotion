import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createMixerPresetLibrary,builtinMixerPresets,compileInstrumentComposition} from '../dist/index.js';
const policy={surface:{glass:true,spatial:true,reducedMotion:false,intensity:1},particles:true,maxParticles:100,maxVertices:1000,maxSculptureParts:10};
const ambient={base:[1,1,1],lights:[],periodMs:8000,intensity:1,reducedMotion:false,active:true};
const base={motion:0,depth:0,glass:0,particles:0,illumination:.6,background:0,camera:0};
const layer={id:'optical',presetId:'ceramic.optical',revision:1,startMs:100,durationMs:600,fadeInMs:100,fadeOutMs:100,weight:1,priority:0,blend:'replace',channels:['glass'],values:{glass:.6}};
const spec={schemaVersion:1,id:'test',durationMs:1000,base,layers:[layer]};
test('masked layers preserve unrelated channels and replay exactly',()=>{
 const lib=createMixerPresetLibrary(builtinMixerPresets,policy,ambient);
 const c=compileInstrumentComposition(spec,lib,policy,ambient);
 assert.equal(c.sample(100).values.glass,0);
 assert.equal(c.sample(400).values.glass,.6);
 assert.equal(c.sample(400).values.illumination,.6);
 assert.equal(c.sample(700).values.glass,0);
 assert.deepEqual(c.sample(400),c.sample(400));
 assert.throws(()=>compileInstrumentComposition({...spec,layers:[layer,layer]},lib,policy,ambient));
 assert.throws(()=>compileInstrumentComposition({...spec,layers:[{...layer,startMs:900}]},lib,policy,ambient));
});
