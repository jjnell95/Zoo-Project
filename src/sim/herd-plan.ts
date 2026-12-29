// Looking after many animals at once: which ones, where they could go together, and what it would come to.
// Everything is done with the same orders as for one animal, so the same rules hold.
import type { Animal, Exhibit, Sim, SpeciesId } from '../core/types.ts';
import { SPECIES } from '../content/index.ts';
import { holds } from './animal-escape.ts';
import { grown, yearsOld } from './animal-memory.ts';
import { spoken } from './animal-names.ts';
import { transferValue } from './animals.ts';
import { exhibitRoom, groupFit } from './suitability.ts';

const HUNGRY = 35, OLD = 0.85;
export const NEEDS = {
  all: { name: 'All animals', on: () => true },
  care: { name: 'Needs attention', on: (_, a) => a.escaped || !!a.sick || a.hunger < HUNGRY || a.happiness < 50 || a.health < 50 },
  sick: { name: 'Sick', on: (_, a) => !!a.sick },
  hungry: { name: 'Hungry', on: (_, a) => a.hunger < HUNGRY },
  unhappy: { name: 'Unhappy', on: (_, a) => a.happiness < 50 },
  habitat: { name: 'Poor habitat', on: (_, a) => a.suitability < 70 },
  loose: { name: 'Escaped', on: (_, a) => a.escaped },
  young: { name: 'Young', on: (s, a) => !grown(s, a) },
  old: { name: 'Past breeding age', on: (s, a) => yearsOld(s, a) >= SPECIES[a.species].lifespan * OLD },
  expecting: { name: 'Expecting', on: (_, a) => a.pregnant > 0 },
  paused: { name: 'Breeding paused', on: (_, a) => a.breedWith === 0 },
  named: { name: 'Named', on: (_, a) => !!a.named },
} satisfies Record<string, { name: string; on: (s: Sim, a: Animal) => boolean }>;
export type NeedId = keyof typeof NEEDS;

const kind = (a: Animal) => SPECIES[a.species].name;
export const SORTS = {
  happiness: { name: 'Least happy first', by: (a, b) => a.happiness - b.happiness },
  health: { name: 'Lowest health first', by: (a, b) => a.health - b.health },
  hunger: { name: 'Hungriest first', by: (a, b) => a.hunger - b.hunger },
  suitability: { name: 'Worst habitat first', by: (a, b) => a.suitability - b.suitability },
  oldest: { name: 'Oldest first', by: (a, b) => a.born - b.born },
  youngest: { name: 'Youngest first', by: (a, b) => b.born - a.born },
  species: { name: 'Species', by: (a, b) => kind(a).localeCompare(kind(b)) || a.name.localeCompare(b.name) },
  name: { name: 'Name', by: (a, b) => a.name.localeCompare(b.name) },
} satisfies Record<string, { name: string; by: (a: Animal, b: Animal) => number }>;
export type SortId = keyof typeof SORTS;

export interface Query { need: NeedId; sort: SortId; species: SpeciesId | ''; exhibit: number; text: string }   // exhibit 0: anywhere
export function findAnimals(s: Sim, q: Query): Animal[] {
  const text = q.text.trim().toLowerCase(), on = NEEDS[q.need].on;
  return s.state.animals.filter(a => (!q.species || a.species === q.species) && (!q.exhibit || a.exhibit === q.exhibit) && on(s, a) &&
    (!text || [a.name, kind(a), SPECIES[a.species].plural, s.d.byId.exhibit(a.exhibit)?.name].some(v => v?.toLowerCase().includes(text))))
    .sort((a, b) => SORTS[q.sort].by(a, b) || a.id - b.id);
}

const speciesIn = (l: readonly Animal[]) => [...new Set(l.map(a => a.species))];
const hunts = (a: SpeciesId, b: SpeciesId) => SPECIES[a].prey.includes(b);
const cap = (t: string) => t[0].toUpperCase() + t.slice(1);

/** Families and chosen pairs that would be split if these left the others behind. Going `to` where a mate lives brings a pair together. */
export function leftBehind(s: Sim, group: readonly Animal[], to = 0): string[] {
  const going = new Set(group.map(a => a.id)), out: string[] = [];
  for (const a of group) {
    const mate = a.breedWith ? s.d.byId.animal(a.breedWith) : undefined, dam = grown(s, a) ? undefined : s.d.byId.animal(a.dam);
    if (mate && !going.has(mate.id) && !(to && mate.exhibit === to)) out.push(`${a.name} and ${mate.name} are a pair.`);
    if (dam && !going.has(dam.id) && dam.exhibit === a.exhibit) out.push(`${a.name} is still with ${dam.name}, the mother.`);
    for (const b of s.state.animals) if (b.dam === a.id && b.exhibit === a.exhibit && !going.has(b.id) && !grown(s, b)) out.push(`${a.name} would leave a baby, ${b.name}.`);
  }
  return out;
}

