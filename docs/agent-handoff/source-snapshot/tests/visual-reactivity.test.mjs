import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createVisualReactivity} from '../dist/index.js';
const scope={tenantId:'demo',workspaceId:'studio'};
const authority={scope,revision:1,eventTypes:new Set(['selection']),targets:new Set(['card']),compositions:new Set(['reveal'])};
const spec={schemaVersion:1,scope,revision:1,rules:[{id:'select',eventType:'selection',compositionRef:'reveal',durationMs:600,priority:1,cooldownMs:200,mode:'restart'}]};
const event={id:'e1',scope,revision:1,type:'selection',target:'card',atMs:100};
test('visual events are scoped, idempotent and expire',()=>{
 const r=createVisualReactivity(spec,authority);
 assert.equal(r.dispatch(event).length,1);
 assert.deepEqual(r.dispatch(event),[]);
 assert.throws(()=>r.dispatch({...event,atMs:101}),/EVENT_ID_CONFLICT/);
 assert.deepEqual(r.dispatch({...event,id:'e2',atMs:150}),[]);
 assert.equal(r.advance(400).cues[0].localMs,300);
 assert.throws(()=>r.dispatch({...event,id:'e3',atMs:200}),/STALE_VISUAL_EVENT/);
 assert.throws(()=>r.dispatch({...event,id:'e4',scope:{...scope,tenantId:'other'},atMs:500}),/VISUAL_EVENT_DENIED/);
 assert.equal(r.advance(700).cues.length,0);
});
