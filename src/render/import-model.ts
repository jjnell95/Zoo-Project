import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { BuildingId, SpeciesId } from '../core/types.ts';
import { BUILDINGS } from '../content/buildings.ts';
import { SURFACES } from './surface-data.ts';
import { rigOf } from './animals.ts';
import type { Authored, BoneMapping } from './asset-registry.ts';
import { stillPaint } from './art-skin.ts';
import { PATTERNS } from './patterns.ts';

type BuildingSource = { kind:'building'; id:BuildingId; scale:number };
type AnimalSource = { kind:'species'; id:SpeciesId; scale:number; enter:number; leave:number };
// Tiles per exported unit for buildings, rig units per unit for animals.
export type ModelSource = BuildingSource | AnimalSource;

function valid(condition: unknown, description: string): asserts condition {
  if (!condition) throw new Error('Invalid zoo asset. ' + description);
}

/** Flatten glTF material primitives once for the existing batched building
 * renderer. In the park, a hundred identical cafes still use one shape.
 * Keep a per-face layer number until the usual material pass runs. */
function building(source: BuildingSource, root: THREE.Object3D): Authored {
  const p: number[] = [], n: number[] = [], c: number[] = [], layers: number[] = [];
  const materials = new Set<string>();
  const point = new THREE.Vector3(), normal = new THREE.Vector3(), color = new THREE.Color();
  const matrix = new THREE.Matrix3();
  root.traverse(child => {
    if (!(child instanceof THREE.Mesh)) return;
    const g: THREE.BufferGeometry = child.geometry;
    const material = child.material;
    valid(material instanceof THREE.MeshStandardMaterial && !material.map && !material.transparent,
      'Use opaque vertex paint and named park surfaces for buildings');
    const name = material.name.replace(/\.\d{3}$/,'');
    materials.add(name);
    const layer = SURFACES[name as keyof typeof SURFACES]?.[0];
    valid(name === 'enamel' || layer !== undefined && layer >= 16,'Unknown cafe material ' + name);
    const { position, normal: normals, color: paint } = g.attributes;
    const count = g.index?.count ?? position.count;
    valid(normals && count%3 === 0 && child.matrixWorld.determinant() > 0, 'Apply transforms, normals and triangulation');
    matrix.getNormalMatrix(child.matrixWorld);
    for (let k = 0; k < count; k++) {
      const i = g.index?.getX(k) ?? k;
      point.fromBufferAttribute(position,i).applyMatrix4(child.matrixWorld).multiplyScalar(source.scale);
      normal.fromBufferAttribute(normals,i).applyMatrix3(matrix).normalize();
      color.copy(material.color);
      if (paint) color.setRGB(paint.getX(i),paint.getY(i),paint.getZ(i)).multiply(material.color);
      p.push(point.x,point.y,point.z);
      n.push(normal.x,normal.y,normal.z);
      c.push(color.r,color.g,color.b);
      if (k%3 === 0) layers.push(layer ?? 0);
    }
    g.dispose();
    material.dispose();
  });
  valid(p.length && p.every(Number.isFinite) && n.every(Number.isFinite) && c.every(Number.isFinite),'Broken geometry');
  const body = new THREE.BufferGeometry();
  body.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
  body.setAttribute('normal',new THREE.Float32BufferAttribute(n,3));
  body.setAttribute('color',new THREE.Float32BufferAttribute(c,3));
  body.userData.surfaces = new Uint8Array(layers);
  body.computeBoundingBox();
  body.computeBoundingSphere();
  const bounds = body.boundingBox!, { w,d,height } = BUILDINGS[source.id];
  valid(Math.max(-bounds.min.x,bounds.max.x) < w*.5+.36 && Math.max(-bounds.min.z,bounds.max.z) < d*.5+.36 &&
    Math.abs(bounds.max.y-height)<.06 && Math.abs(bounds.min.y)<.06, 'Measure the building from ground level in tiles');
  for (let i=0; i<p.length; i+=3) {
    valid(p[i+1]>.6 || Math.abs(p[i])<w*.5+.18 && Math.abs(p[i+2])<d*.5+.18,'A wall crosses the lot boundary');
  }
  return { kind:'building', id:source.id, model:{body}, bounds, materials:[...materials] };
}

/** Accept GLB 2.0 and self-contained JSON glTF. The network is never a
 * fallback for missing art, including for a misconfigured Blender export. */
export async function readModel(source: ModelSource, data: ArrayBuffer): Promise<Authored> {
  valid(Number.isFinite(source.scale) && source.scale>0, 'Scale must be positive');
  const manager = new THREE.LoadingManager();
  // GLTFLoader can recover from an unreadable image with an unpainted
  // material. Preserve the animal's markings with the procedural fallback.
  let failed = false;
  manager.onError = () => { failed = true; };
  manager.setURLModifier(url => {
    valid(/^(blob:|data:)/.test(url), 'External dependencies are unsupported');
    return url;
  });
  const {scene,parser} = await new GLTFLoader(manager).parseAsync(data,'');
  valid(!failed, 'A buffer or texture failed to decode');
  const coat = parser.json.materials?.some((m: {pbrMetallicRoughness?: {baseColorTexture?: unknown}}) =>
    m.pbrMetallicRoughness?.baseColorTexture);
  scene.updateMatrixWorld(true);
  const root = scene.children[0];
  valid(root?.userData.zooId === source.id && root.userData.zooKind === source.kind, 'Wrong content identity');
  return source.kind === 'building' ? building(source,scene) : animal(source,scene,!!coat);
}

