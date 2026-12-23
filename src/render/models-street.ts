// Outside the gate: the cars families came in, the city bus and the yellow one with a school class in it, the shelter where people wait
// for it, and the railing round the zoo. Nobody's cars in particular. Vehicles face +x with their wheels on y=0; the stop faces south
// like every building. Everything is sized to go with people 0.6 tall.
import * as THREE from 'three';
import { Kit } from './kit.ts';
import { circle, decal, many, needle, orb, rect, rod, type V2, type V3 } from './models-util.ts';

const GLASS = '#4E6E80', TIRE = '#2B2B30', CHROME = '#C9D0D4', DARK = '#33363C';
/** A shell through cross-sections from back to front: x, floor, top, half width, and how much narrower it is at the top. Rounded at the shoulders, closed at both ends. */
function shell(list: [x: number, y0: number, y1: number, w: number, tuck?: number][]): THREE.BufferGeometry {
  const pos: number[] = [], rings = list.map(([x, y0, y1, w, tuck = 0.86]): V3[] => { const h = y1 - y0, t = w * tuck; return [[x, y0, w * 0.86], [x, y0 + h * 0.2, w], [x, y0 + h * 0.66, w * 0.99], [x, y1 - h * 0.1, (w * 0.4 + t * 0.6)], [x, y1, t * 0.86], [x, y1, -t * 0.86], [x, y1 - h * 0.1, -(w * 0.4 + t * 0.6)], [x, y0 + h * 0.66, -w * 0.99], [x, y0 + h * 0.2, -w], [x, y0, -w * 0.86]]; }), n = rings[0].length, tri = (a: V3, b: V3, c: V3) => pos.push(...a, ...b, ...c);
  for (let i = 0; i + 1 < rings.length; i++) for (let k = 0; k < n - 1; k++) { const a = rings[i][k], b = rings[i][k + 1], c = rings[i + 1][k], d = rings[i + 1][k + 1]; tri(a, c, b); tri(b, c, d); }
  const cap = (r: V3[], front: boolean) => { for (let k = 1; k + 1 < n; k++) front ? tri(r[0], r[k + 1], r[k]) : tri(r[0], r[k], r[k + 1]); }; cap(rings[0], false); cap(rings[rings.length - 1], true);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); return g;
}
function wheels(k: Kit, at: number[], half: number, r: number): void {
  for (const x of at) for (const s of [1, -1]) { k.add(new THREE.CylinderGeometry(r, r, 0.075, 10, 1, true).rotateX(Math.PI / 2), TIRE, { p: [x, r, s * (half - 0.022)] }); const o = { p: [x, r, s * (half + 0.0155)] as V3, r: [0, s > 0 ? 0 : Math.PI, 0] as V3 }; decal(k, circle(r, 0, 0, 10), TIRE, o); decal(k, circle(r * 0.62, 0, 0, 8), CHROME, { ...o, p: [x, r, s * (half + 0.017)] }); }
}
/** Something flat on both flanks. */
const flanks = (k: Kit, pts: V2[], color: string, z: number) => { for (const s of [1, -1]) decal(k, s > 0 ? pts : pts.map(([x, y]): V2 => [-x, y]), color, { p: [0, 0, s * z], r: [0, s > 0 ? 0 : Math.PI, 0] }); };
/** A flat plate across the front or the back. */
const face = (k: Kit, w: number, h: number, color: string, x: number, y: number, z = 0) => decal(k, rect(w, h), color, { p: [x, y, z], r: [0, x > 0 ? Math.PI / 2 : -Math.PI / 2, 0] });

