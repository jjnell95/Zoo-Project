// How animals move on ropes and posts. The sim says where on the ropes an animal is, core/treetops.ts how the ropes hang, and this
// brings the two together: every hand, foot, hook and tail that holds on is put where the rope really is, and stays there until it
// lets go. The body hangs from whatever holds it and swings about that. Everything is worked out in the drawing's own metres.
import type { Joints, Rig, Cue } from './animals-motion.ts';
import { compose } from './animals-motion.ts';
import type { V3 } from './animals-rig.ts';
import { ROPE_R, ropeAt, type Knack, type Span } from '../core/treetops.ts';

/** What one animal holds on to in this frame. Places are in the world, in tiles: x east, y up, z south. */
export interface Hold {
  mode: Knack['style'] | 'post' | 'rim';
  x: number; y: number; z: number; c: number; s: number; scale: number;      // where its drawing stands, which way it faces, and how many tiles a metre of it is
  rope: Span; len: number; sag: number; d: number;                           // the rope it is on, and how far along it
  free: number; moving: boolean;                                             // 0 with its feet on a deck, 1 hanging free
  deck: number;                                                              // height of the deck below it
  skin: number; edge: number;                                                // tiles ahead to the bark, and to the nearest deck edge
  grip: Grip;
}
/** Remembered from frame to frame: where its holds lie along the rope, and how far its body has drifted from the middle of them. */
export interface Grip { slip: number; last: number; rest: number }
export const newGrip = (): Grip => ({ slip: 0, last: 0, rest: 0 });

const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v), mix = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (t: number) => { const u = clamp(t, 0, 1); return u * u * (3 - 2 * u); };
const wave = (t: number, s: number) => (Math.sin(t * 0.7 + s * 40) + Math.sin(t * 1.27 + s * 71) * 0.6) / 1.6;

/* ------------------------------------------------------------------ limbs */
/** An arm or a leg: its three parts, and the bones between their joints in the drawing. */
export interface Limb {
  upper: number; lower: number; foot: number; side: number; front: boolean;
  u: V3; v: V3; a: number; b: number;                                        // the two bones, and how long they are
  tip: number;                                                               // from the last joint to where the hand or foot grips
  e: V3; h: V3; f: V3; g: V3;                                                // the frames of the two bones at rest
}
const sub = (p: V3, q: V3): V3 => [p[0] - q[0], p[1] - q[1], p[2] - q[2]], dot = (p: V3, q: V3) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2];
const cross = (p: V3, q: V3): V3 => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]];
const unit = (p: V3): V3 => { const l = Math.sqrt(dot(p, p)) || 1; return [p[0] / l, p[1] / l, p[2] / l]; };
const off = (p: V3, n: V3): V3 => { const k = dot(p, n); return [p[0] - n[0] * k, p[1] - n[1] * k, p[2] - n[2] * k]; };
const limbs = new WeakMap<Rig, Limb[]>();
/** Right arm, left arm, right leg, left leg. Arms may be forelegs, or parts of their own named arm, fore and hand. */
export function limbsOf(r: Rig): Limb[] {
  let l = limbs.get(r); if (l) return l;
  const P = r.parts, make = (upper: number, lower: number, foot: number, end: V3, tip: number, side: number, front: boolean, bend: number): Limb => {
    const u = sub(P[lower].at, P[upper].at), v = sub(end, P[lower].at), a = Math.hypot(...u), b = Math.hypot(...v), n = unit(u), m = unit(v), e = unit(off([-bend, 0, 0], n)), h = cross(n, e), g = unit(off(h, m)), f = cross(g, m);
    return { upper, lower, foot, side, front, u: n, v: m, a, b, tip, e, h, f, g };
  };
  l = [];
  for (const s of [1, -1]) {
    const i = r.byName.get(s > 0 ? 'armR' : 'armL'), leg = r.legs.find(q => q.front && q.side === s);
    if (i !== undefined) { const f = r.byName.get(s > 0 ? 'foreR' : 'foreL')!, h = r.byName.get(s > 0 ? 'handR' : 'handL')!; l.push(make(i, f, h, P[h].at, r.plan.grip?.[0] ?? 0, s, true, 1)); }
    else if (leg) l.push(make(leg.upper, leg.lower, leg.foot, leg.foot >= 0 ? leg.ankle : leg.sole, r.plan.grip?.[0] ?? 0, s, true, leg.bend));
  }
  for (const s of [1, -1]) { const leg = r.legs.find(q => !q.front && q.side === s); if (leg) l.push(make(leg.upper, leg.lower, leg.foot, leg.foot >= 0 ? leg.ankle : leg.sole, r.plan.grip?.[1] ?? 0, s, false, leg.bend)); }
  limbs.set(r, l); return l;
}
/** Turn (rows of a 3x3) into the angles the joints keep: about y, then x, then z. */
function angles(J: Joints, i: number, m: number[]): void { J.rx[i] = Math.asin(clamp(-m[5], -1, 1)); J.ry[i] = Math.atan2(m[2], m[8]); J.rz[i] = Math.atan2(m[3], m[4]); }
/** The turn that takes the frame (a, b, c) to the frame (p, q, r). */
const turn = (a: V3, b: V3, c: V3, p: V3, q: V3, r: V3): number[] => { const m: number[] = []; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) m.push(p[i] * a[j] + q[i] * b[j] + r[i] * c[j]); return m; };
const back = (m: number[], n: number[]): number[] => { const o: number[] = []; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) o.push(m[i] * n[j] + m[3 + i] * n[3 + j] + m[6 + i] * n[6 + j]); return o; };
/** Bend a limb so that its grip comes to a point, both given in the frame of the body as it was drawn. `pole` is where the elbow or knee
 *  points. `along` is the way the thing it holds runs, for turning the fingers over it. */
