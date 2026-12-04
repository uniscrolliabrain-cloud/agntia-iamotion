import {test} from 'node:test';
import assert from 'node:assert/strict';
import {compileCompositionModulation} from '../dist/index.js';
const node=(id,x)=>({id,kind:'object',transform:{x,y:0,z:0,scale:1,yaw:0},opacity:1,visible:true,order:0,dependsOn:[]});
const scene={schemaVersion:1,id:'scene',nodes:[node('a',0),node('b',5)]};
const mod={schemaVersion:1,graph:{schemaVersion:1,id:'signals',nodes:[{id:'distance',kind:'input',ref:'gap'},{id:'pulse',kind:'oscillator',periodMs:1000,phase:0}],outputs:[]},measurements:[{ref:'gap',kind:'distance',from:'a',to:'b',min:0,max:10}],bindings:[{node:'b',signal:'distance',property:'opacity',min:0,max:1},{node:'a',signal:'pulse',property:'scale',min:1,max:2}]};
const authority={resources:new Set(),inputs:new Set()};
test('distance and time drive properties without changing original',()=>{
 const p=compileCompositionModulation(scene,mod,authority),f=p.sample(500,new Map());
 assert.equal(f.nodes.find(n=>n.id==='b').world.opacity,.5);
 assert.equal(f.nodes.find(n=>n.id==='a').world.scale,2);
 assert.deepEqual(p.sample(500,new Map()),f);
 assert.equal(scene.nodes[0].transform.scale,1);
 assert.throws(()=>p.sample(0,new Map([['unauthorized',1]])),/COMPOSITION_INPUT_DENIED/);
});
test('duplicate destinations rejected',()=>{
 assert.throws(()=>compileCompositionModulation(scene,{...mod,bindings:[...mod.bindings,mod.bindings[0]]},authority),/INVALID_COMPOSITION_BINDING/);
});
