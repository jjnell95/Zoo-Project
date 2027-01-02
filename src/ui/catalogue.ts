import { LANDMARKS } from '../content/ids.ts';
import { SHOW_SEATS } from '../core/stands.ts';
import { pinniped } from '../sim/coastal.ts';
// What the four big buttons offer: one flat list of things to build and adopt, sorted into tabs, with prices, plain words and reasons for locks.
import type { Blueprint } from '../core/blueprint.ts';
import { PRINT_TOOLS, libraryItems, printItemOf, printLock, starterItems } from './print-items.ts';
import { landscapeGroups } from '../content/wilds.ts';
import { fossilGroups, fossilWords } from '../core/prehistory.ts';
import { animalGroups, wildlifeSearch } from '../core/wildlife.ts';
import { BOUGHS, CANOPY_BIRDS } from '../core/canopy.ts';
import { isPost, isTreetop } from '../core/treetops.ts';
import type { Biome, BuildingDef, Sim, SpeciesDef, SpeciesId, StaffRole, Unlockable } from '../core/types.ts';
import { isTrophy, trophyLock } from '../sim/trophies.ts';
import { soilType, BARRIERS, BARRIER_IDS, BUILDINGS, BUILDING_IDS, PATHS, PATH_IDS, PLACES, PLACE_IDS, PROPS, PROP_IDS, RESEARCH, SPECIES, SPECIES_IDS, TERRAIN, TERRAIN_IDS } from '../content/index.ts';
import { placeBill, placeResearch } from '../sim/places.ts';
import { api } from './simapi.ts';
import type { Tool } from './tools.ts';
import type { Category, PanelId, PortraitKind } from './app.ts';
import type { IconId } from './icons.ts';
import { BIOME, ROLE, inline, join, level, money, plural, price, strengthWords, viewWords, cap } from './text.ts';

/** `by`: smaller things to stand beside it, for something made of several. */
export interface Pic { kind: PortraitKind; id: string; by?: readonly Pic[] }
export interface Item {
  key: string; cat: Category; name: string; cost: string; price: number; tool: Tool;
  pic: Pic | { icon: IconId };
  print?: Blueprint;                                        // its picture is the design itself
  research?: string; blurb: string; facts: string[]; biomes?: Biome[]; species?: SpeciesId;
}

export interface Tab { id: Category; name: string; hint: string }
/** The four big buttons and the tabs behind each. */
export const PANELS: { id: PanelId; name: string; title: string; tabs: Tab[] }[] = [
  { id: 'build', name: 'Build', title: 'Build exhibits', tabs: [
    { id: 'barriers', name: 'Fences', hint: 'Drag from corner to corner. A fence that goes all the way around makes an exhibit.' },
    { id: 'paths', name: 'Paths', hint: 'Guests walk on paths. Draw a line or a curve, paint freely or fill a plaza, and lay one next to every exhibit.' },
    { id: 'plants', name: 'Foliage', hint: 'Animals like the trees and plants they know from home.' },
    { id: 'rocks', name: 'Rocks', hint: 'Many animals like a rock or two to climb on or hide behind.' },
    { id: 'ground', name: 'Terrain', hint: 'Use a brush from 1 to 5 tiles wide, drag a box, or fill a whole exhibit with one click. Plan first shows the full cost before you pay. Pick any terrain, then Mix landscape paints a whole savanna, deciduous woodland, rainforest, desert, taiga, swamp, tundra and more.' },
    { id: 'height', name: 'Height', hint: 'Draw mountain ranges or shape hills and valleys. Paths can follow gentle slopes, but buildings need flat ground.' }] },
  { id: 'adopt', name: 'Adopt', title: 'Adopt animals', tabs: [
    { id: 'animals', name: 'Land', hint: 'Pick a species to adopt it or build a habitat for it.' },
    { id: 'ocean', name: 'Ocean', hint: 'Ocean animals live in tanks. Build one with aquarium glass all the way around.' },
    { id: 'dinos', name: 'Dinosaurs', hint: 'Animals from long ago. First dig up their fossils, then bring them back.' },
    { id: 'shelters', name: 'Shelters', hint: 'A roof for the night and for bad weather. Put it inside the exhibit.' },
    { id: 'toys', name: 'Toys', hint: 'Animals get bored too. Put toys inside their exhibits.' }] },
  { id: 'buildings', name: 'Buildings', title: 'Buildings', tabs: [
    { id: 'buildings', name: 'Buildings', hint: 'The front has to touch a path so guests can walk in.' },
    { id: 'food', name: 'Shops', hint: 'Food, drinks and souvenirs. Hungry guests go home, and happy guests buy a balloon.' },
    { id: 'scenery', name: 'Scenery', hint: 'Benches, trash cans and flowers keep guests smiling.' },
    { id: 'places', name: 'Places', hint: 'Whole corners for guests, ready to put down. Change any part of them afterwards.' },
    { id: 'blueprints', name: 'Blueprints', hint: 'Copy or move any part of your zoo, and save it for later. Or start with one of the examples.' },
    { id: 'colors', name: 'Colors', hint: 'Dress the whole zoo in one set of colors, or paint buildings and fences one by one.' }] },
  { id: 'staff', name: 'Staff', title: 'Hire staff', tabs: [{ id: 'staff', name: 'Staff', hint: 'Animals only get fed if you have a zookeeper.' }] },
];
export const TABS: Tab[] = PANELS.flatMap(p => p.tabs);
export const panelOf = (c: Category) => PANELS.find(p => p.tabs.some(t => t.id === c));
export const tabName = (c: Category) => c === 'clear' ? 'Clear' : TABS.find(t => t.id === c)?.name ?? '';

