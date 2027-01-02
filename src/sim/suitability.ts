import { naturalCurrent } from '../core/currents.ts';
import { addBed, addSite, beds, naturalEnrichment, type Features } from './natural-enrichment.ts';
import { pondMenu } from '../core/waterfowl.ts';
import { WATERFOWL_IDS } from '../content/ids.ts';
import { creditsShelter, fitsOpening, shelterFor } from '../core/shelter.ts';
import { AQUARIUM_FISH } from '../content/ids.ts';
import { homeSpecies, pinniped, beachAccess, beachIssue } from './coastal.ts';
// How well an exhibit suits a species, in parts a player can act on. Each part scores 0..100 and says, in a zookeeper's words, what would help.
import type { Sim, Animal, Building, SpeciesId, SpeciesDef, Suitability, SuitabilityPart, Exhibit, TerrainId, PropId, PropDef, BuildingId, BuildingDef, BarrierId } from '../core/types.ts';
import { SPECIES, TERRAIN, soilType, TERRAIN_IDS, PROPS, PROP_IDS, BUILDINGS, BUILDING_IDS, RESEARCH } from '../content/index.ts';
import { clamp } from '../core/grid.ts';
import { growsOn, tankPlant } from '../core/roots.ts';
import { buildStamp, grown, perSim } from './animal-memory.ts';
import { season } from './economy.ts';
import { canAdoptFamily, dependents, plannedNumber, plannedSpecies } from './adoption.ts';
import { spoken, withA } from './animal-names.ts';
import { FILTER_REACH, hasFilter } from './exhibits.ts';
import { helpFor, helpSays } from './staff-jobs.ts';
import { climbing } from './treetops.ts';
import { canBathe, springAccess, springAdvice, type SpringAccess } from './spring-access.ts';
import { courseFor, BLOCKED } from './lure-lane.ts';
import { isPost, isTreetop } from '../core/treetops.ts';

/* ------------------------------------------------------------------ what is in an exhibit */
export interface Facts {
  stamp: number; tiles: number;
  ground: Record<string, number>;               // tiles per terrain
  props: Map<PropId, number>;                   // how many of each
  rocks: number; relief: number; shade: number; // shade summed over tiles
  shelters: { id: number; def: BuildingDef }[];
  toys: Set<BuildingId>;
  features: Features;
  springs?: SpringAccess[];
  reels?: Building[];
  posts?: number;                               // climbing poles the player is only holding
}
const factCache = perSim(() => new Map<number, Facts>());
/** Everything about an exhibit that only changes when somebody builds. */
export function facts(s: Sim, ex: Exhibit): Facts {
  const stamp = buildStamp(s), cache = factCache(s), known = cache.get(ex.id);
  if (known && known.stamp === stamp) return known;
  const w = s.state.world, f: Facts = { stamp, tiles: ex.tiles.length, ground: {}, props: new Map(), rocks: 0, relief: 0, shade: 0, shelters: [], toys: new Set(), features:beds() };
  let lo = 255, hi = 0;
  const buildings = new Set<number>();
  for (const t of ex.tiles) {
    const id = soilType(TERRAIN_IDS[w.terrain[t]]), x = t % w.w, y = (t / w.w) | 0, row = w.w + 1, v0 = y * row + x;
    f.ground[id] = (f.ground[id] ?? 0) + 1;
    for (const q of [v0, v0 + 1, v0 + row, v0 + row + 1]) { const l = w.heights[q]; if (l < lo) lo = l; if (l > hi) hi = l; }
    let shade = 0, clear = !s.d.buildingAt[t];
    const wet=ex.tank||id==='fresh'||id==='salt';
    for (const p of s.d.propsAt.get(t) ?? []) {
      const def = PROPS[p.def];
      f.props.set(p.def, (f.props.get(p.def) ?? 0) + 1);
      if (def.kind === 'rock') {
        f.rocks += def.size;
        if(def.size===2)clear=false;
      } else if(clear) (wet?f.features.water:f.features.land).add(p.def);
      shade += def.shade * (def.size === 2 ? 2 : 0.6); // a whole-tile tree also shades its neighbours
    }
    const b = s.d.buildingAt[t];
    if (b) { buildings.add(b); const def = BUILDINGS[s.d.byId.building(b)?.def ?? 'bin']; if (def.shelter) shade += 1; }
    if(clear&&!wet)f.features.paint.add(TERRAIN_IDS[w.terrain[t]]);
    f.shade += Math.min(2, shade);
  }
  f.relief = ex.tiles.length ? hi - lo : 0;
  for (const id of buildings) {
    const b = s.d.byId.building(id);
    if (!b) continue;
    const def = BUILDINGS[b.def];
    if (def.shelter) f.shelters.push({ id, def });
    if (def.enrich) f.toys.add(b.def);
    if (b.def === 'lure_reel') (f.reels ??= []).push(b);
    if (b.def === 'hot_spring') (f.springs ??= []).push(springAccess(s, b));
  }
  if (cache.size > s.state.exhibits.length + 8) cache.clear();
  cache.set(ex.id, f);
  return f;
}

