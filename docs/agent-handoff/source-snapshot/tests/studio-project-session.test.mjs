import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createStudioProjectSession} from '../dist/index.js';
const scope={tenantId:'demo',workspaceId:'studio'};
const spec={schemaVersion:1,id:'project',scope,activeResourceId:'mail',resources:[{id:'mail',kind:'icon',label:'Correo',originalRef:'mail-original',contextRefs:['launcher']},{id:'chart',kind:'infographic',label:'Datos',originalRef:'chart-original',contextRefs:[]}]};
const authority={scope,refs:new Set(['mail-original','chart-original','launcher']),actors:new Set(['editor']),instruments:new Set(['glass'])};
test('shared journal and independent monitors',()=>{
 const s=createStudioProjectSession(spec,authority);
 s.setMonitor('optics',{mode:'context',contextRef:'launcher'});
 assert.equal(s.snapshot().monitors.sculpture.mode,'live');
 s.commit(0,'mail','optics',{instrument:'glass',parameters:{strength:.5},actorId:'editor',atMs:1});
 assert.throws(()=>s.commit(0,'mail','optics',{}),/STUDIO_STALE_EDIT/);
 s.selectResource('chart');assert.equal(s.snapshot().history.length,0);
 assert.throws(()=>s.setMonitor('optics',{mode:'revision',revision:1}),/MONITOR_REVISION_DENIED/);
 s.selectResource('mail');assert.equal(s.snapshot().history.length,1);
 s.dispose();assert.throws(()=>s.snapshot(),/STUDIO_CLOSED/);
});
