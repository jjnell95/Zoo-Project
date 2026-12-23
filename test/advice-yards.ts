// Yards to try the panel's advice on: built by rule on a level field, then changed exactly as the words on the panel say.
import type { BarrierId, BuildingId, Command, Exhibit, PropId, Rot, Sim, SpeciesId, TerrainId } from '../src/core/types.ts';
import { TICKS_PER_DAY } from '../src/core/types.ts';
import { BARRIERS, BARRIER_IDS, BUILDINGS, BUILDING_IDS, PROPS, PROP_IDS, SANDBOX, SCENARIOS, SPECIES, SPECIES_IDS, TERRAIN } from '../src/content/index.ts';
import { footprint, hEdge, vEdge } from '../src/core/grid.ts';
import { createSim, loadSim, saveSim } from '../src/sim/sim.ts';
import { CoachRun, type Scene } from '../src/ui/coach.ts';
import { notePairs, trailOf, verdict, type Verdict } from '../src/ui/pair.ts';
import { box, ok, rect } from './core-util.ts';

type Side = 'north' | 'east' | 'south' | 'west';
/** One yard. Its long side faces south, where the walk is unless `sides` names more (s, w, n, e). Plants are clumps to a tile: along the far fence, along the rail, and all over. */
export interface Plot { species: SpeciesId; n: number; w: number; h: number; fence: BarrierId; front?: BarrierId; sides?: string; gap?: number; span?: number; back?: number; rail?: number; all?: number; know?: readonly string[] }
export interface Yard { sim: Sim; id: number; plot: Plot; at: { x: number; y: number } }
export interface Reading { calm: number; seen: number }
/** What a zoo knows on its first day, and a few years on. */
export const FIRST_DAY: readonly string[] = [], LATER: readonly string[] = ['forest_floor', 'grasslands', 'cold_country', 'big_cats', 'shelter_design', 'saltwater', 'natural_barriers', 'blinds'];
export const mean = (a: readonly number[]) => a.reduce((n, v) => n + v, 0) / Math.max(1, a.length);
const names = <T extends string>(ids: readonly T[], of: (id: T) => string[]) => (text: string): T => { const id = ids.find(k => of(k).some(n => n.toLowerCase() === text.toLowerCase())); if (!id) throw new Error(`No such thing as "${text}"`); return id; };
const barrierNamed = names(BARRIER_IDS, id => [BARRIERS[id].name]), propNamed = names(PROP_IDS, id => [PROPS[id].name, PROPS[id].name + 's']), speciesNamed = names(SPECIES_IDS, id => [SPECIES[id].name, SPECIES[id].plural]), buildingNamed = names(BUILDING_IDS, id => [BUILDINGS[id].name]);
const NUMBER = ['none', 'one', 'two', 'three', 'four', 'five', 'six'], count = (s: string) => s === 'another' ? 1 : NUMBER.includes(s) ? NUMBER.indexOf(s) : Number(s);

const wetAt = (s: Sim, t: number) => !!Object.values(TERRAIN)[s.state.world.terrain[t]].water;
/** Four to a tile at most, wherever they will grow. */
function sow(y: Yard, tiles: readonly number[], each: number, def?: PropId) {
  const s = y.sim, W = s.state.world.w, k = SPECIES[y.plot.species], plant = def ?? PROP_IDS.filter(id => { const d = PROPS[id]; return s.unlocked(d) && d.size === 1 && d.cover >= 0.35 && d.kind !== 'rock' && d.biomes.includes(k.biome) && (d.needs ?? 'land') === (k.water === 'aquatic' ? 'tank' : 'land'); }).sort((a, b) => PROPS[a].cost - PROPS[b].cost)[0];
  const items = tiles.flatMap(t => Array.from({ length: PROPS[plant].size === 1 ? each : 1 }, (_, i) => ({ def: plant, x: t % W + (i & 1 ? 0.75 : 0.25), y: Math.floor(t / W) + (i & 2 ? 0.75 : 0.25) }))).filter(it => s.preview({ type: 'prop', items: [it] }).ok); if (items.length) ok(s, { type: 'prop', items });
}
const row = (y: Yard, side: Side) => { const { x, y: v } = y.at, { w, h } = y.plot; return side === 'north' ? box(y.sim, x, v, w, 1) : side === 'south' ? box(y.sim, x, v + h - 1, w, 1) : box(y.sim, side === 'west' ? x : x + w - 1, v, 1, h); };
const edges = (y: Yard, side: Side) => { const { x, y: v } = y.at, { w, h } = y.plot, m = y.sim.state.world; return side === 'north' || side === 'south' ? Array.from({ length: w }, (_, i) => hEdge(m, x + i, side === 'north' ? v : v + h)) : Array.from({ length: h }, (_, j) => vEdge(m, side === 'west' ? x : x + w, v + j)); };

