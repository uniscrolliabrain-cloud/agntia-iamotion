import {test} from 'node:test';
import assert from 'node:assert/strict';
import {compileCompositionGraph,createIncrementalComposition} from '../dist/index.js';
const n=(id,extra={})=>({id,kind:'object',transform:{x:0,y:0,z:0,scale:1,yaw:0},opacity:1,visible:true,order:0,dependsOn:[],...extra});
const spec=nodes=>({schemaVersion:1,id:'scene',nodes});
test('anchor follows target and propagates invalidation',()=>{
 const r=createIncrementalComposition(spec([n('a'),n('b',{constraints:[{kind:'anchor',target:'a',offset:[2,0,0],space:'target'}]})]),new Set());
 const p=r.update({expectedRevision:0,patches:[{id:'a',transform:{x:5,scale:2}}]});
 assert.equal(p.nodes.find(n=>n.id==='b').world.x,9);assert.deepEqual(p.evaluated,['a','b']);
});
test('constraint cycles reject atomically',()=>{
 const r=createIncrementalComposition(spec([n('a'),n('b',{constraints:[{kind:'align',target:'a',axis:'x',offset:1}]})]),new Set());
 assert.throws(()=>r.update({expectedRevision:0,patches:[{id:'a',constraints:[{kind:'align',target:'b',axis:'x',offset:0}]}]}),/COMPOSITION_CYCLE/);
 assert.equal(r.snapshot().revision,0);
});
test('orbit and face compose in declared order',()=>{
 const p=compileCompositionGraph(spec([n('a'),n('b',{constraints:[{kind:'orbit',target:'a',radius:3,angle:0,height:2},{kind:'face',target:'a',offset:0}]})]),new Set());
 const b=p.nodes.find(n=>n.id==='b').world;assert.equal(b.x,3);assert.equal(b.y,2);assert.equal(b.yaw,-Math.PI/2);
});
