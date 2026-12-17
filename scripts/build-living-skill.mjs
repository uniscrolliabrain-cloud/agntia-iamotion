import {readFile,mkdir,writeFile,cp,access} from 'node:fs/promises';
import {resolve,relative,isAbsolute} from 'node:path';
import {buildMotionKnowledge} from '../dist/sdk/capability-registry.js';
import * as sdk from '../dist/index.js';
const pkg=JSON.parse(await readFile('package.json','utf8'));
const bundle=buildMotionKnowledge(pkg.version);
for(const c of bundle.capabilities){
 // Composite sources are '+'-joined; every part must exist inside the repo.
 for(const part of c.source.split('+')){
  if(isAbsolute(part)||relative(process.cwd(),resolve(part)).startsWith('..'))throw Error('INVALID_SOURCE '+c.id+' '+part);
  await access(part);
 }
 // Composite symbols are '/'-joined (e.g. surfaceTarget/sampleSurface/surfaceCss); every part must be a real export.
 for(const part of c.symbol.split('/'))if(typeof sdk[part]!=='function')throw Error('MISSING_SDK_SYMBOL '+c.id+' '+part);
}
await mkdir('dist/knowledge',{recursive:true});
await writeFile('dist/knowledge/capabilities.json',JSON.stringify(bundle.capabilities,null,2)+'\n');
await writeFile('dist/knowledge/manual.generated.md',bundle.manual);
await writeFile('dist/knowledge/manifest.json',JSON.stringify({schemaVersion:bundle.schemaVersion,packageVersion:pkg.version,capabilityCount:bundle.capabilities.length},null,2)+'\n');
await cp('skills/motion-engineering','dist/knowledge/handbook',{recursive:true});
console.log('Generated knowledge: '+bundle.capabilities.length+' capabilities');