/* ------------------------------------------------------------------ words */
const NUMBER = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
export const count = (n: number) => NUMBER[n] ?? String(n);
const upper = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
/** Common names keep only the capitals that belong to proper nouns. */
const PROPER = /^(African|American|Colorado|Douglas|French|Irish|Italian|Japanese|Joshua|Lebanon)$/;
const lower = (t: string) => t.replace(/[A-Za-z]+/g, w => (PROPER.test(w) ? w : w.toLowerCase()));
const list = (a: string[], word = 'and') => (a.length < 2 ? a[0] ?? '' : `${a.slice(0, -1).join(', ')} ${word} ${a[a.length - 1]}`);
/** "about six", or "one": nobody says "about one". */
const some = (n: number) => (n > 2 ? `about ${count(n)}` : count(n));
/** Names that do not take an s at the end. */
const MASS = /(grass|bamboo|scrub|bluestem|spinifex|kelp|coral|papyrus|campion|reed|reeds|eelgrass|horsetail|poppies|lupines|angel wings|sea oats|algae)$/;
export function plants(n: number, id: PropId): string {
  const name = lower(PROPS[id].name);
  if (/columns$/.test(name)) return n === 1 ? `stack of ${name}` : `stacks of ${name}`;
  if (/crystals$/.test(name)) return n === 1 ? `cluster of ${name}` : `clusters of ${name}`;
  if (n > 1 && / of /.test(name)) return name.replace(' of ', 's of ');      // birds of paradise
  if (PROPS[id].kind === 'rock') return n === 1 ? name : /ony$/.test(name) ? name.replace(/y$/, 'ies') : /(sh|ch|x)$/.test(name) ? `${name}es` : /shelf$/.test(name) ? name.replace(/f$/, 'ves') : `${name}s`;
  if (MASS.test(name)) return n === 1 ? `clump of ${name}` : `clumps of ${name}`;
  if (n === 1) return name;
  return /[^aeiou]y$/.test(name) ? `${name.slice(0, -1)}ies` : /(s|sh|ch|x)$/.test(name) ? `${name}es` : `${name}s`;
}
const HERD: Partial<Record<SpeciesId, string>> = {
  scottish_wildcat:'pair',sand_cat:'pair',canada_lynx:'pair',great_grey_owl:'pair',roadrunner:'family',
  brush_tailed_porcupine:'family',cape_porcupine:'family',sable:'pair',european_badger:'family',
  binturong:'family',fallow_deer:'herd',addax:'herd',bairds_tapir:'family',
  gaur:'herd',nilgai:'herd',chital:'herd',blackbuck:'herd',sloth_bear:'family',fishing_cat:'family',painted_stork:'flock',lion_tailed_macaque:'troop',
  bighorn:'herd',elk:'herd',whitetail:'herd',coyote:'pack',sandhill_crane:'flock',wild_turkey:'flock',american_badger:'family',trumpeter_swan:'flock',
  ...Object.fromEntries(WATERFOWL_IDS.map(id=>[id,'flock'])),
  eland:'herd',waterbuck:'herd',wild_ass:'herd',guineafowl:'flock',honey_badger:'pair',sulcata:'group',aardwolf:'pair',amur_tiger:'pair',
  gerenuk: 'herd', pallas_cat: 'pair', crested_porcupine: 'family', japanese_macaque: 'troop',
  ceratosaurus: 'group', acrocanthosaurus: 'pair', yutyrannus: 'group', gallimimus: 'flock', citipati: 'flock',
  archelon: 'group', plesiosaurus: 'group', tylosaurus: 'pair', shonisaurus: 'group',
  basilosaurus: 'pair', livyatan: 'pair', helicoprion: 'group', xiphactinus: 'school',
  leedsichthys: 'school', asteroceras: 'group', anomalocaris: 'group', eurypterus: 'group',
  red_river_hog: 'group', dromedary: 'herd', sable_antelope: 'herd', mountain_goat: 'herd',
  dhole: 'pack', bat_eared_fox: 'family', wolverine: 'pair', coati: 'band',
  skunk: 'family', armadillo: 'group', pangolin: 'pair', snowshoe_hare: 'group',
  king_cobra: 'pair', anaconda: 'group', reticulated_python: 'group', rattlesnake: 'group',
  gila_monster: 'group', frilled_lizard: 'group', panther_chameleon: 'group', green_iguana: 'group',
  leopard_gecko: 'group', blue_tongue: 'group', radiated_tortoise: 'group', snapping_turtle: 'group',
  blue_whale: 'pod', commerson: 'pod', sand_tiger: 'group', wobbegong: 'group',
  ...Object.fromEntries(AQUARIUM_FISH.map(id=>[id,'school'])),
  spinner_dolphin:'pod',risso:'pod',fur_seal:'colony',hawksbill:'group',blue_ring:'group',sea_nettle:'bloom',
  motoro:'group',epaulette:'group', arapaima:'group',arowana:'group',ribbon_eel:'group',blue_ram:'pair',mandarinfish:'pair',
  red_crowned_crane:'pair',sika_deer:'herd',golden_pheasant:'flock',tanuki:'family',
  forest_elephant:'herd',wild_water_buffalo:'herd',giant_forest_hog:'family',basking_shark:'group',wels_catfish:'group',giant_oarfish:'group',
  dreadnoughtus:'herd',carcharodontosaurus:'pair',ouranosaurus:'herd',regaliceratops:'herd',gigantoraptor:'pair',sauropelta:'herd',
  dragon:'pair',griffin:'pair',unicorn:'herd',phoenix:'pair',nine_tailed_fox:'family',hydra:'pair',kraken:'pair',hippocampus:'herd',
  golden_takin:'herd',golden_snub_nosed_monkey:'troop',koi:'school',giant_salamander:'pair',
  bobcat:'pair', jackrabbit:'group', ringtail:'pair', gambels_quail:'flock',
  quokka:'family', numbat:'pair', tree_kangaroo:'family', proboscis_monkey:'troop', crowned_pigeon:'flock', bali_myna:'flock',
  irrawaddy:'pod', bowmouth:'group', cowfish:'group', porcupinefish:'group', spiny_lobster:'group', spotted_jelly:'bloom',
  bowhead_whale:'pod', elasmotherium:'group', irish_elk:'herd',
  right_whale:'pod', fin_whale:'pod', gray_whale:'pod', pilot_whale:'pod', mako:'group', great_hammerhead:'group',
  sumatran_tiger:'pair', harpy_eagle:'pair', fossa:'pair',
  humboldt_penguin:'colony', lowland_tapir:'family', tufted_capuchin:'troop', black_howler:'troop', atlantic_horseshoe_crab:'group', quetzalcoatlus:'flock',
  southern_viscacha:'colony', huemul:'herd',chilean_flamingo:'flock',darwins_fox:'family',kodkod:'pair',south_american_sea_lion:'colony',
  guanaco:'herd', patagonian_mara:'colony', lesser_rhea:'flock', southern_pudu:'herd', culpeo:'pair',
  blue_footed_booby:'colony', elephant_seal:'colony', hamadryas_baboon:'troop',
  axolotl:'group', anglerfish:'pair', frogfish:'pair',
  javan_rhino:'crash', sumatran_rhino:'crash', amur_leopard:'pair', crab_raccoon:'family', ground_pangolin:'pair', echidna:'group', mole_rat:'colony',
  american_kestrel:'pair', kestrel:'pair', california_condor:'flock', andean_condor:'flock', brown_pelican:'squadron', australian_pelican:'squadron', kiwi:'pair',
  tuatara:'pair', thorny_devil:'group', jacksons_chameleon:'pair', emerald_boa:'pair', gaboon_viper:'pair', box_turtle:'group', mata_mata:'group', spectacled_caiman:'bask', saltwater_crocodile:'bask',
  jackalope:'colony', sasquatch:'family', yeti:'family', nessie:'pod',
  moray: 'group', seahorse: 'group', cuttlefish: 'group', spider_crab: 'group',
  mahi: 'school', wrasse: 'group', moorish_idol: 'school', triggerfish: 'pair',
  prairie_dog: 'colony', emu: 'flock', pacific_dolphin: 'pod', harbor_seal: 'colony', bluefin: 'school', bluespot: 'school', ichthyosaurus: 'pod',
  black_rhino: 'pair', pygmy_hippo: 'pair', maned_wolf: 'pair', caracal: 'pair', serval: 'pair', ocelot: 'pair', shoebill: 'pair', secretary_bird: 'pair',
  platypus: 'pair', pelican: 'flock', leafy_seadragon: 'group',
  arctic_fox: 'family', beaver: 'family', river_otter: 'family', wallaby: 'family', wombat: 'family', spectacled_bear: 'family',
  patas: 'troop', red_ruffed: 'troop',
  siamang: 'family', spider_monkey: 'troop', golden_lion_tamarin: 'family', two_toed_sloth: 'group',
  puffin: 'colony', marine_iguana: 'colony',
  hyacinth: 'flock', cockatoo: 'flock', lorikeet: 'flock', toucan: 'flock',
  hornbill: 'pair', kookaburra: 'family', kingfisher: 'pair', bald_eagle: 'pair',
  peregrine: 'pair', barn_owl: 'family', snowy_owl: 'pair', eagle_owl: 'pair',
  scarlet_ibis: 'flock', macaw: 'flock',
  alligator: 'group', gharial: 'group', leopard_seal: 'group', thresher: 'group', giant_squid: 'group', nautilus: 'group', liopleurodon: 'group',
  lionfish: 'school', clownfish: 'school', blue_tang: 'school', lemon_shark: 'school', dunkleosteus: 'school',
  moon_jelly: 'bloom',
  dugong: 'pod', vaquita: 'pod', sperm_whale: 'pod',
  utahraptor: 'pack', giganotosaurus: 'pack', baryonyx: 'pack',
  narwhal: 'pod', humpback: 'pod', eagle_ray: 'school', marlin: 'school', painted_dog: 'pack', red_fox: 'family', fennec: 'family', crowned_crane: 'flock', raccoon: 'family', ribbon_seal: 'colony',
  lion: 'pride', cheetah: 'group', ostrich: 'flock', warthog: 'group', gorilla: 'troop', lemur: 'troop', orangutan: 'family', gray_wolf: 'pack', flamingo: 'flock', kangaroo: 'mob', penguin: 'colony', peafowl: 'flock',
  dolphin: 'pod', beluga: 'pod', sea_lion: 'colony', sea_otter: 'raft', hammerhead: 'school', velociraptor: 'pack', smilodon: 'pride', dodo: 'flock', brown_bear: 'group', capybara: 'group', crocodile: 'group', giant_tortoise: 'group', manta_ray: 'group', reef_shark: 'group', hippo: 'pod',
  mandrill: 'troop', chimpanzee: 'troop', meerkat: 'mob', hyena: 'clan', orca: 'pod', emperor_penguin: 'colony', black_bear: 'group', great_white: 'group', leopard: 'group', black_panther: 'group',
};
export const herdWord = (id: SpeciesId) => HERD[id] ?? 'herd';

