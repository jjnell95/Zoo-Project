// Things that are used up. A finished model comes apart into the pieces it was put together from: boards, bars, stones, handfuls of hay.
// A neglected fence loses some of them and a dinner is eaten from the top, so every fence and every meal there is wears by the same rules.
import * as THREE from 'three';
import { hash2 } from '../core/rng.ts';
import { Kit } from './kit.ts';
import { egg, pick } from './models-parts.ts';
import { pipe, type V3 } from './models-util.ts';

interface Bit { tris: number[]; lo: THREE.Vector3; hi: THREE.Vector3 }
/** Pieces of a triangle soup: faces that share a corner belong together. */
export function pieces(g: THREE.BufferGeometry): Bit[] {
  const p = g.attributes.position.array, n = p.length / 9, up = Int32Array.from({ length: n }, (_, i) => i), at = new Map<string, number>();
  const root = (i: number) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
  for (let i = 0; i < n; i++) for (let k = 0; k < 9; k += 3) { const o = i * 9 + k, key = `${Math.round(p[o] * 5e3)},${Math.round(p[o + 1] * 5e3)},${Math.round(p[o + 2] * 5e3)}`, had = at.get(key); if (had === undefined) at.set(key, i); else up[root(i)] = root(had); }
  const out = new Map<number, Bit>(), v = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    const r = root(i); let b = out.get(r); if (!b) out.set(r, b = { tris: [], lo: new THREE.Vector3(1e9, 1e9, 1e9), hi: new THREE.Vector3(-1e9, -1e9, -1e9) });
    b.tris.push(i); for (let k = 0; k < 9; k += 3) { v.fromArray(p, i * 9 + k); b.lo.min(v); b.hi.max(v); }
  }
  return [...out.values()];
}
/** The same model with each piece kept, moved (`move` changes the corner it is given) or left out. */
function rebuild(g: THREE.BufferGeometry, list: { bit: Bit; move?: (v: THREE.Vector3) => void }[]): THREE.BufferGeometry {
  const src = g.index ? g.toNonIndexed() : g, out = new THREE.BufferGeometry(), tris = list.flatMap(l => l.bit.tris), v = new THREE.Vector3();
  for (const [name, a] of Object.entries(src.attributes)) {
    if (name === 'normal') continue; const s = a.itemSize, A = new (a.array.constructor as Float32ArrayConstructor)(tris.length * 3 * s);
    tris.forEach((t, i) => { for (let k = 0; k < 3 * s; k++) A[i * 3 * s + k] = a.array[t * 3 * s + k]; }); out.setAttribute(name, new THREE.BufferAttribute(A, s, a.normalized));
  }
  const p = out.attributes.position.array; let o = 0;
  for (const { bit, move } of list) for (let c = 0; c < bit.tris.length * 3; c++, o += 3) if (move) { move(v.fromArray(p, o)); v.toArray(p, o); }
  if (src.attributes.normal) out.computeVertexNormals(); return out;
}

/* ------------------------------------------------------------------ fences */
/** How bad it is: 0 sound, 1 shabby, 2 falling down. Below the condition at which staff would have seen to it. */
export const ruinOf = (cond: number): 0 | 1 | 2 => (cond >= 45 ? 0 : cond >= 22 ? 1 : 2);
/** A run of fence that nobody has looked after. The posts stay, so it still joins its neighbors. */
export function neglected(g: THREE.BufferGeometry, bad: 1 | 2, seed: number): THREE.BufferGeometry {
  const src = g.index ? g.toNonIndexed() : g, bits = pieces(src), r = (i: number, k: number) => hash2(i, seed * 17 + k, 77), hole = -0.22 + 0.44 * hash2(seed, 5, 77), out: { bit: Bit; move?: (v: THREE.Vector3) => void }[] = [];
  const loose = bits.filter(b => b.hi.x - b.lo.x < 0.7 && b.hi.y > 0.12 && Math.abs(b.lo.x + b.hi.x) < 0.84).length; let down = 0;
  for (const [i, bit] of bits.entries()) {
    const { lo, hi } = bit, x = (lo.x + hi.x) / 2, y = (lo.y + hi.y) / 2, long = hi.x - lo.x, tall = hi.y - lo.y;
    if (hi.y < 0.12 || Math.abs(x) > 0.42) { out.push({ bit }); continue; }
    if (long > 0.7) {      // a rail or a rope has come away at one end. What fills the whole panel stays put
      const drop = tall < 0.16 ? (bad === 2 ? 0.17 : 0.06) * (r(i, 1) - 0.3) : 0, end = r(i, 2) < 0.5 ? 1 : -1; out.push(drop > 0 ? { bit, move: v => { v.y = Math.max(0.02, v.y - drop * (0.5 + v.x * end)); } } : { bit }); continue;
    }
    const odds = (bad === 2 ? 0.34 : 0.15) * (Math.abs(x - hole) < (bad === 2 ? 0.24 : 0.15) ? 2 : 0.3);
    if (loose > 3 && r(i, 3) < odds) {
      if (down++ > (bad === 2 ? 5 : 2) || (tall < 0.03 && long < 0.03)) continue;      // gone altogether
      const side = r(i, 4) < 0.5 ? 1 : -1, turn = (r(i, 5) - 0.5) * 1.5, c = Math.cos(turn), s = Math.sin(turn), out0 = 0.09 + 0.12 * r(i, 6), z = (lo.z + hi.z) / 2;
      out.push({ bit, move: v => { const u = v.x - x, w = v.y - lo.y, h = Math.abs(v.z - z); v.set(x + c * u - s * w, 0.012 + 0.006 * (down % 3) + h, side * (out0 + s * u + c * w)); } });      // on its face in the grass
    } else if (loose > 3 && r(i, 7) < odds * 0.8) { const a = (r(i, 8) - 0.5) * (bad === 2 ? 0.44 : 0.2), c = Math.cos(a), s = Math.sin(a); out.push({ bit, move: v => { const u = v.x - x, w = v.y - y; v.x = x + c * u - s * w; v.y = Math.max(0.01, y + s * u + c * w); } }); }
    else out.push({ bit });
  }
  return rebuild(src, out);
}