const nodeName = new Map(RESEARCH.map(r => [r.id, r.name]));
export const researchName = (id: string) => nodeName.get(id) ?? id;

/** A kind of shelter goes by the name of the building that is one. */
export const shelterWord = (k: SpeciesDef['shelter'][number]) => { const d = Object.values(BUILDINGS).find(b => b.shelter === k); return d ? inline(d.name) : k; };
const FOOD = new Set(['food', 'drink', 'shop']), STREET = new Set(['rest', 'bin', 'light', 'decor']);
/** The tab a building is sold under. */
export const buildingTab = (d: BuildingDef): Category => d.role === 'shelter' ? 'shelters' : d.role === 'enrich' ? 'toys' : d.onPath || STREET.has(d.role) ? 'scenery' : FOOD.has(d.role) ? 'food' : 'buildings';

export function buildingFacts(d: BuildingDef): string[] {
  const f = [`${d.w} by ${d.d} ${d.w * d.d === 1 ? 'tile' : 'tiles'}. ${d.upkeep ? `Upkeep ${money(d.upkeep)} a month.` : 'No upkeep.'}`];
  if (d.shelter) f.push(`Room for about ${d.capacity} zebra-sized animals.`); else if (d.role === 'show') f.push(`Seats ${SHOW_SEATS.length} guests.`); else if (d.role !== 'view' && d.capacity && d.capacity > 1) f.push(`Serves ${d.capacity} groups at a time.`);
  if (d.price) f.push(`Sells for ${price(d.price)}.`);
  if (isPost(d.id)) f.push('A rope can be 5 tiles long, from post to post.'); else if (d.radius) f.push(`Works within ${plural(Math.round(d.radius), 'tile')}.`);
  if (d.needsPath) f.push('The front has to touch a path.'); if (d.onPath) f.push('Goes on a path.');
  if (d.place === 'exhibit') f.push('Goes inside an exhibit.'); if (d.place === 'tank') f.push('Goes inside a tank.');
  return f;
}
export const groupWords = (s: SpeciesDef) => s.groupMax <= 1 ? 'Lives alone' : s.groupMin <= 1 ? `Alone or up to ${s.groupMax}` : `Groups of ${s.groupMin} to ${s.groupMax}`;
export function speciesFacts(s: SpeciesDef): string[] {
  const f = [`${groupWords(s)}. Needs ${plural(s.space, 'tile')}${s.spaceEach ? `, and ${s.spaceEach} more for each friend` : ''}.`, `Food costs ${money(s.foodCost)} a month.`];
  if(s.group==='cryptid')f.unshift('A creature from folklore. Care and breeding are imagined.');
  if(s.water==='aquatic')f.push(s.salinity==='fresh'?'Needs a freshwater tank.':'Needs a saltwater tank.');
  if (s.water === 'swim') f.push(`Loves to swim in ${s.salinity === 'salt' ? 'salt' : 'fresh'} water.`); if(pinniped(s.id))f.push('Choose a beach with a saltwater pool or a deep tank in Habitats.'); else if (s.water === 'aquatic') f.push(`Lives in a ${s.salinity === 'fresh' ? 'freshwater' : 'saltwater'} tank.`);
  if (CANOPY_BIRDS.has(s.id)) f.push('Choose Perches under Foliage. Leave a clear route between two branches.');
  if (isTreetop(s.id)) f.push('Lives on ropes. Put up two or more climbing poles, under Toys.');
  if (s.danger >= 2) f.push('Dangerous if it gets out.'); return f;
}