/* ------------------------------------------------------------------ choosing what to recommend */
/** Arctic swimmers also take the plants of the cold coast. */
const abyssal=new Set<PropId>(['tube_worms','glass_sponge','sea_pen','wire_coral','black_coral','blue_sponge','sponge','feather_star','sea_lace','boulder','basalt_columns','obsidian','slate']);
export const suits = (def: PropDef, sp: SpeciesDef) => sp.id==='anglerfish'?abyssal.has(def.id):def.biomes.includes(sp.biome) || (sp.water === 'aquatic' && sp.biome === 'polar' && def.biomes.includes('coast'));
/** Can this prop stand in the exhibit at all? */
const fits = (p: PropDef, tank: boolean, sp: SpeciesDef) => {
  if (tank) return tankPlant(p,sp.salinity ?? 'salt');
  return growsOn(p, null) || (!!sp.terrain.salt && growsOn(p, 'salt')) || (!!sp.terrain.fresh && growsOn(p, 'fresh'));
};
/** How much greenery one plant brings. Cover is what an animal can hide behind. A whole-tile tree fills the picture twice as well as that. */
export const leafOf = (def: PropDef) => (def.kind === 'rock' || (def.relic && !def.cover) ? 0 : def.cover * def.size);
/** Greenery per tile a species likes best. Half a plant to a tile is a jungle already. */
const LUSH = 0.5;
export const idealLeaf = (sp: SpeciesDef) => sp.foliage * LUSH;
/** Greenery up to this much per tile is fine. Past it a species that likes open ground minds. The ones from the jungle hardly know what too much is. */
export const plenty = (sp: SpeciesDef) => idealLeaf(sp) * 1.5 + 0.03 + 2.5 * Math.max(0, sp.foliage - 0.2);
/** Props of the right biome the player can place today, the ones that do most for their price first. Falls back to locked ones, so advice never runs dry. */
const wantCache = perSim(() => ({ done: -1, lists: new Map<string, PropDef[]>() }));
function wanted(s: Sim, sp: SpeciesDef, tank: boolean, rock: boolean): PropDef[] {
  const c = wantCache(s), done = s.state.research.done.length, key = `${sp.id}${tank ? '~' : ''}${rock ? '^' : ''}`;
  if (c.done !== done) { c.done = done; c.lists.clear(); }
  let l = c.lists.get(key);
  if (!l) c.lists.set(key, l = shortlist(s, sp, tank, rock));
  return l;
}
function shortlist(s: Sim, sp: SpeciesDef, tank: boolean, rock: boolean): PropDef[] {
  const all = PROP_IDS.map(id => PROPS[id]).filter(p => (p.kind === 'rock') === rock && p.kind !== 'garden' && suits(p, sp) && fits(p, tank, sp));
  const open = all.filter(p => s.unlocked(p)), worth = (p: PropDef) => (rock ? p.size : leafOf(p)) / p.cost;
  return (open.length ? open : all).sort((a, b) => worth(b) - worth(a) || a.cost - b.cost);
}
const nodeOf = (id: string | undefined) => RESEARCH.find(r => r.id === id);
/** What to say when nothing that would do is for sale yet. */
const first = (id: string | undefined) => { const n = nodeOf(id); return n ? ` Research "${n.name}" first.` : ''; };
/** Buildings of a kind that would do, by name, with what to research when none of them can be bought. */
function offer(s: Sim, ids: BuildingId[]): { what: string; after: string } {
  const open = ids.filter(id => s.unlocked(BUILDINGS[id])), pick = open.length ? open.slice(0, 2) : ids.slice(0, 1);
  return { what: list(pick.map(id => withA(lower(BUILDINGS[id].name))), 'or'), after: open.length ? '' : first(BUILDINGS[ids[0]]?.research) };
}

/* ------------------------------------------------------------------ the score */
/** Floor space of a shelter one animal takes. A zebra is about 1, an elephant 3, a diplodocus 11. */
export const shelterUnits = (sp: SpeciesDef) => Math.max(0.4, 1.5 * sp.size ** 1.6);
/** Toys in the catalog that a species cares for. */
const likes = (id: SpeciesId) => BUILDING_IDS.filter(b => { const d = BUILDINGS[b]; return !!d.enrich && (d.likes === 'all' || (d.likes?.includes(id) ?? false)); });
const LIKES = new Map<SpeciesId, BuildingId[]>();
export function likedToys(id: SpeciesId): BuildingId[] { let l = LIKES.get(id); if (!l) { l = likes(id); const best = (b: BuildingId) => isTreetop(id) ? isPost(b) : id === 'japanese_macaque' && b === 'hot_spring'; l = [...l.filter(best), ...l.filter(b => !best(b))]; LIKES.set(id, l); } return l; }      // what a species is known for comes first: ropes in the treetops, a hot spring for a macaque

const COLD = { continental: 1, temperate: 0.85, coastal: 0.55, arid: 0.4, tropical: 0 } as const;
const HEAT = { arid: 1, tropical: 0.85, continental: 0.75, temperate: 0.6, coastal: 0.45 } as const;

/** Who shares the exhibit: heads per species, young counted by how much room they take. */
interface Company { species: SpeciesId; adults: number; young: number }
interface Case { s: Sim; ex: Exhibit; f: Facts; sp: SpeciesDef; own: Company; others: Company[] }
type Judged = { score: number; activities?:string[]; advice: string | (() => string) } | null; // null = the part does not apply to this species. Advice that has to look things up is only worked out when somebody wants it

