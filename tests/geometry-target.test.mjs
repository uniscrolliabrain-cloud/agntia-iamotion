import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createAnnularGeometryTarget,buildAnnularMesh} from '../dist/index.js';
test('annular target preserves radial footprint and restores original',()=>{
 const spec={inner:1,outer:2,depth:.4,bevel:.05,start:0,sweep:2,segments:32};
 let mesh;const target=createAnnularGeometryTarget({write:b=>{mesh=b;}},spec,{maxVertices:10000,strength:1});
 target.apply({frame:{effective:{depth:1}}});
 const base=buildAnnularMesh(spec);
 assert.deepEqual(mesh.indices,base.indices);
 for(let i=0;i<mesh.positions.length;i+=3){assert.equal(mesh.positions[i],base.positions[i]);assert.equal(mesh.positions[i+2],base.positions[i+2]);}
 assert.notDeepEqual(mesh.positions,base.positions);
 target.reset();assert.deepEqual(mesh.positions,base.positions);
});
