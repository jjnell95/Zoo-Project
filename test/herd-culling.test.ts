import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { BEND_FLOATS } from '../src/render/animals-skin.ts';
import { Herd } from '../src/render/view-herd.ts';
import { carve } from '../src/render/view-lite.ts';
import { Shade } from '../src/render/view-shade.ts';

test('a changing view reuses the herd mesh with the same vertices, pose, flexible skin and shadows as a fresh build', () => {
  const shade = new Shade(), mat = new THREE.MeshLambertMaterial({vertexColors:true});
  const shapes = [1, 2, 3].map(width => {
    const g = new THREE.BoxGeometry(width, 1, 1).toNonIndexed();
    g.deleteAttribute('uv');
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count*3).fill(width/4), 3));
    return g;
  });
  const make = () => {
    const scene = new THREE.Scene(), herd = new Herd(scene, shade);
    const pieces = shapes.map((g,i) => {
      const o = new THREE.InstancedMesh(g, mat, 6);
      for(let j=0;j<6;j++) o.setMatrixAt(j,new THREE.Matrix4().makeTranslation(i, j, 1));
      if(i===2) o.userData.bends = Float32Array.from({length:6*BEND_FLOATS}, (_,k)=>500+k);
      herd.pen.add(o);
      return o;
    });
    // Only changed ranges reach WebGL. Compare their result to the CPU
    // array, including when more than one change preceded the draw.
    const uploaded = new Map<THREE.BufferAttribute, Uint32Array | Float32Array>();
    const checkUpload = (buf:THREE.BufferAttribute) => {
      const data = buf.array as Uint32Array | Float32Array, prior = uploaded.get(buf);
      if (!prior) uploaded.set(buf, data.slice());
      else {
        for (const {start,count} of buf.updateRanges) prior.set(data.subarray(start,start+count),start);
        assert.deepEqual(prior,data);
      }
      buf.clearUpdateRanges();
    };
    const draw = (counts:number[], shadows=true, distant=false) => {
      pieces.forEach((m,i)=>m.count=counts[i]);
      herd.gather(distant ? 1 : 0, distant ? .2 : 1, shadows);
      carve(1000);
      herd.gather(distant ? 1 : 0, distant ? .2 : 1, shadows);
      const g = (scene.children[1] as THREE.Mesh).geometry;
      checkUpload(g.index!);
      checkUpload(g.attributes.aPart as THREE.BufferAttribute);
      return g;
    };
    const snapshot = () => {
      const {mesh, main, cast, parts, bends} = herd as unknown as {
        mesh:THREE.Mesh; main:number; cast:number;
        parts:{value:THREE.DataTexture}; bends:{value:THREE.DataTexture};
      };
      const g=mesh.geometry, indices=g.index!, a=g.attributes;
      const pose=parts.value.image.data as Float32Array, skin=bends.value.image.data as Float32Array;
      const vertices=Array.from({length:main+cast},(_,i)=>{
        const v=indices.getX(i), part=a.aPart.getX(v);
        return [a.position.getX(v),a.position.getY(v),a.position.getZ(v),a.color.getX(v),part,
          pose[16*part+12],pose[16*part+13],pose[16*part+11]>=4?skin[part*BEND_FLOATS]:null];
      });
      return {main,cast,range:{...g.drawRange},vertices};
    };
    return {draw,snapshot,dispose(){herd.dispose();pieces.forEach(m=>m.dispose());}};
  };
  const live = make(), original = live.draw([3,1,4]);
  assert.ok(live.snapshot().cast>0);
  const check = (counts:number[], shadows=true, distant=false) => {
    const mesh=live.draw(counts,shadows,distant), fresh=make();
    fresh.draw(counts,shadows,distant);
    assert.deepEqual(live.snapshot(),fresh.snapshot());
    fresh.dispose();
    return mesh;
  };
  assert.ok(check([2,0,3])===original);
  assert.ok(check([1,1,4])===original);
  assert.ok(check([2,1,3])===original);
  assert.ok(check([3,0,4])===original);
  assert.ok(check([3,1,4])===original);
  const moved = check([3,1,5]);
  assert.ok(moved!==original);
  check([2,0,4],false);
  check([2,0,4],true,true);
  check([2,0,3],true,true);
  live.dispose();
  shapes.forEach(g=>g.dispose());
  mat.dispose();
  shade.dispose();
});
