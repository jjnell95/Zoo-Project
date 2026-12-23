// How well an exhibit suits a species, in parts a player can act on. Each part scores 0..100 and says what to do when it falls short.
import type { Sim, Animal, SpeciesId, SpeciesDef, Suitability, SuitabilityPart, Exhibit, TerrainId, PropId, PropDef, BuildingId, BuildingDef } from '../core/types.ts';
import { SPECIES, TERRAIN, TERRAIN_IDS, PROPS, PROP_IDS, BUILDINGS, BUILDING_IDS, RESEARCH } from '../content/index.ts';
import { clamp } from '../core/grid.ts';
import { buildStamp, grown, perSim } from './animal-memory.ts';
import { season } from './economy.ts';
import { pressedSides } from './exposure.ts';
import { manyOf } from './animal-names.ts';

/* ------------------------------------------------------------------ what is in an exhibit */
export interface Facts {
  stamp: number; tiles: number;
  ground: Record<string, number>;               // tiles per terrain
  props: Map<PropId, number>;                   // how many of each
  rocks: number; relief: number; shade: number; // shade summed over tiles
  shelters: { id: number; def: BuildingDef }[];
  toys: Set<BuildingId>;
}
const factCache = perSim(() => new Map<number, Facts>());
/** Everything about an exhibit that only changes when somebody builds. */
export function facts(s: Sim, ex: Exhibit): Facts {
  const stamp = buildStamp(s), cache = factCache(s), known = cache.get(ex.id);
  if (known && known.stamp === stamp) return known;
  const w = s.state.world, f: Facts = { stamp, tiles: ex.tiles.length, ground: {}, props: new Map(), rocks: 0, relief: 0, shade: 0, shelters: [], toys: new Set() };
  let lo = 255, hi = 0;
  const buildings = new Set<number>();
  for (const t of ex.tiles) {
    const id = TERRAIN_IDS[w.terrain[t]], x = t % w.w, y = (t / w.w) | 0, row = w.w + 1, v0 = y * row + x;
    f.ground[id] = (f.ground[id] ?? 0) + 1;
    for (const q of [v0, v0 + 1, v0 + row, v0 + row + 1]) { const l = w.heights[q]; if (l < lo) lo = l; if (l > hi) hi = l; }
    let shade = 0;
    for (const p of s.d.propsAt.get(t) ?? []) {
      const def = PROPS[p.def];
      f.props.set(p.def, (f.props.get(p.def) ?? 0) + 1);
      if (def.kind === 'rock') f.rocks += def.size;
      shade += def.shade * (def.size === 2 ? 2 : 0.6); // a whole-tile tree also shades its neighbours
    }
    const b = s.d.buildingAt[t];
    if (b) { buildings.add(b); const def = BUILDINGS[s.d.byId.building(b)?.def ?? 'bin']; if (def.shelter) shade += 1; }
    f.shade += Math.min(2, shade);
  }
  f.relief = ex.tiles.length ? hi - lo : 0;
  for (const id of buildings) {
    const b = s.d.byId.building(id);
    if (!b) continue;
    const def = BUILDINGS[b.def];
    if (def.shelter) f.shelters.push({ id, def });
    if (def.enrich) f.toys.add(b.def);
  }
  if (cache.size > s.state.exhibits.length + 8) cache.clear();
  cache.set(ex.id, f);
  return f;
}

