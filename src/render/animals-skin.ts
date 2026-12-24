// Continuous skin on an articulated backbone. Each side of a joint gets
// the same blend plane and falloff in rest space, with opposite rotations.
// The game can still instance every section and pick its original bounds.
import { Euler, Quaternion, Vector3, type BufferGeometry } from 'three';
import type { Joints, Rig } from './animals-motion.ts';

export const BEND_FLOATS = 28; // rest position and two sets of pivot, plane, quaternion
interface Link {
  index: number;
  undo: boolean;
}
export interface Binding {
  rest: Float32Array;
  links: Link[];
}

/** Rotations depend on the current animal. Landmarks and radius only
 * depend on the drawing, so measure them once per variant. */
export function bindSkin(r: Rig, flexible: boolean): Binding[] {
  const bindings: Binding[] = r.parts.map((p) => {
    const rest = new Float32Array(BEND_FLOATS);
    rest.set(p.at);
    // A small animal scaled up for the park shouldn't have giant scales.
    rest[3] = 6 / r.spec.len;
    return { rest, links: [] };
  });
  if (!flexible) return bindings;
  for (const chain of [r.tail, [...r.neck, r.head]]) {
    for (let i = 0; i < chain.length; i++) {
      const child = chain[i];
      if (child < 0) continue;
      const parent = r.parts[child].parent;
      if (parent !== (i ? chain[i - 1] : 0)) continue;
      const a = r.parts[parent].at,
        b = r.parts[child].at;
      const next = i + 1 < chain.length ? r.parts[chain[i + 1]]?.at : undefined;
      const end = child === r.head ? r.muzzle : next;
      const dx = b[0] - a[0],
        dy = b[1] - a[1],
        distance = Math.hypot(dx, dy);
      if (distance < 0.0001) continue;
      const ex = end ? end[0] - b[0] : dx,
        ey = end ? end[1] - b[1] : dy;
      const reach = Math.hypot(ex, ey);
      if (reach < 0.0001) continue;
      // A split hull has a vertical cross-section at the joint.
      const x = r.spec.continuous ? Math.sign(dx) : dx / distance + ex / reach;
      const y = r.spec.continuous ? 0 : dy / distance + ey / reach;
      const radius = Math.min(0.43 * distance, 0.41 * reach, (child === r.head ? 0.035 : 0.062) * r.spec.len);
      const scale = 1 / (Math.max(0.001, Math.hypot(x, y)) * radius);
      for (const index of [parent, child]) {
        const binding = bindings[index],
          undo = index === child,
          sign = undo ? -1 : 1;
        const start = 4 + 12 * binding.links.length;
        if (!undo) {
          binding.rest[start] = dx;
          binding.rest[start + 1] = dy;
          binding.rest[start + 2] = b[2] - a[2];
        }
        binding.rest[start + 3] = 1;
        binding.rest[start + 4] = x * scale * sign;
        binding.rest[start + 5] = y * scale * sign;
        binding.links.push({ index: child, undo });
      }
    }
  }
  return bindings;
}

const angles = new Euler(0, 0, 0, 'YXZ'),
  rotation = new Quaternion();
export function writeSkin(out: Float32Array, slot: number, j: Joints, binding: Binding): void {
  const offset = slot * BEND_FLOATS;
  out.set(binding.rest, offset);
  for (let i = 0; i < binding.links.length; i++) {
    const { index: n, undo } = binding.links[i];
    rotation.setFromEuler(angles.set(j.rx[n], j.ry[n], j.rz[n]));
    // Take the shorter way round when interpolating from the identity.
    const sign = (rotation.w < 0 ? -1 : 1) * (undo ? -1 : 1),
      p = offset + 12 + i * 12;
    // On the reverse link interpolate from the scale already in the
    // child matrix. Restore the parent's scale at the far edge of the blend.
    out[p - 1] = (undo ? 1 / j.grow[n] : j.grow[n]) - 1;
    out[p] = sign * rotation.x;
    out[p + 1] = sign * rotation.y;
    out[p + 2] = sign * rotation.z;
    out[p + 3] = Math.abs(rotation.w);
  }
}

/** The catalog and placement ghost bake the lit pose into static geometry.
 * Keep this implementation in step with bendSkin below. Never deform a
 * shared mesh, only the portrait's clone. */
export function bendPortrait(geometry: BufferGeometry, j: Joints, binding: Binding): void {
  if (!binding.links.length) return;
  const packed = new Float32Array(BEND_FLOATS);
  writeSkin(packed, 0, j, binding);
  const positions = geometry.attributes.position,
    normals = geometry.attributes.normal;
  const point = new Vector3(),
    normal = new Vector3(),
    pivot = new Vector3(),
    plane = new Vector3(),
    rot = new Quaternion();
  for (let k = 0; k < binding.links.length; k++) {
    const at = 4 + k * 12;
    pivot.fromArray(packed, at);
    plane.fromArray(packed, at + 4);
    for (let i = 0; i < positions.count; i++) {
      point.fromBufferAttribute(positions, i).sub(pivot);
      const f = Math.min(1, 0.5 + 0.5 * point.dot(plane));
      if (f <= 0) continue;
      const w = f * f * (3 - 2 * f);
      rot.set(packed[at + 8] * w, packed[at + 9] * w, packed[at + 10] * w, 1 + (packed[at + 11] - 1) * w).normalize();
      point
        .applyQuaternion(rot)
        .multiplyScalar(1 + w * packed[at + 7])
        .add(pivot);
      normal.fromBufferAttribute(normals, i).applyQuaternion(rot);
      positions.setXYZ(i, point.x, point.y, point.z);
      normals.setXYZ(i, normal.x, normal.y, normal.z);
    }
  }
}

// Rotate around the same joint even during the transition. A straight
// interpolation of positions would pinch the inside of a curved neck.
export const SKIN_VERTEX = /* glsl */ `
uniform highp sampler2D uBends;
vec3 rotateBone(vec4 q,vec3 p) {
  return p + 2.0 * cross(q.xyz, cross(q.xyz,p) + q.w*p);
}
void bendSkin(inout vec3 point,inout vec3 n) {
  int joint = int(aPart+.5);
  ivec2 at = ivec2((joint & 63)*7,joint >> 6);
  vec4 origin = texelFetch(uBends,at,0);
  vHair = (point+origin.xyz)*origin.w;
  for(int i=0;i<2;i++){
    at.x += i==0 ? 1 : 3;
    vec4 pivot = texelFetch(uBends,at,0);
    if(pivot.w==0.) break;
    vec4 plane = texelFetch(uBends,at+ivec2(1,0),0);
    float w=smoothstep(-1.,1.,dot(point-pivot.xyz,plane.xyz));
    if(w>0.){
      vec4 q=normalize(mix(vec4(0.,0.,0.,1.),texelFetch(uBends,at+ivec2(2,0),0),w));
      point=pivot.xyz+rotateBone(q,point-pivot.xyz)*(1.+plane.w*w);
      n=rotateBone(q,n);
    }
  }
}
`;