function company(s: Sim, ex: Exhibit, herd = s.d.animalsIn(ex.id)): Map<SpeciesId, Company> {
  const by = new Map<SpeciesId, Company>();
  for (const a of herd) {
    let c = by.get(a.species);
    if (!c) { c = { species: a.species, adults: 0, young: 0 }; by.set(a.species, c); }
    if (grown(s, a)) c.adults++; else c.young++;
  }
  return by;
}
export function plannedCounts(ex:Exhibit,ids=plannedSpecies(ex)){
  return new Map(ids.map(id=>[id,plannedNumber(id,ex.groups)]));
}

/** Fill only missing groups. Existing animals use their actual ages, even
 * while the player edits a different group's arrival in the same dialog. */
function completePlan(by:Map<SpeciesId,Company>,ex:Exhibit,counts=plannedCounts(ex),
  family=!!ex.family){
  for(const [species,count] of counts){
    if(by.has(species))continue;
    const choice=ex.groups?.[species];
    const young=choice?dependents(choice):Number(family&&count>1&&canAdoptFamily(species));
    by.set(species,{species,adults:count-young,young});
  }
  return by;
}

const roomFor = (sp: SpeciesDef, c: Company) => sp.space + sp.spaceEach * Math.max(0, c.adults + c.young * 0.5 - 1);

/** Satisfy the most space-demanding group in the exhibit. The designer
 * reserves room for adults. A live assessment uses each animal's age.
 * Without `planned`, only the animals named count, and not those still to come. */
export function exhibitRoom(s:Sim,ex:Exhibit,herd=s.d.animalsIn(ex.id),planned=true){
  const by=company(s,ex,herd),groups=[...(planned?completePlan(by,ex):by).values()];
  return {now:roomOf(groups),grown:roomOf(groups.map(c=>({...c,adults:c.adults+c.young,young:0})))};
}
function roomOf(groups:readonly Company[]){
  let sum=0,largest=0;
  for(const c of groups){
    const n=roomFor(SPECIES[c.species],c);
    sum+=n;largest=Math.max(largest,n);
  }
  return Math.ceil((sum+largest)/2);
}
/** The same for grown herds of these sizes. */
export const roomForSizes=(sizes:ReadonlyMap<SpeciesId,number>)=>roomOf([...sizes].map(([species,adults])=>({species,adults,young:0})));
/** "The lions", or "The lion" when it is on its own. */
const They = (c: Case) => { const [one, many] = spoken(c.sp.id); return `The ${c.own.adults + c.own.young > 1 ? many : one}`; };
const several = (c: Case) => c.own.adults + c.own.young > 1;

const PARTS: { key: SuitabilityPart['key']; label: string; weight: number; judge: (c: Case) => Judged }[] = [
  { key: 'terrain', label: 'Terrain', weight: 26, judge: ground },
  { key: 'foliage', label: 'Plants', weight: 15, judge: planting },
  { key: 'rocks', label: 'Rocks', weight: 5, judge: rocks },
  { key: 'relief', label: 'Hills', weight: 3, judge: relief },
  { key: 'space', label: 'Space', weight: 15, judge: room },
  { key: 'water', label: 'Water', weight: 7, judge: water },
  { key: 'shelter', label: 'Shelter', weight: 8, judge: shelter },
  { key: 'social', label: 'Friends', weight: 12, judge: social },
  { key: 'company', label: 'Neighbors', weight: 6, judge: neighbors },
  { key: 'climate', label: 'Weather', weight: 6, judge: climate },
  { key: 'enrichment', label: 'Enrichment', weight: 8, judge: enrichment },
];
/** Terrain and plants together are the habitat. A lion on a lawn is a lion on a lawn, however nice its cave: the wrong habitat takes up to this share off the whole score. */
const HABITAT = 0.35;
const HUNTED = 0.5;                     // and living next to something that wants to eat you halves it
const FOREIGN = 1.5;                    // ground that is no part of the mix at all does more harm than too much of what is
const NEARLY = 0.9;                     // a mix this close to the ideal counts as right

/** Past 1 things still get worse, only ever more slowly. Nothing is so bad that one more wrong tree, or one less, would go unnoticed. */
const over = (x: number) => (x <= 0 ? 0 : x <= 1 ? x : 1 + Math.log(x));
/** The same at the low end of the score: it nears nought and never gets there. */
const floored = (x: number, from: number) => (x >= from ? Math.min(1, x) : from * from / (2 * from - x));

function ground(c: Case): Judged {
  const { f, sp } = c, ideal = Object.entries(sp.terrain) as [TerrainId, number][];
  if (!ideal.length || !f.tiles) return null;
  let off = 0;
  const short: { id: TerrainId; n: number }[] = [], over: { id: TerrainId; n: number }[] = [];
  for (const id of new Set<TerrainId>([...ideal.map(e => e[0]), ...(Object.keys(f.ground) as TerrainId[])])) {
    const want = sp.terrain[id] ?? 0, have = (f.ground[id] ?? 0) / f.tiles, gap = Math.round((want - have) * f.tiles);
    off += Math.abs(want - have) * (want ? 1 : FOREIGN);
    if (gap > 0) short.push({ id, n: gap }); else if (gap < 0) over.push({ id, n: -gap });
  }
  short.sort((a, b) => b.n - a.n); over.sort((a, b) => b.n - a.n);
  const score = 100 * floored((1 - off / 2) / NEARLY, 0.1), name = (id: TerrainId) => lower(TERRAIN[id].name);
  if (!short.length) return { score, advice: '' };
  const [a, b] = short, tiles = (n: number) => `${some(n)} more tile${n === 1 ? '' : 's'}`;
  return { score, advice: `${They(c)} would like ${tiles(a.n)} of ${name(a.id)}${b ? ` and ${some(b.n)} of ${name(b.id)}` : ''}${over.length && over[0].n >= a.n * 0.6 ? `, and less ${name(over[0].id)}` : ''}.` };
}