/* ------------------------------------------------------------------ words */
const NUMBER = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
const count = (n: number) => NUMBER[n] ?? String(n);
const upper = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
/** Common names keep only the capitals that belong to proper nouns, which no planting or terrain here has. */
const lower = (t: string) => t.toLowerCase();
const list = (a: string[], word = 'and') => (a.length < 2 ? a[0] ?? '' : `${a.slice(0, -1).join(', ')} ${word} ${a[a.length - 1]}`);
const tilesOf = (n: number, id: TerrainId) => `${n} tile${n === 1 ? '' : 's'} of ${lower(TERRAIN[id].name)}`;
const SPECIAL_PLURAL: Partial<Record<PropId, string>> = { elephant_grass: 'clumps of elephant grass', bluestem: 'clumps of bluestem', thorn_scrub: 'clumps of thorn scrub', bamboo: 'stands of bamboo', reeds: 'clumps of reeds', papyrus: 'clumps of papyrus', kelp: 'fronds of kelp', seagrass: 'beds of eelgrass', staghorn_coral: 'heads of staghorn coral', brain_coral: 'heads of brain coral', spinifex: 'clumps of spinifex', birch: 'paper birches', larch: 'larches', cushion_plant: 'mats of moss campion', berry_bush: 'serviceberry bushes', basalt_columns: 'stacks of basalt columns', ice_slab: 'ice shelves', horsetail: 'giant horsetails', euphorbia: 'candelabra trees', topiary: 'topiaries', banana: 'banana plants', philodendron: 'philodendrons' };
const SPECIAL_ONE: Partial<Record<PropId, string>> = { banana: 'banana plant', berry_bush: 'serviceberry bush' };
const plants = (n: number, id: PropId) => { const name = lower(PROPS[id].name); return n === 1 ? SPECIAL_ONE[id] ?? SPECIAL_PLURAL[id]?.replace(/^(clump|stand|frond|bed|head|mat|stack)s of/, '$1 of') ?? name : SPECIAL_PLURAL[id] ?? `${name}s`; };
const withA = (t: string) => `${/^[aeiou]/.test(t) ? 'an' : 'a'} ${t}`;
const HERD: Partial<Record<SpeciesId, string>> = {
  lion: 'pride', cheetah: 'group', ostrich: 'flock', warthog: 'sounder', gorilla: 'troop', lemur: 'troop', orangutan: 'family', gray_wolf: 'pack', flamingo: 'flock', kangaroo: 'mob', penguin: 'colony', peafowl: 'flock',
  dolphin: 'pod', beluga: 'pod', sea_lion: 'colony', sea_otter: 'raft', hammerhead: 'school', velociraptor: 'pack', smilodon: 'pride', dodo: 'flock', brown_bear: 'group', capybara: 'group', crocodile: 'group', giant_tortoise: 'group', manta_ray: 'group', reef_shark: 'group', hippo: 'pod',
};
export const herdWord = (id: SpeciesId) => HERD[id] ?? 'herd';

/* ------------------------------------------------------------------ choosing what to recommend */
/** Nothing in the catalogue grows in a polar tank, so arctic swimmers take the plants of any cold coast. */
const suits = (def: PropDef, sp: SpeciesDef) => def.biomes.includes(sp.biome) || (sp.water === 'aquatic' && sp.biome === 'polar' && def.biomes.includes('coast'));
/** Can this prop stand in the exhibit at all? */
const fits = (def: PropDef, tank: boolean) => (tank ? def.needs === 'tank' || def.needs === 'water' || (def.needs === 'any' && def.kind === 'rock') : def.needs !== 'tank' && def.needs !== 'water');
/** Props of the right biome the player can place today, best value for cover first. Falls back to locked ones, so advice never runs dry. */
function wanted(s: Sim, sp: SpeciesDef, tank: boolean, rock: boolean): PropDef[] {
  const all = PROP_IDS.map(id => PROPS[id]).filter(p => (p.kind === 'rock') === rock && p.kind !== 'garden' && suits(p, sp) && fits(p, tank));
  const open = all.filter(p => s.unlocked(p));
  return (open.length ? open : all).sort((a, b) => b.cover / b.cost - a.cover / a.cost || a.cost - b.cost);
}
/** The name of a building the player can place, or what to research first. */
function offer(s: Sim, ids: BuildingId[], verb = 'Add'): string {
  const open = ids.filter(id => s.unlocked(BUILDINGS[id]));
  if (open.length) return `${verb} ${list(open.slice(0, 2).map(id => withA(lower(BUILDINGS[id].name))), 'or')}`;
  const first = BUILDINGS[ids[0]], node = RESEARCH.find(r => r.id === first.research);
  return `${upper(withA(lower(first.name)))} would do it. ${node ? `Research "${node.name}" first` : 'It needs research first'}`;
}

/* ------------------------------------------------------------------ the score */
/** Floor space of a shelter one animal takes. A zebra is about 1, an elephant 3, a diplodocus 11. */
export const shelterUnits = (sp: SpeciesDef) => Math.max(0.4, 1.5 * sp.size ** 1.6);
/** Enrichment kinds in the catalogue that a species cares for. */
const likes = (id: SpeciesId) => BUILDING_IDS.filter(b => { const d = BUILDINGS[b]; return !!d.enrich && (d.likes === 'all' || (d.likes?.includes(id) ?? false)); });
const LIKES = new Map<SpeciesId, BuildingId[]>();
export function likedToys(id: SpeciesId): BuildingId[] { let l = LIKES.get(id); if (!l) { l = likes(id); LIKES.set(id, l); } return l; }