export type CarStyle = 'hatch' | 'sedan' | 'suv' | 'van' | 'pickup';
interface Shape { len: number; half: number; body: [number, number, number, number, number?][]; cab: [number, number, number, number, number?][]; roof: [from: number, to: number, y: number, w: number]; posts: number[]; wheel: [number, number, number] }
const SHAPES: Record<CarStyle, Shape> = {
  hatch: { len: 0.66, half: 0.29, body: [[-0.64, 0.1, 0.3, 0.25], [-0.58, 0.07, 0.34, 0.285], [-0.2, 0.06, 0.345, 0.29], [0.3, 0.06, 0.33, 0.29], [0.52, 0.07, 0.28, 0.275], [0.64, 0.1, 0.22, 0.23]], cab: [[-0.6, 0.32, 0.36, 0.25], [-0.46, 0.32, 0.52, 0.25, 0.86], [0.06, 0.32, 0.53, 0.25, 0.86], [0.36, 0.32, 0.34, 0.25]], roof: [-0.47, 0.08, 0.535, 0.22], posts: [-0.18, 0.05], wheel: [-0.4, 0.4, 0.105] },
  sedan: { len: 0.78, half: 0.29, body: [[-0.77, 0.11, 0.28, 0.25], [-0.7, 0.07, 0.32, 0.285], [-0.3, 0.06, 0.33, 0.29], [0.3, 0.06, 0.32, 0.29], [0.62, 0.07, 0.27, 0.275], [0.76, 0.1, 0.21, 0.23]], cab: [[-0.52, 0.31, 0.33, 0.25], [-0.27, 0.31, 0.49, 0.25, 0.84], [0.1, 0.31, 0.5, 0.25, 0.84], [0.4, 0.31, 0.33, 0.25]], roof: [-0.28, 0.12, 0.505, 0.21], posts: [-0.08, 0.09], wheel: [-0.48, 0.48, 0.105] },
  suv: { len: 0.76, half: 0.31, body: [[-0.75, 0.13, 0.36, 0.28], [-0.7, 0.09, 0.4, 0.305], [-0.3, 0.08, 0.41, 0.31], [0.32, 0.08, 0.4, 0.31], [0.62, 0.09, 0.36, 0.3], [0.75, 0.13, 0.29, 0.26]], cab: [[-0.72, 0.39, 0.45, 0.27], [-0.62, 0.39, 0.62, 0.27, 0.88], [0.12, 0.39, 0.63, 0.27, 0.88], [0.38, 0.39, 0.42, 0.27]], roof: [-0.64, 0.13, 0.637, 0.24], posts: [-0.36, -0.08, 0.1], wheel: [-0.46, 0.47, 0.125] },
  van: { len: 0.82, half: 0.31, body: [[-0.81, 0.12, 0.34, 0.28], [-0.77, 0.08, 0.37, 0.305], [-0.3, 0.07, 0.38, 0.31], [0.36, 0.07, 0.37, 0.31], [0.66, 0.08, 0.31, 0.295], [0.81, 0.12, 0.23, 0.25]], cab: [[-0.8, 0.36, 0.42, 0.275], [-0.74, 0.36, 0.61, 0.275, 0.9], [0.16, 0.36, 0.62, 0.275, 0.88], [0.56, 0.36, 0.37, 0.27]], roof: [-0.76, 0.18, 0.628, 0.245], posts: [-0.44, -0.12, 0.15], wheel: [-0.5, 0.52, 0.11] },
  pickup: { len: 0.86, half: 0.31, body: [[-0.85, 0.13, 0.36, 0.3], [-0.82, 0.1, 0.38, 0.31, 0.95], [-0.05, 0.1, 0.38, 0.31, 0.95], [0.34, 0.1, 0.38, 0.31], [0.7, 0.11, 0.35, 0.3], [0.85, 0.15, 0.28, 0.27]], cab: [[-0.12, 0.37, 0.58, 0.27, 0.88], [-0.08, 0.37, 0.6, 0.27, 0.88], [0.2, 0.37, 0.6, 0.27, 0.88], [0.46, 0.37, 0.4, 0.27]], roof: [-0.12, 0.21, 0.608, 0.24], posts: [0.18], wheel: [-0.54, 0.54, 0.13] },
};
/** An ordinary family car. */
export function carModel(style: CarStyle, paint: string): THREE.BufferGeometry {
  const k = new Kit(), S = SHAPES[style], L = S.len, H = S.half, [a, b, y, w] = S.roof, sill = S.cab[0][1]; k.add(shell(S.body), paint); k.add(shell(S.cab), GLASS); k.add(shell([[a, y - 0.03, y, w, 0.8], [(a + b) / 2, y - 0.025, y + 0.012, w * 1.03, 0.8], [b, y - 0.03, y, w, 0.8]]), paint);
  for (const x of S.posts) for (const s of [1, -1]) k.add(rod([x, sill, s * (H - 0.04)], [x - 0.01, y - 0.01, s * (w * 0.97)], 0.016, 4), paint);
  for (const s of [1, -1]) { face(k, 0.085, 0.045, '#FFF6D8', L - 0.055, S.body[4][2] - 0.045, s * (H - 0.08)); k.add(orb(0.035, 6, 3), '#FFFBEA', { p: [L - 0.09, S.body[4][2] - 0.075, s * (H - 0.075)] }); face(k, 0.06, 0.06, '#D8272E', -L + 0.005, S.body[1][2] - 0.075, s * (H - 0.07)); k.box(0.035, 0.035, 0.04, paint, { p: [S.cab[2][0] + 0.17, sill + 0.035, s * (H + 0.015)] }); }
  flanks(k, rect(L * 1.25, 0.03, 0, 0.105), DARK, H + 0.002); for (const x of S.posts) flanks(k, rect(0.007, 0.2, x + 0.005, sill - 0.12), DARK, H + 0.001);
  for (const s of [-1, 1]) { k.box(0.045, 0.055, H * 1.75, s < 0 && style !== 'suv' && style !== 'pickup' ? paint : DARK, { p: [s * (L - 0.012), 0.125, 0] }); face(k, 0.13, 0.05, '#F4F6F8', s * (L + 0.013), 0.15); }
  if (style === 'pickup') { k.box(0.64, 0.012, 0.5, DARK, { p: [-0.48, 0.386, 0] }); for (const s of [1, -1]) k.box(0.7, 0.03, 0.03, paint, { p: [-0.48, 0.4, s * 0.28] }); k.box(0.03, 0.03, 0.56, paint, { p: [-0.83, 0.4, 0] }); }
  if (style === 'suv' || style === 'van') for (const s of [1, -1]) k.add(rod([-0.5, y + 0.022, s * 0.18], [0, y + 0.026, s * 0.18], 0.009, 4), CHROME);
  wheels(k, [S.wheel[0], S.wheel[1]], H, S.wheel[2]); return k.build();
}
/** The same car when it is a dozen pixels long: a body, a cabin of glass and a roof. */
export function carLite(style: CarStyle, paint: string): THREE.BufferGeometry {
  const k = new Kit(), S = SHAPES[style], L = S.len, y0 = S.body[2][1], y1 = S.body[2][2], [a, b, y, w] = S.roof, sill = S.cab[0][1]; k.box(L * 1.7, y0 + 0.02, S.half * 1.96, TIRE, { p: [0, y0 / 2, 0] });
  k.slab([[-L, y0], [L, y0], [L, S.body[5][2]], [L * 0.45, y1], [-L * 0.92, y1], [-L, y1 - 0.04]], S.half * 1.96, paint); k.slab([[S.cab[0][0], sill - 0.02], [S.cab[3][0], sill - 0.02], [S.cab[2][0], y - 0.01], [S.cab[1][0], y - 0.01]], S.cab[1][3] * 1.86, GLASS); k.box(b - a, 0.035, w * 2, paint, { p: [(a + b) / 2, y, 0] }); return k.build();
}
/** A bus: the city's, green and white, with a paw print on its side, or the yellow one that brings a school class. */
export function busModel(school = false): THREE.BufferGeometry {
  const k = new Kit(), H = 0.36, L = 1.5, body = school ? '#FFC21F' : '#FFFFFF', trim = school ? '#2F2D33' : '#2F9E44', y1 = school ? 0.98 : 1.0;
  if (school) { k.add(shell([[-L, 0.16, y1 - 0.05, H - 0.02, 0.84], [-L + 0.06, 0.14, y1, H, 0.84], [0.92, 0.14, y1, H, 0.84], [0.98, 0.14, y1 - 0.05, H - 0.02, 0.84]]), body); k.add(shell([[0.92, 0.14, 0.52, H - 0.03], [1.3, 0.14, 0.5, H - 0.05], [1.46, 0.16, 0.42, H - 0.1]]), body); k.box(0.02, 0.2, 0.4, DARK, { p: [1.47, 0.3, 0] }); }
  else { k.add(shell([[-L, 0.16, y1 - 0.06, H - 0.02, 0.86], [-L + 0.07, 0.13, y1, H, 0.86], [L - 0.12, 0.13, y1, H, 0.86], [L - 0.02, 0.15, y1 - 0.09, H - 0.02, 0.84], [L + 0.02, 0.2, 0.5, H - 0.04]]), body); k.box(0.7, 0.05, 0.4, '#E4E8EA', { p: [-0.5, y1 + 0.015, 0] }); }
  const front = school ? 0.82 : L - 0.32, n = school ? 7 : 6, w = (front + L - 0.2) / n; for (let i = 0; i < n; i++) flanks(k, rect(w - 0.05, school ? 0.2 : 0.29, -L + 0.14 + w * (i + 0.5), school ? 0.74 : 0.67), GLASS, H + 0.004);
  if (school) { for (const y of [0.56, 0.42]) flanks(k, rect(2.36, 0.022, -0.26, y), trim, H + 0.004); face(k, 0.56, 0.26, GLASS, 0.99, 0.74); face(k, 0.44, 0.3, GLASS, -L - 0.006, 0.7); for (const s of [1, -1]) { for (const x of [1.0, -L - 0.008]) { k.add(orb(0.03, 6, 3), '#E0342C', { p: [x, 0.93, s * 0.22] }); k.add(orb(0.026, 6, 3), '#FFB02E', { p: [x, 0.935, s * 0.14] }); } k.add(orb(0.04, 7, 4), '#FFFBEA', { p: [1.44, 0.36, s * 0.24] }); } }
  else { flanks(k, [[-L + 0.03, 0.2], [0.35, 0.2], [-0.05, 0.47], [-L + 0.03, 0.47]], trim, H + 0.004); flanks(k, [[0.42, 0.2], [0.6, 0.2], [0.2, 0.47], [0.02, 0.47]], '#FFC62E', H + 0.004); const paw: V2[][] = [circle(0.062, 0.92, 0.29, 9), circle(0.028, 0.84, 0.37, 7), circle(0.028, 0.89, 0.41, 7), circle(0.028, 0.95, 0.41, 7), circle(0.028, 1.0, 0.37, 7)]; for (const p of paw) flanks(k, p, trim, H + 0.004); decal(k, rect(0.6, 0.4), GLASS, { p: [L - 0.022, 0.68, 0], r: [0, Math.PI / 2, 0] }); k.box(0.02, 0.4, 0.62, GLASS, { p: [L - 0.012, 0.69, 0], r: [0, 0, 0.16] }); face(k, 0.44, 0.3, GLASS, -L - 0.006, 0.7); for (const s of [1, -1]) k.add(orb(0.042, 7, 4), '#FFFBEA', { p: [L + 0.01, 0.34, s * 0.24] }); }
  for (const s of [1, -1]) { face(k, 0.06, 0.09, '#D8272E', -L - 0.007, 0.34, s * 0.29); k.box(0.05, 0.07, 0.72, DARK, { p: [s * (s > 0 ? (school ? 1.47 : L + 0.02) : L), 0.17, 0] }); k.add(rod([school ? 0.95 : L - 0.06, 0.74, s * H], [school ? 1.06 : L + 0.06, 0.76, s * (H + 0.09)], 0.01, 4), DARK); k.box(0.02, 0.11, 0.05, DARK, { p: [school ? 1.06 : L + 0.06, 0.72, s * (H + 0.09)] }); }
  wheels(k, school ? [-0.92, 1.12] : [-0.92, 0.92], H, 0.145); return k.build();
}
export function busLite(school = false): THREE.BufferGeometry {
  const k = new Kit(), L = 1.5, paint = school ? '#FFC21F' : '#FFFFFF', to = school ? 0.98 : L; k.box(2.6, 0.18, 0.7, TIRE, { p: [0, 0.09, 0] }); k.box(L + to, 0.84, 0.72, paint, { p: [(to - L) / 2, 0.56, 0] }); if (school) k.box(0.5, 0.38, 0.64, paint, { p: [1.22, 0.33, 0] });
  k.box(L + to - 0.2, 0.24, 0.735, GLASS, { p: [(to - L) / 2, 0.69, 0] }); if (!school) k.box(1.7, 0.2, 0.732, '#2F9E44', { p: [-0.6, 0.34, 0] }); return k.build();
}
/** Somewhere dry to wait: a glass shelter with a green roof, a bench, a map of the zoo, and the sign. */
export function stopModel(): THREE.BufferGeometry {
  const k = new Kit(), G = '#2C7A3F'; k.box(1.9, 0.03, 0.66, '#D8D4CB', { p: [0, 0.015, 0] });
  for (const x of [-0.84, 0.84]) for (const z of [-0.24, 0.22]) k.box(0.035, 0.86, 0.035, G, { p: [x, 0.44, z] });
  const roof = Array.from({ length: 9 }, (_, i): V2 => { const t = i / 8; return [-0.36 + t * 0.72, 0.86 + Math.sin(t * Math.PI) * 0.12]; }); k.slab([...roof, [0.36, 0.83], [-0.36, 0.83]], 1.92, G, { r: [0, Math.PI / 2, 0], top: '#3FA355' });
  k.box(1.66, 0.52, 0.012, '#BFE0E6', { p: [0, 0.5, -0.25] }); for (const y of [0.24, 0.76]) k.box(1.66, 0.02, 0.02, G, { p: [0, y, -0.25] }); decal(k, rect(0.44, 0.34), '#FFF3CF', { p: [0.5, 0.5, -0.24] }); for (const [x, y, c] of [[0.42, 0.55, '#6DBB45'], [0.56, 0.56, '#F0C04A'], [0.47, 0.44, '#4DB6D6'], [0.6, 0.45, '#8F6744']] as const) decal(k, circle(0.052, x, y, 8), c, { p: [0, 0, -0.236] });
  for (const z of [-0.14, -0.07, 0]) k.box(1.2, 0.02, 0.055, '#B9814E', { p: [-0.12, 0.2, z] }); for (const x of [-0.6, 0.36]) k.box(0.03, 0.19, 0.18, DARK, { p: [x, 0.1, -0.07] });
  k.add(rod([1.12, 0, 0.16], [1.12, 0.98, 0.16], 0.016, 6), '#8A9298'); for (const s of [1, -1]) { decal(k, circle(0.15, 0, 0, 12), '#1F6FB8', { p: [1.12, 0.94, 0.16 + s * 0.012], r: [0, s > 0 ? 0 : Math.PI, 0] }); const o = { p: [1.12, 0.94, 0.16 + s * 0.015] as V3, r: [0, s > 0 ? 0 : Math.PI, 0] as V3 }; decal(k, rect(0.15, 0.1, 0, 0.015), '#FFFFFF', o); decal(k, rect(0.12, 0.04, 0, 0.03), '#1F6FB8', { ...o, p: [1.12, 0.94, 0.16 + s * 0.018] }); for (const x of [-0.045, 0.045]) decal(k, circle(0.017, x, -0.04, 6), '#FFFFFF', o); }
  return k.build();
}
/** The railing round the zoo's own land, one tile long: green iron on a low stone curb. `post` has a stone pillar at its start. */
export function boundaryModel(post: boolean): THREE.BufferGeometry {
  const k = new Kit(), G = '#2B6B45'; k.box(1, 0.07, 0.09, '#CFC6B4', { p: [0, 0.03, 0], top: '#E6DECB' }); for (const y of [0.13, 0.4]) k.box(1, 0.018, 0.02, G, { p: [0, y, 0] });
  many(k, Array.from({ length: 8 }, (_, i) => { const x = -0.44 + i * 0.125; return needle([x, 0.05, 0], [x, 0.5, 0], 0.013); }), G);
  if (post) { k.box(0.17, 0.5, 0.17, '#B9A98E', { p: [-0.5, 0.25, 0], top: '#E6DECB' }); k.box(0.22, 0.045, 0.22, '#E6DECB', { p: [-0.5, 0.52, 0] }); k.add(orb(0.065, 8, 5), '#E6DECB', { p: [-0.5, 0.54, 0] }); for (const [y, x] of [[0.12, -0.02], [0.27, 0.025], [0.4, -0.015]]) for (const s of [1, -1]) decal(k, rect(0.09, 0.075, x, y), '#A39277', { p: [-0.5, 0, s * 0.087], r: [0, s > 0 ? 0 : Math.PI, 0] }); }
  return k.build();
}
/** A board on two posts at the way in to the car park: a white P on blue, and an arrow. */
export function parkingModel(): THREE.BufferGeometry {
  const k = new Kit(); for (const x of [-0.24, 0.24]) k.box(0.035, 0.7, 0.035, '#8A5A34', { p: [x, 0.35, 0] }); k.box(0.62, 0.36, 0.04, '#1F6FB8', { p: [0, 0.62, 0] });
  for (const s of [1, -1]) { const o = { p: [0, 0, s * 0.022] as V3, r: [0, s > 0 ? 0 : Math.PI, 0] as V3 }; decal(k, rect(0.045, 0.24, -0.14, 0.62), '#FFFFFF', o); for (const r of [rect(0.12, 0.04, -0.07, 0.72), rect(0.12, 0.04, -0.07, 0.62), rect(0.04, 0.12, -0.02, 0.67)]) decal(k, r, '#FFFFFF', o); decal(k, [[0.08, 0.6], [0.16, 0.6], [0.16, 0.56], [0.25, 0.63], [0.16, 0.7], [0.16, 0.66], [0.08, 0.66]], '#FFD22E', o); }
  return k.build();
}
