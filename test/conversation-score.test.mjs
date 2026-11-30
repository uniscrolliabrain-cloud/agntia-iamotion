import test from 'node:test';
import assert from 'node:assert/strict';
import {compileConversationScore as compile} from '../dist/factory/graphics/conversation/score-compiler.js';
const cue=(id,after=[],extra={})=>({id,slot:id,property:'ornamental-opacity',durationMs:100,offsetMs:0,after,priority:1,...extra});
const score=cues=>({version:1,slots:['a','b','c'],budgetMs:500,cues});
test('deterministic dependency schedule independent of input order',()=>{
 const cues=[cue('a'),cue('b',['a']),cue('c',['a'])];
 const p=compile(score(cues));
 assert.deepEqual(p,compile(score([...cues].reverse())));
 assert.deepEqual(p.cues.map(c=>[c.id,c.startMs]),[['a',0],['b',100],['c',100]]);
});
test('rejects invalid graphs and channels',()=>{
 assert.throws(()=>compile(score([cue('a',['b']),cue('b',['a'])])),/CUE_CYCLE/);
 assert.throws(()=>compile(score([cue('a',['b'])])),/UNKNOWN_DEPENDENCY/);
 assert.throws(()=>compile(score([cue('a'),cue('b',[],{slot:'a'})])),/CHANNEL_CONFLICT/);
 assert.throws(()=>compile(score([cue('a',[],{durationMs:501})])),/SCORE_BUDGET/);
 assert.throws(()=>compile(score([cue('a'),cue('a')])),/DUPLICATE_CUE/);
});
test('sequential reuse of channel and independent properties',()=>{
 const p=compile(score([cue('a'),cue('b',['a'],{slot:'a'}),cue('c',[],{slot:'a',property:'translate-y'})]));
 assert.equal(p.durationMs,200);
});