export function reach(J: Joints, l: Limb, x: number, y: number, z: number, pole: V3, along: V3 | null = null, most = 0.998): number[] {
  const P = J.rig.parts, hip = P[l.upper].at, t: V3 = [x - hip[0], y - hip[1], z - hip[2]], far = Math.sqrt(dot(t, t)) || 1e-6, n: V3 = [t[0] / far, t[1] / far, t[2] / far];
  const D = clamp(far - l.tip, Math.abs(l.a - l.b) + 0.05 * l.a, (l.a + l.b) * most), e = unit(off(pole, n)), k = clamp((l.a * l.a + D * D - l.b * l.b) / (2 * l.a * D), -1, 1), q = Math.sqrt(1 - k * k);
  const u1: V3 = [n[0] * k + e[0] * q, n[1] * k + e[1] * q, n[2] * k + e[2] * q], v1 = unit([n[0] * D - u1[0] * l.a, n[1] * D - u1[1] * l.a, n[2] * D - u1[2] * l.a]), h = unit(cross(n, e));
  const U = turn(l.u, l.e, l.h, u1, cross(h, u1), h), V = turn(l.v, l.f, l.g, v1, cross(h, v1), h);
  angles(J, l.upper, U); angles(J, l.lower, back(U, V));
  if (l.foot >= 0 && along) { const w = v1, c = unit(off(along, w)), flip = dot(c, h) < 0 ? -1 : 1, g: V3 = [c[0] * flip, c[1] * flip, c[2] * flip]; angles(J, l.foot, back(V, turn(l.v, l.f, l.g, w, cross(g, w), g))); }
  return V;
}

/** Aim the palm independently of the forearm. The wrist stays at
 * the end of the solved limb even when the hand curls back over it. */
export function cupHand(j:Joints,l:Limb,forearm:number[],fingers:V3,toward:V3,across:V3){
  const a=unit(fingers),b=unit(off([1,0,0],a));
  const u=unit(toward),v=unit(off(across,u));
  angles(j,l.foot,back(forearm,turn(a,b,cross(a,b),u,v,cross(u,v))));
}
/** The same for a point in the space the whole animal stands in, once the body has been set. */
function hold(J: Joints, l: Limb, p: V3, pole: V3, along: V3 | null = null, most?: number): void {
  const m = J.m, at = J.rig.parts[0].at, q: V3 = [p[0] - m[3], p[1] - m[7], p[2] - m[11]], into = (v: V3): V3 => [m[0] * v[0] + m[4] * v[1] + m[8] * v[2], m[1] * v[0] + m[5] * v[1] + m[9] * v[2], m[2] * v[0] + m[6] * v[1] + m[10] * v[2]], r = into(q);
  reach(J, l, r[0] + at[0], r[1] + at[1], r[2] + at[2], into(pole), along && into(along), most);
}
/** Bring the toes to opposite faces of a round branch, letting a
 * small climber on a thick log stand nearer the crown of the bark. */
export function gripBranch(j:Joints,c:Cue){
  const r=c.branchRadius!,u=c.branch!;
  for(const l of limbsOf(j.rig)){
    const sole=j.rig.legs.find(q=>q.upper===l.upper)!.sole;
    const a=Math.min(.923,.86*Math.abs(sole[2])/r);
    const p:V3=[sole[0],u*(r*(Math.cos(a)-1)-.006),mix(sole[2],l.side*r*Math.sin(a),u)];
    hold(j,l,p,[l.front?-.79:.79,.13,l.side*.91]);
  }
}

/** Where a point of the body is now, given where it was drawn. */
function whereIs(J: Joints, p: V3): V3 { const m = J.m, at = J.rig.parts[0].at, x = p[0] - at[0], y = p[1] - at[1], z = p[2] - at[2]; return [m[0] * x + m[1] * y + m[2] * z + m[3], m[4] * x + m[5] * y + m[6] * z + m[7], m[8] * x + m[9] * y + m[10] * z + m[11]]; }
/** Turn the body and move it so that a point of it, given where it was drawn, comes to rest at another. */
function pin(J: Joints, rx: number, ry: number, rz: number, p: V3, to: V3): void {
  J.rx[0] = rx; J.ry[0] = ry; J.rz[0] = rz; J.ox[0] = J.oy[0] = J.oz[0] = 0; compose(J, 0);
  const q = whereIs(J, p); J.ox[0] = to[0] - q[0]; J.oy[0] = to[1] - q[1]; J.oz[0] = to[2] - q[2]; compose(J, 0);
}
/** From the world into the space the animal stands in. */
const inside = (h: Hold, x: number, y: number, z: number): V3 => { const dx = (x - h.x) / h.scale, dz = (z - h.z) / h.scale; return [dx * h.c + dz * h.s, (y - h.y) / h.scale, -dx * h.s + dz * h.c]; };
/** The point d tiles along the rope. */
const along = (h: Hold, d: number): V3 => { const u = clamp(d / h.len, 0, 1); return inside(h, h.rope.x0 + (h.rope.x1 - h.rope.x0) * u, ropeAt(h.rope, u, h.sag), h.rope.y0 + (h.rope.y1 - h.rope.y0) * u); };