/** Greenery per tile, and how much of it is from the wrong part of the world. */
export function greenery(f: Facts, sp: SpeciesDef): { right: number; wrong: number; strangers: PropId[]; most: PropId | null } {
  let right = 0, wrong = 0, most: PropId | null = null, top = 0;
  const strangers: { id: PropId; c: number }[] = [];
  for (const [id, n] of f.props) {
    const p = PROPS[id], leaf = leafOf(p) * n;
    if (!leaf) continue;
    if (leaf>top || leaf===top&&most!==null&&id<most) { top = leaf; most = id; }
    if (suits(p, sp)) right += leaf; else { const c = Math.max(leaf, 0.25 * n); wrong += c; strangers.push({ id, c }); }
  }
  // Blueprints count by placement order and the park counts by tile.
  // Round off floating-point summation noise before judging crowding.
  const average=(total:number)=>f.tiles?Math.round(total*1e7)/1e7/f.tiles:0;
  strangers.sort((a,b)=>b.c-a.c||a.id.localeCompare(b.id));
  return { right: average(right), wrong: average(wrong), strangers: strangers.map(x => x.id), most };
}
const BARE = 0.25;                      // what an exhibit without a leaf in it still gets, so that a wrong plant has something to spoil
function planting(c: Case): Judged {
  const { s, ex, f, sp } = c;
  if (!f.tiles) return null;
  const g = greenery(f, sp), ideal = idealLeaf(sp), most = plenty(sp), all = g.right + g.wrong;
  if (ideal <= 0 && !all) return { score: 100, advice: '' };
  const good = ideal <= 0 ? 1 : clamp(g.right / ideal, 0, 1), crowded = over((all - most) / (most + 0.1)), spoiled = over(g.wrong / Math.max(ideal, 0.05));
  const score = 100 * floored(BARE + (1 - BARE) * good - 0.6 * crowded - 0.55 * spoiled, BARE);
  if (good >= 1 && !crowded && spoiled <= 0.2) return { score, advice: '' };
  const grow = wanted(s, sp, ex.tank, false), many = spoken(sp.id)[1], open = grow.length ? s.unlocked(grow[0]) : true;
  if (crowded > 0 && 0.6 * crowded >= 0.55 * spoiled) {
    const word = g.most && PROPS[g.most].kind === 'tree' ? 'trees' : 'plants';
    return { score, advice: `There ${word === 'trees' ? 'are too many trees' : 'are too many plants'} in here for ${several(c) ? many : withA(spoken(sp.id)[0])}. Clear a few of them.` };
  }
  if (spoiled > 0.2 && g.strangers.length && 0.55 * spoiled >= (1 - BARE) * (1 - good) * 0.6) {
    const swap = grow[0] && open ? ` Try ${plants(2, grow[0].id)} instead.` : ' Take them out.';
    return { score, advice: `${upper(many)} do not like ${list(g.strangers.slice(0, 2).map(id => plants(2, id)), 'or')}.${swap}` };
  }
  if (good >= 1) return { score, advice: '' };
  if (!grow.length) return { score, advice: `${They(c)} would like more plants.` };
  const tree = grow.find(p => p.kind === 'tree'), lead = tree ?? grow[0], second = grow.find(p => p !== lead && p.kind !== 'tree') ?? grow.find(p => p !== lead);
  const per = second ? (leafOf(lead) + leafOf(second)) / 2 : leafOf(lead), n = Math.max(1, Math.round((ideal - g.right) * f.tiles / Math.max(0.05, per)));
  return { score, advice: `${They(c)} would like ${some(n)}${g.right > 0 ? ' more' : ''} ${second && n > 1 ? `${plants(2, lead.id)} or ${plants(2, second.id)}` : plants(n, lead.id)}.${open ? '' : first(grow[0].research)}` };
}

const TOO_ROCKY = 1.8;                  // times the rocks it wants, before they are in the way
function rocks(c: Case): Judged {
  const { s, ex, f, sp } = c;
  if (!f.tiles) return null;
  let right = 0;
  for (const [id, n] of f.props) if (PROPS[id].kind === 'rock' && suits(PROPS[id], sp)) right += PROPS[id].size * n;
  const want = sp.rocks * f.tiles / 10, need = Math.max(1, want), limit = Math.max(want * TOO_ROCKY, 1 + f.tiles / 12), excess = clamp((f.rocks - limit) / (limit + 1), 0, 1);
  if (excess > 0) return { score: 100 * (1 - 0.8 * excess), advice: `There are too many rocks in here for ${several(c) ? spoken(sp.id)[1] : withA(spoken(sp.id)[0])}.` };
  if (sp.rocks <= 0) return { score: 100, advice: '' };
  const score = 100 * clamp(right / need, 0, 1);
  if (right >= need) return { score, advice: '' };
  const best = wanted(s, sp, ex.tank, true)[0] ?? PROPS.boulder, n = Math.max(1, Math.round((need - right) / best.size));
  return { score, advice: `${They(c)} would like ${some(n)}${right > 0 ? ' more' : ''} ${plants(n, best.id)}.` };
}

function relief(c: Case): Judged {
  const { f, sp, ex } = c;
  if (sp.relief < 0.5 || ex.tank) return null;
  const score = 100 * (f.relief < sp.relief ? 0.4 + 0.6 * f.relief / sp.relief : 1 - clamp((f.relief - sp.relief - 3) / 5, 0, 0.5));
  if (f.relief > sp.relief) return { score, advice: `The ground is too steep for ${spoken(sp.id)[1]}. Flatten some of it.` };
  const n = Math.ceil(sp.relief - f.relief);
  return { score, advice: `${They(c)} would love a ${n > 2 ? 'big' : 'little'} hill to climb. Raise some ground by ${count(n)} level${n === 1 ? '' : 's'}.` };
}

function groundNeeded(c:Case){
  const {sp,own,others}=c;
  // Animals that get along use the same ground, so they only take up half of what they would want alone.
  let need = roomFor(sp, own);
  for (const o of others) need += 0.5 * roomFor(SPECIES[o.species], o);
  return need;
}
function room(c: Case): Judged {
  const {f,own,sp}=c,need=groundNeeded(c);
  const ratio = f.tiles / Math.max(1, need), short = Math.max(1, Math.ceil(need - f.tiles));
  return { score: 100 * clamp(ratio, 0, 1), advice: ratio >= 1 ? '' : `${They(c)} need${several(c) ? '' : 's'} ${some(short)} more tile${short === 1 ? '' : 's'} of space${own.adults > sp.groupMin ? '. Make the exhibit bigger, or move one out' : ''}.` };
}

function water(c: Case): Judged {
  const { ex, f, sp } = c, fresh = f.ground.fresh ?? 0, salt = f.ground.salt ?? 0, s = several(c) ? '' : 's';
  if (sp.water === 'none') return null;
  if (sp.water === 'aquatic') {
    if (!ex.tank) return { score: 0, advice: `${They(c)} need${s} a tank. Put aquarium glass all the way around.` };
    const match = !sp.salinity || ex.salinity === sp.salinity, score = ex.waterQuality * (match ? 1 : 0.35);
    if (!match) return { score, advice: `${They(c)} need${s} ${sp.salinity} water. Change the water in this tank.` };
    // Say what is missing, not everything a tank could ever want: a filter first, and then whoever looks after the water.
    return { score, advice: () => {
      const staff = helpFor(c.s, 'filter', ex.id), cloudy = 'The water is getting cloudy.';
      if (!hasFilter(c.s, ex)) return `${cloudy} Build a water filter within ${FILTER_REACH} tiles${staff.state === 'none' ? ' and hire a marine biologist' : ''}.`;
      const say = helpSays(c.s, 'filter', ex.id, 'them', staff);
      return say ? `${cloudy} ${say}` : '';
    } };
  }
  if (!ex.tank && pinniped(sp.id)) {
    const access=beachAccess(c.s,ex),problem=beachIssue(access);
    if(problem)return {score:0,advice:problem};
    const group=[c.own,...c.others.filter(o=>pinniped(o.species))].reduce((n,q)=>n+q.adults+q.young,0);
    const beach=Math.max(2,group*2),pool=Math.max(3,Math.round((sp.terrain.salt??.58)*f.tiles));
    const room=access.dry/beach,water=access.salt/(pool*NEARLY);
    const score=100*Math.min(room,water,1)*(.5+ex.waterQuality/200);
    const advice=room<Math.min(1,water)?'Widen the dry beach so everyone can rest together. Leave '+beach+' clear tiles beside the pool.':
      water<1?'Enlarge the saltwater pool to about '+pool+' tiles. Keep a dry bank for resting.':'Keep the pool clean and the beach open.';
    return {score,advice};
  }
  if (sp.water === 'drink') {
    if (fresh > 0 || ex.tank) return { score: 100, advice: '' };
    return { score: salt ? 30 : 35, advice: `${They(c)} need${s} a tile or two of fresh water to drink.${salt ? ' Salt water will not do.' : ''}` };
  }
  const kind = sp.salinity ?? 'fresh', right = kind === 'salt' ? salt : fresh, other = kind === 'salt' ? fresh : salt;
  const share = Math.max(0.12, (sp.terrain.fresh ?? 0) + (sp.terrain.salt ?? 0)), want = Math.max(3, Math.round(share * f.tiles));
  const amount = clamp((right + (sp.salinity ? 0.6 : 1) * other) / want / NEARLY, 0, 1), clean = right + other ? 0.5 + ex.waterQuality / 200 : 1;
  const score = 100 * amount * clean, n = Math.max(1, want - right);
  // Dirty water is only to blame when it costs more than the water that is missing.
  const more = `${They(c)} would like ${some(n)}${right ? ' more' : ''} tile${n === 1 ? '' : 's'} of ${kind} water to swim in.`;
  if (clean < 1 && 1 - clean >= 1 - amount) return { score, advice: () => { const say = helpSays(c.s, 'clean', ex.id); return say ? `The pool is dirty. ${say}` : amount < 1 ? more : 'The pool is still a little dirty. It clears up now that the exhibit is clean.'; } };
  return { score, advice: `${They(c)} would like ${some(n)}${right ? ' more' : ''} tile${n === 1 ? '' : 's'} of ${kind} water to swim in.` };
}