let cache: Item[] | null = null;
/** Every item in the game. Built once, after the content tables are complete. */
export function allItems(): Item[] {
  if (cache && cache.some(i => i.species)) return cache;
  const out: Item[] = [];
  for (const id of BARRIER_IDS) { const d = BARRIERS[id]; out.push({ key: 'b:' + id, cat: 'barriers', name: d.name, price: d.cost, cost: `${money(d.cost)} a piece`, tool: { kind: 'barrier', id }, pic: { kind: 'barrier', id }, research: d.research, blurb: d.blurb, facts: [`${strengthWords(d.strength)}.`, `${cap(viewWords(d.view))}.`, d.climbable && d.height < 4 ? 'Good climbers can get over it.' : 'Nothing can climb it.', d.decay >= 1.5 ? 'Needs repairs often.' : d.decay <= 0.4 ? 'Hardly ever needs repairs.' : 'Needs repairs now and then.'] }); }
  for (const id of TERRAIN_IDS) { const d = TERRAIN[id]; out.push({ key: 't:' + id, cat: 'ground', name: d.name, price: d.cost, cost: `${money(d.cost)} a tile`, tool: { kind: 'terrain', id }, pic: { kind: 'terrain', id }, biomes: d.biomes, blurb: d.water ? `${d.water === 'salt' ? 'Salt' : 'Fresh'} water to swim and splash in.` : soilType(id) === id ? 'Paint it inside an exhibit.' : `Animals count it as ${TERRAIN[soilType(id)].name.toLowerCase()}.`, facts: ['Pick a brush size, or choose Fill exhibit to cover a whole exhibit with one click.'] }); }
  out.push({key:'s:mountain',cat:'height',name:'Build mountains',price:0,cost:'By the slope',
    tool:{kind:'sculpt',op:'mountain'},pic:{icon:'mountain'},
    blurb:'Click for a peak or drag a ridge. Choose a height and finish, from snowcaps to red rock mesas.',
    facts:['Peaks taper before paths, water and buildings.','Choose Keep soil to lift the existing terrain without painting it.']});
  const shape = (op: 'raise' | 'lower' | 'level' | 'smooth', name: string, blurb: string, ic: IconId) => out.push({ key: 's:' + op, cat: 'height', name, price: 0, cost: 'By the tile', tool: { kind: 'sculpt', op }, pic: { icon: ic }, blurb, facts: ['Paths can follow gentle slopes. Buildings need flat ground and can level only a small bump.'] });
  shape('raise', 'Raise land', 'Drag to build a hill, one step at a time.', 'raise'); shape('lower', 'Lower land', 'Drag to dig down, one step at a time.', 'lower'); shape('level', 'Flatten land', 'Drag to make everything as high as the spot where you start.', 'flat'); shape('smooth', 'Smooth land', 'Drag over a steep bank to make it gentler. Go over it again for more.', 'smooth');
  for (const id of [...PATH_IDS].sort((a, b) => PATHS[a].cost - PATHS[b].cost)) { const d = PATHS[id]; out.push({ key: 'p:' + id, cat: 'paths', name: d.name, price: d.cost, cost: `${money(d.cost)} a tile`, tool: { kind: 'path', id }, pic: { kind: 'path', id }, research: d.research, blurb: d.appeal >= 3 ? 'Guests love walking on it.' : d.appeal >= 1 ? 'Looks good and lasts.' : d.appeal < 0 ? 'Not pretty, but quick to walk on.' : 'Simple and cheap.', facts: ['Guests stop to look wherever a path runs beside an exhibit.'] }); }
  for (const id of PROP_IDS) {
    const d = PROPS[id], garden = d.kind === 'garden';
    out.push({ key: 'r:' + id, cat: garden ? 'scenery' : d.kind === 'rock' ? 'rocks' : 'plants', name: d.name, price: d.cost, cost: money(d.cost), tool: { kind: 'prop', id }, pic: { kind: 'prop', id }, research: d.research, biomes: d.biomes, blurb:id==='sun_ledge'?'A flat perch for cats, mountain goats and basking reptiles.':garden ? 'Guests stop to admire it.' : `From ${join(d.biomes.filter(b => b !== 'garden').map(b => inline(BIOME[b])))}.`,
      facts: [id==='basking_branch'?'A living perch for emerald tree boas, chameleons and green iguanas. Leave room to climb aboard.':id==='sun_ledge'?'Leave dry ground beside it for landing.':'', BOUGHS[id] ? 'A low branch gives birds a perch.' : '', d.size === 2 ? 'Fills a whole tile.' : 'Four fit on a tile.', d.cover >= 0.45 ? 'Good to hide behind.' : '', d.shade >= 0.6 ? 'Gives plenty of shade.' : '', d.needs === 'tank' ? (d.salinity==='fresh'?'Freshwater tanks only.':'Saltwater tanks only.') : d.needs === 'water' ? (d.salinity==='fresh'?'Freshwater ponds only.':'Place on pond water.') : d.needs==='bank' ? (d.salinity==='fresh'?'Land or a freshwater pond.':'Land or a pond.') : d.needs === 'tidal' ? 'Plant in a saltwater pond or tank.' : d.needs === 'any' ? 'Use on land or in water.' : ''].filter(Boolean) });
  }
  for (const id of BUILDING_IDS) { const d = BUILDINGS[id]; if (d.role === 'entrance') continue; out.push({ key: 'u:' + id, cat: buildingTab(d), name: d.name, price: d.cost, cost: d.cost ? money(d.cost) : 'Free', tool: { kind: 'building', id }, pic: { kind: 'building', id }, research: d.research, blurb: d.blurb, facts: buildingFacts(d) }); }
  for (const id of PLACE_IDS) { const d = PLACES[id], b = placeBill(id); out.push({ key: 'k:' + id, cat: 'places', name: d.name, price: b.cost, cost: money(b.cost), tool: { kind: 'place', id }, pic: { ...d.pic, by: d.by.map(q => ({ kind: 'prop', id: q })) }, research: placeResearch(id)[0], blurb: `${d.blurb} ${d.tip}`, facts: [`${b.width} by ${b.depth} tiles. Upkeep ${money(b.upkeep)} a month.`, 'A path that is there already is kept.'] }); }
  for (const id of SPECIES_IDS) { const d = SPECIES[id]; if (!d) continue; out.push({ key: 'a:' + id, cat: d.group === 'marine' ? 'ocean' : d.group === 'prehistoric' ? 'dinos' : 'animals', name: d.name, price: d.cost, cost: money(d.cost), tool: { kind: 'animal', id }, pic: { kind: 'species', id }, research: d.research, blurb: d.designNote, facts: speciesFacts(d), species: id, biomes: [d.biome] }); }
  for (const id of Object.keys(ROLE) as StaffRole[]) out.push({ key: 'h:' + id, cat: 'staff', name: ROLE[id].name, price: 0, cost: `${money(api.WAGES[id])} a month`, tool: { kind: 'staff', id }, pic: { kind: 'staff', id }, blurb: ROLE[id].blurb, facts: [`${ROLE[id].does}.`] });
  out.push({ key: 'c:paint', cat: 'colors', name: 'Paint brush', price: 0, cost: 'Free', tool: { kind: 'paint' }, pic: { icon: 'brush' }, blurb: 'Paint a building, or the whole fence of an exhibit.', facts: ['Pick a main color and an accent. You can always undo.'] });
  out.push(...PRINT_TOOLS);
  return cache = out;
}
/** With the player's own blueprints, which come and go, and the examples after them. */
export const everyItem = (): Item[] => [...allItems(), ...libraryItems(), ...starterItems()];
const byKey = new Map<string, Item>();
export function itemOf(key: string): Item | undefined { if (key.startsWith('bp:')) return printItemOf(key.slice(3)); if (!byKey.size) for (const i of allItems()) byKey.set(i.key, i); return byKey.get(key); }
/** The item a tool came from. A building being moved, or an animal picked up, came from none. */
export function itemOfTool(t: Tool | null): Item | undefined {
  if (!t) return undefined;
  if (t.kind === 'copy') return itemOf(t.move ? 'bc:move' : 'bc:copy'); if (t.kind === 'stamp') return printItemOf(t.id);
  const pre: Partial<Record<Tool['kind'], string>> = { barrier: 'b:', terrain: 't:', path: 'p:', prop: 'r:', building: 'u:', place: 'k:', animal: 'a:', staff: 'h:' };
  return t.kind === 'paint' ? itemOf('c:paint') : t.kind === 'sculpt' ? itemOf('s:' + t.op) : pre[t.kind] && 'id' in t ? itemOf(pre[t.kind]! + t.id) : undefined;
}