const COLD = { continental: 1, temperate: 0.85, coastal: 0.55, arid: 0.4, tropical: 0 } as const;
const HEAT = { arid: 1, tropical: 0.85, continental: 0.75, temperate: 0.6, coastal: 0.45 } as const;

/** Who shares the exhibit: heads per species, young counted by how much room they take. */
interface Company { species: SpeciesId; adults: number; young: number }
interface Case { s: Sim; ex: Exhibit; f: Facts; sp: SpeciesDef; own: Company; others: Company[]; animal: Animal | null }
type Judged = { score: number; advice: string } | null; // null = the part does not apply to this species

function company(s: Sim, ex: Exhibit): Map<SpeciesId, Company> {
  const by = new Map<SpeciesId, Company>();
  for (const a of s.d.animalsIn(ex.id)) {
    let c = by.get(a.species);
    if (!c) { c = { species: a.species, adults: 0, young: 0 }; by.set(a.species, c); }
    if (grown(s, a)) c.adults++; else c.young++;
  }
  return by;
}
const roomFor = (sp: SpeciesDef, c: Company) => sp.space + sp.spaceEach * Math.max(0, c.adults + c.young * 0.5 - 1);

const PARTS: { key: SuitabilityPart['key']; label: string; weight: number; judge: (c: Case) => Judged }[] = [
  { key: 'terrain', label: 'Ground', weight: 20, judge: ground },
  { key: 'foliage', label: 'Planting', weight: 14, judge: planting },
  { key: 'rocks', label: 'Rocks', weight: 5, judge: rocks },
  { key: 'relief', label: 'Slopes', weight: 5, judge: relief },
  { key: 'space', label: 'Room', weight: 16, judge: room },
  { key: 'water', label: 'Water', weight: 8, judge: water },
  { key: 'shelter', label: 'Shelter', weight: 8, judge: shelter },
  { key: 'social', label: 'Company of its own', weight: 12, judge: social },
  { key: 'company', label: 'Neighbors', weight: 6, judge: neighbors },
  { key: 'climate', label: 'Season', weight: 6, judge: climate },
  { key: 'enrichment', label: 'Things to do', weight: 8, judge: enrichment },
];

function ground({ f, sp }: Case): Judged {
  const ideal = Object.entries(sp.terrain) as [TerrainId, number][];
  if (!ideal.length || !f.tiles) return null;
  let off = 0;
  const short: { id: TerrainId; n: number }[] = [], over: { id: TerrainId; n: number }[] = [];
  for (const id of new Set<TerrainId>([...ideal.map(e => e[0]), ...(Object.keys(f.ground) as TerrainId[])])) {
    const want = sp.terrain[id] ?? 0, have = (f.ground[id] ?? 0) / f.tiles, gap = Math.round((want - have) * f.tiles);
    off += Math.abs(want - have);
    if (gap > 0) short.push({ id, n: gap }); else if (gap < 0) over.push({ id, n: -gap });
  }
  short.sort((a, b) => b.n - a.n); over.sort((a, b) => b.n - a.n);
  const score = 100 * (1 - off / 2);
  if (!short.length) return { score, advice: '' };
  const [a, b] = short, into = (x: { id: TerrainId }) => `into ${lower(TERRAIN[x.id].name)}`;
  return { score, advice: `Turn about ${a.n} tile${a.n === 1 ? '' : 's'} ${into(a)}${b ? ` and ${b.n} ${into(b)}` : ''}${over.length ? `, starting with the ${lower(TERRAIN[over[0].id].name)}` : ''}.` };
}

