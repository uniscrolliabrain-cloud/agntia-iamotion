import test from 'node:test';
import assert from 'node:assert/strict';
import {createTemplateRegistry} from '../dist/factory/graphics/conversation/template-registry.js';
const a={schemaVersion:1,id:'editorial',version:1,roles:['paragraph'],durationMs:160,staggerMs:40,budgetMs:350,maxSlots:40};
const slots=[{id:'p',role:'paragraph'}];
test('exact version binding and deterministic timeline',()=>{
 const r=createTemplateRegistry([a]);const p=r.bind('editorial',1,slots);
 assert.equal(p.kind,'compiled');assert.deepEqual(p,r.bind('editorial',1,slots));
 assert.equal(r.bind('editorial',2,slots).kind,'static');
});
test('fallback and duplicate rejection',()=>{
 const r=createTemplateRegistry([a]);
 assert.equal(r.bind('editorial',1,slots,true).kind,'static');
 assert.equal(r.bind('editorial',1,[{id:'p',role:'unknown'}]).kind,'static');
 assert.throws(()=>createTemplateRegistry([a,a]),/DUPLICATE/);
});
