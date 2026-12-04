import {createExperienceRuntime} from '../../../../src/factory/spatial/experience-runtime.ts';
import {builtinMixerPresets} from '../../../../src/factory/spatial/mixer-presets.ts';
import {createVisualPresenter,createDomVisualTarget} from '../../../../src/sdk/visual-presenter.ts';
import {el,panel} from './components.js';
export function mountReactiveInstrument({target,policy,ambient}){
 const scope={tenantId:'demo',workspaceId:'studio'},id='optical-preview';
 const base={motion:0,depth:0,glass:0,particles:0,illumination:.6,background:.2,camera:0};
 const authority={scope,revision:1,eventTypes:new Set(['preview']),targets:new Set([id]),compositions:new Set(['optical']),inputs:new Set(['intensity'])};
 const spec={schemaVersion:1,presets:builtinMixerPresets,reactivity:{schemaVersion:1,scope,revision:1,rules:[{id:'preview',eventType:'preview',target:id,compositionRef:'optical',durationMs:1200,priority:1,cooldownMs:0,mode:'restart'}]},compositions:[{composition:{schemaVersion:1,id:'optical',durationMs:1200,base,layers:[{id:'material',presetId:'ceramic.optical',revision:1,startMs:0,durationMs:1200,fadeInMs:80,fadeOutMs:80,weight:1,priority:1,blend:'replace',channels:['glass'],values:{glass:.8}}]},modulation:{schemaVersion:1,id:'intensity',nodes:[{id:'control',kind:'input',ref:'intensity'}],outputs:[{source:'control',channel:'glass',weight:1,mode:'multiply'}]}}]};
 let runtime,presenter,serial=0,start=0,clock=0,active=false,intensity=.65;
 const status=el('output',{'aria-live':'polite'},'Preparado'),slider=el('input',{type:'range',min:0,max:1,step:.01,value:intensity,'aria-label':'Intensidad reactiva'});
 function setup(){presenter?.dispose();runtime=createExperienceRuntime(spec,authority,policy(),ambient);presenter=createVisualPresenter(runtime,authority.targets);presenter.register(id,createDomVisualTarget(target.style,CSS.supports('backdrop-filter','blur(1px)')));clock=0;active=false;}
 setup();
 slider.addEventListener('input',()=>{intensity=Number(slider.value);});
 const trigger=el('button',{onclick:()=>{try{runtime.dispatch({id:'event-'+(++serial),scope,revision:1,type:'preview',target:id,atMs:clock});start=clock;active=true;status.value='En ejecución';}catch(e){status.value=String(e.message??e);}}},'Activar instrumento');
 function tick(dt){if(!active)return;try{clock+=Math.max(0,Math.round(dt));runtime.advance(clock);const frame=presenter.draw(new Map([['intensity',intensity]]));if(!frame.cues.length){active=false;status.value='Finalizado';}else status.value=((clock-start)/1000).toFixed(2)+' s · cristal '+Math.round(frame.cues[0].frame.effective.glass*100)+'%';}catch(e){active=false;status.value=String(e.message??e);}}
 const media=matchMedia('(prefers-reduced-motion: reduce)');const change=()=>{setup();status.value='Política visual actualizada';};media.addEventListener('change',change);
 return {element:panel('Instrumento reactivo',trigger,slider,status),tick,dispose(){media.removeEventListener('change',change);presenter.dispose();}};
}
