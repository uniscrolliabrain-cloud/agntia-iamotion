import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, mkdirSync, mkdtempSync, writeFileSync, rmSync, readdirSync, existsSync, renameSync, realpathSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve, join, dirname } from 'node:path';

const run=(cmd,args,cwd=process.cwd())=>execFileSync(cmd,args,{cwd,encoding:'utf8',stdio:['ignore','pipe','inherit']}).trim();
const root=realpathSync(process.cwd());
const pkg=JSON.parse(readFileSync('package.json','utf8'));
if(pkg.name!=='@agntia/motion'||!pkg.version)throw Error('PACKAGE_IDENTITY_INVALID');
const revision=run('git',['rev-parse','HEAD']);
if(run('git',['status','--porcelain','--untracked-files=normal']))throw Error('SOURCE_NOT_CLEAN');
const out=resolve(root,process.argv[2]??'../iamotion-release');
mkdirSync(dirname(out),{recursive:true});
const parent=realpathSync(dirname(out));
if(parent===root||parent.startsWith(root+'/')||existsSync(out))throw Error('RELEASE_DESTINATION_INVALID');
const temp=mkdtempSync(join(tmpdir(),'iamotion-pack-'));
let stage;
const sha256=bytes=>createHash('sha256').update(bytes).digest('hex');
try{
 run('pnpm',['install','--frozen-lockfile','--ignore-scripts']);
 rmSync(join(root,'dist'),{recursive:true,force:true});
 run('pnpm',['build']);
 run('pnpm',['test']);
 run('pnpm',['build:knowledge']);
 run('pnpm',['pack','--pack-destination',temp]);
 const archives=readdirSync(temp).filter(n=>n.endsWith('.tgz'));
 if(archives.length!==1)throw Error('PACKAGE_ARCHIVE_INVALID');
 const artifact=archives[0],bytes=readFileSync(join(temp,artifact));
 const consumer=join(temp,'consumer');mkdirSync(consumer);
 // Pin direct runtime dependencies to the versions in the source lockfile.
 // The generated consumer lock is retained and replayed; it is not the parent's lock.
 const lock=readFileSync('pnpm-lock.yaml','utf8');
 const dependencies={};
 for(const name of Object.keys(pkg.dependencies)){
  const lines=lock.split('\n'),i=lines.findIndex(l=>l==='      '+name+':');
  const match=i>=0&&lines[i+2]?.match(/^        version: ([0-9]+\.[0-9]+\.[0-9]+)$/);
  if(!match)throw Error('RUNTIME_DEPENDENCY_PIN_MISSING '+name);
  dependencies[name]=match[1];
 }
 writeFileSync(join(consumer,'package.json'),JSON.stringify({private:true,type:'module',dependencies:{...dependencies,[pkg.name]:'file:../'+artifact}}));
 run('npm',['install','--package-lock-only','--ignore-scripts','--no-audit','--no-fund'],consumer);
 run('npm',['ci','--ignore-scripts','--no-audit','--no-fund'],consumer);
 const probe=readFileSync(join(root,'scripts/consume-parent.mjs'),'utf8');
 writeFileSync(join(consumer,'consume.mjs'),probe);
 const evidence=JSON.parse(run(process.execPath,['consume.mjs'],consumer));
 if(evidence.packageName!==pkg.name||evidence.version!==pkg.version)throw Error('CONSUMER_IDENTITY_MISMATCH');
 const expected=['motion.behavior.compile','aesthetic.scene','aesthetic.sample','cinematic.sequence','cinematic.frame','composition.bind','composition.sample','spatial.compile','spatial.sample','spatial.gradient','optical.resolve','optical.css','motion.assets.read','motion.status','motion.spec.propose','motion.preview.request','motion.render.request','motion.jobs.read','motion.templates.list','motion.templates.preview','motion.templates.render'].sort();
 if(JSON.stringify(evidence.operations)!==JSON.stringify(expected)||JSON.stringify(Object.keys(evidence.contractDigests).sort())!==JSON.stringify(expected)||evidence.frameCount!==13||!/^[a-f0-9]{64}$/.test(evidence.frameStreamDigest))throw Error('CONSUMER_COVERAGE_INCOMPLETE');
 if(run('git',['rev-parse','HEAD'])!==revision||run('git',['status','--porcelain','--untracked-files=normal']))throw Error('SOURCE_CHANGED');
 stage=mkdtempSync(join(parent,'.iamotion-release-'));
 const consumerLock=readFileSync(join(consumer,'package-lock.json'));
 writeFileSync(join(stage,artifact),bytes,{flag:'wx'});
 writeFileSync(join(stage,'consumer-lock.json'),consumerLock,{flag:'wx'});
 writeFileSync(join(stage,'consumer-evidence.json'),JSON.stringify(evidence,null,2)+'\n',{flag:'wx'});
 writeFileSync(join(stage,'iamotion-release.json'),JSON.stringify({schemaVersion:2,packageName:pkg.name,version:pkg.version,origin:'agntia-iamotion',sourceRevision:revision,artifact,sha256:sha256(bytes),artifactDigest:sha256(bytes),manifestDigest:evidence.manifestDigest,contractDigests:evidence.contractDigests,consumerLockDigest:sha256(consumerLock),consumerEvidenceDigest:sha256(readFileSync(join(stage,'consumer-evidence.json'))),status:'consumer-fixture-pass'},null,2)+'\n',{flag:'wx'});
 if(existsSync(out))throw Error('RELEASE_DESTINATION_EXISTS');
 renameSync(stage,out);stage=undefined;
 console.log(JSON.stringify({out,revision,artifactDigest:sha256(bytes),manifestDigest:evidence.manifestDigest}));
}finally{
 if(stage)rmSync(stage,{recursive:true,force:true});
 rmSync(temp,{recursive:true,force:true});
}
