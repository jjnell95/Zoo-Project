// Continuous skin on an articulated backbone. Each side of a joint gets
// the same blend plane and falloff in rest space, with opposite rotations.
// The game can still instance every section and pick its original bounds.
import { Euler, Quaternion, Vector3, type BufferGeometry } from 'three';
import type { Joints, Rig } from './animals-motion.ts';

// The shin and paw share one mesh. The pose solver plants this pivot.
export const padJoint=(height:number)=>.865*height;
export const BEND_FLOATS = 28; // rest position and two sets of pivot, plane, quaternion
/** Marks a pivot in use. Anything added to it slides the blend along the plane's normal. */
const PLANE = 4;
interface Link {
  index: number;
  undo: boolean;
  pad?:boolean;
  wrist?:boolean;
}
export interface Binding {
  rest: Float32Array;
  links: Link[];
}

/** Rotations depend on the current animal. Landmarks and radius only
 * depend on the drawing, so measure them once per variant.
 * `supple` is for living mammals, whose body and head keep their shape:
 * only the neck gives, where it leaves the shoulders and again under the
 * skull, and the tail at its root. A curled sleeper can also bow its waist.
 * `limbs` bends the legs at hip, knee and ankle as well. */
export function bindSkin(r: Rig, flexible: boolean, supple = false, limbs = false): Binding[] {
  const bindings: Binding[] = r.parts.map((p) => {
    const rest = new Float32Array(BEND_FLOATS);
    rest.set(p.at);
    // A small animal scaled up for the park shouldn't have giant scales.
    // Fur keeps the grain it has on the rigid parts next to it.
    rest[3] = supple ? 1 : 6 / r.spec.len;
    return { rest, links: [] };
  });
  if (!flexible) return bindings;
  // A sea turtle's blade is a single smooth surface. Keep its root on
  // the shell and feather the outer span around the wrist. Both sides
  // of the blade and the individual scales share these same weights.
  if(r.plan.swimmer?.flippers){
    for(const n of r.duos.get('fin')??[]){
      const b=bindings[n],z=r.parts[n].side,l=r.spec.len;
      b.rest.set([0,0,0,PLANE+.46,0,0,-z/(.104*l)],4);
      b.links.push({index:n,undo:true});
      b.rest.set([.006*l,-.013*l,z*.179*l,PLANE,0,0,z/(.165*l)],16);
      b.links.push({index:n,undo:false,wrist:true});
    }
    return bindings;
  }
  // The blend runs from -1 to 1 across the plane, `shift` radii further
  // along (x, y). `undo` turns the near end of a child back onto its parent.
  const link = (index: number, child: number, undo: boolean, pivot: ArrayLike<number> | null, x: number, y: number, radius: number, shift = 0) => {
    const binding = bindings[index],
      sign = undo ? -1 : 1;
    if (binding.links.length > 1) return;
    const start = 4 + 12 * binding.links.length,
      scale = 1 / (Math.max(0.001, Math.hypot(x, y)) * radius);
    if (pivot) binding.rest.set(pivot, start);
    binding.rest[start + 3] = PLANE - shift * sign;
    binding.rest[start + 4] = x * scale * sign;
    binding.rest[start + 5] = y * scale * sign;
    binding.links.push({ index: child, undo });
  };
  // A self-link at the root bends only the skin of the waist. Rigid
  // attachments on either side are carried by their joint matrices.
  if (supple && r.foldedTail?.waist) link(0, 0, false, null, 1, 0, r.foldedTail.waist);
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
      if (supple && (!parent || child === r.head)) {
        const tail = chain === r.tail,
          len = r.spec.len;
        if (!parent && child !== r.head) {
          // Hanging tails leave the rump at any angle: follow the drawing.
          const [ex, ey] = end ? [end[0] - b[0], end[1] - b[1]] : farthest(r, child),
            reach = Math.hypot(ex, ey);
          if (reach > 0.0001) link(child, child, true, null, ex, ey, Math.min((tail ? 0.25 : 0.3) * reach, (tail ? 0.05 : 0.09) * len), tail ? 0.6 : 0.8);
        } else if (parent) link(parent, child, false, [dx, dy, b[2] - a[2]], dx, dy, Math.min(0.25 * distance, 0.045 * len), -0.7);
        continue;
      }
      const ex = end ? end[0] - b[0] : dx,
        ey = end ? end[1] - b[1] : dy;
      const reach = Math.hypot(ex, ey);
      if (reach < 0.0001) continue;
      // A split hull has a vertical cross-section at the joint.
      const x = r.spec.continuous ? Math.sign(dx) : dx / distance + ex / reach;
      const y = r.spec.continuous ? 0 : dy / distance + ey / reach;
      const radius = Math.min(0.43 * distance, 0.41 * reach, (child === r.head ? 0.035 : 0.062) * r.spec.len);
      link(parent, child, false, [dx, dy, b[2] - a[2]], x, y, radius);
      link(child, child, true, null, x, y, radius);
    }
  }
  if(r.plan.softTrunk){
    // Both cuts use the same pivot and blend. The root gives below the
    // brow, without pulling the ears, tusks or head along with the trunk.
    r.trunk.forEach((child,i)=>{
      const b=r.parts[child].at;
      if(!i){
        link(child,child,true,null,.31,-1,.23,.35);
        return;
      }
      const parent=r.parts[child].parent,a=r.parts[parent].at;
      const dx=b[0]-a[0],dy=b[1]-a[1];
      const x=i===1?.182:.062,radius=i===1?.276:.293;
      link(parent,child,false,[dx,dy,0],x,-1,radius);
      link(child,child,true,null,x,-1,radius);
    });
  }
  if (limbs) for (const leg of r.legs) {
    const shin = leg.foot >= 0 ? leg.ankle : leg.sole;
    // Where the thigh comes clear of the body. Above that it moves with
    // the flank it lies on, or the shoulder would slide over the ribs.
    const dx = leg.knee[0] - leg.hip[0], dy = leg.knee[1] - leg.hip[1], long = Math.hypot(dx, dy),
      ex = shin[0] - leg.knee[0], ey = shin[1] - leg.knee[1], low = Math.hypot(ex, ey);
    if (long < 0.0001 || low < 0.0001 || leg.sprawl) continue;
    const knee = Math.min(0.3 * long, 0.34 * low, Math.max(0.12 * long, 1.15 * leg.end)),
      clear = Math.min(0.72 * long, Math.max(0.46 * long, 0.9 * (leg.hip[1] - r.belly))) , top = -0.12 * long,
      free = Math.min(clear, long - knee), half = (free - top) / 2;
    link(leg.upper, leg.upper, true, null, dx, dy, half, (free + top) / 2 / half);
    const kx = dx / long + ex / low, ky = dy / long + ey / low;
    link(leg.upper, leg.lower, false, [dx, dy, leg.knee[2] - leg.hip[2]], kx, ky, knee);
    link(leg.lower, leg.lower, true, null, kx, ky, knee);
    if (leg.foot < 0){
      // A short wrist shares the shin's mesh. Use the spare blend
      // plane above the toes to flatten the pad as the elbow folds.
      if(leg.pad&&r.plan.levelPaws){
        const h=leg.pad;
        link(leg.lower,leg.lower,false,[ex,ey+padJoint(h),0],0,-1,.53*h,-.59);
        bindings[leg.lower].links.at(-1)!.pad=true;
      }
      continue;
    }
    const gx = leg.sole[0] - leg.ankle[0], gy = leg.sole[1] - leg.ankle[1], foot = Math.hypot(gx, gy); if (foot < 0.0001) continue;
    const ax = ex / low + gx / foot, ay = ey / low + gy / foot, heel = Math.min(0.28 * low, 0.34 * foot);
    link(leg.lower, leg.foot, false, [ex, ey, leg.ankle[2] - leg.knee[2]], ax, ay, heel);
    link(leg.foot, leg.foot, true, null, ax, ay, heel);
  }
  return bindings;
}
/** Which way a part reaches from its joint, by the corner furthest from it in the side view. */
function farthest(r: Rig, part: number): [number, number] {
  const p = r.geo[part].attributes.position;
  let x = 0,
    y = 0;
  if (p) for (let i = 0; i < p.count; i++) if (Math.hypot(p.getX(i), p.getY(i)) > Math.hypot(x, y)) { x = p.getX(i); y = p.getY(i); }
  return [x, y];
}

