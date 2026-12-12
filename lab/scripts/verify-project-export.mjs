import assert from 'node:assert/strict';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {exportProject} from './export-studio-project.mjs';
const [out,studio]=process.argv.slice(2);await mkdir(out,{recursive:true});
const original=JSON.parse(await readFile(join(studio,'iamotion-project.json'),'utf8'));
const voice=join(out,'narration.wav');
execFileSync('espeak-ng',['-v','es','-s','165','-w',voice,'La forma y la luz crean movimiento.']);
const bytes=await readFile(voice),binaryId=createHash('sha256').update(bytes).digest('hex');
const p=JSON.parse(execFileSync('ffprobe',['-v','error','-show_format','-of','json',voice]));
const durationMs=Math.round(Number(p.format.duration)*1000);
const receipts=[];
for(const [id,title,format] of [['reel','Materia en movimiento','vertical'],['leccion','Forma y luz','wide'],['presentacion','IAMotion Studio','wide']]){
 const project=structuredClone(original);project.title=title;project.format=format;
 const scene=project.document.composition.spec;scene.durationMs=4000;
 scene.layers=scene.layers.filter(l=>id==='reel'||l.kind!=='organic');for(const l of scene.layers){l.startMs=0;l.durationMs=4000;if(l.kind==='editorial')l.motion.groups=[{start:0,end:title.length}];}
 const record={binaryId,bytes:bytes.length,media:{kind:'audio',mime:'audio/wav',durationMs}};
 project.document.media={schemaVersion:1,durationTicks:4000,assets:id==='leccion'?[record]:[],visual:[],audio:id==='leccion'?[{id:'voice',binaryId,startTick:0,endTick:Math.min(durationMs,4000),sourceStartMs:0,gain:.8,fadeIn:0,fadeOut:0}]:[],captions:[]};
 await writeFile(join(out,id+'.json'),JSON.stringify(project,null,2));
 const receipt=await exportProject(project,async hash=>hash===binaryId?voice:null,join(out,id+'.mp4'));assert.equal(receipt.frames,96);receipts.push({id,...receipt});
}
await writeFile(join(out,'receipts.json'),JSON.stringify(receipts,null,2));console.log('AV05_PROJECT_EXPORT_VERIFIED',receipts);
