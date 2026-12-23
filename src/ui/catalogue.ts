// What the build dock offers: one flat list per category, with prices, plain-word particulars and reasons for locks.
import type { Biome, BuildingDef, Sim, SpeciesDef, SpeciesId, Unlockable } from '../core/types.ts';
import { BARRIERS, BARRIER_IDS, BUILDINGS, BUILDING_IDS, PATHS, PATH_IDS, PROPS, PROP_IDS, RESEARCH, SPECIES, SPECIES_IDS, TERRAIN, TERRAIN_IDS } from '../content/index.ts';
import { api } from './simapi.ts';
import type { Tool } from './tools.ts';
import type { Category, PortraitKind } from './app.ts';
import type { IconId } from './icons.ts';
import { BIOME, DIET, ROLE, STATUS, exposeWords, inline, join, level, lower, money, plural, price, strengthWords, viewWords, cap } from './text.ts';

export interface Item {
  key: string; cat: Category; name: string; cost: string; price: number; tool: Tool;
  pic: { kind: PortraitKind; id: string } | { icon: IconId };
  groups: string[]; research?: string; blurb: string; facts: string[]; biomes?: Biome[]; species?: SpeciesId;
}
const BIOMES: Biome[] = ['savanna', 'prairie', 'temperate', 'boreal', 'alpine', 'polar', 'desert', 'rainforest', 'wetland', 'coast', 'reef', 'mesozoic', 'garden'];
export const CATEGORIES: { id: Category; name: string; short: string; icon: IconId; groups: [string, string][] }[] = [
  { id: 'barriers', name: 'Fences', short: 'Fences', icon: 'wall', groups: [['clear', 'Clear views'], ['screen', 'Screens the crowd'], ['strong', 'Holds the strong'], ['unclimbable', 'Hard to climb']] },
  { id: 'ground', name: 'Ground', short: 'Ground', icon: 'ground', groups: [['soil', 'Soil and turf'], ['water', 'Water'], ['shape', 'Shape the land']] },
  { id: 'paths', name: 'Paths', short: 'Paths', icon: 'path', groups: [] },
  { id: 'plants', name: 'Plants', short: 'Plants', icon: 'tree', groups: BIOMES.map(b => [b, BIOME[b]]) },
  { id: 'buildings', name: 'Buildings', short: 'Build', icon: 'house', groups: [['comfort', 'Food and comfort'], ['draw', 'Attractions'], ['street', 'Street furniture'], ['service', 'Service'], ['shelter', 'Shelter'], ['enrich', 'Enrichment']] },
  { id: 'animals', name: 'Animals', short: 'Animals', icon: 'paw', groups: [['land', 'On land'], ['marine', 'In the sea'], ['prehistoric', 'Out of time']] },
  { id: 'staff', name: 'Staff', short: 'Staff', icon: 'person', groups: [] },
  { id: 'clear', name: 'Clear', short: 'Clear', icon: 'spade', groups: [] },
];
const nodeName = new Map(RESEARCH.map(r => [r.id, r.name]));
export const researchName = (id: string) => nodeName.get(id) ?? id;

const SHELTER = { open: 'open shed', den: 'den', heated: 'heated house', nest: 'nest platform', great: 'great barn' } as const;
export const shelterWord = (s: keyof typeof SHELTER) => SHELTER[s];
export const buildingGroup = (d: BuildingDef) => d.role === 'shelter' ? 'shelter' : d.role === 'enrich' ? 'enrich' : ['staff', 'vet', 'research', 'paleo', 'filter'].includes(d.role) ? 'service' : d.onPath ? 'street' : ['ride', 'teach', 'view', 'decor'].includes(d.role) ? 'draw' : 'comfort';
const likes = (d: BuildingDef): string => { if (!Array.isArray(d.likes)) return ''; const n = d.likes.map(s => SPECIES[s] && inline(SPECIES[s].name)).filter((x): x is string => !!x); return n.length ? `For ${n.length > 5 ? `${n.slice(0, 5).join(', ')} and ${n.length - 5} more` : join(n)}.` : ''; };

