// Body parts and belongings, each a small geometry with three dye slots, so one mesh per part clothes the whole crowd.
// Everybody faces +x with up +y and their right hand at +z. Lengths are for an adult 0.42 units tall.
import * as THREE from 'three';
import { Kit } from './kit.ts';
import { lathe, orb, pipe, rod, decal, rect, upper, type V3 } from './models-util.ts';
import { balloonShape } from './models-venues.ts';

export const BODY = { hip: 0.19, thigh: 0.09, shin: 0.1, shoulder: 0.118, neck: 0.128, arm: 0.112, half: 0.06, top: 0.42 };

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
const limb = (rings: [number, number][], seg = 5) => { const g = lathe([...rings].reverse(), seg, { phase: 0.3 }); return g; };

export const PARTS = {
  thigh: () => part(k => k.add(limb([[0.012, 0.022], [0.028, 0], [0.024, -0.05], [0.0205, -0.096]]), A)),
  shin: () => part(k => { k.add(limb([[0.021, 0.006], [0.0185, -0.045], [0.0165, -0.062]]), A); k.add(limb([[0.0168, -0.06], [0.0155, -0.084]]), B); k.box(0.054, 0.019, 0.028, C, { p: [0.0105, -0.0905, 0] }); }),
  torso: () => part(k => {
    const s: V3 = [0.7, 1, 1.16]; k.add(lathe([[0.043, -0.012], [0.0415, 0.012]], 8), C, { s }); k.add(lathe([[0.041, 0.012], [0.039, 0.045], [0.049, 0.092], [0.044, 0.117], [0.016, 0.132]], 8), A, { s });
    k.sheet([[[0.0365, 0.084, 0], [0.024, 0.129, -0.017], [0.017, 0.134, 0], [0.024, 0.129, 0.017]]], B, { p: [0.002, 0, 0] });
  }),
  skirt: () => part(k => { k.add(lathe([[0.09, -0.112], [0.084, -0.094]], 12, { rib: 0.13 }), B, { s: [0.92, 1, 1] }); k.add(lathe([[0.084, -0.094], [0.058, -0.03], [0.041, 0.022]], 12, { rib: 0.13 }), A, { s: [0.92, 1, 1] }); }),
  arm: () => part(k => { k.add(limb([[0.006, 0.018], [0.021, 0.002], [0.0175, -0.052]]), A); k.add(limb([[0.0145, -0.05], [0.0115, -0.1]]), C); k.add(orb(0.0145, 5, 3), B, { p: [0, -0.121, 0] }); }),
  armBent: () => part(k => { k.add(limb([[0.006, 0.018], [0.021, 0.002], [0.0175, -0.05], [0.006, -0.062]]), A); k.add(pipe([[-0.004, -0.051, 0], [0.052, -0.046, 0]], [0.0145, 0.0115], 5), C); k.add(orb(0.0145, 5, 3), B, { p: [0.06, -0.059, 0] }); }),
  head: () => part(k => {
    k.add(lathe([[0.0145, -0.012], [0.0135, 0.024]], 6), A2); k.add(lathe([[0, 0.012], [0.021, 0.0165], [0.0335, 0.036], [0.0375, 0.06], [0.029, 0.086], [0, 0.096]], 9), A, { s: [1, 1, 0.94] });
    k.add(pipe([[0.034, 0.056, 0], [0.0425, 0.045, 0], [0.034, 0.041, 0]], [0.002, 0.0055, 0.002], 4), A2); for (const s of [-1, 1]) { decal(k, rect(0.0062, 0.0092), '#33253A', { p: [0.0366, 0.058, s * 0.0135], r: [0, Math.PI / 2 - s * 0.36, 0] }); k.add(orb(0.0065, 4, 2), A2, { p: [0.001, 0.045, s * 0.035] }); }
    decal(k, rect(0.0145, 0.0034), '#A84A44', { p: [0.0322, 0.0315, 0], r: [0, Math.PI / 2, 0] });
  }),
  hairShort: () => part(k => upper(k, keep(lathe([[0.035, 0.03], [0.041, 0.055], [0.0405, 0.076], [0.031, 0.096], [0, 0.104]], 10, { phase: 0.3 }), (x, y) => y > 0.076 || x < 0.006 + (y - 0.055) * 0.5), A)),
  hairLong: () => part(k => {
    upper(k, keep(lathe([[0.036, 0.004], [0.051, 0.018], [0.0455, 0.048], [0.0475, 0.076], [0.037, 0.103], [0, 0.114]], 10, { phase: 0.3 }), (x, y) => y > 0.078 || x < 0.006), A);
    upper(k, keep(lathe([[0.049, 0.077], [0.0465, 0.0855]], 14), x => x > -0.02), B);
  }),
  brim: () => part(k => { k.add(lathe([[0, 0.0725], [0.07, 0.07], [0.071, 0.074], [0.043, 0.081]], 12), A); k.add(lathe([[0.0425, 0.078], [0.041, 0.092]], 9), B); k.add(lathe([[0.041, 0.092], [0.037, 0.115], [0.026, 0.121], [0, 0.114]], 9), A); }),
  cap: () => part(k => { k.add(lathe([[0.0435, 0.069], [0.0425, 0.09], [0.027, 0.107], [0, 0.112]], 9), A); upper(k, keep(lathe([[0.072, 0.066], [0.036, 0.076]], 12), x => x > 0.026), B); k.add(orb(0.006, 4, 2), B, { p: [0, 0.108, 0] }); }),
  beanie: () => part(k => { k.add(lathe([[0.043, 0.062], [0.047, 0.066], [0.046, 0.08], [0.041, 0.082]], 9), B); k.add(lathe([[0.043, 0.08], [0.038, 0.103], [0.02, 0.117], [0, 0.119]], 9), A); k.add(orb(0.014, 5, 3), C, { p: [0, 0.113, 0] }); }),
  bag: () => part(k => { k.box(0.056, 0.044, 0.026, A, { p: [0, -0.052, 0] }); k.box(0.058, 0.007, 0.028, B, { p: [0, -0.031, 0] }); k.add(pipe([[-0.02, -0.03, 0], [-0.014, -0.004, 0], [0.014, -0.004, 0], [0.02, -0.03, 0]], [0.0035, 0.0035, 0.0035, 0.0035], 3), B); for (const s of [1, -1]) { decal(k, rect(0.007, 0.022), C, { p: [0, -0.055, s * 0.0135], r: [0, s > 0 ? 0 : Math.PI, 0] }); decal(k, rect(0.022, 0.007), C, { p: [0, -0.055, s * 0.0138], r: [0, s > 0 ? 0 : Math.PI, 0] }); } }),
  camera: () => part(k => { k.box(0.02, 0.026, 0.042, '#3A2F40'); k.box(0.012, 0.008, 0.016, '#BFC4C6', { p: [0, 0.017, 0] }); k.add(lathe([[0.011, 0], [0.012, 0.014], [0, 0.014]], 7), '#8FA0A6', { p: [0.01, 0, 0], r: [0, 0, -Math.PI / 2] }); }),
  balloon: () => part(k => { k.add(balloonShape(0.07), A, { p: [0.01, 0.335, 0] }); k.add(pipe([[0, 0, 0], [-0.01, 0.12, 0.004], [0.01, 0.255, 0]], [0.0028, 0.0028, 0.0028], 3), '#EDE6EE'); }),
  food: () => part(k => { k.add(lathe([[0.003, -0.022], [0.0155, 0.018]], 6), C); k.add(orb(0.0185, 6, 4), A, { p: [0, 0.013, 0] }); k.add(orb(0.013, 6, 3), B, { p: [0, 0.041, 0] }); }),
  broom: () => part(k => { k.add(rod([0, -0.165, 0], [0, 0.17, 0], 0.006, 4), A); k.box(0.022, 0.018, 0.1, C, { p: [0, -0.166, 0] }); k.add(lathe([[0.066, 0], [0.05, 0.04]], 4, { phase: Math.PI / 4 }), B, { p: [0, -0.212, 0], s: [0.3, 1, 1.05] }); }),
  bucket: () => part(k => { k.add(lathe([[0.024, -0.082], [0.036, -0.032]], 9), A); k.add(lathe([[0.034, -0.04], [0.018, -0.029], [0, -0.027]], 8), B); k.add(lathe([[0.0365, -0.036], [0.0375, -0.031]], 9), C); k.add(pipe([[0, -0.034, -0.035], [0, -0.008, -0.02], [0, -0.004, 0], [0, -0.008, 0.02], [0, -0.034, 0.035]], Array(5).fill(0.0028), 3), C); }),
  megaphone: () => part(k => { const r: V3 = [0, 0, -Math.PI / 2]; k.add(lathe([[0, -0.031], [0.012, -0.03], [0.014, 0], [0.036, 0.066]], 9), A, { r }); k.add(lathe([[0.036, 0.065], [0.043, 0.078], [0.034, 0.068]], 9), B, { r }); k.add(lathe([[0.034, 0.068], [0.006, 0.005]], 9), A2, { r }); k.box(0.012, 0.028, 0.01, C, { p: [0, -0.022, 0] }); }),
  tank: () => part(k => { k.add(lathe([[0.012, -0.045], [0.0225, -0.036], [0.0225, 0.03], [0.012, 0.043], [0.006, 0.044], [0.006, 0.056], [0, 0.056]], 7), A); k.add(lathe([[0.0235, -0.008], [0.0235, 0.004]], 7), B); k.add(pipe([[0, 0.052, 0], [0.02, 0.062, 0.02], [0.05, 0.05, 0.045]], [0.004, 0.004, 0.004], 3), C); }),
} satisfies Record<string, () => THREE.BufferGeometry>;
export type PartId = keyof typeof PARTS;
export const PART_IDS = Object.keys(PARTS) as PartId[];
