import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createMixerPresetLibrary,builtinMixerPresets} from '../dist/index.js';
const policy={surface:{glass:true,spatial:true,reducedMotion:false,intensity:1},particles:true,maxParticles:100,maxVertices:1000,maxSculptureParts:10};
const ambient={base:[1,1,1],lights:[],periodMs:8000,intensity:1,reducedMotion:false,active:true};
test('versioned presets preserve source and enforce exposed parameters',()=>{
 const lib=createMixerPresetLibrary(builtinMixerPresets,policy,ambient);
 const before=lib.list();
 const p=lib.instantiate({id:'ceramic.optical',revision:1,durationMs:1200,values:{glass:.5}});
 assert.equal(p.sample(600).values.glass,.5);
 assert.equal(p.sample(1200).values.glass,0);
 assert.deepEqual(lib.list(),before);
 assert.throws(()=>lib.instantiate({id:'ceramic.optical',revision:1,values:{glass:1}}));
 assert.throws(()=>lib.instantiate({id:'ceramic.optical',revision:1,values:{camera:.5}}));
 assert.equal(lib.search('glass').length,1);
});
