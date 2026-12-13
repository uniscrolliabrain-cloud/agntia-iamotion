#!/usr/bin/env node
// Trusted local operator CLI. No server, no network, no arbitrary path from project.
import {readFile,readdir,stat} from 'node:fs/promises';
import {join} from 'node:path';
import {exportProject} from './export-studio-project.mjs';
import {createHash} from 'node:crypto';
const controller=new AbortController();
process.once('SIGINT',()=>controller.abort());process.once('SIGTERM',()=>controller.abort());
const [project,assetDir,output]=process.argv.slice(2);
if(!project||!assetDir||!output||process.argv.length!==5)throw Error('Usage: node lab/scripts/render-project-cli.mjs PROJECT.json ASSET_DIR OUTPUT.mp4');
if((await stat(project)).size>1024*1024)throw Error('EXPORT_PROJECT_SIZE');
const raw=JSON.parse(await readFile(project,'utf8'));
const entries=await readdir(assetDir,{withFileTypes:true});
if(entries.length>128)throw Error('EXPORT_ASSET_DIRECTORY_BUDGET');
const wanted=new Set((raw.document?.media?.assets??[]).map(a=>a.binaryId)),files=new Map();
let total=0;
for(const item of entries){
 controller.signal.throwIfAborted();
 if(!item.isFile())continue;
 const p=join(assetDir,item.name),s=await stat(p);
 if(s.size>95*1024*1024)continue;
 total+=s.size;if(total>512*1024*1024)throw Error('EXPORT_ASSET_DIRECTORY_BUDGET');
 const h=createHash('sha256').update(await readFile(p)).digest('hex');
 if(wanted.has(h))files.set(h,p);
}
console.log(JSON.stringify(await exportProject(raw,async hash=>files.get(hash)??null,output,{signal:controller.signal}),null,2));
