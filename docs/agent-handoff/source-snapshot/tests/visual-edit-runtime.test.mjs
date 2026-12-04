import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createVisualEditRuntime} from '../dist/index.js';
const original=()=>({nodes:[{id:'mail',transform:{x:0,y:0,z:0,scale:1,rotation:0},material:{color:[1,1,1],roughness:.4,metalness:0,coat:.2,opacity:1},visible:true,depth:1}]});
const insert=(id,instrument,parameters,index=0,target='mail')=>({kind:'insert',index,operation:{id,instrument,parameters,target,enabled:true}});
test('original and historical revisions remain immutable',()=>{
 const source=original(),r=createVisualEditRuntime(source);
 r.commit({expectedRevision:0,edits:[insert('a','depth',{factor:2}),insert('b','material',{roughness:.2},1)]});
 assert.equal(r.sample().nodes[0].depth,2);assert.equal(r.sample().nodes[0].material.roughness,.2);
 assert.deepEqual(r.sample(0),source);
 r.commit({expectedRevision:1,edits:[{kind:'enable',id:'a',enabled:false}]});
 assert.equal(r.sample().nodes[0].depth,1);assert.equal(r.sample(1).nodes[0].depth,2);
 const leaked=r.sample(1);leaked.nodes[0].depth=99;assert.equal(r.sample(1).nodes[0].depth,2);
});
test('failed batch leaves revision and stack intact',()=>{
 const r=createVisualEditRuntime(original());
 assert.throws(()=>r.commit({expectedRevision:0,edits:[insert('a','depth',{factor:2}),insert('b','depth',{factor:10},1)]}));
 assert.equal(r.snapshot().revision,0);assert.equal(r.snapshot().operations.length,0);
 assert.throws(()=>r.commit({expectedRevision:0,edits:[insert('a','material',{roughness:2})]}));
 assert.throws(()=>r.commit({expectedRevision:0,edits:[insert('a','depth',{factor:2},0,'unknown')]}),/EDIT_AUTHORITY_DENIED/);
});
test('operation order has explicit semantics',()=>{
 const r=createVisualEditRuntime(original());
 r.commit({expectedRevision:0,edits:[insert('a','transform',{x:10}),insert('b','translate',{dx:2,dy:0,dz:0},1)]});
 assert.equal(r.sample().nodes[0].transform.x,12);
 r.commit({expectedRevision:1,edits:[{kind:'move',id:'b',index:0}]});
 assert.equal(r.sample().nodes[0].transform.x,10);
 assert.throws(()=>r.commit({expectedRevision:1,edits:[{kind:'remove',id:'a'}]}),/EDIT_STALE_REVISION/);
});
