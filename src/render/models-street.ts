// The street outside the gate, 1962: long low cars with a fin at the back, a town bus, a stop to wait at, poles and wire.
// Nobody's cars in particular. Vehicles face +x with their wheels on y=0; the stop faces south like every building.
import * as THREE from 'three';
import { Kit, PAL } from './kit.ts';
import { DARK, STEEL } from './models-parts.ts';
import { circle, decal, disc, lathe, orb, rect, rod, type V2, type V3 } from './models-util.ts';

const GLASS = '#5F7F88', TYRE = '#2E2632';
/** Tyre with a white wall and a bright cap, both sides of the car. */
function wheels(k: Kit, at: number[], half: number, r: number): void {
  for (const x of at) for (const s of [1, -1]) { k.add(new THREE.CylinderGeometry(r, r, 0.07, 9).rotateX(Math.PI / 2), TYRE, { p: [x, r, s * (half - 0.02)] }); decal(k, circle(r * 0.7, 0, 0, 9), PAL.bone, { p: [x, r, s * (half + 0.0165)], r: [0, s > 0 ? 0 : Math.PI, 0] }); decal(k, circle(r * 0.34, 0, 0, 7), STEEL, { p: [x, r, s * (half + 0.0185)], r: [0, s > 0 ? 0 : Math.PI, 0] }); }
}
/** Something flat on both flanks. */
const flanks = (k: Kit, pts: V2[], color: string, z: number) => { for (const s of [1, -1]) decal(k, s > 0 ? pts : pts.map(([x, y]): V2 => [-x, y]), color, { p: [0, 0, s * z], r: [0, s > 0 ? 0 : Math.PI, 0] }); };
export type CarStyle = 'sedan' | 'wagon';
/** Two-tone: `body` below, `roof` above and along the flash. */
export function carModel(style: CarStyle, body: string, roof: string): THREE.BufferGeometry {
  const k = new Kit(), H = 0.235, wagon = style === 'wagon';
  k.slab([[-0.64, 0.075], [0.63, 0.075], [0.65, 0.13], [0.62, 0.2], [0.27, 0.222], [-0.26, 0.232], [-0.62, 0.226], [-0.655, 0.15]], H * 2, body);
  // The fin: a low blade each side that sweeps up to the tail lamp.
  for (const s of [1, -1]) k.slab([[-0.655, 0.2], [-0.24, 0.215], [-0.3, 0.238], [-0.675, 0.29]], 0.035, body, { p: [0, 0, s * (H - 0.0175)] });
  const cab: V2[] = wagon ? [[-0.56, 0.226], [0.25, 0.222], [0.1, 0.352], [-0.5, 0.352]] : [[-0.34, 0.228], [0.27, 0.222], [0.11, 0.352], [-0.2, 0.352]];
  k.slab(cab, 0.4, GLASS); k.slab(wagon ? [[-0.53, 0.346], [0.13, 0.346], [0.105, 0.374], [-0.5, 0.378]] : [[-0.235, 0.346], [0.14, 0.346], [0.11, 0.374], [-0.21, 0.376]], 0.42, roof);
  for (const x of wagon ? [-0.5, -0.24, 0.0] : [-0.09]) for (const s of [1, -1]) k.box(0.026, 0.13, 0.012, roof, { p: [x, 0.288, s * 0.198] });
  flanks(k, wagon ? [[-0.6, 0.12], [0.3, 0.13], [0.3, 0.196], [-0.6, 0.2]] : [[-0.62, 0.155], [0.42, 0.142], [0.56, 0.166], [-0.62, 0.2]], wagon ? '#B98452' : roof, H + 0.002); flanks(k, rect(1.2, 0.012, 0, 0.112), STEEL, H + 0.003);
  for (const x of [-0.67, 0.665]) k.box(0.035, 0.045, H * 2 + 0.03, STEEL, { p: [x, 0.105, 0] });
  k.box(0.012, 0.05, 0.27, STEEL, { p: [0.642, 0.158, 0] }); for (const s of [1, -1]) { k.add(disc(0.03, 0.016, 8), PAL.chalk, { p: [0.63, 0.165, s * 0.18], r: [0, 0, -Math.PI / 2] }); k.add(lathe([[0.024, 0], [0, 0.04]], 6), PAL.flamingo, { p: [-0.655, 0.245, s * (H - 0.0175)], r: [0, 0, Math.PI / 2] }); }
  wheels(k, [-0.4, 0.4], H, 0.085); return k.build();
}
/** Town bus with its rounded shoulders, one long stripe and a row of windows. */
export function busModel(): THREE.BufferGeometry {
  const k = new Kit(), H = 0.3, L = 1.22;
  const section: V2[] = [[-H, 0.1], [H, 0.1], [H, 0.6], [H - 0.09, 0.7], [-H + 0.09, 0.7], [-H, 0.6]];
  k.slab(section, L * 2, PAL.lagoon, { r: [0, Math.PI / 2, 0] }); k.slab([[-H - 0.004, 0.33], [H + 0.004, 0.33], [H + 0.004, 0.6], [H - 0.086, 0.704], [-H + 0.086, 0.704], [-H - 0.004, 0.6]], L * 2 + 0.008, PAL.bone, { r: [0, Math.PI / 2, 0] });
  for (let i = 0; i < 7; i++) flanks(k, rect(0.26, 0.19, -1.02 + i * 0.31, 0.475), GLASS, H + 0.007); flanks(k, rect(L * 2, 0.035, 0, 0.315), PAL.citron, H + 0.006);
  for (const s of [1, -1]) { decal(k, rect(0.48, 0.24), GLASS, { p: [s * (L + 0.006), 0.47, 0], r: [0, s * Math.PI / 2, 0] }); k.box(0.04, 0.06, 0.62, STEEL, { p: [s * (L + 0.01), 0.13, 0] }); for (const q of [1, -1]) k.add(disc(0.035, 0.014, 8), s > 0 ? PAL.chalk : PAL.flamingo, { p: [s * L, 0.23, q * 0.2], r: [0, 0, -s * Math.PI / 2] }); }
  decal(k, rect(0.34, 0.07), PAL.plum, { p: [L + 0.008, 0.635, 0], r: [0, Math.PI / 2, 0] }); wheels(k, [-0.76, 0.76], H, 0.115); return k.build();
}
/** A roof folded like a paper dart over a bench, and a round sign on a pole. */
export function stopModel(): THREE.BufferGeometry {
  const k = new Kit(); k.box(1.5, 0.03, 0.5, PAL.concrete, { p: [0, 0.015, 0] });
  const y0 = 0.66, y1 = 0.78, roof: V3[][] = [[[-0.72, y1, -0.27], [-0.72, y1 - 0.05, 0.29], [0, y0 - 0.03, 0.31], [0, y0, -0.27]], [[0, y0, -0.27], [0, y0 - 0.03, 0.31], [0.72, y1 - 0.05, 0.29], [0.72, y1, -0.27]]]; k.sheet(roof, PAL.citron); k.sheet(roof.map(q => q.map(([x, y, z]): V3 => [x, y - 0.022, z])), PAL.bone);
  for (const x of [-0.56, 0.56]) k.add(rod([x, 0.03, -0.2], [x, y1 - 0.06, -0.2], 0.016, 5), DARK); k.box(1.12, 0.3, 0.016, PAL.lagoon, { p: [0, 0.36, -0.205] }); for (const [x, c] of [[-0.36, PAL.flamingo], [0, PAL.chalk], [0.36, PAL.citron]] as const) decal(k, [[x - 0.09, 0.36], [x, 0.25], [x + 0.09, 0.36], [x, 0.47]], c, { p: [0, 0, -0.196] });
  k.box(0.96, 0.022, 0.13, PAL.timber, { p: [0, 0.135, -0.1] }); for (const x of [-0.36, 0.36]) k.box(0.02, 0.11, 0.1, DARK, { p: [x, 0.075, -0.1] });
  k.add(rod([0.92, 0, 0.1], [0.92, 0.72, 0.1], 0.013, 5), DARK); for (const s of [1, -1]) { decal(k, circle(0.12, 0, 0, 12), PAL.lagoon, { p: [0.92, 0.72, 0.1 + s * 0.008], r: [0, s > 0 ? 0 : Math.PI, 0] }); decal(k, rect(0.17, 0.035), PAL.chalk, { p: [0.92, 0.72, 0.1 + s * 0.01], r: [0, s > 0 ? 0 : Math.PI, 0] }); }
  return k.build();
}
export const WIRE_SPAN = 7;
/** Telegraph pole with the wire to the next one along +x. `last` has none. */
export function poleModel(last: boolean): THREE.BufferGeometry {
  const k = new Kit(), top = 1.92; k.add(rod([0, 0, 0], [0, 2.05, 0], 0.035, 5, 0.024), PAL.timberDark); k.box(0.03, 0.04, 0.5, PAL.timberDark, { p: [0, 1.86, 0] });
  for (const z of [-0.2, 0.2]) k.add(orb(0.018, 5, 3), PAL.sky, { p: [0, 1.885, z] });
  if (!last) for (const z of [-0.2, 0.2]) { const p = (i: number): V3 => { const t = i / 5; return [t * WIRE_SPAN, top - Math.sin(t * Math.PI) * 0.2, z]; }; for (let i = 0; i < 5; i++) k.add(rod(p(i), p(i + 1), 0.006, 3), DARK); }
  return k.build();
}
/** Post and two rails, painted white: the line round the zoo's own land. */
export function boundaryModel(): THREE.BufferGeometry {
  const k = new Kit(); for (const y of [0.13, 0.225]) k.box(1, 0.022, 0.012, PAL.bone, { p: [0, y, 0] }); k.box(0.04, 0.28, 0.04, PAL.bone, { p: [-0.5, 0.14, 0] }); return k.build();
}
