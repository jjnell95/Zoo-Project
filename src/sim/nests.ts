// Nests. Part of the way through a pregnancy an egg layer on land makes a nest and lays, and the young hatch there. Whether there are young, how many
// and when is settled where it always was (animals.ts), and so is their health: a nest is a place and nothing more. Should it go, under water or a toy
// or with a move to another home, the eggs hatch beside the parent all the same, unless there is time for a new nest. Nothing here touches the random stream.
import type { Animal, BuildingId, Sim, SpeciesDef } from '../core/types.ts';
import { TICKS_PER_DAY, TICKS_PER_MONTH } from '../core/types.ts';
import { BUILDINGS, SPECIES, TERRAIN_IDS, soilType } from '../content/index.ts';
import type { TerrainId } from '../content/ids.ts';
import { bodyOf } from '../core/bodies.ts';
import { flat, footprint } from '../core/grid.ts';
import { nestingOf, type Nest, type NestKind } from '../core/nests.ts';
import { hash2 } from '../core/rng.ts';
import { shelterFor } from '../core/shelter.ts';
import { maskFor, region, roomAt, standable, tileAt, walkTo, wetAt, type Region } from './animal-nav.ts';

declare module '../core/types.ts' { interface Animal { nest?: Nest } }

export const LAID = 0.4;                // the share of a pregnancy that has passed when the eggs are laid
const TURN = 500;                       // ticks before the other of a pair takes over. The mother has the first turn
const QUIET = 6;                        // tiles from where people stand. Farther than that is no quieter
const LOOKS = 1200;                     // places weighed up at most. In a larger exhibit it looks at every second one, or third
/** The ground each kind of nest is best made in. Anywhere dry will do. */
const SOFT: Record<NestKind, ReadonlySet<TerrainId>> = {
  sand: new Set(['sand', 'redearth', 'savanna', 'mud']), sticks: new Set(['jungle', 'woodland', 'taiga', 'lawn', 'prairie']), stones: new Set(['scree', 'sand', 'redearth']),
};
const middle = (s: Sim, t: number) => { const w = s.state.world.w; return { x: (t % w) + 0.5, y: ((t / w) | 0) + 0.5 }; };

/* ------------------------------------------------------------------ where */
/** A shelter with a bed for the eggs of this species. */
export function nestBox(sp: SpeciesDef, id: BuildingId): boolean {
  const n = nestingOf(sp.id), def = BUILDINGS[id], high = id === 'nest_platform' || id === 'canopy_nest';
  return !!n && shelterFor(sp, def) && (n.place === 'burrow' ? def.shelter === 'den' : n.place === 'hollow' ? high || id === 'hollow_cedar' : id === 'reed_rookery' || n.place === 'tree' && high);
}
/** Lays in a hole, and never out in the open. */
const inside = (sp: SpeciesDef) => { const place = nestingOf(sp.id)?.place; return place === 'hollow' || place === 'burrow'; };
/** Is there a place for eggs on this tile? */
function clear(s: Sim, exhibit: number, sp: SpeciesDef, t: number): boolean {
  if (s.d.exhibitAt[t] !== exhibit || wetAt(s, t) || s.state.world.path[t]) return false;
  const b = s.d.buildingAt[t]; if (b) return nestBox(sp, s.d.byId.building(b)!.def);
  if (inside(sp)) return false;                    // the hole they lay in has gone
  const c = middle(s, t);
  return s.d.byId.exhibit(exhibit)!.foodAt !== t && standable(s, t, maskFor(sp, false)) && !s.d.propsAt.get(t)?.some(p => Math.abs(p.x - c.x) < 0.35 && Math.abs(p.y - c.y) < 0.35);
}
/** Is this animal's nest still there, in the exhibit it lives in, and of a kind that makes one? Between two ticks a nest may have been built over, so anybody who draws or names one asks here. */
export const nestHolds = (s: Sim, a: Animal): boolean => !!a.nest && !!nestingOf(a.species) && a.pregnant > 0 && a.exhibit > 0 && !s.d.byId.exhibit(a.exhibit)?.tank && clear(s, a.exhibit, SPECIES[a.species], a.nest.tile);