/* ------------------------------------------------------------------ hand over hand */
const SWEEP = 1.22;                     // from one hold to the next, in lengths of an arm
/** Holds lie at even steps along the rope and do not move. The hand between two of them carries the body past it like a pendulum, the
 *  shoulders turn to send the other hand on ahead, and the legs trail behind and then kick through. */
function swinging(r: Rig, c: Cue, h: Hold): Joints {
  const J = r.joints, L = limbsOf(r), arm = L[0], A = arm.a + arm.b + arm.tip, S = SWEEP * A * h.scale, g = h.grip, t = c.t, s = c.seed;
  const n = Math.round(h.d / S), at = n * S, f = clamp((h.d - at) / S + 0.5, 0, 1), side = n % 2 ? -1 : 1, me = side > 0 ? 0 : 1, other = 1 - me;
  // At rest the body comes to hang below its hand, wherever along the swing it stopped.
  const calm = g.rest, e = ((h.d - at) * (1 - calm)) / h.scale + calm * 0.035 * Math.sin(t * 1.5 + s * 9), shoulder = r.parts[arm.upper].at, wide = shoulder[2];
  const P = along(h, at), ahead = along(h, Math.min(h.len, at + S)), dir = unit(sub(ahead, P)), two = calm > 0.5 && c.act !== 'eat' && c.act !== 'groom' && c.style > 0.42;
  const slung = r.plan.slung ?? 0, hipAt = r.parts[L[2].upper].at, stand = (h.deck - h.y) / h.scale + (slung ? hipAt[1] * 0.9 + (shoulder[0] - hipAt[0]) * Math.sin(slung + 0.6) : shoulder[1]), low = Math.sqrt(Math.max(0.01, (0.985 * A) ** 2 - e * e)), top = P[1] - mix(Math.min(low, P[1] - stand), low, h.free);
  const swing = Math.asin(clamp(e / A, -0.8, 0.8)), yaw = mix(0.82 * Math.cos(Math.PI * f) * side, (s > 0.5 ? 1 : -1) * (0.95 + 0.2 * wave(t * 0.35, s)), calm) * mix(0.4, 1, h.free);
  const pitch = swing * 0.95 * h.free + 0.05 + slung + 0.6 * slung * (1 - h.free) + calm * 0.02 * Math.sin(t * 1.5 + s * 9), roll = -side * 0.13 * h.free * (1 - (two ? calm : 0));
  if (two) { const m = along(h, at); pin(J, 0, yaw, pitch, [shoulder[0], shoulder[1], 0], [m[0] + e, m[1] - 0.93 * A, 0]); }
  else pin(J, roll * Math.cos(yaw), yaw, pitch, [shoulder[0], shoulder[1], wide * side], [P[0] + e * dir[0], top, side * 0.03]);
  const fore: V3 = [Math.cos(yaw), 0, -Math.sin(yaw)], out = (q: number): V3 => [Math.sin(yaw) * q, 0, Math.cos(yaw) * q];
  if (two) for (const q of [0, 1]) { const w = q ? -1 : 1, p = along(h, at + w * (Math.sin(yaw) > 0 ? 1 : -1) * 0.2 * A * h.scale), o = out(w); hold(J, L[q], p, [o[0] - fore[0] * 0.2, -0.3, o[2] - fore[2] * 0.2], dir); }
  else {
    const o = out(side); hold(J, L[me], P, arm.foot < 0 ? [0, -0.2, side] : [o[0] * 0.8 - fore[0] * 0.5, -0.4, o[2] * 0.8 - fore[2] * 0.5], dir);
    const w = out(-side), sh = whereIs(J, [shoulder[0], shoulder[1], -wide * side]);
    if (calm > 0.02 || !h.moving) {      // the free hand feeds, scratches or simply hangs
      const face = c.act === 'eat' ? 0.5 + 0.5 * Math.sin(t * 1.9 + s * 9) : 0, chest = whereIs(J, [r.muzzle[0] + 0.03, r.muzzle[1] - 0.05, -0.02 * side]), lap: V3 = [sh[0] + fore[0] * 0.18 + w[0] * 0.05, sh[1] - 0.62 * A, sh[2] + fore[2] * 0.18 + w[2] * 0.05], itch = whereIs(J, [r.parts[0].at[0] + 0.13, r.parts[0].at[1] - 0.02 + 0.04 * Math.sin(t * 9), side * -0.05]);
      const goal = c.act === 'eat' ? mixed(lap, chest, smooth(face * 1.5)) : c.act === 'groom' ? itch : c.act === 'idle' || c.act === 'sit' ? lap : lap, was = travel(h, at, S, f, A, w), p = mixed(was, goal, h.moving ? calm : Math.max(calm, 0.0));
      hold(J, L[other], p, [w[0] - fore[0] * 0.6, -0.5, w[2] - fore[2] * 0.6], calm > 0.5 ? null : dir);
    } else hold(J, L[other], travel(h, at, S, f, A, w), [w[0] * 0.8 - fore[0] * 0.5, -0.6, w[2] * 0.8 - fore[2] * 0.5], dir);
  }
  tuck(r, J, c, h, L, fore, f, side, calm, pitch - slung);
  if (r.tail.length > 3) trail(r, J, h, S);
  // It looks where it is going, whatever its shoulders do. At rest it looks about.
  const gaze = mix(yaw * 0.85, clamp(c.look, -0.8, 0.8) * -1 + 0.5 * wave(t * 0.5, s), calm);
  head(r, J, c, gaze, -(pitch - slung) * 0.8 - slung * 0.75 + 0.06 + (c.act === 'eat' ? -0.12 : 0));
  return J;
}
const mixed = (p: V3, q: V3, k: number): V3 => [mix(p[0], q[0], k), mix(p[1], q[1], k), mix(p[2], q[2], k)];
/** The hand that has let go: down past the hip, and up to the next hold just in time. */
function travel(h: Hold, at: number, S: number, f: number, A: number, out: V3): V3 {
  const k = smooth((f - 0.1) / 0.78), lift = Math.sin(Math.PI * clamp((f - 0.1) / 0.78, 0, 1)), p = along(h, clamp(at + (k * 2 - 1) * S, 0, h.len));
  return [p[0] + out[0] * 0.2 * lift, p[1] - 1.5 * A * lift ** 0.5, p[2] + out[2] * 0.2 * lift];
}
/* ---- a tail that holds on ---- */
interface Chain { links: { d: V3; l: number }[] }
const chains = new WeakMap<Rig, Chain>();
/** The links of a tail as drawn: which way each one points, and how long it is. */
function chainOf(r: Rig): Chain {
  let k = chains.get(r); if (k) return k;
  const at = r.tail.map(i => r.parts[i].at), last = r.geo[r.tail[r.tail.length - 1]].attributes.position; let tip: V3 = [-0.1, 0, 0];
  for (let i = 0; i < last.count; i++) { const p: V3 = [last.getX(i), last.getY(i), 0]; if (Math.hypot(...p) > Math.hypot(...tip)) tip = p; }
  k = { links: at.map((p, i) => { const d = i + 1 < at.length ? sub(at[i + 1], p) : tip; return { d: unit(d), l: Math.hypot(...d) }; }) }; chains.set(r, k); return k;
}
/** Curl the tail so that its last link goes over the rope at P and round it. The rest hangs in whatever curve is left, bulging toward `slack`. */
function grasp(J: Joints, P: V3, dir: V3, slack: V3, turnBy: number): void {
  const r = J.rig, T = r.tail, { links } = chainOf(r), n = T.length, root = whereIs(J, r.parts[T[0]].at), Q: V3 = [P[0], P[1] + 0.024, P[2] - 0.012 * turnBy], pts: V3[] = [];
  for (let i = 0; i < n; i++) { const u = i / (n - 1), b = Math.sin(Math.PI * u) * 0.16; pts.push([mix(root[0], Q[0], u) + slack[0] * b, mix(root[1], Q[1], u) + slack[1] * b, mix(root[2], Q[2], u) + slack[2] * b]); }
  for (let k = 0; k < 7; k++) {
    pts[n - 1] = Q; for (let i = n - 2; i >= 0; i--) { const d = unit(sub(pts[i], pts[i + 1])); pts[i] = [pts[i + 1][0] + d[0] * links[i].l, pts[i + 1][1] + d[1] * links[i].l, pts[i + 1][2] + d[2] * links[i].l]; }
    pts[0] = root; for (let i = 1; i < n; i++) { const d = unit(sub(pts[i], pts[i - 1])), l = links[i - 1].l; pts[i] = [pts[i - 1][0] + d[0] * l, pts[i - 1][1] + d[1] * l, pts[i - 1][2] + d[2] * l]; }
  }
  bendTail(J, pts.map((p, i) => i + 1 < n ? unit(sub(pts[i + 1], p)) : unit([dir[0] * 0.55, -0.55, turnBy * 0.75])));
}
/** Point every link of the tail its own way, given in the space the animal stands in. */
function bendTail(J: Joints, ways: V3[]): void {
  const r = J.rig, { links } = chainOf(r), m = J.m, side: V3 = [m[2], m[6], m[10]], Z: V3 = [0, 0, 1]; let was = [m[0], m[1], m[2], m[4], m[5], m[6], m[8], m[9], m[10]];
  ways.forEach((w, i) => { const d = links[i].d, z = unit(off(side, w)), now = turn(d, cross(Z, d), Z, w, cross(z, w), z); angles(J, r.tail[i], back(was, now)); was = now; });
}
/** On the move the tail is one hand more: it holds on behind while the arms go ahead, then lets go and takes the rope again further on. */
function trail(r: Rig, J: Joints, h: Hold, S: number): void {
  const span = 2 * S, root = whereIs(J, r.parts[r.tail[0]].at), reach = 0.36 * h.scale, here = h.d + root[0] * h.scale, q = (here + reach) / span, i = Math.floor(q), f = q - i, on = 2 * reach / span + 0.1;
  const k = smooth((f - on) / (1 - on)), lift = Math.sin(Math.PI * clamp((f - on) / (1 - on), 0, 1)), d = clamp((i + k) * span, 0.02, h.len - 0.02), P = along(h, d), dir = unit(sub(along(h, d + 0.1), P));
  grasp(J, [P[0], P[1] - 0.22 * lift, P[2]], dir, [-0.8, -0.5, 0], 1);
}
/** Hanging by the tail, with the feet to help or a hand, and the arms free for whatever there is to do. */
function dangling(r: Rig, c: Cue, h: Hold): Joints {
  const J = r.joints, L = limbsOf(r), t = c.t, s = c.seed, sway = 0.06 * Math.sin(t * 1.3 + s * 9), P = along(h, h.d), dir = unit(sub(along(h, h.d + 0.1), P)), tail0 = r.parts[r.tail[0]].at, down = c.style < 0.55, mine = s > 0.5 ? 0 : 1, A = L[0].a + L[0].b + L[0].tip;
  if (down) {      // head down: tail and both feet on the rope
    pin(J, 0.1 * Math.sin(t * 0.9 + s), (s > 0.5 ? 0.5 : -0.5) + sway, -1.28 + sway, tail0, [P[0] - 0.05, P[1] - 0.385, P[2]]);
    for (const l of [L[2], L[3]]) { const p = along(h, h.d + (l.side * 0.1 + 0.02) * h.scale); hold(J, l, p, [0.3, -0.2, l.side], dir); }
    grasp(J, along(h, h.d - 0.12 * h.scale), dir, [-1, 0.1, 0], 1);
  } else {         // level: tail behind, one hand ahead
    pin(J, sway, sway, 0.5 + 0.04 * Math.sin(t * 0.8), tail0, [P[0] - 0.2, P[1] - 0.61, P[2]]);
    grasp(J, along(h, h.d - 0.26 * h.scale), dir, [-1, 0, 0], 1); hold(J, L[mine], along(h, h.d + 0.2 * h.scale), [0, -0.2, L[mine].side], dir);
    for (const l of [L[2], L[3]]) { const hip = whereIs(J, r.parts[l.upper].at); hold(J, l, [hip[0] + 0.1 + 0.03 * Math.sin(t * 0.8 + l.side), hip[1] - 0.68 * (l.a + l.b), hip[2]], [1, 0.1, l.side * 0.3], null); }
  }
  for (const i of [0, 1]) {
    if (!down && i === mine) continue; const l = L[i], w = l.side, sh = whereIs(J, r.parts[l.upper].at), mouth = whereIs(J, [r.muzzle[0] + 0.02, r.muzzle[1] - 0.02, 0.012 * w]), lap = mixed(sh, mouth, 0.5), free: V3 = [sh[0] + 0.05 * Math.sin(t * 0.9 + w), sh[1] - 0.86 * A, sh[2] + 0.03 * w], u = 0.5 + 0.5 * Math.sin(t * 1.9 + s * 9 + (down ? w * 0.4 : 0));
    const goal = c.act === 'eat' ? mixed([lap[0] + 0.1, lap[1] - 0.16, lap[2] + 0.04 * w], mouth, smooth(u * 1.5)) : c.act === 'groom' ? whereIs(J, [r.parts[0].at[0], r.belly + 0.02, 0.06 * w + 0.03 * Math.sin(t * 6)]) : free;
    hold(J, l, goal, [-0.4, -0.3, w * 0.9]);
  }
  head(r, J, c, 0.4 * wave(t * 0.5, s) - clamp(c.look, -0.7, 0.7) * 0.6, down ? 0.95 + 0.1 * wave(t * 0.6, s) : -0.2);
  return J;
}
/** Knees up and feet together below the body. On a deck the feet are on the boards. */
function tuck(r: Rig, J: Joints, c: Cue, h: Hold, L: Limb[], fore: V3, f: number, side: number, calm: number, pitch: number): void {
  for (let i = 2; i < 4; i++) {
    const l = L[i], hip = whereIs(J, r.parts[l.upper].at), len = l.a + l.b + l.tip, w = l.side, kick = (1 - calm) * Math.sin(Math.PI * (f - 0.5)) * 0.16 * len, idle = calm * 0.05 * wave(c.t * 0.8 + w, c.seed);
    const fold = mix(0.68 + 0.07 * Math.cos(Math.PI * 2 * f) + (w === side ? 0.05 : 0), 0.74 + (w > 0 === c.seed > 0.5 ? 0.12 : 0), calm), x = 0.24 * len + kick + idle, sn = Math.sin(pitch * 0.7), cs = Math.cos(pitch * 0.7), y = -fold * len;
    const hang: V3 = [hip[0] + fore[0] * (x * cs - y * sn), hip[1] + y * cs + x * sn * 0.6, hip[2] + fore[2] * (x * cs - y * sn) - w * 0.02], deck = (h.deck - h.y) / h.scale;
    const p = h.free < 0.999 ? mixed([hip[0] + fore[0] * 0.02, deck + l.tip * 0.4, hip[2] + fore[2] * 0.02], hang, smooth(h.free * 1.35)) : hang;
    hold(J, l, p, [fore[0], 0.15, fore[2] + w * 0.12], null, 0.985);
    if (l.foot >= 0) { J.rz[l.foot] = mix(-J.rz[l.upper] - J.rz[l.lower] - J.rz[0], -0.55, smooth(h.free * 1.5)); J.rx[l.foot] = J.ry[l.foot] = 0; }
  }
}
function head(r: Rig, J: Joints, c: Cue, yaw: number, pitch: number): void {
  const n = r.neck.length; if (r.head < 0) return; const share = n ? 0.5 : 1;
  for (const i of r.neck) { J.ry[i] = -yaw * 0.5 / n; J.rz[i] = pitch * 0.5 / n; }
  J.ry[r.head] = -yaw * share; J.rz[r.head] = pitch * share + 0.02 * wave(c.t * 1.7, c.seed); J.grow[r.head] = 1 + 0.3 * (1 - c.grown);
  if (r.jaw >= 0) J.rz[r.jaw] = c.act === 'eat' ? -0.12 * Math.abs(Math.sin(c.t * 5)) : 0;
}