/** Shelter places of accepted kinds over the places wanted by everyone who would use them. */
function berths(c: Case, kinds: readonly string[]): { have: number; want: number } {
  let have = 0;
  for (const b of c.f.shelters) if (creditsShelter(c.sp,b.def,kinds)) have += b.def.capacity ?? 0;
  const heads = (x: Company) => x.adults + x.young * 0.5;
  let want = Math.max(1, heads(c.own)) * shelterUnits(c.sp);
  for (const o of c.others) { const sp = SPECIES[o.species]; if (sp.shelter.some(k => kinds.includes(k))) want += heads(o) * shelterUnits(sp); }
  return { have, want };
}
const SHELTERS = BUILDING_IDS.filter(id => BUILDINGS[id].shelter);
const roofs = (kinds: readonly string[],sp:SpeciesDef) => SHELTERS.filter(id => creditsShelter(sp,BUILDINGS[id],kinds));
function shelter(c: Case): Judged {
  if (!c.sp.shelter.length) return null;
  const { have, want } = berths(c, c.sp.shelter), score = 100 * clamp(have / want, 0, 1), o = offer(c.s, roofs(c.sp.shelter,c.sp));
  return { score, advice: have ? `The shelter is too small for all of them. Add another, like ${o.what}.${o.after}` : `${They(c)} would like ${o.what} to sleep in.${o.after}` };
}

/** Two animals that would rather live alone, and could be a couple. One too many by the sum, and said to be fine all the same. */
export const couple = (s: Sim, exhibit: number, id: SpeciesId): boolean => { const l = SPECIES[id].groupMax === 1 ? s.d.animalsIn(exhibit).filter(a => a.species === id && grown(s, a)) : []; return l.length === 2 && l[0].sex !== l[1].sex; };
function social(c: Case): Judged {
  // Young at their mother's side fill a group up but do not crowd it.
  const { sp, own, s, ex } = c, all = own.adults + own.young, [one, many] = spoken(sp.id);
  if (all < sp.groupMin) {
    const n = sp.groupMin - all, score = 100 * (0.15 + 0.85 * (all - 1) / Math.max(1, sp.groupMin - 1)) * (all > 1 ? 1 : 0.9);
    return { score, advice: all > 1 ? `${They(c)} would like ${count(n)} more in the ${herdWord(sp.id)}.` : `The ${one} is lonely. Adopt ${n === 1 ? 'another one' : `${count(n)} more`} to keep it company.` };
  }
  if (own.adults <= sp.groupMax) return { score: 100, advice: '' };
  const n = own.adults - sp.groupMax;
  return { score: 100 * clamp(1 - n / (sp.groupMax + 1) * 0.8, 0, 1), advice: sp.groupMax === 1 ? `${upper(many)} like to live alone${couple(s, ex.id, sp.id) ? ', though a pair is fine for having babies' : ''}. Move ${count(n)} to another exhibit.` : `There are too many ${many} in here. Move ${count(n)} to another exhibit.` };
}

function neighbors(c: Case): Judged {
  const { sp, others } = c;
  if (!others.length) return null;
  let worst = 100, advice = '';
  for (const o of others) {
    const q = SPECIES[o.species], name = spoken(q.id)[1], many = spoken(sp.id)[1];
    const [score, text] = q.prey.includes(sp.id) ? [0, `${They(c)} ${several(c) ? 'are' : 'is'} terrified. ${upper(name)} hunt ${many}! Move the ${name} out today.`]
      : sp.prey.includes(q.id) ? [35, `${upper(many)} hunt ${name}. Keep them in different exhibits.`]
      : sp.mixes.includes(q.id) || q.mixes.includes(sp.id) ? [100, '']
      : [55, `${upper(many)} and ${name} do not get along.${sp.mixes.length ? ` ${They(c)} would rather share with ${list(sp.mixes.slice(0, 2).map(m => spoken(m)[1]), 'or')}.` : ' Give them exhibits of their own.'}`];
    if (score < worst) { worst = score; advice = text; }
  }
  return { score: worst, advice };
}

function climate(c: Case): Judged {
  const { s, sp, f } = c, now = season(s), zone = s.state.climate;
  if (sp.coldHardy && sp.heatHardy || sp.water === 'aquatic') return null;
  const are = several(c) ? 'are' : 'is';
  let score = 100, advice = '';
  if (!sp.coldHardy && (now === 'winter' || now === 'autumn') && COLD[zone] > 0) {
    const { have, want } = berths(c, ['heated', 'great']), warm = clamp(have / want, 0, 1), o = offer(s, roofs(['heated', 'great'],sp));
    // Autumn is the warning: enough to show the advice, not enough to hurt.
    score = 100 - 100 * COLD[zone] * (1 - warm) * (now === 'winter' ? 1 : 0.32);
    advice = `${now === 'winter' ? `${They(c)} ${are} cold` : 'Winter is coming'}. Build ${o.what}${have ? ' with room for all of them' : ''}.${o.after}`;
  }
  if (!sp.heatHardy && (now === 'summer' || zone === 'tropical')) {
    const pool = ((f.ground.fresh ?? 0) + (f.ground.salt ?? 0)) / Math.max(1, f.tiles), shade = f.shade / Math.max(1, f.tiles);
    const cool = clamp(shade / 0.2 + (sp.water === 'swim' ? pool * 4 : pool) + (f.toys.has('ice_block') ? 0.3 : 0), 0, 1), hot = 100 - 100 * HEAT[zone] * (1 - cool);
    if (hot < score) {
      score = hot;
      const trees = wanted(s, sp, c.ex.tank, false).filter(p => p.shade >= 0.5).sort((a, b) => b.shade * b.size - a.shade * a.size), n = Math.max(1, Math.ceil((0.2 - shade) * f.tiles / 1.4));
      advice = trees.length ? `${They(c)} ${are} too hot. Plant ${some(n)} ${plants(n, trees[0].id)} for shade.` : `${They(c)} ${are} too hot. Build ${offer(s, ['lean_to']).what} or dig a pool.`;
    }
  }
  return { score, advice };
}