/** Use glTF weights in their original order. Convert bone rest axes to the
 * local axes of the rig, whose animated joints are translations at rest. */
function animal(source: AnimalSource, root: THREE.Object3D, coat: boolean): Authored {
  const meshes: THREE.SkinnedMesh[] = [];
  root.traverse(o => { if (o instanceof THREE.SkinnedMesh) meshes.push(o); });
  valid(meshes.length === 1,'Use one continuous skinned primitive per animal');
  const { skeleton, geometry, material: paint, bindMatrix } = meshes[0];
  valid(paint instanceof THREE.MeshStandardMaterial && !paint.transparent,'Expected opaque coat material');
  valid(!coat || paint.map, 'Missing coat texture');
  valid(!paint.map || geometry.attributes.uv,'A painted coat requires UVs');
  valid(source.enter > source.leave && source.leave>0,'Invalid detail distances');
  const {position,normal,skinIndex,skinWeight} = geometry.attributes;
  valid(position && normal && skinIndex?.itemSize===4 && skinWeight?.itemSize===4,'Missing skin data');
  for (const a of Object.values(geometry.attributes)) {
    valid(a.count === position.count && a.array.every(Number.isFinite), 'Incomplete animal mesh');
  }
  geometry.applyMatrix4(bindMatrix).scale(source.scale,source.scale,source.scale);
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  const bounds = geometry.boundingBox!, rig = rigOf(source.id,true,false);
  valid(Math.abs(bounds.max.y-rig.box.max.y)<.08*rig.spec.len && Math.abs(bounds.min.y)<.04*rig.spec.len &&
    Math.abs(bounds.max.x-rig.box.max.x)<.09*rig.spec.len && Math.abs(bounds.min.x-rig.box.min.x)<.09*rig.spec.len,
    'Mesh does not match the animal in its standing pose');
  const bones: BoneMapping[] = skeleton.bones.map((bone,index) => {
    const name = bone.name;
    const joint = new THREE.Vector3().setFromMatrixPosition(skeleton.boneInverses[index].clone().invert())
      .multiplyScalar(source.scale);
    const direct = rig.parts.findIndex(p => p.name === name);
    const part = direct >= 0 ? direct : rig.parts.findIndex(p => p.name === bone.parent?.name);
    const motion = direct >= 0 ? 'follow' : /^blink[LR]$/.test(name) ? 'blink' : name;
    valid(part >= 0 && (motion === 'follow' || motion === 'blink' || motion === 'jaw' || motion === 'tassel'),
      'Unknown joint ' + name);
    const offset = joint.clone().sub(new THREE.Vector3().fromArray(rig.parts[part].at));
    valid(motion !== 'follow' || offset.length()<.001,'Joint not at its rest pivot ' + name);
    return {name, part, motion, offset,
      inverse:new THREE.Matrix4().makeTranslation(-joint.x,-joint.y,-joint.z), extent:new THREE.Box3()};
  });
  const point = new THREE.Vector3();
  for (let i=0; i<position.count; i++) {
    let total=0;
    for (let j=0; j<4; j++) {
      const weight=skinWeight.getComponent(i,j), index=skinIndex.getComponent(i,j);
      valid(weight>=0 && index<bones.length && index>=0,'Invalid joint index or weight');
      if (weight===0) continue;
      total+=weight;
      const b = bones[index];
      b.extent.expandByPoint(point.fromBufferAttribute(position,i).applyMatrix4(b.inverse));
    }
    valid(Math.abs(total-1)<.002,'Weights must sum to one');
  }
  const material = new THREE.MeshLambertMaterial({
    map:paint.map, vertexColors:!!geometry.attributes.color, color:paint.color, side:paint.side,
  });
  // UVs with no image of their own are the side elevation of the species'
  // shared coat plate, so the near animal and the distant herd match.
  const cell = Object.keys(PATTERNS).indexOf(source.id), bare = root.children[0].userData.zooCoat ?? 'FFFFFF';
  valid(/^[0-9a-f]{6}$/i.test(bare),'The colour under the coat is six hexadecimal digits');
  const plate = !paint.map && geometry.attributes.uv && cell >= 0 ? { cell, bare:new THREE.Color('#' + bare) } : undefined;
  valid(paint.map || !geometry.attributes.uv || plate,'UVs need a coat image or a painted plate for the species');
  if (plate) stillPaint(material,plate);
  const model={geometry,material,bones,plate,enter:source.enter,leave:source.leave};
  skeleton.dispose();
  paint.dispose();
  return {kind:'species',id:source.id,bounds,materials:[paint.name],model};
}
