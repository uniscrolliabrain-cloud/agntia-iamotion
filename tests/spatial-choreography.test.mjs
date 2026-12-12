import test from 'node:test';
import assert from 'node:assert/strict';
import {compileSpatialChoreography,sampleSpatialChoreography} from '../dist/factory/graphics/spatial-choreography.js';
const rect={x:0,y:0,width:20,height:30};
const input={nodes:[{id:'a',group:'g',order:0,depth:0,from:rect,to:{...rect,x:30},relation:1,visibility:'retain'},{id:'b',group:'g',order:1,depth:1,from:rect,to:rect,relation:0,visibility:'enter'}],durationMs:600,staggerMs:45,intensity:1,focusId:'a',reducedMotion:false};
test('spatial choreography validates focus and preserves bounded ornamental transitions',()=>{assert.equal(compileSpatialChoreography(input).focusId,'a');for(const focusId of ['', 'missing','x'.repeat(97)])assert.throws(()=>compileSpatialChoreography({...input,focusId}));const a=sampleSpatialChoreography(input,0),b=sampleSpatialChoreography(input,600);assert.equal(a[1].interactive,false);assert.equal(b[1].interactive,true);assert.ok(b.every(p=>Number.isFinite(p.opacity)));const reduced=sampleSpatialChoreography({...input,reducedMotion:true},0);assert.ok(reduced.every(p=>p.transform==='none'&&p.backdropBlurPx===0));});