/** Where people can stand and look in: the paths along the outside of the fence, or one step off it. */
function rails(s: Sim, r: Region): { x: number; y: number }[] {
  const w = s.state.world, out = new Set<number>();
  for (const f of r.fence) for (let k = 1; k < 3; k++) {
    const x = f.tile % w.w + f.dx * k, y = ((f.tile / w.w) | 0) + f.dy * k;
    if (x >= 0 && y >= 0 && x < w.w && y < w.h && w.path[y * w.w + x]) { out.add(y * w.w + x); break; }
  }
  return [...out].map(t => middle(s, t));
}
/** Would the wall of a building stand before a nest here, seen from the southwest as the zoo is when it opens? */
const hidden = (s: Sim, t: number) => { const w = s.state.world.w; return (t % w ? [t - 1, t + w, t + w - 1] : [t + w]).some(q => { const b = s.d.byId.building(s.d.buildingAt[q]); return !!b && BUILDINGS[b.def].height > 0.6; }); };
/** The place it likes best: a nest the player put there, else soft ground among cover, away from people and from other nests. -1 for nowhere. */
function choose(s: Sim, a: Animal, sp: SpeciesDef, r: Region): number {
  const w = s.state.world, n = nestingOf(sp.id)!, others = s.d.animalsIn(a.exhibit).flatMap(b => (b !== a && b.nest ? [b.nest.tile] : [])), here = tileAt(s, a.x, a.y), mask = maskFor(sp, false);
  const far = (t: number) => { const c = middle(s, t); return Math.hypot(c.x - a.x, c.y - a.y); };
  const reached = (l: number[]) => l.find(t => walkTo(s, here, t, mask) < Infinity) ?? -1;
  const boxes = r.dens.filter(b => b.open && b.condition > 0 && nestBox(sp, b.def)).flatMap(b => {
    const [fw, fd] = footprint(BUILDINGS[b.def], b.rot), l: number[] = [];
    for (let y = b.y; y < b.y + fd; y++) for (let x = b.x; x < b.x + fw; x++) l.push(y * w.w + x);
    return l;
  }).filter(t => !others.includes(t) && clear(s, a.exhibit, sp, t));
  const box = reached(boxes.sort((p, q) => far(p) - far(q) || p - q));
  if (box >= 0 || inside(sp)) return box;
  const people = rails(s, r), food = middle(s, s.d.byId.exhibit(a.exhibit)!.foodAt), reach = Math.min(r.roomiest, bodyOf(sp.id, sp.size).half + 0.7);
  const worth = (t: number) => {
    const c = middle(s, t), x = t % w.w, y = (t / w.w) | 0;
    let quiet = QUIET * QUIET, cover = 0, kin = Infinity;
    for (const p of people) { const d = (p.x - c.x) ** 2 + (p.y - c.y) ** 2; if (d < quiet) quiet = d; }
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const q = t + j * w.w + i; if (x + i >= 0 && x + i < w.w && s.d.exhibitAt[q] === a.exhibit) cover = Math.max(cover, s.d.cover[q]); }
    for (const q of others) { const o = middle(s, q); kin = Math.min(kin, Math.hypot(o.x - c.x, o.y - c.y)); }
    return 1.6 * Math.sqrt(quiet) / QUIET + cover + (SOFT[n.kind].has(soilType(TERRAIN_IDS[w.terrain[t]])) ? 0.6 : 0) - (flat(w, x, y) ? 0 : 0.3) - Math.max(0, reach - roomAt(s, t)) - (kin < 1.9 ? 2 : 0)
      - (Math.hypot(food.x - c.x, food.y - c.y) < 2.2 ? 0.8 : 0) - (hidden(s, t) ? 0.7 : 0) - 0.05 * far(t) + 0.15 * hash2(t, a.id, s.state.seed);
  };
  const skip = Math.ceil(r.dry.length / LOOKS), best = r.dry.filter((t, i) => i % skip === 0 && !others.includes(t) && clear(s, a.exhibit, sp, t)).map(t => [t, worth(t)]).sort((p, q) => q[1] - p[1] || p[0] - q[0]);
  return reached(best.slice(0, 6).map(p => p[0]));
}

/* ------------------------------------------------------------------ when */
/** Once a day, for one that is expecting. A nest that went is made again, and a save from before there were nests gets one here too. */
export function layEggs(s: Sim, a: Animal): void {
  const sp = SPECIES[a.species], left = a.pregnant - s.state.tick;
  if (a.nest || left < TICKS_PER_DAY || left > (1 - LAID) * sp.gestation * TICKS_PER_MONTH || !nestingOf(a.species) || a.damOfYoung || a.escaped || a.sedated > s.state.tick) return;
  const r = a.exhibit && !s.d.byId.exhibit(a.exhibit)?.tank ? region(s, a.exhibit) : null, tile = r ? choose(s, a, sp, r) : -1;
  if (tile < 0) return;
  a.nest = { tile, laid: s.state.tick };
  if ((a.act === 'idle' || a.act === 'sit' || a.act === 'groom') && sitter(s, a) === a && !a.groomWith && !a.familyWith && !a.displayWith) a.actUntil = s.state.tick;   // and over to them
}
/** Where the eggs hatch: the middle of the nest, if it is there and the parent can still get to it. */
export function hatchery(s: Sim, a: Animal): { x: number; y: number } | undefined {
  return nestHolds(s, a) && walkTo(s, tileAt(s, a.x, a.y), a.nest!.tile, maskFor(SPECIES[a.species], false)) < Infinity ? middle(s, a.nest!.tile) : undefined;
}

/* ------------------------------------------------------------------ who stays by it */
/** The one whose turn it is on the eggs this mother laid. */
export function sitter(s: Sim, mother: Animal): Animal | undefined {
  if (!mother.nest) return undefined;
  const keeper = nestingOf(mother.species)?.keeper;
  if (!keeper || keeper === 'nobody') return undefined;
  if (keeper === 'mother') return mother;
  const dad = s.d.byId.animal(mother.sireOfYoung), near = dad && dad.exhibit === mother.exhibit && !dad.escaped ? dad : undefined;
  return keeper === 'father' ? near : near && Math.floor((s.state.tick - mother.nest.laid) / TURN) % 2 ? near : mother;
}
/** The mother of the eggs this animal has a part in: its own, or those of its mate where the father sits too. */
export function motherOf(s: Sim, a: Animal): Animal | undefined {
  if (a.pregnant > 0) return a;
  const keeper = a.sex === 'm' ? nestingOf(a.species)?.keeper : undefined;
  return keeper === 'father' || keeper === 'pair' ? s.d.animalsIn(a.exhibit).find(b => b.sireOfYoung === a.id && nestHolds(s, b)) : undefined;
}
/** The nest this animal is looking after now. */
export function nestFor(s: Sim, a: Animal): Nest | undefined {
  const keeper = nestingOf(a.species)?.keeper;
  if (!keeper || keeper === 'nobody') return undefined;
  if (a.nest) return nestHolds(s, a) && sitter(s, a) === a ? a.nest : undefined;
  if (a.sex !== 'm' || keeper === 'mother') return undefined;
  return s.d.animalsIn(a.exhibit).find(b => b.nest && b.sireOfYoung === a.id && nestHolds(s, b) && sitter(s, b) === a)?.nest;
}
