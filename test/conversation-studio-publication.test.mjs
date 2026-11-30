import test from 'node:test';
import assert from 'node:assert/strict';
import {createStudioDocument} from '../dist/factory/graphics/conversation/studio.js';
import {publishStudioTemplate} from '../dist/factory/graphics/conversation/studio-publication.js';
test('studio publication binds exact version and isolates authoring input',()=>{
 const d=createStudioDocument(),p=publishStudioTemplate(d,'preview',2);
 d.preset.liftPx=24;assert.equal(p.preset.liftPx,8);
 assert.equal(p.registry.bind('preview',2,[{id:'p',role:'paragraph'}]).kind,'compiled');
 assert.equal(p.registry.bind('preview',1,[{id:'p',role:'paragraph'}]).kind,'static');
});