/* ------------------------------------------------------------------ up a post */
/** Hand over hand up the bark. A hand or a foot that has hold stays at its height while the body goes by. */
function climbing(r: Rig, c: Cue, h: Hold): Joints {
  const J = r.joints, L = limbsOf(r), arm = L[0], leg = L[2], A = arm.a + arm.b + arm.tip, B = leg.a + leg.b + leg.tip, z = h.y / h.scale, S = 0.62 * Math.min(A, B * 1.3), hip = r.parts[leg.upper].at;
  const rim = h.mode === 'rim', lean = rim ? 0.12 : 0.16, q0 = z / S, x = h.skin / h.scale;
  const roll = 0.09 * Math.sin(q0 * Math.PI * 2), nap = !h.moving && c.act === 'sleep', feeds = !h.moving && c.act === 'eat';
  // One that goes on four feet stands up along the post, with its hips where its legs can still hold on.
  if (r.plan.erect) pin(J, roll, roll, r.plan.erect + 0.02 * Math.sin(c.t * 0.7 + c.seed), [hip[0], hip[1], 0], [-0.04, 0.62 * B, 0]);
  else pin(J, roll, 0.12 * Math.sin(q0 * Math.PI * 2), lean, r.parts[0].at, [0, r.parts[0].at[1], 0]);
  for (const l of L) {
    const root = whereIs(J, r.parts[l.upper].at), phase = (l.front ? 0 : 0.5) + (l.side > 0 ? 0 : 0.5), q = q0 + phase, i = Math.floor(q), f = q - i, k = smooth((f - 0.62) / 0.38), lift = Math.sin(Math.PI * clamp((f - 0.62) / 0.38, 0, 1));
    const reachUp = l.front ? root[1] + (h.moving ? 0.62 : 0.42) * A : root[1] - (r.plan.erect ? 0.3 : 0.34) * B, y = (i - phase + k) * S - z + reachUp;
    let p: V3 = [x - lift * 0.05, y, l.side * (0.012 + 0.05 * lift)];
    const deck = (h.deck - h.y) / h.scale, edge = h.edge / h.scale;
    if (l.front && y > deck - 0.03) p = [Math.max(edge, 0.08) + 0.03, deck + 0.012, l.side * 0.1];      // the rope ends at the edge of the deck, so that is what it takes
    if (rim) {
      if (l.front) p = [Math.max(edge, 0.1), deck + 0.012, l.side * 0.11]; else if (deck < hip[1] * 0.8) p = [Math.min(0.06, edge + 0.05), Math.max(deck, hip[1] - B * 0.95) + l.tip * 0.4, l.side * 0.08];
    }
    if (feeds && l.front && l.side > 0 === c.seed > 0.5) p = mixed([x * 0.6, root[1] + 0.1 * A, l.side * 0.12], whereIs(J, [r.muzzle[0], r.muzzle[1] - 0.02, 0]), smooth(0.5 + 0.8 * Math.sin(c.t * 0.9)));
    hold(J, l, p, l.front ? [-0.5, -0.8, l.side * 0.8] : [0.5, 0.1, l.side * 0.9], rim ? [0, 0, 1] : [0, 1, 0]);
  }
  head(r, J, c, nap ? 0.5 : 0.3 * wave(c.t * (h.moving ? 1 : 0.4), c.seed) - (h.moving ? 0 : clamp(c.look, -0.8, 0.8) * 0.7), nap ? -1.1 - (r.plan.erect ?? 0) * 0.3 : 0.28 - (r.plan.erect ?? 0) * 0.62);
  if (r.tail.length) r.tail.forEach((n, i) => { J.rz[n] = i ? 0.12 : 0.15 - (r.plan.erect ?? 0) * 0.25; J.ry[n] = 0.1 * Math.sin(c.t * 1.4 - i); });
  return J;
}