/* ------------------------------------------------------------------ dinner */
/** Helpings left on a tray, 3 for a full one, given the meals in the exhibit and what a keeper puts out. */
export const helping = (food: number, full: number): 1 | 2 | 3 => (food > full * 0.55 ? 3 : food > full * 0.2 ? 2 : 1);
export function eaten(g: THREE.BufferGeometry, left: 1 | 2): THREE.BufferGeometry {
  const src = g.index ? g.toNonIndexed() : g, bits = pieces(src), tray = (b: Bit) => b.hi.y < 0.056 && b.hi.x - b.lo.x > 0.4, mound = (b: Bit) => !tray(b) && b.hi.x - b.lo.x > 0.3 && b.hi.z - b.lo.z > 0.3, k = left === 2 ? 0.55 : 0.2;
  const food = bits.filter(b => !tray(b) && !mound(b)).sort((a, b) => a.lo.y + a.hi.y - b.lo.y - b.hi.y), stay = new Set(food.slice(0, Math.max(1, Math.ceil(food.length * k))));
  const sink = (v: THREE.Vector3) => { v.y = 0.03 + (v.y - 0.03) * (k + 0.12); }, spread = left === 1 ? 0.8 : 0.92;
  return rebuild(src, bits.filter(b => tray(b) || mound(b) || stay.has(b)).map(bit => tray(bit) ? { bit } : mound(bit) ? { bit, move: v => { sink(v); v.x *= spread; v.z *= spread; } } : bits.some(mound) ? { bit, move: sink } : { bit }));
}

/* ------------------------------------------------------------------ what comes of it */
/** One heap, for an animal a tile long. Plant eaters leave a pat with pellets round it, meat eaters something else. */
export function heap(meat: boolean): THREE.BufferGeometry {
  const k = new Kit();
  if (meat) {
    const turn: V3[] = [], thick: number[] = []; for (let i = 0; i < 15; i++) { const u = i / 14, a = u * 9.5, r = 0.062 * (1 - u * 0.9); turn.push([Math.cos(a) * r, 0.02 + u * 0.075, Math.sin(a) * r]); thick.push(0.026 * (1 - u * 0.75) + 0.002); }
    k.add(pipe(turn, thick, 6), '#4B3221'); egg(k, [0.1, 0.014, 0.04], [0.03, 0.016, 0.021], '#573B27', [0, 0.6, 0], 7, 4);
  } else {
    egg(k, [0, 0.012, 0], [0.105, 0.026, 0.09], '#5E4727', [0, 0, 0], 9, 4); egg(k, [0.012, 0.034, -0.006], [0.072, 0.026, 0.063], '#6E5530', [0, 0.5, 0], 8, 4); egg(k, [0, 0.056, 0], [0.038, 0.018, 0.034], '#7C6238', [0, 0, 0], 7, 3);
    for (let i = 0; i < 7; i++) { const a = i * 2.4, r = 0.115 + 0.05 * pick(i, 3); egg(k, [Math.cos(a) * r, 0.013, Math.sin(a) * r], 0.015 + 0.007 * pick(i), i % 2 ? '#5E4727' : '#6E5530', [0, 0, 0], 6, 3); }
  }
  return k.build();
}
