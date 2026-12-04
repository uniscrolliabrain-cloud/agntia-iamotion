import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createVisualPresenter,createThreeVisualTarget} from '../dist/index.js';
test('presenter resolves priority and restores target',()=>{
 const object={position:{y:2},rotation:{z:.1}},material={roughness:.5,envMapIntensity:1};
 const cue=(priority,depth)=>({target:'card',priority,frame:{effective:{depth,motion:0,glass:0,illumination:.5}}});
 let cues=[cue(1,.2),cue(2,.8)],closed=false;
 const runtime={sample:()=>({cues}),dispose:()=>{closed=true;}};
 const presenter=createVisualPresenter(runtime,new Set(['card']));
 presenter.register('card',createThreeVisualTarget(object,material,{lift:1,tilt:.1}));
 assert.throws(()=>presenter.register('other',{}),/PRESENTER_TARGET_DENIED/);
 presenter.draw();assert.equal(object.position.y,2.8);
 cues=[];presenter.draw();assert.equal(object.position.y,2);
 presenter.dispose();assert.equal(closed,true);
 assert.throws(()=>presenter.draw(),/PRESENTER_DISPOSED/);
});