/* ------------------------------------------------------------------ on top of the rope, and below it upside down */
/** A leap: arms out ahead, legs stretched behind, and the tail streaming. */
function leaping(r: Rig, c: Cue, h: Hold, steep: number): Joints {
  const J = r.joints, L = limbsOf(r), at = r.parts[0].at; pin(J, 0, 0, clamp(steep, -0.7, 0.8), at, [at[0], at[1] + 0.02, 0]);
  for (const l of L) { const root = whereIs(J, r.parts[l.upper].at), len = l.a + l.b + l.tip, w = clamp(steep, -0.5, 0.6); hold(J, l, l.front ? [root[0] + 0.78 * len, root[1] + (0.1 + w * 0.6) * len, root[2]] : [root[0] - 0.84 * len, root[1] - (0.24 + w * 0.5) * len, root[2]], [l.front ? -0.3 : 0.4, -1, 0]); }
  head(r, J, c, 0, -steep * 0.6 + 0.12); r.tail.forEach((n, i) => { J.rz[n] = i ? 0.1 : -0.25 - steep * 0.5; J.ry[n] = 0.12 * Math.sin(c.t * 7 - i); });
  return J;
}
const ORDER = [0, 0.5, 0.75, 0.25];     // when each limb of a sloth moves on: one at a time, and three always hold
/** Walk on top. The four paw beats are measured along the rope so a planted paw
 *  stays at the same knot as the body moves. At a deck, pull up from one side
 *  of the line. The back feet push off only after both forepaws take hold. */