/** Cover per tile from plants, and how much of it is from the wrong part of the world. */
function greenery(f: Facts, sp: SpeciesDef): { cover: number; wrong: PropId[]; wrongShare: number } {
  let cover = 0, bad = 0;
  const wrong: { id: PropId; c: number }[] = [];
  for (const [id, n] of f.props) {
    const p = PROPS[id];
    if (p.kind === 'rock') continue;
    cover += p.cover * n;
    if (!suits(p, sp)) { bad += p.cover * n; wrong.push({ id, c: p.cover * n }); }
  }
  wrong.sort((a, b) => b.c - a.c);
  return { cover: f.tiles ? cover / f.tiles : 0, wrong: wrong.map(x => x.id), wrongShare: cover ? bad / cover : 0 };
}
function planting({ s, ex, f, sp, animal }: Case): Judged {
  if (!f.tiles) return null;
  const g = greenery(f, sp), ideal = sp.foliage, few = g.cover < ideal;
  // Falling short costs in proportion. Too much costs less, because a thicket is at least somewhere to hide.
  const tent = few ? 1 - (ideal - g.cover) / Math.max(ideal, 0.2) : 1 - Math.max(0, g.cover - ideal - 0.05) / (ideal + 0.45);
  const score = 100 * clamp(tent, 0, 1) * (1 - 0.5 * g.wrongShare);
  const good = wanted(s, sp, ex.tank, false);
  const swap = g.wrongShare > 0.25 && good.length > 0 && 0.5 * g.wrongShare > 1 - tent;
  if (few && good.length && !swap) {
    const lead = good[0], second = good.find(p => p.kind === 'tree' && lead.kind !== 'tree') ?? good[1], per = second ? (lead.cover + second.cover) / 2 : lead.cover;
    const n = Math.max(1, Math.round((ideal - g.cover) * f.tiles / Math.max(0.05, per)));
    const what = second && n > 1 ? `${plants(2, lead.id)} or ${plants(2, second.id)}` : plants(n, lead.id);
    const open = animal && animal.exposure > 40 && !g.cover ? pressedSides(s, animal)[0] : undefined;
    return { score, advice: `${open ? `Nothing here blocks the view from the ${open.side}. ` : ''}Plant ${n > 2 ? 'about ' : ''}${count(n)}${g.cover > 0 ? ' more' : ''} ${what}.` };
  }
  if (swap) return { score, advice: `${upper(list(g.wrong.slice(0, 2).map(id => plants(2, id))))} do not grow where it comes from. Swap them for ${plants(2, good[0].id)}.` };
  if (!few) return { score, advice: 'It likes more open ground than this. Clear some of the planting.' };
  return { score, advice: 'Plant a little more cover.' };
}

function rocks({ s, ex, f, sp }: Case): Judged {
  if (sp.rocks <= 0 || !f.tiles) return null;
  const want = Math.max(1, sp.rocks * f.tiles / 10), ratio = f.rocks / want;
  const score = 100 * (ratio < 1 ? ratio : 1 - clamp((ratio - 1.8) / 3, 0, 0.6));
  if (ratio > 1) return { score, advice: 'This is more rock than it needs. Take some out.' };
  const best = wanted(s, sp, ex.tank, true)[0] ?? PROPS.boulder, n = Math.max(1, Math.round((want - f.rocks) / best.size));
  return { score, advice: `Set out ${count(n)}${f.rocks > 0 ? ' more' : ''} ${plants(n, best.id)}.` };
}

function relief({ f, sp, ex }: Case): Judged {
  if (sp.relief < 0.5 || ex.tank) return null;
  const score = 100 * (f.relief < sp.relief ? 0.25 + 0.75 * f.relief / sp.relief : 1 - clamp((f.relief - sp.relief - 2) / 5, 0, 0.5));
  if (f.relief > sp.relief) return { score, advice: 'Level some of the ground. It is too steep for comfort.' };
  const n = Math.ceil(sp.relief - f.relief);
  return { score, advice: `Raise a mound ${count(n)} level${n === 1 ? '' : 's'} higher than the rest.` };
}

function room({ f, sp, own, others }: Case): Judged {
  const mine = roomFor(sp, own);
  // Compatible neighbors use the same ground, so they only take up half of what they would want alone.
  let need = mine;
  for (const o of others) need += 0.5 * roomFor(SPECIES[o.species], o);
  const ratio = f.tiles / Math.max(1, need), short = Math.max(1, Math.ceil(need - f.tiles));
  return { score: 100 * clamp(ratio, 0, 1), advice: `Give ${own.adults + own.young > 1 ? 'them' : 'it'} about ${short} more tile${short === 1 ? '' : 's'}${own.adults > sp.groupMin ? ', or move an animal out' : ''}.` };
}

