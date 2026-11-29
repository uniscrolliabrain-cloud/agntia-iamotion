import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createCompositionSession} from '../dist/index.js';
const spec={schemaVersion:1,composition:{schemaVersion:1,id:'scene',nodes:[{id:'a',kind:'object',transform:{x:0,y:0,z:0,scale:1,yaw:0},opacity:1,visible:true,order:0,dependsOn:[]}]},optical:{schemaVersion:1,roots:['a'],layers:[{id:'a',kind:'source',sourceRef:'red',opacity:1,blend:'normal'}]}};
test('historical edits feed optical sampling',()=>{
 const s=createCompositionSession(spec,{resources:new Set(),inputs:new Set(),sources:new Set(['red']),masks:new Set()});
 s.commit({expectedRevision:0,edits:[{kind:'insert',index:0,operation:{id:'fade',instrument:'appearance',target:'a',parameters:{opacity:.5},enabled:true}}]});
 const pixels={sources:new Map([['red',[1,0,0,1]]]),masks:new Map()};
 assert.deepEqual(s.sample(0,new Map(),1,pixels).color,[1,0,0,.5]);
 assert.deepEqual(s.sample(0,new Map(),0,pixels).color,[1,0,0,1]);
 assert.throws(()=>s.commit({expectedRevision:1,edits:[{kind:'update',id:'fade',parameters:{opacity:2}}]}));
 assert.equal(s.snapshot().revision,1);
});

test('omitted optical ancestor still contributes opacity',()=>{
 const input=structuredClone(spec),a=input.composition.nodes[0];
 input.composition.nodes.push({...structuredClone(a),id:'parent',kind:'group',opacity:.5});
 a.parentId='parent';
 const auth={resources:new Set(),inputs:new Set(),sources:new Set(['red']),masks:new Set()};
 const s=createCompositionSession(input,auth);
 assert.deepEqual(s.sample(0,new Map(),0,{sources:new Map([['red',[1,0,0,1]]]),masks:new Map()}).color,[1,0,0,.5]);
 input.optical.layers.push({id:'parent',kind:'group',children:[],opacity:1,blend:'normal'});
 input.optical.roots.push('parent');
 assert.throws(()=>createCompositionSession(input,auth),/SESSION_OPTICAL_HIERARCHY_MISMATCH/);
});

test('cached frames cannot mutate historical plans and disposal invalidates cache',()=>{
 const s=createCompositionSession(spec,{resources:new Set(),inputs:new Set(),sources:new Set(['red']),masks:new Set()});
 const frame=s.sample(0);frame.nodes[0].world.x=999;
 assert.equal(s.sample(0).nodes[0].world.x,0);
 s.dispose();assert.throws(()=>s.sample(0,new Map(),0),/EDIT_RUNTIME_CLOSED/);
});
