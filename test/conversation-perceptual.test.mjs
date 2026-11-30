import test from 'node:test';
import assert from 'node:assert/strict';
import {samplePerceptualField} from '../dist/factory/graphics/conversation/perceptual-core.js';
import {planCascade} from '../dist/factory/graphics/conversation/temporal-core.js';
const field={top:.15,bottom:.15};
test('field has stable center and reversible edges',()=>{
  const sample=y=>samplePerceptualField(y,0,100,field);
  assert.equal(sample(0).intensity,0);
  assert.equal(sample(50).intensity,1);
  assert.equal(sample(100).intensity,0);
  assert.ok(Math.abs(sample(7.5).intensity-.5)<1e-12);
  assert.deepEqual(sample(92.5),sample(92.5));
  assert.ok(Math.abs(sample(92.5).intensity-sample(7.5).intensity)<1e-12);
});
test('stable override and asymmetric viewport',()=>{
  assert.equal(samplePerceptualField(100,100,200,field,true).intensity,1);
  assert.equal(samplePerceptualField(140,100,200,{top:.1,bottom:.2}).intensity,1);
  assert.throws(()=>samplePerceptualField(0,0,0,field));
  assert.throws(()=>samplePerceptualField(0,0,100,{top:.6,bottom:.4}));
});
test('cascade stays inside budget across morphology',()=>{
  for(const count of [0,1,3,12,40,4096])for(const budget of [0,100,250,600]){
    const p=planCascade(count,160,65,budget);
    assert.equal(p.startsMs.length,count);
    assert.ok(p.totalMs<=budget);
    assert.deepEqual(p,planCascade(count,160,65,budget));
  }
  assert.throws(()=>planCascade(4097,160,65,600));
  assert.throws(()=>planCascade(3,NaN,65,600));
});
