// What is wrong in the zoo right now, one line per place and cause, worst first. It only reads, so it can be asked about once a second.
// Dirt and tight space are routine: those stay with Care rounds.
import type { Animal, Exhibit, Ref, Sim, SpeciesId, Staff } from '../core/types.ts';
import { BUILDINGS, SPECIES } from '../content/index.ts';
import { edgeMid, edgeTiles, idx } from '../core/grid.ts';
import { waysOut, type Means, type WayOut } from './animal-escape.ts';
import { spoken } from './animal-names.ts';
import { careNeeds, residentsByExhibit } from './care-plan.ts';
import { FILTER_REACH, hasFilter } from './exhibits.ts';
import { doorTile, entranceTile, FAR, pathRevision, serviceField } from './paths.ts';
import { type Fallen, gaps, priceOf } from './ruins.ts';
import { failingFences, feebleFences, helpSays, serves, type Need, type Task } from './staff-jobs.ts';

export type Cause = 'loose' | 'down' | 'sick' | 'hungry' | 'water' | 'weak' | 'cut';
export interface Problem {
  key: string; cause: Cause;
  /** It cannot wait, and nobody has set out for it. An escape or a hole in an exhibit always counts. */
  urgent: boolean;
  /** What to select, if there is something, and the tile to look at. */
  ref: Ref | null; tile: number;
  text: string;
  /** How many animals or sections it is about. */
  many: number;
  /** What the picture beside it shows. */
  species?: SpeciesId;
  /** Whom or what somebody has to come for: an animal, an exhibit, or a stretch of fence. */
  job: { need: Need | 'reachFood' | 'mend' | 'replace' | 'taller' | 'unclimbable' | 'path'; id: number; name?: string };
}
/** Condition at which a tank's glass is worth a warning. Nothing breaks out of a tank, so the crew's own, earlier, limit is routine. */
const TANK_GIVES = 4;
/** Which way out to name when one animal has several: over the top is the one a mended fence does nothing about. */
const HOW: Record<Means, number> = { jump: 0, climb: 1, force: 2 };
const RANK: Record<Cause, number> = { loose: 900, down: 800, sick: 600, hungry: 500, water: 400, weak: 300, cut: 200 };