export function build(plot: Plot, seed = 1): Yard {
  const s = createSim({ scenario: { ...SANDBOX, setup: undefined, research: [...plot.know ?? LATER] }, zooName: 'Yard', money: 1e6, seed: 100 + seed * 37 }), m = s.state.world, { x: ex, y: ey } = s.state.entrance, { w, h } = plot, g = plot.gap ?? 0, sides = plot.sides ?? 's', k = SPECIES[plot.species], tank = plot.fence === 'tank_glass';
  const x = ex - 5 - w - g, y = ey - 7 - g - h, field = box(s, x - 5, y - 5, ex + 5 - (x - 5), ey - y + 4), tiles = box(s, x, y, w, h), lay = (t: number[]) => ok(s, { type: 'path', tiles: t.filter(q => !m.path[q]), path: 'gravel' }), it: Yard = { sim: s, id: 0, plot, at: { x, y } };
  s.apply({ type: 'bulldoze', tiles: field, what: 'props' }); s.apply({ type: 'sculpt', tiles: field, op: 'level', level: 1 });
  ok(s, { type: 'barrier', edges: rect(s, x, y, w, h), barrier: plot.fence }); it.id = s.d.exhibitAt[tiles[0]]; if (plot.front) ok(s, { type: 'barrier', edges: edges(it, 'south'), barrier: plot.front });
  // The avenue from the gate passes four tiles to the east. The walk leaves it for the south side of the yard, and goes on round as far as it is asked to.
  const n = y - 1 - g, b = y + h + g, l = x - 1 - g, r = x + w + g, from = sides.length > 1 ? l : x + w - Math.min(w, plot.span ?? w);
  lay(box(s, ex, b, 1, ey - b)); lay(box(s, from, b, ex - from, 1)); if (sides.includes('w')) lay(box(s, l, n, 1, b - n)); if (sides.includes('n')) lay(box(s, l, n, r - l + 1, 1)); if (sides.includes('e')) lay(box(s, r, n, 1, b - n));
  const middle = (t: number) => Math.hypot(t % m.w + 0.5 - x - w / 2, Math.floor(t / m.w) + 0.5 - y - h / 2), mix = (Object.entries(k.terrain) as [TerrainId, number][]).sort((a, c) => (TERRAIN[c[0]].water ? 1 : 0) - (TERRAIN[a[0]].water ? 1 : 0) || a[1] - c[1]);
  let pool = [...tiles].sort((a, c) => middle(a) - middle(c) || a - c); for (const [i, [terrain, share]] of mix.entries()) { const take = i === mix.length - 1 ? pool : pool.slice(0, Math.round(share * tiles.length)); pool = pool.slice(take.length); if (take.length) s.apply({ type: 'terrain', tiles: take, terrain }); }
  if (tank) { if (k.salinity) s.apply({ type: 'setSalinity', exhibit: it.id, salinity: k.salinity }); ok(s, { type: 'building', def: 'filtration_plant', x: ex + 2, y: ey - 6, rot: 1 }); }
  if (plot.back) sow(it, row(it, 'north'), plot.back); if (plot.rail) sow(it, row(it, 'south'), plot.rail); if (plot.all) sow(it, tiles, plot.all);
  for (let i = 0; i < plot.n; i++) ok(s, { type: 'buyAnimal', species: plot.species, sex: i % 4 ? 'f' : 'm', x: x + 1.5 + (i % Math.max(1, w - 2)), y: y + h / 2 + (i % 2) * 0.5 });
  ok(s, { type: 'hire', role: tank ? 'aquarist' : 'keeper', x: ex + 0.5, y: ey - 3 }); ok(s, { type: 'hire', role: 'groundskeeper', x: ex + 0.5, y: ey - 4 }); return it;
}
/** The same yard from the same moment, to be run on another way. */
export const twin = (y: Yard): Yard => ({ ...y, plot: { ...y.plot }, sim: loadSim(saveSim(y.sim)) });
export const exhibit = (y: Yard): Exhibit => { const e = y.sim.d.byId.exhibit(y.id); if (!e) throw new Error('The yard is gone'); return e; };
/** Run on for so many days, with the panel open, and average the readings after the first `settle` of them. */
export function run(y: Yard, days: number, settle = 0, each?: (day: number) => void): Reading {
  const calm: number[] = [], seen: number[] = [];
  for (let d = 1; d <= days; d++) { for (let t = 0; t < TICKS_PER_DAY; t++) y.sim.step(); notePairs(y.sim); if (d > settle) { calm.push(mean(y.sim.d.animalsIn(y.id).filter(a => !a.escaped).map(a => a.composure))); seen.push(exhibit(y).look ?? 0); } each?.(d); }
  return { calm: mean(calm), seen: mean(seen) };
}
export const advice = (y: Yard): Verdict => verdict(y.sim, exhibit(y), trailOf(y.sim, y.id))!;

