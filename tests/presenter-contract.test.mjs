import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createVisualPresenter} from '../dist/index.js';
test('failed draw restores all active targets',()=>{
 const events=[];
 const p=createVisualPresenter({sample(){return {cues:[{target:'a'},{target:'b'}]};},dispose(){}},new Set(['a','b']));
 p.register('a',{apply(){events.push('a');},reset(){events.push('reset-a');}});
 p.register('b',{apply(){throw Error('draw');},reset(){events.push('reset-b');}});
 assert.throws(()=>p.draw(),/draw/);
 assert.deepEqual(events,['a','reset-b','reset-a']);
});
test('one adapter cannot own two target IDs',()=>{
 const p=createVisualPresenter({sample(){return {cues:[]};},dispose(){}},new Set(['a','b']));
 const a={apply(){},reset(){}};
 p.register('a',a);assert.throws(()=>p.register('b',a),/PRESENTER_TARGET_DENIED/);
});