export function problems(s: Sim): Problem[] {
  const st = s.state, w = st.world, out: (Problem & { rank: number })[] = [];
  if (st.planning) return out;                         // time stands still, and half of it is not built yet
  const taken = new Set(st.staff.map(p => `${p.task.type}:${p.task.id}`)), onIt = (type: Task, id: number) => taken.has(`${type}:${id}`);
  const under = (a: Animal) => idx(w, Math.min(w.w - 1, Math.max(0, Math.floor(a.x))), Math.min(w.h - 1, Math.max(0, Math.floor(a.y))));
  const add = (p: Omit<Problem, 'many'> & { many?: number }, more = 0) => { out.push({ many: 1, ...p, rank: RANK[p.cause] + (p.urgent ? 1000 : 0) + Math.max(0, Math.min(99, more)) }); };

  // Animals of a kind that left the same exhibit are one escape.
  const loose = new Map<string, Animal[]>();
  for (const a of st.animals) if (a.escaped) { const k = `${a.home ?? 0}:${a.species}`, l = loose.get(k); if (l) l.push(a); else loose.set(k, [a]); }
  for (const [k, l] of loose) {
    const a = l[0], [one, many] = spoken(a.species);
    add({ key: 'loose:' + k, cause: 'loose', urgent: true, ref: { type: 'animal', id: a.id }, tile: under(a), species: a.species, many: l.length,
      text: l.length > 1 ? `${l.length} ${many} are loose` : `${a.name} the ${one} is loose`, job: { need: 'capture', id: a.id, name: l.length > 1 ? a.name : undefined } }, 25 * SPECIES[a.species].danger);
  }

  const herds = residentsByExhibit(st.animals);
  for (const e of st.exhibits) {
    const herd = herds.get(e.id) ?? [], { sick, low, empty, hungry, foul } = careNeeds(s, e, herd), at = e.tiles[e.tiles.length >> 1] ?? 0, ref: Ref = { type: 'exhibit', id: e.id };
    if (sick.length) add({ key: 'sick:' + e.id, cause: 'sick', urgent: sick.some(a => !onIt('heal', a.id)), ref: { type: 'animal', id: sick[0].id }, tile: under(sick[0]), species: sick[0].species, many: sick.length,
      text: sick.length > 1 ? `${sick.length} animals are sick in ${e.name}` : `${sick[0].name} is sick in ${e.name}`, job: { need: 'heal', id: sick[0].id, name: sick.length > 1 ? sick[0].name : undefined } }, 99 - sick[0].health);
    if (low && hungry && empty) add({ key: 'hungry:' + e.id, cause: 'hungry', urgent: !onIt('feed', e.id), ref, tile: at, species: low.species,
      text: herd.length > 1 ? `The animals in ${e.name} are hungry and have no food` : `${low.name} is hungry and has no food in ${e.name}`, job: { need: 'feed', id: e.id } }, 99 - low.hunger);
    // Below ten, missing a meal already costs health. A stocked tray can
    // still be out of reach. Focus the affected animal instead of calling
    // another keeper to top it up.
    if (low && !empty && low.hunger < 10) add({ key: 'hungry:' + e.id, cause: 'hungry', urgent: true,
      ref: { type: 'animal', id: low.id }, tile: under(low), species: low.species,
      text: `${low.name} is very hungry despite food in ${e.name}`, job: { need: 'reachFood', id: e.id } }, 99 - low.hunger);
    if (foul && herd.length) add({ key: 'water:' + e.id, cause: 'water', urgent: !onIt('filter', e.id), ref, tile: at, species: herd[0].species,
      text: `The water in ${e.name} is dirty`, job: { need: 'filter', id: e.id } }, 99 - e.waterQuality);
  }

  // A fence that fell has opened its exhibit, which is only remembered now.
  const down = new Map<number, { name: string; list: Fallen[] }>();
  for (const f of gaps(s)) {
    const sides = edgeTiles(w, f.edge).filter(t => t >= 0), was = st.ruins?.find(r => !s.d.byId.exhibit(r.exhibit.id) && sides.some(t => r.exhibit.tiles.includes(t)))?.exhibit ?? s.d.byId.exhibit(sides.map(t => s.d.exhibitAt[t]).find(Boolean) ?? 0);
    const d = down.get(was?.id ?? 0); if (d) d.list.push(f); else down.set(was?.id ?? 0, { name: was?.name ?? '', list: [f] });
  }
  for (const [id, { name, list }] of down) add({ key: 'down:' + id, cause: 'down', urgent: !!id, ref: s.d.byId.exhibit(id) ? { type: 'exhibit', id } : null, tile: beside(s, list[0].edge), many: list.length,
    text: `${list.length > 1 ? `${list.length} sections of fence have` : 'A section of fence has'} fallen${name && ` at ${name}`}`, job: { need: 'mend', id: list[0].edge } });

  // Glass holds water whatever swims behind it: only a panel that is all but gone is worth a line there.
  const tank = (id: number) => !!s.d.byId.exhibit(id)?.tank;
  const weak = new Map<number, { edge: number; tile: number; n: number }>();
  for (const p of failingFences(s)) {
    const id = [p.ea, p.eb].find(x => herds.has(x) && x); if (!id) continue;      // nobody lives behind it: that is routine
    if (tank(id) && w.barrierCond[p.edge] > TANK_GIVES) continue;
    const o = weak.get(id); if (!o) weak.set(id, { edge: p.edge, tile: p.tile, n: 1 }); else { o.n++; if (w.barrierCond[p.edge] < w.barrierCond[o.edge]) { o.edge = p.edge; o.tile = p.tile; } }
  }
  // A fence that cannot keep whoever lives there, and could not when it was new: too weak, too low, or a ladder. Mending is no help,
  // so one line for the exhibit names the most dangerous animal that has a way out, and says what kind of fence would hold it.
  const feeble = new Set(feebleFences(s));
  for (const [id, herd] of herds) {
    const e = s.d.byId.exhibit(id); if (!e || e.tank) continue;
    let worst: { k: SpeciesId; out: WayOut } | undefined;
    for (const k of new Set(herd.map(a => a.species))) {
      const sp = SPECIES[k], ways = sp.jump || sp.climbs || feeble.has(id) ? waysOut(s, id, sp) : [];
      const out = ways.find(x => x.how === 'jump') ?? ways.find(x => x.how === 'climb') ?? ways.find(x => x.how === 'force' && x.barrier.strength < sp.force);
      if (out && (!worst || sp.danger > SPECIES[worst.k].danger || sp.danger === SPECIES[worst.k].danger && HOW[out.how] < HOW[worst.out.how])) worst = { k, out };
    }
    if (!worst) continue;
    const { k, out } = worst, many = spoken(k)[1], name = e.name;
    weak.delete(id); add({ key: 'weak:' + id, cause: 'weak', urgent: false, ref: { type: 'exhibit', id }, tile: out.tile, species: k,
      text: out.how === 'jump' ? `The fence at ${name} is too low for the ${many}` : out.how === 'climb' ? `The ${many} can climb the fence at ${name}` : `The fence at ${name} is too weak for the ${many}`,
      job: { need: out.how === 'jump' ? 'taller' : out.how === 'climb' ? 'unclimbable' : 'replace', id: out.edge } }, 99);
  }
  for (const [id, o] of weak) add({ key: 'weak:' + id, cause: 'weak', urgent: false, ref: { type: 'exhibit', id }, tile: o.tile, text: `The ${tank(id) ? 'glass' : 'fence'} at ${s.d.byId.exhibit(id)!.name} could give way`, job: { need: 'mend', id: o.edge } }, o.n);

  for (const id of cutOff(s)) {
    const b = s.d.byId.building(id); if (!b?.open) continue;
    add({ key: 'cut:' + id, cause: 'cut', urgent: false, ref: { type: 'building', id }, tile: idx(w, b.x, b.y), text: `No guest can reach the ${BUILDINGS[b.def].name.toLowerCase()}`, job: { need: 'path', id } });
  }
  return out.sort((a, b) => b.rank - a.rank || (a.key < b.key ? -1 : 1)).map(({ rank: _, ...p }) => p);
}
const beside = (s: Sim, edge: number) => { const [a, b] = edgeTiles(s.state.world, edge); return a >= 0 ? a : b; };