const DULL = 40;                        // for an exhibit without a single toy. Nice to have, not a must
const ENOUGH_TOYS = 2;
/** For those who live in the treetops the ropes come first by a long way, and count for more than toys do to anybody else. */
const ALOFT = 18;
function ropes(c: Case): Judged {
  const { s, ex, f, sp } = c; if (!isTreetop(sp.id)) return null;
  const up = climbing(s, ex.id, sp.id, f.posts), others = likedToys(sp.id).filter(id => !isPost(id)), toy = !others.length || others.some(id => f.toys.has(id));
  return { score: 0.86 * up.score + (toy ? 14 : 0), advice: up.advice ? `${They(c)} ${several(c) ? up.advice : up.advice.replace(/^have /, 'has ')}` : `${They(c)} would like something to play with. Try ${offer(s, others).what}.` };
}
function enrichment(c: Case): Judged {
  if (isTreetop(c.sp.id)) return ropes(c);
  const { s, f, sp } = c, all = likedToys(sp.id).filter(id=>c.ex.tank||BUILDINGS[id].place!=='tank');
  // New aquarium currents are alternatives. Existing tanks keep the same
  // variety goal that their owners built for before these were available.
  const full=Math.min(ENOUGH_TOYS,c.ex.tank?all.filter(id=>!naturalCurrent(id)).length:all.length);
  if (!full) return null;
  const blocked = f.springs && all.includes('hot_spring') && !f.springs.some(access => canBathe(access, sp.id));
  // The player can change the starting point without moving the reel.
  // Check it at scoring time using the same cached path as the runner.
  const obstructed = f.reels && all.includes('lure_reel') && !f.reels.some(b => courseFor(s,b));
  const activities=naturalEnrichment(sp,f.features,c.ex.tank);
  const have = activities.length+all.filter(id => f.toys.has(id) && !(blocked && id === 'hot_spring') && !(obstructed && id === 'lure_reel')).length;
  const score = DULL + (100 - DULL) * Math.min(1, have / full);
  const credit=activities.length?{activities}:{};
  if (blocked) return { score, ...credit, advice: springAdvice(f.springs![0]) };
  if (obstructed) return {score,...credit,advice:'Check the chase lure. '+BLOCKED};
  if(activities.length&&have>=full)return {score,activities,advice:''};
  const missing = all.filter(id => !f.toys.has(id)), o = missing.length ? offer(s, missing) : null;
  return { score, ...credit, advice: o ? `${They(c)} would like ${have ? 'something else' : 'something'} to play with. Try ${o.what}.${o.after}` : '' };
}

const NOTHING: Suitability = { score: 0, parts: [] };
const FINE = 75;                        // a part at this or better needs no advice, unless somebody asks for it
type FixedParts = Partial<Record<SuitabilityPart['key'], Judged>>;
/** While doing the daily rounds, reuse only the parts of an assessment
 * determined by this layout. A change to the park replaces its Facts.
 * Advice also depends on unlocks and on whether the animal has company. */
interface LayoutReading { edits: number; learned: number; plural: boolean; parts: FixedParts }
const readings = new WeakMap<Facts, Map<SpeciesDef, LayoutReading>>();
export function dailySuitability(s: Sim, a: Animal, ex?: Exhibit): Suitability {
  if (!ex) return NOTHING;
  const by = company(s, ex);
  const c = caseFor(s, ex, a.species, by, by.get(a.species) ?? { species: a.species, adults: 1, young: 0 });
  let list = readings.get(c.f);
  if (!list) readings.set(c.f, list = new Map());
  let old = list.get(c.sp);
  const learned = s.state.research.done.length, plural = several(c);
  if (!old || old.edits !== s.edits || old.learned !== learned || old.plural !== plural) {
    const parts: FixedParts = { terrain: ground(c), foliage: planting(c), rocks: rocks(c), relief: relief(c) };
    // A chase lure can be rerouted while its reel stays put.
    if (!c.f.reels) parts.enrichment = enrichment(c);
    list.set(c.sp, old = { edits: s.edits, learned, plural, parts });
  }
  return judge(c, FINE, old.parts);
}
function judge(c: Case, fine = FINE, fixed?: FixedParts): Suitability {
  const parts: SuitabilityPart[] = [];
  let sum = 0, total = 0, habitat = 0, home = 0, hunted = false;
  for (const p of PARTS) {
    const cached = fixed?.[p.key], r = cached === undefined ? p.judge(c) : cached;
    if (!r) continue;
    const score = clamp(r.score, 0, 100), high = p.key === 'enrichment' && isTreetop(c.sp.id), weight = high ? ALOFT : p.weight;
    parts.push({ key: p.key, label: high ? 'Ropes' : p.label, score, weight, ...(r.activities?{activities:r.activities}:{}), advice: score < fine ? (typeof r.advice === 'string' ? r.advice : r.advice()) : '' });
    sum += score * weight; total += weight;
    if (p.key === 'terrain' || p.key === 'foliage') { habitat += score * p.weight; home += p.weight; }
    if (p.key === 'company' && score <= 0) hunted = true;
  }
  for (const p of parts) p.weight = p.weight / total * 100;
  const fit = home ? habitat / home / 100 : 1;
  return { score: total ? sum / total * (1 - HABITAT * (1 - fit)) * (hunted ? HUNTED : 1) : 0, parts };
}
/** What the whole score would gain from each part being perfect, in the order of the parts. */
export function gains(fit: Suitability): number[] {
  const score = (up: number) => {
    let sum = 0, habitat = 0, home = 0;
    fit.parts.forEach((p, i) => { const v = i === up ? 100 : p.score; sum += v * p.weight / 100; if (p.key === 'terrain' || p.key === 'foliage') { habitat += v * p.weight; home += p.weight; } });
    return sum * (1 - HABITAT * (1 - (home ? habitat / home / 100 : 1))) * (fit.parts.some((p, i) => p.key === 'company' && p.score <= 0 && i !== up) ? HUNTED : 1);
  }, now = score(-1);
  return fit.parts.map((_, i) => score(i) - now);
}
const caseFor = (s: Sim, ex: Exhibit, id: SpeciesId, by: Map<SpeciesId, Company>, own: Company, f = facts(s, ex)): Case => ({ s, ex, f, sp: homeSpecies(id,ex.tank), own, others: [...by.values()].filter(c => c.species !== id) });

