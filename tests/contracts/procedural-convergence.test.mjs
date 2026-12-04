import assert from 'node:assert/strict';
import {test} from 'node:test';
import {prepareMotionBrief,describeMotionArtifact} from '../../dist/index.js';
const base={projectRef:'p',brandRevisionRef:'b',objectiveRef:'o',spec:{schemaVersion:1,title:'Logo',assetIds:['a'],durationMs:1000,behavior:'reveal',output:'svg'},context:'web',assets:[],reducedMotion:{kind:'missing'}};
test('missing assets and reduced motion block web brief',()=>assert.deepEqual(prepareMotionBrief(base).blockers,['asset:a','reduced_motion']));
test('valid brief does not authorize render',()=>assert.equal(prepareMotionBrief({...base,assets:[{id:'a',revisionHash:'a'.repeat(64),rightsEvidenceRef:'r'}],reducedMotion:{kind:'static',fallbackRef:'f'}}).authorizesRender,false));
test('preview is not final render',()=>{const x={projectRef:'p',revisionHash:'a'.repeat(64),output:'svg',state:'rendered'};const receipt={projectRef:'p',revisionHash:x.revisionHash,output:'svg',kind:'preview',artifactRef:'a'};assert.equal(describeMotionArtifact({...x,receipt}).claim,'unconfirmed');assert.equal(describeMotionArtifact({...x,receipt:{...receipt,kind:'final'}}).claim,'rendered');});