/** Facilities with no way to them from the gate. Looked at again only when a path or a building has changed. */
const reach = new WeakMap<Sim, { key: string; ids: number[] }>();
function cutOff(s: Sim): number[] {
  const key = `${pathRevision(s)} ${s.d.versions.buildings} ${s.state.buildings.length}`, had = reach.get(s);
  if (had?.key === key) return had.ids;
  const gate = serviceField(s, [entranceTile(s)]), ids: number[] = [];
  for (const b of s.state.buildings) {
    const d = BUILDINGS[b.def]; if (!d.serveTicks || d.role === 'bin' || d.role === 'view' || d.role === 'entrance') continue;
    const door = doorTile(s, b); if (door < 0 || gate[door] === FAR) ids.push(b.id);
  }
  reach.set(s, { key, ids }); return ids;
}

/** Who is coming, or what the player has to do about it. This can look through the work of every free person, so ask it only for a line that is on the screen. */
export function problemHelp(s: Sim, p: Problem): string {
  const { need, id, name } = p.job, on = (say: string) => (name && say ? `${name}: ${say}` : say);
  if (need === 'reachFood') return s.d.byId.exhibit(id)?.tank
    ? 'Check for room to turn. Move the feeding spot into open water if needed.'
    : 'Check the route to the feeding spot. Clear obstacles or move the food closer.';
  if (need === 'path') return 'Connect its door to a path from the gate, or close it.';
  if (need === 'replace') return 'Build a stronger fence.';
  if (need === 'taller') return 'Build a taller fence.';
  if (need === 'unclimbable') return 'Build a fence that cannot be climbed.';
  if (need === 'mend') return mending(s, id, p);
  if (need === 'filter') { const e = s.d.byId.exhibit(id); if (e && !hasFilter(s, e)) return `Build a water filter within ${FILTER_REACH} tiles.`; }
  return on(helpSays(s, need, id));
}
function mending(s: Sim, edge: number, p: Problem): string {
  const st = s.state, crew = st.staff.filter(q => q.role === 'groundskeeper'), sides = edgeTiles(st.world, edge).map(t => (t < 0 ? 0 : s.d.exhibitAt[t]));
  if (!crew.length) return 'Hire a maintenance worker.';
  const near = (e: number) => { const a = edgeMid(st.world, e), b = edgeMid(st.world, edge); return Math.abs(a.x - b.x) + Math.abs(a.y - b.y) < 3; };
  const on = crew.find(q => q.task.type === 'repair' && near(q.task.id));
  if (on) return on.state === 'work' ? `${on.name} is fixing it now.` : `${on.name} is on the way.`;
  const f = p.cause === 'down' ? st.fallen?.find(q => q.edge === edge) : undefined;
  if (f && !st.freeBuild && st.money < priceOf(f)) return 'There is not enough money to put it back.';
  const mine: Staff[] = f ? crew : crew.filter(q => !q.assigned.length || sides.some(e => e && serves(q, e)));
  if (!mine.length) return `No maintenance worker looks after ${place(s, sides)}. Assign one to it.`;
  if (mine.every(q => q.duty && q.duty.skipTo > st.tick && q.duty.skip.includes('repair:' + edge))) return `${mine[0].name} cannot find a way there.`;
  return 'Waiting for a maintenance worker.';
}
const place = (s: Sim, ids: number[]) => ids.map(id => s.d.byId.exhibit(id)).find((e): e is Exhibit => !!e)?.name ?? 'this fence';
