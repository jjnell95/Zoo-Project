// Body parts and belongings, each a small geometry with three dye slots, so one mesh per part clothes the whole crowd.
// Everybody faces +x with up +y and their right hand at +z. Lengths are for a body 0.42 units tall, and an adult is
// drawn at 1.4 times that (`ADULT`): six tenths of a tile, so that families read at a glance beside animals that are larger than life.
import * as THREE from 'three';
import { Kit } from './kit.ts';
import { circle, decal, lathe, many, orb, pipe, rect, rod, upper, type V3 } from './models-util.ts';
import { balloonShape } from './models-venues.ts';

export const BODY = { hip: 0.19, thigh: 0.09, shin: 0.1, shoulder: 0.118, neck: 0.128, arm: 0.112, half: 0.0655, top: 0.43 };
/** Size of an average grown-up. */
export const ADULT = 1.4;

/** Marker dyes: pure red, green and blue stand for the wearer's colours A, B and C. Darker markers give darker shades of them. */
const A = '#FF0000', B = '#00FF00', C = '#0000FF', A2 = '#D00000';

function part(make: (k: Kit) => void): THREE.BufferGeometry {
  const k = new Kit(); make(k); const g = k.build(), c = g.attributes.color as THREE.BufferAttribute, m = new Float32Array(c.count * 3);
  for (let i = 0; i < c.count; i++) {
    const v = [c.getX(i), c.getY(i), c.getZ(i)], on = v.findIndex((x, j) => x > 0.02 && v[(j + 1) % 3] < 0.004 && v[(j + 2) % 3] < 0.004);
    if (on >= 0) { m[i * 3 + on] = 1; c.setXYZ(i, v[on], v[on], v[on]); }
  }
  g.setAttribute('aMask', new THREE.BufferAttribute(m, 3)); return g;
}
/** Keep only the faces a test accepts: a hairline, the front half of a visor. */
function keep(g: THREE.BufferGeometry, ok: (x: number, y: number, z: number) => boolean): V3[][] {
  const p = g.attributes.position.array, out: V3[][] = [];
  for (let i = 0; i < p.length; i += 9) if (ok((p[i] + p[i + 3] + p[i + 6]) / 3, (p[i + 1] + p[i + 4] + p[i + 7]) / 3, (p[i + 2] + p[i + 5] + p[i + 8]) / 3)) out.push([0, 3, 6].map((o): V3 => [p[i + o], p[i + o + 1], p[i + o + 2]]));
  return out;
}
/** Lift the stroller's hood into place. */
const hood = (quads: V3[][]) => quads.map(q => q.map(([x, y, z]): V3 => [x - 0.03, y + 0.135, z * 0.88]));
const limb = (rings: [number, number][], seg = 5) => { const g = lathe([...rings].reverse(), seg, { phase: 0.3 }); return g; };

function barrow(k: Kit, x: number, z: number): void {
  k.add(new THREE.CylinderGeometry(0.032, 0.032, 0.018, 10).rotateX(Math.PI / 2), '#33363C', { p: [x + 0.085, 0.032, z] });
  for (const s of [-1, 1]) { k.add(rod([x + 0.085, 0.034, z + s * 0.016], [x - 0.15, 0.125, z + s * 0.05], 0.0065, 5), B); k.add(rod([x - 0.045, 0.085, z + s * 0.04], [x - 0.055, 0, z + s * 0.045], 0.006, 4), B); }
  k.add(lathe([[0.045, 0.062], [0.078, 0.13], [0.072, 0.13], [0.042, 0.072], [0, 0.072]], 4, { phase: Math.PI / 4 }), A, { p: [x + 0.01, 0, z], s: [1.12, 1, 0.92] });
  k.add(lathe([[0.066, 0.122], [0.04, 0.15], [0, 0.158]], 7), C, { p: [x + 0.01, 0, z], s: [1.1, 1, 0.85] });
}

