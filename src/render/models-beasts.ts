// Real animals borrowed for statues, signs and the carousel. They come from the same drawings as the ones in the exhibits,
// so a stone lion looks like the lion next door.
import * as THREE from 'three';
import type { SpeciesId } from '../core/types.ts';
import { AnimalRenderer } from './animals.ts';
import { version } from './view-lite.ts';
import type { Kit, Place } from './kit.ts';
import { LOCK_U } from './animals-locks.ts';
import { stamp } from './models-parts.ts';

let studio: AnimalRenderer | null = null; const kept = new Map<string, THREE.BufferGeometry>();
/** One unit long, standing on y = 0 and facing +x. `plain` drops detail smaller than that share of its length. */
export function beast(id: SpeciesId, plain = 0, sex: 'm' | 'f' = 'm', hedge = false): THREE.BufferGeometry {
  const key = `${id}|${plain}|${sex}|${hedge}`, have = kept.get(key); if (have) return have;
  const m = (studio ??= new AnimalRenderer(new THREE.Scene())).portraitModel(id, sex, false, false).children[0] as THREE.Mesh; let g = m.geometry.clone(); if (g.index) g = g.toNonIndexed();
  // A clipped hedge grows leaves on the body. Loose hairs make poor
  // branches and can cost more than all the foliage put together.
  if (hedge) {
    const uv = g.attributes.aPattern.array, keep: number[] = [];
    for (let i = 0; i < uv.length; i += 6) {
      if (uv[i] !== LOCK_U) keep.push(i / 2, i / 2 + 1, i / 2 + 2);
    }
    if (keep.length < g.attributes.position.count) g = g.setIndex(keep).toNonIndexed();
  }
  g.computeBoundingBox(); const b = g.boundingBox!, s = 1 / (b.max.x - b.min.x); g.translate(-(b.min.x + b.max.x) / 2, -b.min.y, 0); g.scale(s, s, s); if (plain) g = version(g, plain); kept.set(key, g); return g;
}
/** Set one down, `o.s` tiles long, in its own colours or painted. */
export const putBeast = (k: Kit, id: SpeciesId, o: Place, x: { plain?: number; sex?: 'm' | 'f'; paint?: (hex: string, up: number, i: number) => string } = {}) => stamp(k, beast(id, x.plain, x.sex), o, x.paint);
const dark = (hex: string) => { const v = parseInt(hex.slice(1), 16); return ((v >> 16) * 0.3 + ((v >> 8) & 255) * 0.59 + (v & 255) * 0.11) / 255; };
/** Paint it as if carved or cast: the animal's own light and dark patches survive as three tones. */
export const carved = (light: string, mid: string, low: string) => (hex: string, up: number) => { const v = dark(hex) + up * 0.12; return v > 0.62 ? light : v > 0.3 ? mid : low; };
/** Clipped out of a hedge: leaf greens, shuffled. */
export const clipped = (tones: readonly string[]) => (_hex: string, up: number, i: number) => { const n = Math.sin(i * 12.9898) * 43758.5453, q = up * 0.8 + (n - Math.floor(n) - 0.5) * 0.9; return q > 0.35 ? tones[0] : q > -0.25 ? tones[1] : tones[2]; };
