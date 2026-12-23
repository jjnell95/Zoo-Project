import * as THREE from 'three';
import type { PropId, BuildingId, BarrierId } from '../core/types.ts';
import { PROPS } from '../content/props.ts';
import { PROP_IDS, RELIC_IDS } from '../content/ids.ts';
import { Kit, PAL } from './kit.ts';
import { seeded, lathe, orb, pipe, rod, needle, many, facet, type Season } from './models-util.ts';
import { TREES, type Grow } from './models-trees.ts';
import { PLANTS } from './models-plants.ts';
import { WATER } from './models-water.ts';
import { ROCKS } from './models-rocks.ts';
import { RELICS } from './models-relics.ts';
import type { Build } from './models-parts.ts';
import { VENUES, balloonShape } from './models-venues.ts';
import { WORKS, crateInto } from './models-works.ts';
import { buildBarrier } from './models-barriers.ts';

const ALL: readonly PropId[] = [...PROP_IDS, ...RELIC_IDS];
const GROW: Record<PropId, Grow> = { ...TREES, ...PLANTS, ...WATER, ...ROCKS, ...RELICS };
/** Widest a crown may spread from the trunk: a little past its plot, so groves knit together. */
const reachOf = (id: PropId) => { const d = PROPS[id]; return d.size === 2 ? 0.6 : d.kind === 'tree' ? 0.46 : 0.35; };

/** Standing on y=0, centred on x/z, true size in world units (1 = one tile). `season` lets trees turn. Cached by caller. */
export function propModel(id: PropId, variant: number, season: Season): THREE.BufferGeometry {
  const v = ((variant % 3) + 3) % 3, k = new Kit(), def = PROPS[id];
  GROW[id](k, v, season, seeded(ALL.indexOf(id) * 17 + v * 101 + 5));
  const g = k.build(), b = g.boundingBox!, reach = Math.max(-b.min.x, b.max.x, -b.min.z, b.max.z), s = Math.min(1, reachOf(id) / reach);
  // Builders aim for the right size; this makes it exact, so sightlines and pictures agree with the numbers.
  g.scale(s, def.height / b.max.y, s); g.computeVertexNormals(); g.computeBoundingBox(); g.computeBoundingSphere();
  return g;
}
const BUILD: Record<BuildingId, Build> = { ...VENUES, ...WORKS };
const made = (k: Kit) => (k.empty ? undefined : k.build());

/** Footprint centred on x/z at rot 0 (front faces +z), standing on y=0. `glow`: parts that light up (globes, windows). `spin`: a part that turns about its own y axis (carousel). */
export function buildingModel(id: BuildingId): { body: THREE.BufferGeometry; glow?: THREE.BufferGeometry; glass?: THREE.BufferGeometry; spin?: THREE.BufferGeometry } {
  const q = { b: new Kit(), g: new Kit(), t: new Kit(), s: new Kit() };
  BUILD[id](q);
  return { body: q.b.build(), glow: made(q.g), glass: made(q.t), spin: made(q.s) };
}
/** One edge long: runs along x from -.5 to .5 at z=0, standing on y=0. `gate` is the version with a service gate. `glass` is drawn transparent. */
export function barrierModel(id: BarrierId, gate: boolean): { body: THREE.BufferGeometry; glass?: THREE.BufferGeometry } {
  const w = buildBarrier(id, gate); return { body: w.k.build(), glass: made(w.t) };
}
/** Small geometry items lying about: 'food_pile' | 'crate' | 'balloon'. The balloon is white, so a tint colours it. */
export function itemModel(id: 'food_pile' | 'crate' | 'balloon'): THREE.BufferGeometry {
  const k = new Kit();
  if (id === 'crate') crateInto(k, 0, 0, 0, 0.3);
  else if (id === 'balloon') { k.add(balloonShape(0.085), PAL.chalk, { p: [0, 0.29, 0] }); k.add(pipe([[0, 0.19, 0], [0.012, 0.13, 0.004], [-0.008, 0.06, 0], [0.004, 0, 0]], [0.004, 0.0035, 0.0035, 0.003], 3), '#CFC6D4'); }
  else {
    // Hay underneath, the interesting things on top.
    facet(k, lathe([[1, 0], [0.82, 0.5], [0.4, 0.92], [0, 1]], 9, { wob: 0.12, seed: 3, flat: true }), ['#E8CB78', '#D2AF56', '#A98A42'], { s: [0.25, 0.12, 0.21] }, 0.25);
    many(k, Array.from({ length: 14 }, (_, i) => { const a = i * 2.4, r = 0.1 + (i % 4) * 0.035; return needle([Math.cos(a) * r, 0.05, Math.sin(a) * r * 0.85], [Math.cos(a) * (r + 0.09), 0.02 + (i % 3) * 0.05, Math.sin(a) * (r + 0.08)], 0.009); }), '#E8CB78');
    [[0.05, 0.03, 0.5], [-0.04, 0.09, 2.1], [0.12, -0.05, 3.9]].forEach(([x, z, a]) => { k.add(rod([x, 0.13, z], [x + Math.cos(a) * 0.1, 0.105, z + Math.sin(a) * 0.1], 0.02, 5, 0.003), '#E57A34'); k.add(rod([x, 0.13, z], [x - Math.cos(a) * 0.05, 0.155, z - Math.sin(a) * 0.05], 0.004, 3, 0.012), PAL.moss); });
    k.add(orb(0.045, 7, 4), PAL.moss, { p: [-0.09, 0.09, -0.03] }); k.add(orb(0.034, 6, 3), PAL.flamingo, { p: [0.02, 0.1, -0.08] }); k.add(orb(0.03, 6, 3), PAL.citron, { p: [-0.12, 0.08, 0.06] });
  }
  return k.build();
}
