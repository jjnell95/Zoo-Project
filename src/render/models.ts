import { CURRENT_MODELS } from './models-currents.ts';
import { LAND_SHELTERS, MARINE_SHELTERS } from './models-shelters.ts';
import { LANDMARK_MODELS } from './models-landmarks.ts';
import { VALLEY_GARDENS } from './models-blossom-gardens.ts';
import { VALLEY_TREES } from './models-blossom-trees.ts';
import { SHORE_GARDENS } from './models-island-gardens.ts';
import { CANOPY_TREES } from './models-island-trees.ts';
import { TROPICS } from './models-tropics.ts';
import { SIERRA } from './models-sierra.ts';
import { cedarHide,diningTerrace } from './models-redwood.ts';
import { ANDES_PLANTS } from './models-andes-plants.ts';
import { ANDES_BUILDINGS } from './models-andes.ts';
import { STEPPE_BUILDINGS } from './models-steppe.ts';
import { TRAIL_BUILDINGS } from './models-trails.ts';
import { WILD_BEDS } from './models-wild-garden.ts';
import { WATER_PLANTS } from './models-water-garden.ts';
import { AQUASCAPES } from './models-aquascapes.ts';
import * as THREE from 'three';
import { art, type BuildingModel } from './asset-registry.ts';
import type { PropId, BuildingId, BarrierId } from '../core/types.ts';
import type { Metal } from '../content/awards.ts';
import { BOUGHS } from '../core/canopy.ts';
import { PROPS } from '../content/props.ts';
import { PROP_IDS, RELIC_IDS } from '../content/ids.ts';
import { Kit, PAL } from './kit.ts';
import { seeded, pipe, type Season } from './models-util.ts';
import { UNDERSTORY } from './models-understory.ts';
import { TIDE } from './models-tide.ts';
import { RAINFOREST_PLANTS } from './models-rainforest.ts';
import { DECIDUOUS_PLANTS } from './models-deciduous.ts';
import { DESERT_PLANTS } from './models-desert.ts';
import { TAIGA_PLANTS } from './models-taiga.ts';
import { ALPINE } from './models-alpine.ts';
import { MARSH } from './models-marsh.ts';
import { ARBORETUM } from './models-arboretum.ts';
import { TREES, type Grow } from './models-trees.ts';
import { Plant } from './models-foliage.ts';
import { PLANTS } from './models-plants.ts';
import { REEF } from './models-reef.ts';
import { WATER } from './models-water.ts';
import { ROCKS } from './models-rocks.ts';
import { RELICS } from './models-relics.ts';
import { RESERVE } from './models-reserve.ts';
import { GARDENS } from './models-botanical.ts';
import { GARDEN } from './models-garden.ts';
import type { Build } from './models-parts.ts';
import { PROMENADE } from './models-promenade.ts';
import { ISLAND_VENUES } from './models-island-venues.ts';
import { OUTINGS } from './models-outings.ts';
import { MIDWAY } from './models-midway.ts';
import { FAIR } from './models-fair.ts';
import { VENUES, balloonShape } from './models-venues.ts';
import { dinner, type Dinner } from './models-food.ts';
import { WORKS, crateInto } from './models-works.ts';
import { HOUSES } from './models-houses.ts';
import { PARK } from './models-park.ts';
import { TOYS } from './models-toys.ts';
import { SIGNS } from './models-signs.ts';
import { TREETOPS } from './models-treetop.ts';
import { buildBarrier } from './models-barriers.ts';

