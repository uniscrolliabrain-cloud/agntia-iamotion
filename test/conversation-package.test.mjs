import test from 'node:test';
import assert from 'node:assert/strict';
import * as runtime from '@agntia/motion/conversation';
import {readFile} from 'node:fs/promises';
test('public conversation entry excludes authoring and laboratory',()=>{
 assert.equal(typeof runtime.createConversationBrowserAdapter,'function');
 assert.equal(typeof runtime.createTemplateRegistry,'function');
 assert.equal('createConversationStudio' in runtime,false);
 assert.equal('createConversationSpecimen' in runtime,false);
});
test('ornamental stylesheet resolves through package exports',async()=>{
 const css=await readFile(new URL(import.meta.resolve('@agntia/motion/conversation/ornamental.css')),'utf8');
 assert.match(css,/prefers-reduced-motion/);
});
