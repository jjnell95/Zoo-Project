import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { BuildingId } from '../core/types.ts';
import { BUILDINGS } from '../content/buildings.ts';
import { SURFACES } from './surface-data.ts';
import type { Authored } from './asset-registry.ts';

export interface ModelSource {
  kind: 'building';
  id: BuildingId;
  // Tiles per exported unit for buildings, rig units per unit for animals.
  scale: number;
}

function valid(condition: unknown, description: string): asserts condition {
  if (!condition) throw new Error('Invalid zoo asset. ' + description);
}

/** Flatten glTF material primitives once for the existing batched building
 * renderer. In the park, a hundred identical cafes still use one shape.
 * Keep a per-face layer number until the usual material pass runs. */
function building(source: ModelSource, root: THREE.Object3D): Authored {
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
  const manager = new THREE.LoadingManager();
  manager.setURLModifier(url => {
    valid(/^(blob:|data:)/.test(url), 'External dependencies are unsupported');
    return url;
  });
  const {scene} = await new GLTFLoader(manager).parseAsync(data,'');
  scene.updateMatrixWorld(true);
  const root = scene.children[0];
  valid(root?.userData.zooId === source.id && root.userData.zooKind === source.kind, 'Wrong content identity');
  return building(source,scene);
}