/* ------------------------------------------------------------------ doing as the panel says */
const gapOf = (y: Yard, side: Side): number => { const { x, y: v } = y.at, { w, h } = y.plot, m = y.sim.state.world; for (let g = 0; g < 4; g++) { const [px, py] = side === 'south' ? [x + w - 1, v + h + g] : side === 'north' ? [x + 1, v - 1 - g] : side === 'west' ? [x - 1 - g, v + 1] : [x + w + g, v + 1]; if (m.path[py * m.w + px]) return g; } return -1; };
const strip = (y: Yard, side: Side): number[] => { const g = gapOf(y, side), { x, y: v } = y.at, { w, h } = y.plot, s = y.sim, l = x - 1 - g, n = v - 1 - g; return (side === 'north' ? box(s, l, n, w + 2 + 2 * g, 1) : side === 'west' ? box(s, l, n, 1, h + 1 + 2 * g) : side === 'east' ? box(s, x + w + g, n, 1, h + 1 + 2 * g) : box(s, l, v + h + g, s.state.entrance.x - l, 1)).filter(t => s.state.world.path[t]); };
function setBack(y: Yard, side: Side) { if (side !== 'south') throw new Error(`Nobody built a walk to the ${side}`); const t = strip(y, side); ok(y.sim, { type: 'bulldoze', tiles: t, what: 'paths' }); ok(y.sim, { type: 'path', tiles: t.map(q => q + y.sim.state.world.w).filter(q => !y.sim.state.world.path[q]), path: 'gravel' }); }
const bare = (y: Yard, tiles: number[]) => void y.sim.apply({ type: 'bulldoze', tiles, what: 'props' });
function put(y: Yard, def: BuildingId, spots: readonly { x: number; y: number; rot: Rot }[]) { for (const p of spots) if (y.sim.apply({ type: 'building', def, ...p }).ok) return; throw new Error(`No room for ${BUILDINGS[def].name}`); }
const sides = (s: string) => s.split(/, | and /) as Side[];
type Do = (y: Yard, m: RegExpExecArray) => void;
/** Every piece of advice the panel gives about calm and seen, and how a player who reads it would go about it. Words that are not here fail the test. */
const MOVES: [RegExp, Do][] = [
  [/^Take up the (\w+) walk and lay it again one tile farther out\.$/, (y, m) => setBack(y, m[1] as Side)],
  [/^Lay the (\w+) walk one tile farther out and thin the planting along it\./, (y, m) => { bare(y, box(y.sim, y.at.x, y.at.y + y.plot.h - 2, y.plot.w, 2)); setBack(y, m[1] as Side); }],
  [/^Take up the (.+?) walks?(?: and leave people the (\w+) one|, and lay the (\w+) one again one tile farther out)\.$/, (y, m) => { const keep = new Set(strip(y, (m[2] ?? m[3]) as Side)); for (const side of sides(m[1])) ok(y.sim, { type: 'bulldoze', tiles: strip(y, side).filter(t => !keep.has(t)), what: 'paths' }); if (m[3]) setBack(y, m[3] as Side); }],
  [/^Keep people to the \w+ side\. Close off the (.+?) sides? with (.+)\.$/, (y, m) => { for (const side of sides(m[1])) ok(y.sim, { type: 'barrier', edges: edges(y, side), barrier: barrierNamed(m[2]) }); }],
  [/^Plant (.+) thick along the (\w+) fence, where nobody stands\.$/, (y, m) => sow(y, row(y, m[2] as Side), 4, propNamed(m[1]))],
  [/^Plant (.+) thick in one corner\.$/, (y, m) => sow(y, [...box(y.sim, y.at.x, y.at.y, 2, 2)], 4, propNamed(m[1]))],
  [/^Thin it on the side people stand, and leave it thick at the far side\.$/, y => bare(y, box(y.sim, y.at.x, y.at.y + Math.ceil(y.plot.h / 2), y.plot.w, Math.floor(y.plot.h / 2)))],
  [/^Put (.+?) along the walk(?:( and keep the rest as it is)|(: .+)|(, and lay the walk one tile farther out))\.$/, (y, m) => { ok(y.sim, { type: 'barrier', edges: edges(y, 'south'), barrier: barrierNamed(m[1]) }); if (m[4]) setBack(y, 'south'); }],
  [/^Stand a viewing blind by the walk\./, y => { const g = gapOf(y, 'south'), b = y.at.y + y.plot.h + g, mid = Array.from({ length: y.plot.w - 1 }, (_, i) => y.at.x + (i * 3 + (y.plot.w >> 1)) % (y.plot.w - 1)); put(y, 'viewing_blind', mid.flatMap(x => [...(g ? [{ x, y: b - 1, rot: 0 as Rot }] : []), { x, y: b + 1, rot: 2 as Rot }])); }],
  [/^(?:Bring in (\w+)(?: more)?|(\d+) more) (.+?)(?:\. There is room|(?: would draw))/, (y, m) => { const species = speciesNamed(m[3]); for (let i = 0; i < count(m[1] ?? m[2]); i++) ok(y.sim, { type: 'buyAnimal', species, sex: 'f', x: y.at.x + 1.5 + i % (y.plot.w - 2), y: y.at.y + 1.5 }); }],
  [/^Lay a path along one side of the yard, a tile out from the fence\.$/, y => { const { x, y: ey } = y.sim.state.entrance, b = y.at.y + y.plot.h + 1; ok(y.sim, { type: 'path', tiles: [...box(y.sim, x, b, 1, ey - b), ...box(y.sim, y.at.x, b, x - y.at.x, 1)].filter(t => !y.sim.state.world.path[t]), path: 'gravel' }); }],
  // The first complaint of a yard that is calm and well seen. Only what stands in the way of the view matters here.
  [/^(?:Add|Build|Put up) an? ([\w ]+?)(?: with room .*)?\. .*Put it in a corner away from the \w+ walk/, (y, m) => { const def = buildingNamed(m[1].split(/ or an? /)[0]), [fw, fd] = footprint(BUILDINGS[def], 0); put(y, def, box(y.sim, y.at.x, y.at.y, y.plot.w - fw + 1, y.plot.h - fd + 1).map(t => ({ x: t % y.sim.state.world.w, y: Math.floor(t / y.sim.state.world.w), rot: 0 as Rot }))); }],
];
/** Do what the tip says. False when it asks for nothing, or for something that has no bearing on calm or seen. */
export function follow(y: Yard, v: Verdict): boolean {
  for (const [r, act] of MOVES) { const m = r.exec(v.tip); if (m) { act(y, m); return true; } }
  if (v.short && !/^Give it two or three weeks/.test(v.tip)) throw new Error(`Nobody knows how to do this: ${v.tip}`); return false;
}