export function buildingFacts(d: BuildingDef): string[] {
  const f = [`${d.w} by ${d.d} ${d.w * d.d === 1 ? 'tile' : 'tiles'}. ${d.upkeep ? `${money(d.upkeep)} a month to run.` : 'Costs nothing to run.'}`];
  if (d.price) f.push(`Charges ${price(d.price)} a head and keeps ${price(d.price * (d.margin ?? 0))} of it.`);
  if (d.shelter) f.push(`${/^[aeiou]/.test(shelterWord(d.shelter)) ? 'An' : 'A'} ${shelterWord(d.shelter)} with room for ${d.capacity}.`); else if (d.capacity && d.capacity > 1) f.push(`Serves ${d.capacity} at a time.`);
  if (d.radius) f.push(`Works within ${plural(Math.round(d.radius), 'tile')}.`);
  if (d.needsPath) f.push('Its front has to touch a path.'); if (d.onPath) f.push('Sits on a path without blocking it.');
  if (d.place === 'exhibit') f.push('Goes inside a yard.'); if (d.place === 'tank') f.push('Goes inside a tank.');
  const l = likes(d); if (l) f.push(l); return f;
}
export function speciesFacts(s: SpeciesDef): string[] {
  const f = [`${BIOME[s.biome]}. ${DIET[s.diet]}. ${STATUS[s.status]}.`, s.groupMax <= 1 ? `Lives alone. Wants ${plural(s.space, 'tile')}.` : `Groups of ${s.groupMin} to ${s.groupMax}. Wants ${plural(s.space, 'tile')}, and ${s.spaceEach} more for each companion.`,
    `Flight distance ${plural(Math.round(s.flight), 'tile')}: ${s.flight >= 5 ? 'easily rattled' : s.flight >= 3 ? 'likes its distance' : 'not easily bothered'}.`];
  f.push(`${money(s.foodCost)} a month in feed.`);
  if (s.water === 'swim') f.push(`Wants ${s.salinity === 'salt' ? 'salt' : 'fresh'} water to swim in.`); if (s.water === 'aquatic') f.push(`Lives in a ${s.salinity === 'fresh' ? 'freshwater' : 'saltwater'} tank.`);
  if (s.shelter.length) f.push(`Shelter: ${join(s.shelter.map(shelterWord), 'or')}.`);
  if (s.danger >= 2) f.push('Dangerous if it gets out.'); return f;
}