const angles = new Euler(0, 0, 0, 'YXZ'),
  rotation = new Quaternion();
export function writeSkin(out: Float32Array, slot: number, j: Joints, binding: Binding): void {
  const offset = slot * BEND_FLOATS;
  out.set(binding.rest, offset);
  for (let i = 0; i < binding.links.length; i++) {
    const { index: n, undo, pad, wrist } = binding.links[i];
    if(wrist){
      rotation.setFromEuler(angles.set(j.finBend*j.rig.parts[n].side,0,j.finTwist));
    }else if(pad){
      if(j.pads<=.001){out[offset+7+i*12]=0;continue;}
      const angle=Math.atan2(j.m[12*n+4],j.m[12*n]);
      rotation.setFromEuler(angles.set(0,0,-j.pads*angle));
    } else if (n === 0) {
      // An ordinary stride keeps this torso rigid. Unset the pivot so
      // the lit and shadow shaders skip the quaternion and plane reads.
      if (j.spine === 0 && j.arch === 0) { out[offset + 7] = 0; continue; }
      rotation.setFromEuler(angles.set(0, j.spine, j.arch));
    } else {
      // The shoulder turn already belongs to the torso, not the neck.
      const part = j.rig.parts[n], front = part.parent === 0 && part.at[0] > j.rig.parts[0].at[0];
      rotation.setFromEuler(angles.set(j.rx[n],j.ry[n]-(front?j.spine:0),j.rz[n]-(front?j.arch:0)));
    }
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
    if (!packed[at + 3]) break;
    pivot.fromArray(packed, at);
    plane.fromArray(packed, at + 4);
    for (let i = 0; i < positions.count; i++) {
      point.fromBufferAttribute(positions, i).sub(pivot);
      const f = Math.min(1, 0.5 + 0.5 * (point.dot(plane) + packed[at + 3] - PLANE));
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
    float w=smoothstep(-1.,1.,dot(point-pivot.xyz,plane.xyz)+pivot.w-${PLANE}.);
    if(w>0.){
      vec4 q=normalize(mix(vec4(0.,0.,0.,1.),texelFetch(uBends,at+ivec2(2,0),0),w));
      point=pivot.xyz+rotateBone(q,point-pivot.xyz)*(1.+plane.w*w);
      n=rotateBone(q,n);
    }
  }
}
`;