/** Empty when it can be used now, otherwise the reason in one sentence. */
export function lockReason(sim: Sim, it: Item): string {
  if (it.species) { const c = sim.canBuy(it.species); return c.ok ? '' : c.reason ?? (it.research ? `Research ${researchName(it.research)} first.` : 'Not available here.'); }
  if (it.tool.kind === 'barrier' && sim.scenario.noBarriers?.includes(it.tool.id)) return 'Not allowed in this scenario.';
  if (it.tool.kind === 'building' && isTrophy(it.tool.id)) return trophyLock(sim.state);
  if (it.print) return it.tool.kind === 'stamp' && it.tool.move ? '' : printLock(sim, it.print, researchName);
  return it.research && !sim.unlocked({ research: it.research } as Unlockable) ? `Research ${researchName(it.research)} first.` : '';
}

/** What these animals think of it: 1 when somebody likes it and nobody minds, -1 when somebody dislikes it. With their exhibit, of one more of it in there as it is now. */
export function opinionOn(sim: Sim, it: Item, who: readonly SpeciesId[], exhibit?: number): -1 | 0 | 1 {
  const t = it.tool, what = t.kind === 'prop' ? { prop: t.id } : t.kind === 'building' && (it.cat === 'shelters' || it.cat === 'toys') ? { building: t.id } : t.kind === 'terrain' ? { terrain: t.id } : null;
  if (t.kind === 'animal') return neighborly(t.id, who); if (!what || it.cat === 'scenery') return 0;
  // Something they are fond of and have enough of is no reason for a long face: it just goes without one.
  let best: 0 | 1 = 0; for (const s of who) { const v = sim.liking(s, what, exhibit || undefined); if (v < 0 && !(exhibit && sim.liking(s, what) > 0)) return -1; if (v > 0) best = 1; } return best;
}
/** Would this animal get along with the ones that live there? Nobody has a view on a dolphin for the elephants: it is for another place altogether. */
function neighborly(id: SpeciesId, who: readonly SpeciesId[]): -1 | 0 | 1 {
  const s = SPECIES[id]; let best: 0 | 1 = 0;
  for (const o of who) { const q = SPECIES[o]; if (o === id) { best = 1; continue; } if ((s.water === 'aquatic') !== (q.water === 'aquatic')) return 0; if (s.prey.includes(o) || q.prey.includes(id)) return -1; if (s.mixes.includes(o) || q.mixes.includes(id)) best = 1; }
  return best;
}
/** Will this fence hold the animal? */
export const fenceHolds = (id: keyof typeof BARRIERS, s: SpeciesDef) => { const d = BARRIERS[id]; return d.height >= s.jump && d.strength >= s.force && !(s.climbs && d.climbable && d.height < 4) && (pinniped(s.id)||!!d.tank === (s.water === 'aquatic')); };
/** Does this ground, plant or building suit the species? Fences suit when they hold it. */
export const suits = (sim: Sim, it: Item, s: SpeciesDef): boolean => it.tool.kind === 'barrier' ? fenceHolds(it.tool.id, s) : opinionOn(sim, it, [s.id]) > 0;