function balancing(r: Rig, c: Cue, h: Hold): Joints {
  const J = r.joints, at = r.parts[0].at, step = .248 * h.scale, q = h.d / step;
  const mid = along(h, h.d), deck = (h.deck - h.y) / h.scale, edge = h.d + h.edge;
  const dir = unit(sub(along(h, h.d + .1), along(h, h.d - .1)));
  const uphill = h.d < h.len / 2, across = uphill ? 1 : -1, f = h.free, on = smooth((f - .57) / .43);
  const brace = smooth(f / .35) * (1 - smooth((f - .39) / .59));
  const lift = ROPE_R / h.scale, beat = Math.sin(2 * Math.PI * q) * (1 - h.grip.rest);
  const side = c.seed < .5 ? -1 : 1, angle = Math.atan2(dir[2], dir[0]);
  const small = clamp((1 - h.scale) / .35, 0, 1);
  const slope = Math.asin(clamp(dir[1], -1, 1)), pitch = slope * f + across * (.93 + .22 * small) * brace;
  const weight = side * (.181 - small * .04) * smooth(f / .23) * (1 - smooth((f - .59) / .39)) + .012 * beat;
  // Crouch before pushing up, or sink onto the forepaws when stepping down.
  const crouch = smooth(f / .18) * (1 - smooth((f - .32) / .31));
  const rise = mix(deck, mid[1] + lift, f) + .238 + .009 * beat * beat - (uphill ? .024 : .053) * crouch;
  pin(J, .065 * beat - .14 * brace * side, -angle, pitch, at,
    [mid[0] - weight * Math.sin(angle), rise, mid[2] + weight * Math.cos(angle)]);
  limbsOf(r).forEach((l, i) => {
    const u = q + ORDER[i], t = u - Math.floor(u), swing = clamp((t - .75) * 4, 0, 1);
    const lead = l.front === uphill, wait = l.side === side ? 0 : .065;
    const take = smooth((f - wait - (lead ? .036 : .428)) / (lead ? .218 : .432));
    const stride = (.375 - t + smooth(swing)) * step;
    const far = h.d + (l.front ? .216 : -.236) * h.scale + stride;
    const fixed = edge + across * ((lead ? .203 : .10) + l.side * .038) * h.scale;
    const rope = along(h, mix(fixed, far, lead ? smooth((f - .44) / .55) : on));
    const free = Math.sin(swing * Math.PI) * on * (1 - h.grip.rest);
    rope[1] += .8 * lift + .056 * free;
    rope[2] += l.side * (.012 + .034 * free);
    const foot = along(h, edge - across * (lead ? .055 : .36 * (1 - smooth(f / (.49 - .17 * small))) + .057) * h.scale);
    foot[1] = deck;
    foot[2] += l.side * .082 + .053 * side * brace;
    const p = mixed(foot, rope, take);
    p[2] += .083 * Math.sin(Math.PI * take) * side;
    hold(J, l, p, [l.front ? -.88 : .92, -.19, .56 * l.side]);
  });
  head(r, J, c, .105 * wave(c.t * .56, c.seed) - .2 * weight, -.08 - .73 * pitch);
  // The heavy prehensile tail hangs below the rope, its curled tip countering the roll of the hips.
  r.tail.forEach((n, i) => {
    J.ry[n] = i === 0 ? side * .26 - .16 * beat : .103 * Math.sin(q * 2 * Math.PI - i);
    J.rz[n] = i === 0 ? .27 * f - pitch : i === 1 ? -.035 : -.198 - .045 * wave(c.t + i, c.seed);
  });
  return J;
}
/** Belly to the sky, hooked on by all four feet. One hook at a time lets go and feels its way forward. */
function crawling(r: Rig, c: Cue, h: Hold): Joints {
  const J = r.joints, L = limbsOf(r), arm = L[0], leg = L[2], A = arm.a + arm.b + arm.tip, B = leg.a + leg.b + leg.tip, S = 0.5 * A * h.scale, t = c.t, s = c.seed, at = r.parts[0].at, shoulder = r.parts[arm.upper].at, hip = r.parts[leg.upper].at;
  const nap = h.grip.rest * (c.act === 'sleep' ? 1 : 0), hang = mix(0.72, 0.6, nap) * A, q0 = h.d / S, mid = along(h, h.d), span = (shoulder[0] - hip[0]) * h.scale * mix(0.5, 0.36, nap), fr = along(h, h.d + span), bk = along(h, h.d - span), slope = Math.atan2(fr[1] - bk[1], fr[0] - bk[0]);
  const sway = 0.07 * Math.sin(t * 0.9 + s * 9) * (0.4 + 0.6 * h.grip.rest) + 0.06 * Math.sin(q0 * Math.PI * 2) * (1 - h.grip.rest), sag = Math.max(-0.5, slope + 0.06 * Math.sin(t * 0.5 + s * 5) * h.grip.rest);
  pin(J, Math.PI + sway, 0, -sag, [at[0], shoulder[1], 0], [0, mid[1] - hang, 0.02 * Math.sin(t * 0.9 + s * 9)]);
  L.forEach((l, i) => {
    const phase = ORDER[i], q = q0 + phase, n = Math.floor(q), f = q - n, k = smooth((f - 0.72) / 0.28), lift = Math.sin(Math.PI * clamp((f - 0.72) / 0.28, 0, 1)) * (1 - h.grip.rest);
    const rest = l.front ? shoulder[0] + 0.2 * A : hip[0] - 0.1 * B, close = l.front ? 0.12 * nap * A : -0.2 * nap * B, d = h.d + (rest - (at[0])) * h.scale + ((n - phase + k) * S - h.d) + 0.32 * S - close * h.scale;
    const p = along(h, clamp(d, 0.02, h.len - 0.02)); p[1] -= lift * 0.05; p[2] += l.side * -0.012;
    const root = whereIs(J, r.parts[l.upper].at), len = l.a + l.b + l.tip, eats = c.act === 'eat' && l.front && l.side > 0 === s > 0.5 && h.grip.rest > 0.5, itch = c.act === 'groom' && l.front && l.side > 0 === s > 0.5 && h.grip.rest > 0.5;
    if (eats || itch) { const m = whereIs(J, eats ? [r.muzzle[0] - 0.01, r.muzzle[1] - 0.03, 0] : [at[0] + 0.05, r.belly, l.side * 0.08]), u = 0.5 + 0.5 * Math.sin(t * (eats ? 0.8 : 1.6) + s * 9), up = along(h, h.d + 0.3 * A * h.scale); hold(J, l, eats ? mixed(up, m, smooth(u * 1.4)) : [m[0] + 0.05 * Math.sin(t * 1.6), m[1], m[2]], [-0.6, 0.2, l.side * -0.7]); return; }
    void root; void len; hold(J, l, p, l.foot < 0 ? [l.front ? -0.25 : 0.2, -0.2, -l.side] : [l.front ? -0.75 : 0.65, -0.35, l.side * -0.62], unit(sub(fr, bk)));
  });
  // The neck of a sloth turns so far that its face is the right way up while the rest of it is not.
  if (r.head >= 0) {
    const n = r.neck.length, awake = 1 - nap, right = Math.PI * 0.92 * awake, look = (0.5 * wave(t * 0.25, s) - clamp(c.look, -0.8, 0.8) * 0.8) * awake;
    for (const i of r.neck) { J.rx[i] = right * 0.45 / n; J.rz[i] = mix(-0.15, -0.9, nap) / n; }
    J.rx[r.head] = right * (n ? 0.55 : 1); J.ry[r.head] = look; J.rz[r.head] = mix(0.1, -0.7, nap) + 0.05 * wave(t * 0.4, s); J.grow[r.head] = 1 + 0.3 * (1 - c.grown);
    if (r.jaw >= 0) J.rz[r.jaw] = c.act === 'eat' ? -0.14 * Math.abs(Math.sin(t * 2.4)) : 0;
  }
  return J;
}

