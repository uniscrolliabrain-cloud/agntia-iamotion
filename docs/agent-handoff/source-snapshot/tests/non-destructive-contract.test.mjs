import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createNonDestructiveRuntime} from '../dist/index.js';
const batch={expectedRevision:0,edits:[{kind:'insert',index:0,operation:{id:'a',instrument:'change',target:'node',parameters:{},enabled:true}}]};
test('invalid initial state fails before session publication',()=>{
 assert.throws(()=>createNonDestructiveRuntime({n:-1},new Set(),new Map(),s=>{if(s.n<0)throw Error('INVALID');}),/INVALID/);
});
test('reentrant disposal cannot publish a partial transaction',()=>{
 let runtime;
 runtime=createNonDestructiveRuntime({n:0},new Set(['node']),new Map([['change',{validate(){},apply(s){runtime.dispose();return {n:s.n+1};}}]]));
 assert.throws(()=>runtime.commit(batch),/EDIT_REENTRANT/);
 assert.equal(runtime.snapshot().revision,0);
 assert.deepEqual(runtime.sample(),{n:0});
});
test('parameter budget applies to disabled operations too',()=>{
 const runtime=createNonDestructiveRuntime({},new Set(['node']),new Map([['change',{validate(){},apply(s){return s;}}]]));
 const input=structuredClone(batch);input.edits[0].operation.enabled=false;
 input.edits[0].operation.parameters=Object.fromEntries(Array.from({length:129},(_,i)=>['p'+i,i]));
 assert.throws(()=>runtime.commit(input),/EDIT_PARAMETER_BUDGET/);
 assert.equal(runtime.snapshot().revision,0);
});