/** What a species likes best, as things to show pictures of: ground, plants, a rock, a roof and toys. What can be had today comes first. */
export function favorites(sim: Sim, s: SpeciesDef): Item[] {
  const open = (a: Item, b: Item) => Number(!!lockReason(sim, a)) - Number(!!lockReason(sim, b)), of = (cat: Category) => allItems().filter(i => i.cat === cat && opinionOn(sim, i, [s.id]) > 0);
  const ground = Object.entries(s.terrain).sort((a, b) => (b[1] ?? 0) - (a[1] ?? 0)).slice(0, 2).map(([id]) => itemOf('t:' + id)!), only = (i: Item) => i.biomes!.length;
  const post = (i: Item) => Number(isTreetop(s.id) && i.tool.kind === 'building' && isPost(i.tool.id));      // what they cannot do without comes before a ball
  return [...ground, ...(s.foliage >= 0.05 ? of('plants').sort((a, b) => open(a, b) || only(a) - only(b)).slice(0, 2) : []), ...(s.rocks > 0 ? of('rocks').sort((a, b) => open(a, b) || Number(b.biomes!.includes(s.biome)) - Number(a.biomes!.includes(s.biome))).slice(0, 1) : []), ...of('shelters').sort(open).slice(0, 1), ...of('toys').sort((a, b) => open(a, b) || post(b) - post(a)).slice(0, 1)];
}
/** Animals to show beside a thing because they like it, or because the fence holds them. The ones in the zoo come first. */
export function fans(sim: Sim, it: Item, most = 6): SpeciesId[] {
  const here = new Set(sim.state.animals.map(a => a.species));
  const pool = it.tool.kind === 'barrier' ? FENCE_TESTERS : SPECIES_IDS.filter(id => SPECIES[id]&&(SPECIES[id].group!=='cryptid'||here.has(id)));
  return [...pool].filter(id => suits(sim, it, SPECIES[id])).map(id => ({ id, n: (here.has(id) ? 1000 : 0) + (it.tool.kind === 'barrier' ? FENCE_TESTERS.indexOf(id) * 20 + (sim.canBuy(id).ok ? 30 : 0) : SPECIES[id].popularity + (sim.canBuy(id).ok ? 200 : 0)) })).sort((a, b) => b.n - a.n).slice(0, most).map(x => x.id);
}
/** From meek to mighty, and shown the other way round: one glance at who stays in says how strong a fence is. */
const FENCE_TESTERS: SpeciesId[] = ['zebra', 'giraffe', 'kangaroo', 'gray_wolf', 'lion', 'gorilla', 'brown_bear', 'elephant', 'tyrannosaurus', 'dolphin', 'reef_shark', 'sea_turtle'];
export const coverWord = (n: number) => level(n, ['none', 'a little', 'good', 'great']);
/** What else players call some things that are not said in their names. */
const ALSO: Record<string, string> = {
  'u:termite_feeder': 'termite mound ants insect enrichment', 'u:browse_rack': 'branches leaves giraffe enrichment', 'u:scent_log': 'cat smell enrichment', 'u:lure_reel': 'chase run sprint cheetah exercise enrichment', 'u:climbing_pole': 'ropes treetops', 'u:treetop_tower': 'ropes climbing basket', 'u:hot_spring': 'onsen bath', 'u:exhibit_sign': 'signs words', 'u:welcome_arch': 'signs banner words', 'u:award_trophy': 'awards prize cup plaque statue', 'c:paint': 'schemes', 'bc:copy': 'duplicate',
};
function also(it: Item) {
  if (it.print) {
    const animals = it.print.rooms.flatMap(r => r.community ?? (r.species ? [r.species] : []));
    return [it.key.startsWith('bp:e') ? 'examples' : '', it.key.startsWith('bp:edistrict') ? 'districts' : '',
      ...animals.map(id => SPECIES[id].name + ' ' + SPECIES[id].plural)].join(' ');
  }
  return ALSO[it.key] ?? (it.tool.kind === 'path' ? 'curves borders edging plazas round' : '');
}
/** Every word asked for has to begin a word of the name: "lab" is a laboratory, and no part of a slab. */
const indexed = new WeakMap<Item,string>();
const words = (s:string) => ' ' + s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
export function matches(it:Item,q:string) {
  let t = indexed.get(it);
  if (t === undefined) {
    const sp = it.species ? SPECIES[it.species] : undefined;
    t = words([it.name, sp?.plural, sp?.latin, sp?.range, sp && wildlifeSearch(sp), sp && fossilWords(sp),
      ...departments(it), ...(it.biomes??[]).map(b=>BIOME[b]),tabName(it.cat),also(it)].join(' '));
    // Library items acquire new metadata when edited and have short lifetimes.
    if (!it.print) indexed.set(it,t);
  }
  return words(q).trim().split(' ').every(w=>t!.includes(' '+w));
}

