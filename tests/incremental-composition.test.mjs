import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createIncrementalComposition,compileCompositionGraph} from '../dist/index.js';
const n=(id,extra={})=>({id,kind:'object',transform:{x:0,y:0,z:0,scale:1,yaw:0},opacity:1,visible:true,order:0,dependsOn:[],...extra});
test('incremental results match full compilation',()=>{
 const spec={schemaVersion:1,id:'scene',nodes:[n('root',{kind:'group'}),n('child',{parentId:'root'}),n('other')]};
 const r=createIncrementalComposition(spec,new Set());
 const result=r.update({expectedRevision:0,patches:[{id:'root',transform:{x:3}}]});
 assert.deepEqual(result.evaluated,['root','child']);assert.equal(result.reused,1);assert.equal(result.nodeRevisions.other,0);
 spec.nodes[0].transform.x=3;assert.deepEqual(result.nodes,compileCompositionGraph(spec,new Set()).nodes);
 assert.equal(r.update({expectedRevision:1,patches:[{id:'root',transform:{x:3}}]}).revision,1);
 assert.throws(()=>r.update({expectedRevision:1,patches:[{id:'root',opacity:2}]}));
 assert.equal(r.snapshot().revision,1);
 assert.throws(()=>r.update({expectedRevision:0,patches:[{id:'child',visible:false}]}),/COMPOSITION_STALE_REVISION/);
});