/** A baby on its parent: arms and legs round as much of it as they reach. */
export function clinging(r: Rig, c: Cue): Joints {
  const J = r.joints, up = !r.plan.erect, nap = c.act === 'sleep'; J.reset(); compose(J, 0);
  for (const l of limbsOf(r)) { const at = r.parts[l.upper].at, n = l.a + l.b, k = l.front ? 1 : -1; reach(J, l, at[0] + (up ? 0.55 : 0.22 * k) * n, at[1] + (up ? 0.12 * k : -0.5) * n, at[2] + l.side * 0.34 * n, up ? [0.2, -0.6, l.side] : [0.2 * k, 0.3, l.side], null); }
  head(r, J, c, nap ? 0.6 : 0.7 * wave(c.t * 0.5, c.seed), nap ? -0.25 : 0.18); if (nap && r.neck.length) J.rz[r.neck[0]] = -0.2;
  r.plan.dress?.(J, c); compose(J, 1); return J;
}
/** The whole pose of an animal that holds on to something. */
export function aloft(r: Rig, c: Cue): Joints {
  const h = c.hold!, J = r.joints, live = 1 + 0.012 * Math.sin(c.t * 2.2 + c.seed * 9); J.reset();
  const g = h.grip, still = h.moving ? 0 : 1; g.rest += (still - g.rest) * (1 - Math.exp(-Math.min(1, c.dt) * (h.mode === 'crawl' ? 1.6 : 4.2))); if (c.dt > 1) g.rest = still;
  J.sx[0] = J.sz[0] = live;
  if (h.mode === 'swing') (r.tail.length > 3 && !h.moving && h.free > 0.6 ? dangling : swinging)(r, c, h); else if (h.mode === 'crawl') crawling(r, c, h); else if (h.mode === 'balance') balancing(r, c, h); else if (h.mode === 'run') leaping(r, c, h, c.climb); else climbing(r, c, h);
  r.plan.dress?.(J, c); compose(J, 1); return J;
}