/** One exhibit a group could move into. `danger`: somebody would be eaten or get out. `warnings`: it can be done, but not well. */
export interface Place { exhibit: Exhibit; score: number; need: number; danger: string[]; warnings: string[] }
/** Everywhere the whole group may live, the best first. Those who live there already just stay. */
export function placesFor(s: Sim, group: readonly Animal[]): Place[] {
  if (!group.length || group.some(a => a.escaped)) return [];
  const kinds = speciesIn(group), out: Place[] = [], w = s.state.world.w;
  for (const e of s.state.exhibits) {
    const coming = group.filter(a => a.exhibit !== e.id); if (!coming.length) continue;
    const t = e.tiles[e.tiles.length >> 1], at = { x: t % w + 0.5, y: Math.floor(t / w) + 0.5 };
    if (!speciesIn(coming).every(id => s.preview({ type: 'moveAnimal', id: coming.find(a => a.species === id)!.id, ...at }).ok)) continue;
    const living = s.d.animalsIn(e.id), all = [...living, ...coming], together = speciesIn(all), danger: string[] = [], warnings: string[] = [];
    for (const a of together) for (const b of together) if (a !== b && hunts(a, b)) danger.push(`${cap(spoken(a)[1])} hunt ${spoken(b)[1]}.`);
    for (const id of speciesIn(coming)) { const h = holds(s, e.id, id); if (!h.ok) danger.push(h.reason); }
    // Fresh and salt water fish cannot share. The first to arrive in an empty tank decide what is in it.
    const waters = new Set(together.map(id => SPECIES[id].salinity).filter(Boolean));
    if (e.tank && (waters.size > 1 || (living.length && waters.size === 1 && !waters.has(e.salinity)))) warnings.push('The water is wrong for some of them.');
    for (const a of kinds) for (const b of together) if (a !== b && !hunts(a, b) && !hunts(b, a) && !SPECIES[a].mixes.includes(b) && !SPECIES[b].mixes.includes(a)) {
      const line = `${cap(spoken(a)[1])} and ${spoken(b)[1]} do not get along.`, other = `${cap(spoken(b)[1])} and ${spoken(a)[1]} do not get along.`;
      if (!warnings.includes(line) && !warnings.includes(other)) warnings.push(line);
    }
    for (const id of speciesIn(coming)) {
      const sp = SPECIES[id], herd = all.filter(a => a.species === id), adults = herd.filter(a => grown(s, a)), many = cap(spoken(id)[1]);
      const couple = sp.groupMax === 1 && adults.length === 2 && adults[0].sex !== adults[1].sex;
      if (adults.length > sp.groupMax && !couple) warnings.push(sp.groupMax === 1 ? `${many} like to live alone.` : `Too many ${spoken(id)[1]}: ${adults.length} adults, and they like groups of up to ${sp.groupMax}.`);
      else if (herd.length < sp.groupMin) warnings.push(`${many} would be lonely. They like groups of at least ${sp.groupMin}.`);
    }
    const need = exhibitRoom(s, e, all, false).now;
    if (need > e.tiles.length) warnings.push(`Too small: ${need} tiles needed, and it has ${e.tiles.length}.`);
    const fit = groupFit(s, e, all), score = Math.min(...speciesIn(coming).map(id => fit.get(id)!));
    out.push({ exhibit: e, score, need, danger, warnings });
  }
  const rank = (p: Place) => p.score - 100 * p.warnings.length - 1000 * p.danger.length;
  return out.sort((a, b) => rank(b) - rank(a) || a.exhibit.id - b.exhibit.id);
}
export interface Result { done: number; refused: string[] }
/** Spread over the ground they are going to. One that cannot stand where it is put is helped to the nearest place it can. */
export function moveGroup(s: Sim, ids: readonly number[], exhibit: number): Result {
  const e = s.d.byId.exhibit(exhibit), out: Result = { done: 0, refused: [] }, w = s.state.world.w;
  if (!e) return { done: 0, refused: ['That exhibit is not there any more.'] };
  const coming = ids.filter(id => { const a = s.d.byId.animal(id); return a && a.exhibit !== e.id; });
  for (const [i, id] of coming.entries()) {
    const t = e.tiles[Math.floor((i + 0.5) * e.tiles.length / coming.length)], o = s.apply({ type: 'moveAnimal', id, x: t % w + 0.5, y: Math.floor(t / w) + 0.5 });
    if (o.ok) out.done++; else out.refused.push(o.reason!);
  }
  return out;
}

/** Pausing one of a pair pauses both, as it does in the Family tab. Resuming leaves chosen pairs alone. */
export function setBreeding(s: Sim, ids: readonly number[], partner: 'pause' | 'auto'): Result {
  const out: Result = { done: 0, refused: [] };
  for (const id of ids) {
    const a = s.d.byId.animal(id);
    if (!a || (partner === 'pause') === (a.breedWith === 0)) continue;
    const o = s.apply({ type: 'breeding', id, partner }); if (o.ok) out.done++; else out.refused.push(o.reason!);
  }
  return out;
}

export interface Quote { going: Animal[]; staying: { animal: Animal; why: string }[]; fee: number; points: number; last: SpeciesId[] }
/** What other zoos would pay for the group, counting that each one more of a kind is worth less. `last`: kinds the zoo would have none left of. */
export function quoteGroup(s: Sim, ids: readonly number[]): Quote {
  const going: Animal[] = [], staying: Quote['staying'] = [], sent = new Map<SpeciesId, number>(); let fee = 0, points = 0;
  for (const id of ids) {
    const animal = s.d.byId.animal(id); if (!animal) continue;
    const o = s.preview({ type: 'transferAnimal', id }); if (!o.ok) { staying.push({ animal, why: o.reason! }); continue; }
    const n = sent.get(animal.species) ?? 0, v = transferValue(s, animal, n);
    sent.set(animal.species, n + 1); going.push(animal); fee += v.fee; points += v.points;
  }
  const last = [...sent].filter(([id, n]) => s.state.animals.filter(a => a.species === id).length === n).map(([id]) => id);
  return { going, staying, fee, points: Math.round(points * 10) / 10, last };
}
export function sendGroup(s: Sim, ids: readonly number[]): Result {
  const out: Result = { done: 0, refused: [] };
  for (const id of ids) if (s.d.byId.animal(id)) { const o = s.apply({ type: 'transferAnimal', id }); if (o.ok) out.done++; else out.refused.push(o.reason!); }
  return out;
}