function water({ ex, f, sp }: Case): Judged {
  if (sp.water === 'none') return null;
  const fresh = f.ground.fresh ?? 0, salt = f.ground.salt ?? 0;
  if (sp.water === 'aquatic') {
    if (!ex.tank) return { score: 0, advice: 'It needs a tank. Close the enclosure with tank wall on every side.' };
    const match = !sp.salinity || ex.salinity === sp.salinity, score = ex.waterQuality * (match ? 1 : 0.35);
    if (!match) return { score, advice: `Switch this tank to ${sp.salinity} water.` };
    return { score, advice: 'The water is cloudy. It needs a filtration plant within twelve tiles and an aquarist.' };
  }
  if (sp.water === 'drink') {
    if (fresh > 0 || ex.tank) return { score: 100, advice: '' };
    return { score: salt ? 30 : 35, advice: `${salt ? 'It cannot drink salt water. ' : ''}Dig a tile or two of fresh water to drink from.` };
  }
  const kind = sp.salinity ?? 'fresh', right = kind === 'salt' ? salt : fresh, other = kind === 'salt' ? fresh : salt;
  const share = Math.max(0.12, (sp.terrain.fresh ?? 0) + (sp.terrain.salt ?? 0)), want = Math.max(3, Math.round(share * f.tiles));
  const amount = clamp((right + (sp.salinity ? 0.6 : 1) * other) / want, 0, 1), clean = right + other ? 0.5 + ex.waterQuality / 200 : 1;
  const score = 100 * amount * clean, n = Math.max(1, want - right);
  if (amount >= 0.8) return { score, advice: 'The pool is murky. Have a keeper clean it out.' };
  return { score, advice: `Dig about ${tilesOf(n, kind)} for swimming.` };
}

/** Shelter places of accepted kinds over the places wanted by everyone who would use them. */
function berths(c: Case, kinds: readonly string[]): { have: number; want: number } {
  let have = 0;
  for (const b of c.f.shelters) if (kinds.includes(b.def.shelter!)) have += b.def.capacity ?? 0;
  const heads = (x: Company) => x.adults + x.young * 0.5;
  let want = Math.max(1, heads(c.own)) * shelterUnits(c.sp);
  for (const o of c.others) { const sp = SPECIES[o.species]; if (sp.shelter.some(k => kinds.includes(k))) want += heads(o) * shelterUnits(sp); }
  return { have, want };
}
const SHELTERS = BUILDING_IDS.filter(id => BUILDINGS[id].shelter);
const roofs = (kinds: readonly string[]) => SHELTERS.filter(id => kinds.includes(BUILDINGS[id].shelter!));
function shelter(c: Case): Judged {
  if (!c.sp.shelter.length) return null;
  const { have, want } = berths(c, c.sp.shelter), score = 100 * clamp(have / want, 0, 1);
  return { score, advice: `${offer(c.s, roofs(c.sp.shelter))}${have ? '. The one they have is full' : ''}.` };
}

function social({ sp, own, s, ex }: Case): Judged {
  // Young at their mother's side fill a group up but do not crowd it.
  const all = own.adults + own.young, name = herdWord(sp.id);
  if (all < sp.groupMin) {
    const n = sp.groupMin - all;
    return { score: 100 * (0.15 + 0.85 * (all - 1) / Math.max(1, sp.groupMin - 1)) * (all > 1 ? 1 : 0.9), advice: `${upper(count(n))} more adult${n === 1 ? '' : 's'} would settle the ${name}.` };
  }
  if (own.adults <= sp.groupMax) return { score: 100, advice: '' };
  const n = own.adults - sp.groupMax;
  const males = sp.groupMax === 1 && s.d.animalsIn(ex.id).filter(a => a.species === sp.id && a.sex === 'm').length;
  return { score: 100 * clamp(1 - n / (sp.groupMax + 1) * 0.8, 0, 1), advice: sp.groupMax === 1 ? `${males === 1 && n === 1 ? 'A pair is fine for breeding, but it lives alone by choice. ' : 'It lives alone by choice. '}Move ${count(n)} to a yard of ${n === 1 ? 'its' : 'their'} own.` : `Too many for one ${name}. Move ${count(n)} out.` };
}

function neighbors({ sp, others }: Case): Judged {
  if (!others.length) return null;
  let worst = 100, advice = '';
  for (const o of others) {
    const q = SPECIES[o.species], name = manyOf(q);
    const [score, text] = q.prey.includes(sp.id) ? [0, `Move the ${name} out today. They hunt it.`]
      : sp.prey.includes(q.id) ? [35, `It sees the ${name} as dinner. Separate them before a keeper has to.`]
      : sp.mixes.includes(q.id) || q.mixes.includes(sp.id) ? [100, '']
      : [55, `It does not care for the ${name}. ${sp.mixes.length ? `It would rather share with ${list(sp.mixes.slice(0, 2).map(m => manyOf(SPECIES[m])), 'or')}.` : 'House them apart.'}`];
    if (score < worst) { worst = score; advice = text; }
  }
  return { score: worst, advice };
}