let cache: Item[] | null = null;
/** Every item in the game. Built once, after the content tables are complete. */
export function allItems(): Item[] {
  if (cache && cache.some(i => i.cat === 'animals')) return cache;
  const out: Item[] = [];
  for (const id of BARRIER_IDS) { const d = BARRIERS[id]; out.push({ key: 'b:' + id, cat: 'barriers', name: d.name, price: d.cost, cost: `${money(d.cost)} a length`, tool: { kind: 'barrier', id }, pic: { kind: 'barrier', id }, groups: [d.view >= 0.75 && 'clear', d.expose <= 0.3 && 'screen', d.strength >= 62 && 'strong', !d.climbable && 'unclimbable'].filter((g): g is string => !!g), research: d.research, blurb: d.blurb, facts: [`${d.height} m high, ${strengthWords(d.strength)}.`, `${cap(viewWords(d.view))}; ${exposeWords(d.expose)}.`, d.climbable && d.height < 4 ? 'Easy to climb.' : 'Hard to climb.', d.decay >= 1.5 ? 'Needs regular mending.' : d.decay <= 0.4 ? 'Hardly ever needs mending.' : 'Needs mending now and then.'] }); }
  for (const id of TERRAIN_IDS) { const d = TERRAIN[id]; out.push({ key: 't:' + id, cat: 'ground', name: d.name, price: d.cost, cost: `${money(d.cost)} a tile`, tool: { kind: 'terrain', id }, pic: { kind: 'terrain', id }, groups: [d.water ? 'water' : 'soil'], biomes: d.biomes, blurb: d.water ? `${d.water === 'salt' ? 'Salt' : 'Fresh'} water for swimmers, waders and views.` : `Suits ${join(d.biomes.filter(b => b !== 'garden').map(b => lower(BIOME[b]))) || 'gardens'}.`, facts: [d.water ? 'Animals that swim want it inside their yard.' : 'Match the mix of ground each species asks for.'] }); }
  const shape = (op: 'raise' | 'lower' | 'level', name: string, blurb: string, ic: IconId) => out.push({ key: 's:' + op, cat: 'ground', name, price: 0, cost: 'By the tile', tool: { kind: 'sculpt', op }, pic: { icon: ic }, groups: ['shape'], blurb, facts: ['Paths and buildings want flat ground.', 'Slopes give an animal a lookout and somewhere to be out of sight.'] });
  shape('raise', 'Raise', 'Pile it up, one step at a time.', 'raise'); shape('lower', 'Lower', 'Dig it out, one step at a time.', 'lower'); shape('level', 'Level', 'Bring everything to the height where you start.', 'flat');
  for (const id of PATH_IDS) { const d = PATHS[id]; out.push({ key: 'p:' + id, cat: 'paths', name: d.name, price: d.cost, cost: `${money(d.cost)} a tile`, tool: { kind: 'path', id }, pic: { kind: 'path', id }, groups: [], research: d.research, blurb: d.appeal >= 3 ? 'Visitors like walking on it.' : d.appeal >= 1 ? 'Handsome, and wears well.' : d.appeal < 0 ? 'Quick to walk on and ugly to look at.' : 'Plain and cheap.', facts: [d.speed > 1.02 ? 'A little faster underfoot.' : d.speed < 0.98 ? 'A little slower underfoot.' : 'Ordinary walking pace.', 'Every path beside a yard is a viewing spot. The animal knows it too.'] }); }
  for (const id of PROP_IDS) { const d = PROPS[id]; out.push({ key: 'r:' + id, cat: 'plants', name: d.name, price: d.cost, cost: money(d.cost), tool: { kind: 'prop', id }, pic: { kind: 'prop', id }, groups: d.biomes, research: d.research, biomes: d.biomes, blurb: `Suits ${join(d.biomes.map(b => lower(BIOME[b])))}.`, facts: [`Cover: ${level(d.cover, ['next to none', 'a little', 'good', 'excellent'])}. Shade: ${level(d.shade, ['none to speak of', 'a little', 'good', 'deep'])}.`, d.size === 2 ? 'Fills a whole tile.' : 'Four fit on a tile.', d.appeal >= 5 ? 'Visitors stop to admire it.' : '', d.needs === 'tank' ? 'Grows in a tank.' : d.needs === 'water' ? 'Grows on water.' : d.needs === 'any' ? 'On land or in water.' : ''].filter(Boolean) }); }
  for (const id of BUILDING_IDS) { const d = BUILDINGS[id]; if (d.role === 'entrance') continue; out.push({ key: 'u:' + id, cat: 'buildings', name: d.name, price: d.cost, cost: money(d.cost), tool: { kind: 'building', id }, pic: { kind: 'building', id }, groups: [buildingGroup(d)], research: d.research, blurb: d.blurb, facts: buildingFacts(d) }); }
  for (const id of SPECIES_IDS) { const d = SPECIES[id]; if (!d) continue; out.push({ key: 'a:' + id, cat: 'animals', name: d.name, price: d.cost, cost: money(d.cost), tool: { kind: 'animal', id }, pic: { kind: 'species', id }, groups: [d.group], research: d.research, blurb: d.designNote, facts: speciesFacts(d), species: id, biomes: [d.biome] }); }
  for (const id of Object.keys(ROLE) as (keyof typeof ROLE)[]) out.push({ key: 'h:' + id, cat: 'staff', name: ROLE[id].name, price: 0, cost: `${money(api.WAGES[id])} a month`, tool: { kind: 'staff', id }, pic: { kind: 'staff', id }, groups: [], blurb: ROLE[id].blurb, facts: [ROLE[id].does + '.', 'Wages are paid at the end of the month.'] });
  return cache = out;
}
/** Empty when it can be used now, otherwise the reason in one sentence. */
export function lockReason(sim: Sim, it: Item): string {
  if (it.species) { const c = sim.canBuy(it.species); return c.ok ? '' : c.reason ?? (it.research ? `Research ${researchName(it.research)} first.` : 'Not available here.'); }
  if (it.tool.kind === 'barrier' && sim.scenario.noBarriers?.includes(it.tool.id)) return 'The donor has ruled this out here.';
  return it.research && !sim.unlocked({ research: it.research } as Unlockable) ? `Research ${researchName(it.research)} first.` : '';
}
/** Does this ground, plant or fitting suit the species? */
export function suits(it: Item, s: SpeciesDef): boolean {
  if (it.tool.kind === 'terrain') return !!s.terrain[it.tool.id];
  if (it.tool.kind === 'prop') { const p = PROPS[it.tool.id]; return p.biomes.includes(s.biome) && (p.needs === 'tank') === (s.water === 'aquatic'); }
  if (it.tool.kind === 'building') { const d = BUILDINGS[it.tool.id]; return d.shelter ? s.shelter.includes(d.shelter) : d.likes === 'all' || (Array.isArray(d.likes) && d.likes.includes(s.id)); }
  if (it.tool.kind === 'barrier') { const d = BARRIERS[it.tool.id]; return d.height >= s.jump && d.strength >= s.force && !(s.climbs && d.climbable && d.height < 4) && !!d.tank === (s.water === 'aquatic'); }
  return true;
}
/** Every word asked for has to begin a word of the name: "lab" is a laboratory, and no part of a slab. */
export const matches = (it: Item, q: string) => { const words = (s: string) => ` ${s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()}`, t = words(`${it.name} ${it.species ? SPECIES[it.species].plural : ''} ${it.biomes?.map(b => BIOME[b]).join(' ') ?? ''}`); return words(q).trim().split(' ').every(w => t.includes(` ${w}`)); };
