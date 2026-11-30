import test from 'node:test';
import assert from 'node:assert/strict';
import {createDualRendering} from '../dist/factory/graphics/conversation/dual-rendering.js';
const field={top:.15,bottom:.15},slot={slot:'a',property:'ornamental-opacity',group:0,anchor:50};
const sample={sceneId:'s',generation:1,slot:'a',property:'ornamental-opacity',progress:.4};
test('handoff preserves current value and rejects late arrival',()=>{
 const d=createDualRendering('s',1,[slot]);d.arrival([sample]);
 assert.equal(d.discover(0,100,field,0).samples[0].progress,.4);
 assert.equal(d.arrival([{...sample,progress:.9}]).samples[0].progress,.4);
 assert.equal(d.discover(0,100,field,1).samples[0].progress,1);
});
test('reversible discovery and updated geometry',()=>{
 const d=createDualRendering('s',1,[slot]);
 const a=d.discover(45,100,field);d.discover(0,100,field);
 assert.deepEqual(d.discover(45,100,field),a);
 assert.equal(d.discover(0,100,field,1,false,new Map([['a',0]])).samples[0].progress,0);
});
test('static override and stale generation',()=>{
 const d=createDualRendering('s',1,[slot]);
 assert.equal(d.arrival([{...sample,generation:0}]).samples.length,0);
 assert.equal(d.discover(50,100,field,1,true).samples[0].progress,1);
 assert.equal(d.settle().owner,'static');
});