// Preserve the random shapes of scenery in old parks. The legacy
// structures already had seeds after sun_ledge before the biome plants.
const afterLedge = PROP_IDS.indexOf('sun_ledge') + 1;
const seeds = new Map<PropId, number>();
PROP_IDS.forEach((id, i) => seeds.set(id, i));
RELIC_IDS.forEach((id, i) => seeds.set(id, afterLedge + i));
const GROW: Record<PropId, Grow> = { ...LANDMARK_MODELS, ...VALLEY_TREES, ...VALLEY_GARDENS, ...TREES, ...PLANTS, ...WATER, ...REEF, ...AQUASCAPES, ...WATER_PLANTS, ...ROCKS, ...RELICS, ...GARDEN, ...GARDENS, ...RESERVE, ...ARBORETUM, ...UNDERSTORY, ...MARSH, ...ALPINE, ...TIDE, ...TAIGA_PLANTS, ...RAINFOREST_PLANTS, ...DECIDUOUS_PLANTS, ...DESERT_PLANTS, ...SIERRA, ...TROPICS, ...WILD_BEDS, ...ANDES_PLANTS, ...CANOPY_TREES, ...SHORE_GARDENS };
/** Widest a crown may spread from the trunk: a little past its plot, so groves knit together. */
const reachOf = (id: PropId) => { const d = PROPS[id]; return d.kind === 'tree' ? (d.size === 2 ? 0.68 : id === 'date_palm' ? 0.66 : 0.52) : d.size === 2 ? 0.6 : 0.35; };

/** Standing on y=0, centred on x/z, true size in world units (1 = one tile). `season` lets trees turn. Cached by caller. */
export function propModel(id: PropId, variant: number, season: Season): THREE.BufferGeometry {
  const v = ((variant % 3) + 3) % 3, k = new Plant(), def = PROPS[id];
  GROW[id](k, v, season, seeded(seeds.get(id)! * 17 + v * 101 + 5));
  // Builders aim for the right size; this makes it exact, so sightlines and pictures agree with the numbers.
  return k.grown(def.height, reachOf(id), BOUGHS[id]);
}
const BUILD: Record<BuildingId, Build> = { ...ISLAND_VENUES, cedar_terrace:diningTerrace, cedar_hide:cedarHide, ...LAND_SHELTERS, ...MARINE_SHELTERS, ...ANDES_BUILDINGS, ...STEPPE_BUILDINGS, ...TRAIL_BUILDINGS, ...VENUES, ...PROMENADE, ...MIDWAY, ...OUTINGS, ...FAIR, ...PARK, ...WORKS, ...HOUSES, ...TOYS, ...CURRENT_MODELS, ...SIGNS, ...TREETOPS };
const made = (k: Kit) => (k.empty ? undefined : k.build());

/** Footprint centred on x/z at rot 0 (front faces +z), standing on y=0. `glow`: parts that light up (globes, windows). `spin`: a part that turns about its own y axis (carousel). */
export function buildingModel(id: BuildingId, metal?: Metal): BuildingModel {
  return metal ? proceduralBuilding(id, metal) : art.building(id,proceduralBuilding);
}
function proceduralBuilding(id: BuildingId, metal?: Metal): BuildingModel {
  const q = { b: new Kit(), g: new Kit(), t: new Kit(), s: new Kit(), keep: [] as [number, number][], metal };
  BUILD[id](q); const body = q.b.build(); if (q.keep.length) body.userData.marks = q.keep;
  return { body, glow: made(q.g), glass: made(q.t), spin: made(q.s) };
}
/** One edge long: runs along x from -.5 to .5 at z=0, standing on y=0. `gate` is the version with a service gate. `glass` is drawn transparent. */
export function barrierModel(id: BarrierId, gate: boolean, variant=0, wet=2): { body: THREE.BufferGeometry; glass?: THREE.BufferGeometry } {
  const w = buildBarrier(id, gate, variant, wet); return { body: w.k.build(), glass: made(w.t) };
}
/** Small geometry items lying about. The balloon is white, so a tint colours it. */
export function itemModel(id: 'crate' | 'balloon' | Dinner): THREE.BufferGeometry {
  const k = new Kit();
  if (id === 'crate') crateInto(k, 0, 0, 0, 0.3);
  else if (id === 'balloon') { k.add(balloonShape(0.085), PAL.chalk, { p: [0, 0.29, 0] }); k.add(pipe([[0, 0.19, 0], [0.012, 0.13, 0.004], [-0.008, 0.06, 0], [0.004, 0, 0]], [0.004, 0.0035, 0.0035, 0.003], 3), '#CFC6D4'); }
  else dinner(k, id);
  return k.build();
}
