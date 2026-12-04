import * as T from 'three';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {annularLayout,buildAnnularMesh} from '../../../../src/factory/graphics/annular-mesh.ts';
import {createThreeGeometrySink} from '../geometry-sink.js';
import {el} from './components.js';
export function mountSculpturePreview(){
 const canvas=el('canvas',{'aria-hidden':'true',class:'sculpture-canvas'}),summary=el('output',{},'Distribución sintética'),host=el('div',{class:'sculpture-preview'},canvas,summary);
 let renderer;try{renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true});}catch{canvas.hidden=true;summary.value='WebGL no disponible · representación plana debajo';return {element:host,draw(){},dispose(){}};}
 renderer.setPixelRatio(Math.min(devicePixelRatio,1.75));renderer.toneMapping=T.ACESFilmicToneMapping;
 const scene=new T.Scene(),camera=new T.OrthographicCamera(-2.5,2.5,2.5,-2.5,.1,30);
 camera.position.set(0,7,4);camera.lookAt(0,0,0);
 const pmrem=new T.PMREMGenerator(renderer),room=new RoomEnvironment(),env=pmrem.fromScene(room,.04);scene.environment=env.texture;room.dispose();pmrem.dispose();
 const key=new T.DirectionalLight(0xfff1dd,2.4);key.position.set(-3,6,4);scene.add(key,new T.HemisphereLight(0xffffff,0xbca9df,1));
 const floor=new T.Mesh(new T.CylinderGeometry(2.05,2.12,.16,96),new T.MeshPhysicalMaterial({color:0xf8f1e6,roughness:.58}));floor.position.y=-.47;scene.add(floor);
 const parts=[0x6550dd,0xe6d4ae].map(color=>{const original=new T.BufferGeometry(),material=new T.MeshPhysicalMaterial({color,roughness:.3,clearcoat:.35,clearcoatRoughness:.23,envMapIntensity:1.1});const mesh=new T.Mesh(original,material);scene.add(mesh);return {mesh,original,material,sink:createThreeGeometrySink(mesh)};});
 let lastKey='',disposed=false,visible=true,latest;
 function draw(share,frame){
 latest={share,frame};if(disposed||!visible)return;
 const {depth,glass,illumination}=frame.effective,thickness=.28+.38*depth;
 const geometryKey=share+'|'+thickness.toFixed(4);
 if(geometryKey!==lastKey){
 const rows=annularLayout([{id:'a',label:'A',value:share},{id:'b',label:'B',value:100-share}]);
 rows.forEach((r,i)=>{const p=parts[i];p.mesh.visible=r.sweep>1e-8;if(!p.mesh.visible)return;
 p.sink.write(buildAnnularMesh({inner:.83,outer:1.62,depth:thickness,bevel:.075,start:r.start,sweep:r.sweep,segments:96}));p.mesh.position.y=thickness/2-.38;});
 lastKey=geometryKey;
 }
 for(const p of parts){p.material.roughness=.42-.24*glass;p.material.clearcoat=.15+.55*glass;p.material.envMapIntensity=.5+illumination;}
 key.intensity=1+illumination*2;
 summary.value='Datos sintéticos · A '+share+'% · B '+(100-share)+'%';
 renderer.render(scene,camera);
 }
 function resize(){if(disposed)return;const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;renderer.setSize(w,h,false);const half=Math.max(2.3,2.3*h/w);camera.left=-half*w/h;camera.right=half*w/h;camera.top=half;camera.bottom=-half;camera.updateProjectionMatrix();if(latest)draw(latest.share,latest.frame);}
 const ro=new ResizeObserver(resize);ro.observe(canvas);
 const io=new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;if(visible&&latest)draw(latest.share,latest.frame);});io.observe(host);
 return {element:host,draw,dispose(){if(disposed)return;disposed=true;ro.disconnect();io.disconnect();for(const p of parts){p.sink.dispose();p.original.dispose();p.material.dispose();}floor.geometry.dispose();floor.material.dispose();env.dispose();renderer.dispose();}};
}