export const PARTS = {
  thigh: () => part(k => k.add(limb([[0.012, 0.024], [0.0305, 0], [0.027, -0.05], [0.0235, -0.096]], 6), A)),
  /** Shorts: a wide leg of cloth to above the knee, and skin from there. */
  shorts: () => part(k => { k.add(limb([[0.012, 0.024], [0.0325, 0], [0.0335, -0.062], [0.021, -0.063]], 6), A); k.add(limb([[0.0215, -0.062], [0.0195, -0.096]], 6), B); }),
  shin: () => part(k => { k.add(limb([[0.0235, 0.006], [0.0205, -0.045], [0.0175, -0.062]], 6), A); k.add(limb([[0.018, -0.06], [0.0165, -0.084]], 6), B); k.add(lathe([[0.94, -0.012], [1, 0.004], [0.62, 0.018], [0, 0.02]], 6), C, { p: [0.0115, -0.0885, 0], s: [0.031, 1, 0.0175] }); }),
  torso: () => part(k => {
    const s: V3 = [0.74, 1, 1.18]; k.add(lathe([[0.046, -0.016], [0.0445, 0.008]], 9), C, { s }); k.add(lathe([[0.047, 0.004], [0.044, 0.03], [0.0475, 0.066], [0.0525, 0.094], [0.046, 0.12], [0.018, 0.134]], 9), A, { s });
    k.add(lathe([[0.0225, 0.127], [0.02, 0.1355]], 8), B, { s }); decal(k, circle(0.0165, 0, 0, 7), B, { p: [0.0385, 0.073, 0], r: [0, Math.PI / 2, -0.06] });
  }),
  /** The same shirt in hoops. */
  stripes: () => part(k => { const s: V3 = [0.74, 1, 1.18]; k.add(lathe([[0.046, -0.016], [0.0445, 0.008]], 9), C, { s }); [[0.047, 0.004, 0.0445, 0.026], [0.0445, 0.026, 0.0465, 0.047], [0.0465, 0.047, 0.05, 0.068], [0.05, 0.068, 0.0525, 0.09], [0.0525, 0.09, 0.047, 0.112]].forEach(([r0, y0, r1, y1], i) => k.add(lathe([[r0, y0], [r1, y1]], 9), i % 2 ? B : A, { s })); k.add(lathe([[0.047, 0.112], [0.046, 0.12], [0.018, 0.134]], 9), A, { s }); }),
  /** A sundress or a skirt, to the knee. */
  skirt: () => part(k => { k.add(lathe([[0.0855, -0.094], [0.081, -0.078]], 12), B, { s: [0.9, 1, 1] }); k.add(lathe([[0.081, -0.078], [0.066, -0.04], [0.047, 0.014], [0.045, 0.024]], 12), A, { s: [0.9, 1, 1] }); }),
  /** A white coat, open in front. */
  coat: () => part(k => { const s: V3 = [0.84, 1, 1.08]; upper(k, keep(lathe([[0.063, -0.115], [0.0575, -0.05], [0.0505, 0.02]], 12), (x, _y, z) => x < 0.05 || Math.abs(z) > 0.014).map(q => q.map(([x, y, z]): V3 => [x * s[0], y, z * s[2]])), A); for (const q of [-1, 1]) { decal(k, [[0.004, 0.128], [0.026, 0.118], [0.02, 0.07], [0.005, 0.02]].map(([x, y]) => [x * q, y] as [number, number]), A, { p: [0.0395, 0, 0], r: [0, Math.PI / 2, 0] }); } decal(k, rect(0.012, 0.006), B, { p: [0.042, 0.088, 0.026], r: [0, Math.PI / 2, 0] }); decal(k, rect(0.006, 0.012), B, { p: [0.0423, 0.088, 0.026], r: [0, Math.PI / 2, 0] }); }),
  /** A rain poncho: one bell of cloth from the neck to the thigh, closed below. The hands come out from under it. */
  poncho: () => part(k => { const s: V3 = [0.86, 1, 1.2]; k.add(lathe([[0, -0.05], [0.091, -0.066], [0.094, -0.058]], 11), A2, { s }); k.add(lathe([[0.094, -0.058], [0.086, 0.02], [0.077, 0.09], [0.06, 0.118], [0.026, 0.142]], 11), A, { s }); }),
  /** Its hood, up. It goes with the head. */
  hood: () => part(k => { const open = keep(lathe([[0.045, -0.012], [0.054, 0.02], [0.056, 0.056], [0.05, 0.086], [0.032, 0.107], [0, 0.115]], 12, { phase: Math.PI / 12 }), (x, y) => y > 0.092 || y < 0.006 || x < 0.02); upper(k, open, A); upper(k, open.map(q => [...q].reverse()), A2); }),
  /** The bib and braces of a pair of overalls, over a shirt. */
  bib: () => part(k => { decal(k, [[-0.03, 0.0], [0.03, 0.0], [0.024, 0.078], [-0.024, 0.078]], A, { p: [0.0405, 0.004, 0], r: [0, Math.PI / 2, -0.07] }); decal(k, rect(0.024, 0.018), A2, { p: [0.0432, 0.05, 0], r: [0, Math.PI / 2, -0.07] }); for (const q of [-1, 1]) { k.add(pipe([[0.039, 0.08, q * 0.021], [0.029, 0.118, q * 0.027], [0, 0.134, q * 0.029], [-0.03, 0.118, q * 0.025], [-0.036, 0.04, q * 0.01]], [0.0055, 0.0055, 0.0055, 0.0055, 0.0055], 4), A); k.add(orb(0.0045, 4, 2), B, { p: [0.0425, 0.074, q * 0.021] }); } k.add(lathe([[0.049, -0.016], [0.0485, 0.02]], 9), A, { s: [0.75, 1, 1.18] }); }),
  arm: () => part(k => { k.add(limb([[0.008, 0.02], [0.024, 0.004], [0.0235, -0.034], [0.015, -0.035]], 6), A); k.add(limb([[0.0155, -0.03], [0.0145, -0.062], [0.0125, -0.1]], 6), C); k.add(orb(0.0165, 6, 3), B, { p: [0, -0.123, 0] }); }),
  /** For portraits. In a crowd the graphics chip bends the straight one. */
  armBent: () => part(k => { k.add(limb([[0.008, 0.02], [0.024, 0.004], [0.0235, -0.034], [0.015, -0.035]], 6), A); k.add(limb([[0.0155, -0.03], [0.015, -0.05], [0.006, -0.064]], 6), C); k.add(pipe([[-0.004, -0.051, 0], [0.052, -0.046, 0]], [0.0155, 0.0125], 6), C); k.add(orb(0.0165, 6, 3), B, { p: [0.06, -0.061, 0] }); }),
  head: () => part(k => {
    k.add(lathe([[0.0165, -0.012], [0.015, 0.024]], 7), A2); k.add(lathe([[0, 0.01], [0.022, 0.015], [0.035, 0.034], [0.0385, 0.058], [0.031, 0.084], [0, 0.096]], 10), A, { s: [1, 1, 0.96] });
    k.add(orb(0.0068, 5, 3), A2, { p: [0.0385, 0.04, 0] }); for (const s of [-1, 1]) { decal(k, circle(0.0052, 0, 0, 7), '#2A2024', { p: [0.0366, 0.0575, s * 0.0145], r: [0, Math.PI / 2 - s * 0.38, 0], s: [1, 1.35, 1] }); k.add(orb(0.0078, 5, 3), A2, { p: [0, 0.043, s * 0.0365] }); }
    decal(k, [[-0.011, 0.004], [-0.006, -0.002], [0, -0.004], [0.006, -0.002], [0.011, 0.004], [0.006, 0.002], [-0.006, 0.002]], '#B5433C', { p: [0.0362, 0.0315, 0], r: [0, Math.PI / 2, 0] });
  }),
  hairShort: () => part(k => upper(k, keep(lathe([[0.036, 0.028], [0.0425, 0.053], [0.0425, 0.076], [0.034, 0.096], [0, 0.106]], 11, { phase: 0.3 }), (x, y) => y > 0.078 || x < 0.008 + (y - 0.055) * 0.5), A)),
  hairLong: () => part(k => { upper(k, keep(lathe([[0.04, -0.012], [0.053, 0.004], [0.047, 0.045], [0.0475, 0.076], [0.037, 0.101], [0, 0.112]], 11, { phase: 0.3 }), (x, y) => y > 0.08 || x < 0.006), A); }),
  ponytail: () => part(k => { upper(k, keep(lathe([[0.036, 0.034], [0.0425, 0.054], [0.0425, 0.077], [0.034, 0.097], [0, 0.107]], 11, { phase: 0.3 }), (x, y) => y > 0.08 || x < 0.004), A); k.add(pipe([[-0.036, 0.07, 0], [-0.06, 0.074, 0], [-0.07, 0.045, 0], [-0.064, 0.008, 0]], [0.01, 0.0165, 0.015, 0.003], 6), A); k.add(lathe([[0.0135, -0.005], [0.0135, 0.005]], 7), B, { p: [-0.045, 0.074, 0], r: [0, 0, Math.PI / 2] }); }),
  curls: () => part(k => { upper(k, keep(orb(0.055, 11, 7).translate(-0.006, 0.014, 0), (x, y) => y > 0.082 || x < 0.01), A); }),
  /** A hat with a brim: a floppy one for the sun, or a ranger's in khaki. */
  brim: () => part(k => { k.add(lathe([[0, 0.071], [0.071, 0.066], [0.0735, 0.0705], [0.044, 0.081]], 14), A); k.add(lathe([[0.0445, 0.079], [0.0435, 0.091]], 11), B); k.add(lathe([[0.0435, 0.091], [0.041, 0.112], [0.03, 0.12], [0, 0.113]], 11), A); }),
  cap: () => part(k => { k.add(lathe([[0.0445, 0.066], [0.0445, 0.086], [0.031, 0.106], [0, 0.112]], 11), A); k.add(lathe([[0.0375, 0], [0.036, 0.006], [0, 0.007]], 12), B, { p: [0.0335, 0.066, 0], s: [1.05, 1, 0.92] }); k.add(orb(0.006, 5, 2), B, { p: [0, 0.108, 0] }); }),
  beanie: () => part(k => { k.add(lathe([[0.044, 0.06], [0.0485, 0.064], [0.0475, 0.08], [0.042, 0.082]], 10), B); k.add(lathe([[0.0445, 0.08], [0.039, 0.103], [0.02, 0.117], [0, 0.119]], 10), A); k.add(orb(0.015, 6, 3), C, { p: [0, 0.112, 0] }); }),
  /** Dark glasses, on the nose. */
  shades: () => part(k => { for (const s of [-1, 1]) { k.add(orb(0.0105, 7, 4), A, { p: [0.0355, 0.048, s * 0.0145], s: [0.5, 0.9, 1.15], r: [0, -s * 0.2, 0] }); k.add(rod([0.034, 0.0595, s * 0.024], [-0.002, 0.0585, s * 0.039], 0.0022, 3), B); } k.box(0.004, 0.003, 0.012, B, { p: [0.0405, 0.06, 0] }); }),
  backpack: () => part(k => { k.add(lathe([[0, -0.045], [0.9, -0.043], [1, -0.02], [1, 0.02], [0.75, 0.041], [0, 0.045]], 8, { phase: Math.PI / 8 }), A, { p: [-0.004, -0.008, 0], s: [0.024, 1, 0.036] }); k.add(lathe([[0, -0.018], [0.95, -0.017], [1, 0.012], [0, 0.017]], 6), B, { p: [-0.023, -0.024, 0], s: [0.013, 1, 0.026] }); for (const s of [-1, 1]) k.add(pipe([[0.014, 0.03, s * 0.022], [0.05, 0.05, s * 0.03], [0.09, 0.028, s * 0.031], [0.094, -0.014, s * 0.034], [0.05, -0.048, s * 0.044], [0.01, -0.04, s * 0.03]], Array(6).fill(0.0048), 4), B); }),
  bag: () => part(k => { k.box(0.056, 0.05, 0.03, A, { p: [0, -0.055, 0] }); k.box(0.058, 0.007, 0.032, B, { p: [0, -0.031, 0] }); k.add(pipe([[-0.02, -0.03, 0], [-0.014, -0.004, 0], [0.014, -0.004, 0], [0.02, -0.03, 0]], [0.0035, 0.0035, 0.0035, 0.0035], 3), B); for (const s of [1, -1]) { decal(k, rect(0.008, 0.026), C, { p: [0, -0.058, s * 0.0155], r: [0, s > 0 ? 0 : Math.PI, 0] }); decal(k, rect(0.026, 0.008), C, { p: [0, -0.058, s * 0.0158], r: [0, s > 0 ? 0 : Math.PI, 0] }); } }),
  twig: () => part(k=>{
    k.add(rod([-.024,-.001,0],[.154,.009,0],.006,5),A);
    for(let i=0;i<5;i++){
      const d=(i%2?1:-1);
      k.ball(.049,i%2?B:C,{p:[.059+.021*i,-.004+.006*i,d*.024],s:[1,.36,.49],r:[0,-d*.626,-.17]});
    }
  }),
  camera: () => part(k => { k.box(0.022, 0.028, 0.044, '#2E3036'); k.box(0.012, 0.008, 0.016, '#C5CBCF', { p: [0, 0.018, 0] }); k.add(lathe([[0.012, 0], [0.013, 0.016], [0, 0.016]], 8), '#5D6870', { p: [0.01, 0, 0], r: [0, 0, -Math.PI / 2] }); }),
  umbrella: () => part(k => {
    // Alternating fabric panels, scalloped edge and a small brass tip.
    k.add(rod([0, -0.03, 0], [0, 0.337, 0], 0.0038, 6), '#5D4B3A');
    k.add(orb(0.009, 5, 3), '#F8D768', { p: [0, 0.338, 0] });
    const rib = (i: number, d: number, y: number): V3 => [Math.cos(i * Math.PI / 5) * d, y, Math.sin(i * Math.PI / 5) * d];
    for (let i = 0; i < 10; i++) {
      const a = rib(i, 0.122, 0.309), b = rib(i + 1, 0.122, 0.309);
      const l = rib(i, 0.192, 0.243), r = rib(i + 1, 0.192, 0.243);
      k.sheet([[[0, 0.334, 0], a, b], [a, b, r, rib(i + 0.5, 0.187, 0.253), l]], i % 2 ? A : B);
    }
  }),
  balloon: () => part(k => { k.add(balloonShape(0.075), A, { p: [0.01, 0.335, 0] }); k.add(pipe([[0, 0, 0], [-0.01, 0.12, 0.004], [0.01, 0.255, 0]], [0.0026, 0.0026, 0.0026], 3), '#F2EEF2'); }),
  /** A cone with two scoops. */
  food: () => part(k => { k.add(lathe([[0.003, -0.028], [0.0165, 0.016]], 7), C); k.add(orb(0.02, 7, 4), A, { p: [0, 0.01, 0] }); k.add(orb(0.0155, 7, 4), B, { p: [0, 0.038, 0] }); k.add(orb(0.0055, 5, 2), '#D8272E', { p: [0, 0.066, 0] }); }),
  /** A soda in a paper cup, with a straw. */
  cup: () => part(k => { k.add(lathe([[0.012, -0.024], [0.0175, 0.022]], 8), A); k.add(lathe([[0.0155, -0.004], [0.017, 0.01]], 8), B, { s: [1.03, 1, 1.03] }); k.add(lathe([[0.019, 0.021], [0.018, 0.028], [0, 0.029]], 8), '#FFFFFF'); k.add(rod([0, 0.027, 0], [0.008, 0.055, 0], 0.0028, 4), C); }),
  /** A cuddly animal from the gift shop: a bear in brown, a panda, a tiger or an elephant by its colors. */
  plush: () => part(k => { k.add(orb(0.026, 8, 5), A, { p: [0, -0.03, 0], s: [0.9, 1.05, 1] }); k.add(orb(0.017, 7, 4), B, { p: [0.0105, -0.025, 0] }); k.add(orb(0.021, 8, 5), A, { p: [0, 0.014, 0] }); k.add(orb(0.0095, 6, 3), B, { p: [0.0165, 0.022, 0] }); k.add(orb(0.0035, 4, 2), '#2A2024', { p: [0.025, 0.031, 0] }); for (const s of [-1, 1]) { k.add(orb(0.0085, 6, 3), C, { p: [0, 0.047, s * 0.0155] }); k.add(orb(0.01, 6, 3), C, { p: [0.015, -0.034, s * 0.019] }); k.add(orb(0.0085, 6, 3), C, { p: [0.008, -0.008, s * 0.026] }); k.add(orb(0.003, 4, 2), '#2A2024', { p: [0.018, 0.037, s * 0.008] }); } }),
  /** A stroller with a small person in it: hood, frame, and who sits there in B and C. */
  stroller: () => part(k => {
    for (const [x, r] of [[-0.075, 0.03], [0.085, 0.024]]) for (const s of [-1, 1]) { k.add(new THREE.CylinderGeometry(r, r, 0.012, 9).rotateX(Math.PI / 2), '#33363C', { p: [x, r, s * 0.062] }); decal(k, circle(r * 0.5, 0, 0, 7), '#D5DADD', { p: [x, r, s * 0.0685], r: [0, s > 0 ? 0 : Math.PI, 0] }); }
    for (const s of [-1, 1]) many(k, [rod([-0.075, 0.03, s * 0.055], [0.04, 0.13, s * 0.055], 0.0055, 4), rod([0.085, 0.024, s * 0.055], [-0.02, 0.13, s * 0.055], 0.0055, 4), rod([-0.02, 0.13, s * 0.055], [-0.145, 0.235, s * 0.055], 0.0055, 4)], '#8D969C'); k.add(rod([-0.145, 0.235, -0.06], [-0.145, 0.235, 0.06], 0.0085, 5), '#33363C');
    k.add(lathe([[0, -0.05], [0.8, -0.04], [1, 0], [0.9, 0.012]], 9), A, { p: [0.01, 0.125, 0], s: [0.085, 1, 0.056] }); upper(k, hood(keep(lathe([[0.066, 0], [0.058, 0.04], [0.034, 0.068], [0, 0.076]], 11), x => x < 0.012)), A); upper(k, hood(keep(lathe([[0.065, 0], [0.057, 0.039], [0.033, 0.066], [0, 0.074]], 11), x => x < 0.012)).map(q => [...q].reverse()), A2);
    k.add(orb(0.027, 7, 4), C, { p: [0.012, 0.118, 0], s: [1, 0.9, 1] }); k.add(orb(0.0245, 8, 5), B, { p: [0.008, 0.152, 0] }); for (const s of [-1, 1]) { k.add(orb(0.003, 4, 2), '#2A2024', { p: [0.0305, 0.176, s * 0.009] }); k.add(rod([0.03, 0.128, s * 0.016], [0.088, 0.118, s * 0.02], 0.0095, 5, 0.008), C); }
  }),
  flask: () => part(k => {
    k.add(lathe([[.014,-.039],[.016,-.035],[.016,.015],[.009,.024],[.009,.03]],8),A);
    k.add(rod([0,.026,0],[0,.037,0],.011,7),B);
    k.add(rod([0,-.027,0],[0,-.022,0],.0165,8),C);
  }),
  notebook: () => part(k => {
    k.box(.066,.01,.09,A,{p:[.022,-.004,-.02]});
    k.box(.059,.006,.085,B,{p:[.022,.002,-.02]});
    k.box(.056,.006,.005,C,{p:[.022,.004,-.019]});
    for(const x of [.015,.025,.035])k.box(.003,.002,.023,C,{p:[x,.006,.001]});
  }),
  /** The tour guide's flag, high on a stick so that nobody gets lost. */
  flag: () => part(k => { k.add(rod([0, -0.03, 0], [0, 0.27, 0], 0.0048, 5), '#F4F1EA'); k.add(orb(0.0085, 5, 3), B, { p: [0, 0.264, 0] }); k.sheet([[[0.002, 0.262, -0.002], [0.045, 0.252, -0.05], [0.045, 0.17, -0.05], [0.002, 0.168, -0.002]], [[0.045, 0.252, -0.05], [0.09, 0.24, -0.085], [0.09, 0.182, -0.085], [0.045, 0.17, -0.05]]], A); for (const s of [1, -1]) decal(k, circle(0.02, 0, 0, 8), B, { p: [0.042 + s * 0.003, 0.212, -0.047 + s * 0.003], r: [0, s > 0 ? Math.PI * 0.25 : Math.PI * 1.25, 0] }); }),
  broom: () => part(k => { k.add(rod([0, -0.165, 0], [0, 0.17, 0], 0.0065, 5), A); k.box(0.024, 0.02, 0.105, C, { p: [0, -0.164, 0] }); k.add(lathe([[0.07, 0], [0.052, 0.042]], 4, { phase: Math.PI / 4 }), B, { p: [0, -0.212, 0], s: [0.32, 1, 1.08] }); }),
  shovel: () => part(k => { k.add(rod([0, -0.15, 0], [0, 0.17, 0], 0.0065, 5), A); k.add(rod([0, 0.17, -0.02], [0, 0.17, 0.02], 0.0065, 5), C); k.box(0.012, 0.062, 0.056, B, { p: [0.004, -0.178, 0], r: [0, 0, 0.16] }); }),
  hammer: () => part(k => { k.add(rod([0, -0.052, 0], [0, 0.026, 0], 0.0062, 5), A); k.box(0.052, 0.022, 0.022, B, { p: [0.004, -0.058, 0] }); }),
  /** A barrow with a load on, rolled in front or left standing on one side while its owner digs. */
  barrow: () => part(k => barrow(k, 0, 0)), barrowBy: () => part(k => barrow(k, -0.28, -0.24)),
  bucket: () => part(k => { k.add(lathe([[0.026, -0.085], [0.0385, -0.032]], 10), A); k.add(lathe([[0.0365, -0.04], [0.02, -0.027], [0, -0.024]], 9), B); k.add(lathe([[0.039, -0.036], [0.04, -0.031]], 10), C); k.add(pipe([[0, -0.034, -0.037], [0, -0.008, -0.021], [0, -0.004, 0], [0, -0.008, 0.021], [0, -0.034, 0.037]], Array(5).fill(0.003), 4), C); }),
} satisfies Record<string, () => THREE.BufferGeometry>;
export type PartId = keyof typeof PARTS;
export const PART_IDS = Object.keys(PARTS) as PartId[];