/** Shop departments are computed from the simulation data, including the animals' real habitat requirements. */
export function departments(i: Item): string[] {
  const tool = i.tool, habitats = (i.biomes ?? []).map(k => BIOME[k]);
  if (tool.kind === 'animal') {
    const a = SPECIES[tool.id];
    if (a.group === 'prehistoric') return fossilGroups(a);
    return [...habitats, ...animalGroups(a), ...(a.status === 'EN' || a.status === 'CR' || a.status === 'EW' ? ['Endangered'] : []),
      ...(a.water === 'swim' ? ['Swimmers'] : []), ...(a.mixes.length ? ['Mixed exhibits'] : [])];
  }
  if (tool.kind === 'prop' || tool.kind === 'terrain') habitats.push(...landscapeGroups(tool.id));
  if (tool.kind === 'prop') {
    const p = PROPS[tool.id];
    if (LANDMARKS.some(id=>id===tool.id))return ['Gardens','Landmarks'];
    if (p.kind === 'garden') return tool.id==='stone_lantern'||tool.id==='garden_pagoda'?['Gardens','Blossom Valley']:['Gardens'];
    const type = p.kind === 'tree' ? 'Trees' : p.needs === 'tank' || p.needs === 'tidal' ? 'Reef plants' : p.needs === 'water' || p.needs==='bank' ? 'Pond plants' : p.kind === 'shrub' ? 'Shrubs' : 'Grasses and flowers';
    return i.cat === 'plants' ? [type, ...(p.needs === 'tidal' ? ['Pond plants'] : []), ...(BOUGHS[tool.id] ? ['Perches'] : []), ...habitats] : habitats;
  }
  if (tool.kind === 'terrain') return TERRAIN[tool.id].water ? ['Water', ...habitats] : habitats;
  if (tool.kind !== 'building') return [];
  const role = BUILDINGS[tool.id].role;
  switch (role) {
    case 'ride': case 'show': return ['Rides and shows'];
    case 'house': case 'teach': case 'view': return ['Discovery and viewing'];
    case 'restroom': case 'firstaid': return ['Guest services'];
    case 'food': return ['Food'];
    case 'drink': return ['Drinks'];
    case 'shop': return ['Gifts and souvenirs'];
    case 'rest': case 'bin': case 'light': return ['Path furniture'];
    case 'decor': return ['Landmarks'];
    default: return i.cat === 'buildings' ? ['Staff and research'] : [];
  }
}
