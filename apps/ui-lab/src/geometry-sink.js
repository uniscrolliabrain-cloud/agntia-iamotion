import {BufferAttribute,BufferGeometry} from 'three';
export function createThreeGeometrySink(mesh){
 const original=mesh.geometry,geometry=new BufferGeometry();let disposed=false;
 function attribute(name,array,size){
 const old=geometry.getAttribute(name);
 if(old&&old.array.length===array.length){old.array.set(array);old.needsUpdate=true;}
 else geometry.setAttribute(name,new BufferAttribute(array.slice(),size));
 }
 return {write(buffers){
 if(disposed)throw Error('GEOMETRY_SINK_DISPOSED');
 attribute('position',buffers.positions,3);attribute('normal',buffers.normals,3);attribute('uv',buffers.uv,2);
 const index=geometry.getIndex();
 if(index&&index.array.length===buffers.indices.length){index.array.set(buffers.indices);index.needsUpdate=true;}
 else geometry.setIndex(new BufferAttribute(buffers.indices.slice(),1));
 geometry.computeBoundingBox();geometry.computeBoundingSphere();mesh.geometry=geometry;
 },dispose(){if(disposed)return;disposed=true;if(mesh.geometry===geometry)mesh.geometry=original;geometry.dispose();}};
}
