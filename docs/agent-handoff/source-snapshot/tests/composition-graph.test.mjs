import {test} from 'node:test';
import assert from 'node:assert/strict';
import {compileCompositionGraph} from '../dist/index.js';
const node=(id,extra={})=>({id,kind:'object',transform:{x:0,y:0,z:0,scale:1,yaw:0},opacity:1,visible:true,order:0,dependsOn:[],...extra});
const compile=nodes=>compileCompositionGraph({schemaVersion:1,id:'scene',nodes},new Set(['mail']));
test('parent transforms and visibility propagate',()=>{
 const p=compile([node('child',{parentId:'root',transform:{x:2,y:0,z:0,scale:1,yaw:0}}),node('root',{kind:'group',opacity:.5,visible:false,transform:{x:3,y:0,z:0,scale:2,yaw:0}})]);
 const c=p.nodes.find(n=>n.id==='child').world;assert.equal(c.x,7);assert.equal(c.scale,2);assert.equal(c.opacity,.5);assert.equal(c.visible,false);
 assert.deepEqual(p.affected(['root']),['root','child']);
});
test('mask and explicit dependencies invalidate downstream nodes',()=>{
 const p=compile([node('mask',{kind:'mask'}),node('a',{maskId:'mask'}),node('b',{dependsOn:['a']}),node('independent')]);
 assert.deepEqual(p.affected(['mask']),['mask','a','b']);
});
test('invalid references and cycles fail closed',()=>{
 assert.throws(()=>compile([node('a',{dependsOn:['b']}),node('b',{dependsOn:['a']})]),/COMPOSITION_CYCLE/);
 assert.throws(()=>compile([node('a',{resourceRef:'unknown'})]),/COMPOSITION_RESOURCE_DENIED/);
 assert.throws(()=>compile([node('a',{maskId:'b'}),node('b')]),/COMPOSITION_INVALID_MASK/);
});