function climate(c: Case): Judged {
  const { s, sp, f } = c, now = season(s), zone = s.state.climate;
  if (sp.coldHardy && sp.heatHardy || sp.water === 'aquatic') return null;
  let score = 100, advice = '';
  if (!sp.coldHardy && (now === 'winter' || now === 'autumn') && COLD[zone] > 0) {
    const { have, want } = berths(c, ['heated', 'great']), warm = clamp(have / want, 0, 1);
    // Autumn is the warning: enough to show the advice, not enough to hurt.
    score = 100 - 100 * COLD[zone] * (1 - warm) * (now === 'winter' ? 1 : 0.32);
    advice = `${now === 'winter' ? 'It is cold in there' : 'The cold months are close'}. ${offer(s, roofs(['heated', 'great']))}${have ? ' with room for them all' : ''}.`;
  }
  if (!sp.heatHardy && (now === 'summer' || zone === 'tropical')) {
    const pool = ((f.ground.fresh ?? 0) + (f.ground.salt ?? 0)) / Math.max(1, f.tiles), shade = f.shade / Math.max(1, f.tiles);
    const cool = clamp(shade / 0.35 + (sp.water === 'swim' ? pool * 4 : pool) + (f.toys.has('ice_block') ? 0.3 : 0), 0, 1), hot = 100 - 100 * HEAT[zone] * (1 - cool);
    if (hot < score) {
      score = hot;
      const trees = wanted(s, sp, c.ex.tank, false).filter(p => p.shade >= 0.5).sort((a, b) => b.shade * b.size - a.shade * a.size), n = Math.max(1, Math.ceil((0.35 - shade) * f.tiles / 1.4));
      advice = trees.length ? `Too hot in the sun. Plant about ${count(n)} ${plants(n, trees[0].id)} for shade.` : `Too hot in the sun. ${offer(s, ['lean_to'], 'Put up')} or dig a pool.`;
    }
  }
  return { score, advice };
}

function enrichment({ s, f, sp }: Case): Judged {
  const all = likedToys(sp.id), full = Math.min(3, all.length);
  if (!full) return null;
  const have = all.filter(id => f.toys.has(id)).length, missing = all.filter(id => !f.toys.has(id));
  return { score: 100 * Math.min(1, have / full), advice: missing.length ? `${offer(s, missing)}${have ? '. The novelty of one thing wears off' : ''}.` : '' };
}

const NOTHING: Suitability = { score: 0, parts: [] };
function judge(s: Sim, ex: Exhibit, sp: SpeciesDef, own: Company, others: Company[], animal: Animal | null): Suitability {
  const c: Case = { s, ex, f: facts(s, ex), sp, own, others, animal }, parts: SuitabilityPart[] = [];
  let sum = 0, total = 0;
  for (const p of PARTS) {
    const r = p.judge(c);
    if (!r) continue;
    const score = clamp(r.score, 0, 100);
    parts.push({ key: p.key, label: p.label, score, weight: p.weight, advice: score < 75 ? r.advice : '' });
    sum += score * p.weight; total += p.weight;
  }
  for (const p of parts) p.weight = p.weight / total * 100;
  return { score: total ? sum / total : 0, parts };
}

/** How well its exhibit suits this animal. An animal on the loose has no exhibit and scores 0. */
export function suitability(s: Sim, a: Animal): Suitability {
  const ex = a.exhibit ? s.d.byId.exhibit(a.exhibit) : undefined;
  if (!ex) return NOTHING;
  const by = company(s, ex), own = by.get(a.species) ?? { species: a.species, adults: 1, young: 0 };
  return judge(s, ex, SPECIES[a.species], own, [...by.values()].filter(c => c.species !== a.species), a);
}
/** What a species would score here with `count` more of them (its smallest natural group if not given). */
export function forecast(s: Sim, exhibit: number, species: SpeciesId, count?: number): Suitability {
  const ex = s.d.byId.exhibit(exhibit), sp = SPECIES[species];
  if (!ex || !sp) return NOTHING;
  const by = company(s, ex), own = by.get(species), add = count ?? Math.max(1, sp.groupMin - (own ? own.adults + own.young : 0));
  return judge(s, ex, sp, { species, adults: (own?.adults ?? 0) + add, young: own?.young ?? 0 }, [...by.values()].filter(c => c.species !== species), null);
}
