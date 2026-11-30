import test from 'node:test';
import assert from 'node:assert/strict';
import {createConversationStudio} from '../dist/factory/graphics/conversation/studio.js';
test('revisioned edits, undo and redo',()=>{
 const s=createConversationStudio(),a=s.snapshot();
 const b=s.replace(0,{...a.document,scroll:{...a.document.scroll,top:.2}});
 assert.equal(b.revision,1);assert.throws(()=>s.replace(0,a.document),/STALE/);
 assert.equal(s.undo(1).document.scroll.top,.15);
 assert.equal(s.redo(2).document.scroll.top,.2);
});
test('invalid edits are atomic and snapshots isolated',()=>{
 const s=createConversationStudio(),a=s.snapshot();
 assert.throws(()=>s.replace(0,{...a.document,scroll:{...a.document.scroll,top:2}}));
 assert.deepEqual(s.snapshot(),a);a.document.scroll.top=.3;
 assert.equal(s.snapshot().document.scroll.top,.15);
});
test('preview respects budgets and static policy',()=>{
 const s=createConversationStudio(),a=s.snapshot();
 assert.ok(s.previewArrival(40).totalMs<=350);
 assert.equal(s.previewScroll(.5).translateYPx,0);
 s.replace(0,{...a.document,reducedMotion:true});
 assert.equal(s.previewArrival(40).totalMs,0);
 assert.equal(s.previewScroll(0).scale,1);
});
