import {test} from 'node:test';
import assert from 'node:assert/strict';
import {compileVisualModulation} from '../dist/index.js';
const base={motion:0,depth:0,glass:0,particles:0,illumination:.6,background:0,camera:0};
const spec={schemaVersion:1,id:'test',nodes:[{id:'mapped',kind:'map',source:'distance',gain:1,bias:0,curve:'invert'},{id:'distance',kind:'input',ref:'proximity'}],outputs:[{source:'mapped',channel:'glass',weight:1,mode:'replace'}]};
test('modulation is deterministic and input authority is explicit',()=>{
 const g=compileVisualModulation(spec,new Set(['proximity']));
 const f=g.sample(0,base,new Map([['proximity',.25]]));
 assert.equal(f.values.glass,.75);
 assert.equal(f.values.illumination,.6);
 assert.deepEqual(f,g.sample(0,base,new Map([['proximity',.25]])));
 assert.throws(()=>compileVisualModulation(spec,new Set()),/SIGNAL_INPUT_DENIED/);
 assert.throws(()=>g.sample(0,base,new Map()));
 assert.throws(()=>compileVisualModulation({...spec,nodes:[{...spec.nodes[0],source:'mapped'}]},new Set()),/SIGNAL_CYCLE/);
});