/* ------------------------------------------------------------------ the tour's own yard */
/** The first posting, played as the tour says up to the point where the zebras have had their fright: split rail eight by six, savanna, grass at the back, a pair of zebras, and gravel right along the fence. */
export function toured(seed: number): { y: Yard; run: CoachRun; scene: () => Scene; tick: () => void } {
  const s = createSim({ scenario: SCENARIOS[0], zooName: 'Tour', seed: seed * 37 + 5 }), m = s.state.world, { x: ex, y: ey } = s.state.entrance, x = ex - 10, v = ey - 9, tiles = box(s, x, v, 8, 6);
  s.apply({ type: 'bulldoze', tiles: box(s, ex - 13, ey - 16, 13, 16), what: 'props' }); ok(s, { type: 'barrier', edges: rect(s, x, v, 8, 6), barrier: 'split_rail' }); ok(s, { type: 'terrain', tiles, terrain: 'savanna' });
  ok(s, { type: 'prop', items: Array.from({ length: 6 }, (_, i) => ({ def: 'elephant_grass' as const, x: x + 0.25 + i, y: v + 0.25 })) }); for (const sex of ['m', 'f'] as const) ok(s, { type: 'buyAnimal', species: 'zebra', sex, x: x + (sex === 'm' ? 3.5 : 4.5), y: v + 3.5 });
  ok(s, { type: 'path', tiles: box(s, x, v + 6, ex - x, 1).filter(t => !m.path[t]), path: 'gravel' }); ok(s, { type: 'hire', role: 'keeper', x: ex + 0.5, y: ey - 2 });
  const y: Yard = { sim: s, id: s.d.exhibitAt[tiles[0]], plot: { species: 'zebra', n: 2, w: 8, h: 6, fence: 'split_rail', back: 1 }, at: { x, y: v } }, run = new CoachRun(s), scene = (): Scene => ({ overlay: 'exposure', dock: null, selected: { type: 'animal', id: s.state.animals[0].id }, running: true, moved: 1 });
  const tick = () => { s.step(); run.check(scene()); if (s.state.tick % 5 === 0) notePairs(s); }; for (let t = 0; t < 1500 && run.step()?.id !== 'ease'; t++) tick(); return { y, run, scene, tick };
}
/** What the tour takes for an answer, and one thing it takes that is none. */
export const EASED: Record<'set back' | 'set back twice' | 'planted' | 'another fence', (y: Yard) => void> = {
  'set back': y => setBack(y, 'south'), 'set back twice': y => { setBack(y, 'south'); setBack(y, 'south'); }, planted: y => sow(y, row(y, 'south'), 1, 'elephant_grass'), 'another fence': y => { ok(y.sim, { type: 'barrier', edges: edges(y, 'north'), barrier: 'chain_link' }); },
};
