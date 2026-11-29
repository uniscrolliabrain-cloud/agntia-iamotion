import {test} from 'node:test';
import assert from 'node:assert/strict';
import {compileOpticalComposition,compositeOpticalPixel} from '../dist/index.js';
test('source over and transparent backdrop',()=>{
 assert.deepEqual(compositeOpticalPixel([0,0,1,1],[1,0,0,.5],'normal'),[.5,0,.5,1]);
 assert.deepEqual(compositeOpticalPixel([0,0,0,0],[1,0,0,.5],'multiply'),[1,0,0,.5]);
 assert.deepEqual(compositeOpticalPixel([1,0,0,1],[0,1,0,1],'screen'),[1,1,0,1]);
});
const layer=(id,extra={})=>({id,kind:'source',sourceRef:id,opacity:1,blend:'normal',...extra});
const authority={sources:new Set(['a','b']),masks:new Set(['m'])};
test('isolated group opacity applies once to composite',()=>{
 const p=compileOpticalComposition({schemaVersion:1,roots:['g'],layers:[layer('a'),layer('b'),{id:'g',kind:'group',children:['a','b'],opacity:.5,blend:'normal',maskRef:'m'}]},authority);
 assert.deepEqual(p.sample({sources:new Map([['a',[1,0,0,1]],['b',[0,1,0,1]]]),masks:new Map([['m',.5]])}),[0,1,0,.25]);
});
test('unauthorized masks and cyclic groups rejected',()=>{
 assert.throws(()=>compileOpticalComposition({schemaVersion:1,roots:['a'],layers:[layer('a',{maskRef:'unknown'})]},authority),/OPTICAL_MASK_DENIED/);
 assert.throws(()=>compileOpticalComposition({schemaVersion:1,roots:['g'],layers:[{id:'g',kind:'group',children:['g'],opacity:1,blend:'normal'}]},authority),/OPTICAL_CYCLE/);
});