/** How well its exhibit suits this animal. An animal on the loose has no exhibit and scores 0. `fine` is the score at which a part has nothing more to say. */
export function suitability(s: Sim, a: Animal, fine = FINE): Suitability {
  const ex = a.exhibit ? s.d.byId.exhibit(a.exhibit) : undefined;
  if (!ex) return NOTHING;
  const by = company(s, ex);
  return judge(caseFor(s, ex, a.species, by, by.get(a.species) ?? { species: a.species, adults: 1, young: 0 }), fine);
}
/** Show the same denominators and vegetation credits used by judge().
 * Shared ground is evaluated from this animal's place in the herd. */
export function habitatMeasures(s:Sim,a:Animal){
  const e=s.d.byId.exhibit(a.exhibit);if(!e)return;
  const by=company(s,e),own=by.get(a.species);if(!own)return;
  const c=caseFor(s,e,a.species,by,own),sp=c.sp;
  const g=greenery(c.f,sp);
  return {area:c.f.tiles,required:Math.ceil(groundNeeded(c)),compatible:g.right,foreign:g.wrong,target:idealLeaf(sp),
    max:plenty(sp),shelter:sp.shelter.length?berths(c,sp.shelter):undefined};
}
/** How well an exhibit would suit each kind if exactly these animals lived in it. An empty tank is filled for whoever comes first. */
export function groupFit(s: Sim, ex: Exhibit, herd: Animal[]): Map<SpeciesId, number> {
  const by = company(s, ex, herd), f = facts(s, ex), waters = new Set([...by.keys()].map(id => SPECIES[id].salinity).filter(w => !!w));
  const home = ex.tank && waters.size === 1 && !s.d.animalsIn(ex.id).length ? { ...ex, salinity: [...waters][0]! } : ex;
  return new Map([...by].map(([id, own]) => [id, judge(caseFor(s, home, id, by, own, f), 0).score]));
}
/** Explicit additions are relative to live residents. Without a number,
 * use the full plan in an empty exhibit, or the smallest natural group.
 * At the adoption cursor, reserve the other groups still due to arrive. */
export function forecast(s: Sim, exhibit: number, species: SpeciesId, count?: number, family:boolean|number=false, context:'live'|'arrivals'='live', fine=FINE): Suitability {
  const ex = s.d.byId.exhibit(exhibit), sp = SPECIES[species];
  if (!ex || !sp) return NOTHING;
  const by = company(s, ex);
  if(count===undefined&&!by.size&&plannedSpecies(ex).includes(species)){
    const planned=completePlan(by,ex).get(species);
    if(planned)return judge(caseFor(s,ex,species,by,planned),fine);
  }
  const own = by.get(species), add = count ?? Math.max(1, sp.groupMin - (own ? own.adults + own.young : 0));
  if(context==='arrivals'&&add>0&&ex.community?.includes(species))completePlan(by,ex);
  const young=typeof family==='number'?Math.min(add,family):Number(family&&add>1&&canAdoptFamily(species));
  return judge(caseFor(s, ex, species, by, { species, adults: (own?.adults ?? 0) + add-young, young: (own?.young ?? 0)+young }),fine);
}
/** All the proposed groups are present at once. No animals have to be
 * spawned, and a second group contributes its full social and space needs. */
export function groupForecast(s:Sim,ex:Exhibit,groups=plannedCounts(ex),family=!!ex.family,fine=FINE){
  const by=completePlan(company(s,ex),ex,groups,family);
  const results=new Map<SpeciesId,Suitability>();
  for(const [id,own] of by)results.set(id,judge(caseFor(s,ex,id,by,own),fine));
  return results;
}

/** The score of every species that lives here, for telling afterwards who liked a change and who did not. */
export function scores(s: Sim, ex: Exhibit): Map<SpeciesId, number> {
  const by = company(s, ex), out = new Map<SpeciesId, number>();
  for (const [id, own] of by) out.set(id, judge(caseFor(s, ex, id, by, own)).score);
  return out;
}

/* ------------------------------------------------------------------ likes and dislikes */
export type Thing = { prop: PropId } | { building: BuildingId } | { terrain: TerrainId } | { barrier: BarrierId };
/** A change smaller than this is no change. */
export const FELT = 0.004;
/** Does a species like such a thing in its exhibit? From the catalog alone, or with `exhibit` given, whether one more of them would suit those who live there. */
export function liking(s: Sim, species: SpeciesId, what: Thing, exhibit?: number): -1 | 0 | 1 {
  const sp = SPECIES[species], ex = exhibit ? s.d.byId.exhibit(exhibit) : undefined;
  if (!sp || 'barrier' in what) return 0;
  if (ex) {
    const by = company(s, ex);
    if(!by.size&&plannedSpecies(ex).includes(species))completePlan(by,ex);
    const own = by.get(species) ?? { species, adults: Math.max(1, sp.groupMin), young: 0 }, was = facts(s, ex);
    const d = judge(caseFor(s, ex, species, by, own, withOne(was, sp, what,ex.tank))).score - judge(caseFor(s, ex, species, by, own, was)).score;
    return d > FELT ? 1 : d < -FELT ? -1 : 0;
  }
  if ('terrain' in what) return (sp.terrain[soilType(what.terrain)] ?? 0) > 0 ? 1 : -1;
  if ('prop' in what) { const p = PROPS[what.prop]; return p.kind === 'rock' ? (sp.rocks > 0 && suits(p, sp) ? 1 : 0) : !leafOf(p) ? 0 : suits(p, sp) ? 1 : -1; }
  const b = BUILDINGS[what.building];
  if (b.shelter) return shelterFor(sp,b) || (fitsOpening(sp,b)&&!sp.coldHardy && (b.shelter === 'heated' || b.shelter === 'great')) ? 1 : 0;
  return b.enrich && likedToys(species).includes(what.building) ? 1 : 0;
}
/** The same exhibit with one more thing in it. New ground takes the place of whatever there is too much of. */
function withOne(f: Facts, sp: SpeciesDef, what: Thing,tank:boolean): Facts {
  if ('prop' in what) { const p = PROPS[what.prop]; const wet=tank||!!pondMenu(sp.id)&&!!f.ground.fresh;
    return { ...f, features:addBed(f.features,what.prop,wet), props: new Map(f.props).set(what.prop, (f.props.get(what.prop) ?? 0) + 1), rocks: f.rocks + (p.kind === 'rock' ? p.size : 0), shade: f.shade + p.shade * (p.size === 2 ? 2 : 0.6) }; }
  if ('building' in what) { const def = BUILDINGS[what.building]; return { ...f, shelters: def.shelter ? [...f.shelters, { id: 0, def }] : f.shelters, toys: def.enrich ? new Set([...f.toys, what.building]) : f.toys, springs: what.building === 'hot_spring' ? ['dry'] : f.springs, posts: isPost(what.building) ? 1 : 0, shade: f.shade + (def.shelter ? def.w * def.d : 0) }; }
  if (!('terrain' in what)) return f;
  const soil = soilType(what.terrain);
  const over = (Object.entries(f.ground) as [TerrainId, number][]).filter(([id, n]) => n > 0 && id !== soil).sort((a, b) => b[1] - (sp.terrain[b[0]] ?? 0) * f.tiles - a[1] + (sp.terrain[a[0]] ?? 0) * f.tiles)[0];
  return over ? { ...f, features:addSite(f.features,what.terrain), ground: { ...f.ground, [over[0]]: over[1] - 1, [soil]: (f.ground[soil] ?? 0) + 1 } } : f;
}
