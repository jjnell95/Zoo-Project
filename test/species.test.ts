import test from 'node:test'; import assert from 'node:assert/strict';
import type { BarrierDef, SpeciesDef, SpeciesId } from '../src/core/types.ts';
import { BARRIERS, BUILDINGS, PROPS, RESEARCH, SPECIES, SPECIES_IDS, TERRAIN } from '../src/content/index.ts';

const all: SpeciesDef[] = SPECIES_IDS.map(id => SPECIES[id]);
const nodes = new Map(RESEARCH.map(r => [r.id, r]));
/** Everything a player must have finished before `id`, itself included. */
const closure = (id: string | undefined, out = new Set<string>()): Set<string> => { if (id && !out.has(id)) { out.add(id); for (const n of nodes.get(id)!.needs) closure(n, out); } return out; };
const tier = (research?: string) => research ? nodes.get(research)!.tier : 0;
/** The escape rules in types.ts and DESIGN.md. `cond` is the barrier's condition, 0..100. */
const holds = (b: BarrierDef, s: SpeciesDef, cond = 100) => s.force <= b.strength * cond / 100 && s.jump <= b.height && !(s.climbs && b.climbable && b.height < 4);
const land = all.filter(s => s.water !== 'aquatic'), aquatic = all.filter(s => s.water === 'aquatic');
const range = (s: SpeciesDef, k: keyof SpeciesDef, lo: number, hi: number) => { const v = s[k] as number; assert.ok(Number.isFinite(v) && v >= lo && v <= hi, `${s.id}.${k} = ${v}, wanted ${lo}..${hi}`); };

test('every species is defined once under its own id', () => {
  assert.equal(all.length, 451);
  for (const id of SPECIES_IDS) assert.equal(SPECIES[id]?.id, id);
  assert.deepEqual(Object.keys(SPECIES).sort(), [...SPECIES_IDS].sort());
  assert.equal(new Set(all.map(s => s.latin)).size, 450, 'only the black panther, which is a leopard, shares a Latin name'); assert.equal(new Set(all.map(s => s.name)).size, 451);
});

test('research gates follow the table in DESIGN.md', () => {
  const table: Record<string, SpeciesId[]> = {
    '': ['barn_owl', 'wild_horse', 'impala', 'wallaby', 'beaver', 'scarlet_ibis', 'red_deer', 'prairie_dog', 'emu', 'red_fox', 'alpaca', 'lion', 'zebra', 'giraffe', 'brown_bear', 'camel', 'gray_wolf', 'flamingo', 'kangaroo', 'ostrich', 'bison', 'gazelle', 'wildebeest'],
    grasslands: ['dromedary', 'sable_antelope', 'bat_eared_fox', 'peregrine', 'grevy', 'saiga', 'maned_wolf', 'secretary_bird', 'kudu', 'scimitar_oryx', 'painted_dog', 'crowned_crane', 'fennec', 'aardvark', 'cheetah', 'warthog', 'pronghorn', 'white_rhino', 'gemsbok', 'hyena', 'meerkat'], forest_floor: ['platypus', 'pelican', 'golden_lion_tamarin', 'two_toed_sloth', 'red_river_hog', 'dhole', 'coati', 'skunk', 'armadillo', 'pangolin', 'hyacinth', 'cockatoo', 'lorikeet', 'toucan', 'hornbill', 'kookaburra', 'kingfisher', 'bald_eagle', 'pygmy_hippo', 'spectacled_bear', 'wombat', 'river_otter', 'shoebill', 'macaw', 'bongo', 'sun_bear', 'tasmanian_devil', 'koala', 'raccoon', 'tapir', 'cassowary', 'lemur', 'okapi', 'giant_anteater', 'red_panda', 'black_bear', 'mandrill', 'capybara', 'peafowl'],
    big_cats: ['caracal', 'serval', 'ocelot', 'cougar', 'clouded_leopard', 'tiger', 'jaguar', 'leopard', 'black_panther'], cold_country: ['mountain_goat', 'wolverine', 'snowshoe_hare', 'snowy_owl', 'eagle_owl', 'caribou', 'musk_ox', 'yak', 'markhor', 'arctic_fox', 'puffin', 'lynx', 'moose', 'snow_leopard', 'penguin', 'polar_bear', 'ibex', 'emperor_penguin'],
    reptile_house: ['king_cobra', 'anaconda', 'reticulated_python', 'rattlesnake', 'gila_monster', 'frilled_lizard', 'panther_chameleon', 'green_iguana', 'leopard_gecko', 'blue_tongue', 'radiated_tortoise', 'snapping_turtle', 'alligator', 'gharial', 'marine_iguana', 'crocodile', 'komodo_dragon', 'giant_tortoise'], giants: ['black_rhino', 'asian_elephant', 'indian_rhino', 'buffalo', 'elephant', 'hippo'], primates: ['siamang', 'spider_monkey', 'red_ruffed', 'patas', 'gorilla', 'orangutan', 'chimpanzee'], bamboo_programme: ['giant_panda'],
    saltwater: ['dugong', 'lemon_shark', 'moon_jelly', 'leatherback', 'manatee', 'sea_lion', 'sea_turtle', 'reef_shark'], kelp_forest: ['leafy_seadragon', 'commerson', 'cuttlefish', 'spider_crab', 'leopard_seal', 'harbor_seal', 'ribbon_seal', 'sea_otter', 'walrus'], reef_craft: ['wobbegong', 'moray', 'seahorse', 'wrasse', 'moorish_idol', 'triggerfish', 'lionfish', 'nautilus', 'clownfish', 'blue_tang', 'zebra_shark', 'bluespot', 'sawfish', 'eagle_ray', 'manta_ray', 'octopus', 'sunfish'], open_ocean: ['blue_whale', 'sand_tiger', 'mahi', 'vaquita', 'sperm_whale', 'thresher', 'giant_squid', 'tiger_shark', 'pacific_dolphin', 'bluefin', 'whale_shark', 'narwhal', 'marlin', 'humpback', 'dolphin', 'beluga', 'hammerhead', 'orca', 'great_white'],
    lost_worlds: ['mammoth', 'smilodon', 'megatherium', 'thylacine', 'dodo', 'woolly_rhino'], mesozoic: ['gallimimus', 'citipati', 'shunosaurus', 'borealopelta', 'pachyrhinosaurus', 'lambeosaurus', 'psittacosaurus', 'ceratosaurus', 'utahraptor', 'corythosaurus', 'edmontonia', 'centrosaurus', 'plateosaurus', 'iguanodon', 'protoceratops', 'dimetrodon', 'styracosaurus', 'pachycephalosaurus', 'kentrosaurus', 'dilophosaurus', 'triceratops', 'stegosaurus', 'parasaurolophus', 'ankylosaurus', 'velociraptor'], apex: ['acrocanthosaurus', 'yutyrannus', 'deinocheirus', 'apatosaurus', 'archelon', 'plesiosaurus', 'tylosaurus', 'shonisaurus', 'basilosaurus', 'livyatan', 'helicoprion', 'xiphactinus', 'leedsichthys', 'asteroceras', 'anomalocaris', 'eurypterus', 'giganotosaurus', 'baryonyx', 'argentinosaurus', 'liopleurodon', 'dunkleosteus', 'allosaurus', 'therizinosaurus', 'ichthyosaurus', 'carnotaurus', 'amargasaurus', 'mosasaurus', 'megalodon', 'tyrannosaurus', 'diplodocus', 'elasmosaurus', 'spinosaurus', 'brachiosaurus'],
  };
  table[''].push('chital','blackbuck','nilgai');
  table.giants.push('gaur');table.forest_floor.push('painted_stork','sloth_bear');
  table.big_cats.push('fishing_cat');table.primates.push('lion_tailed_macaque');
  table[''].push('elk','coyote','wild_turkey','whitetail','sandhill_crane');
  table.grasslands.push('american_badger');table.cold_country.push('bighorn');table.forest_floor.push('trumpeter_swan');
  table[''].push('guineafowl','eland','waterbuck');
  table.grasslands.push('wild_ass','aardwolf','honey_badger');
  table.big_cats.push('amur_tiger');table.reptile_house.push('sulcata');
  table[''].push('scottish_wildcat','fallow_deer','european_badger','roadrunner','cape_porcupine');
  table.forest_floor.push('brush_tailed_porcupine','binturong','bairds_tapir');
  table.cold_country.push('sable','great_grey_owl','canada_lynx');
  table.grasslands.push('addax','sand_cat');
  table.grasslands.push('gerenuk', 'crested_porcupine'); table.cold_country.push('pallas_cat', 'japanese_macaque');
  table['saltwater'].push('axolotl');
  table['open_ocean'].push('anglerfish');
  table['reef_craft'].push('frogfish');
  table['giants'].push('javan_rhino','sumatran_rhino');
  table['big_cats'].push('amur_leopard');
  table['forest_floor'].push('crab_raccoon');
  table['grasslands'].push('ground_pangolin');
  table[''].push('echidna','mole_rat');
  table[''].push('american_kestrel','brown_pelican');
  table['grasslands'].push('kestrel');
  table['forest_floor'].push('california_condor','australian_pelican','kiwi');
  table.forest_floor.push('blue_footed_booby');
  table.kelp_forest.push('elephant_seal');
  table.primates.push('hamadryas_baboon');
  table[''].push('guanaco','patagonian_mara');
  table.grasslands.push('lesser_rhea');
  table.forest_floor.push('southern_pudu');
  table.cold_country.push('culpeo','humboldt_penguin');
  table.forest_floor.push('lowland_tapir');
  table.primates.push('tufted_capuchin','black_howler');
  table.saltwater.push('atlantic_horseshoe_crab');
  table.mesozoic.push('quetzalcoatlus');
  table.lost_worlds.push('elasmotherium','irish_elk');
  table.open_ocean.push('bowhead_whale');
  table[''].push('jackrabbit','gambels_quail');
  table.big_cats.push('bobcat');
  table.grasslands.push('ringtail');
  table[''].push('sika_deer','golden_pheasant','tanuki');
  table.forest_floor.push('red_crowned_crane');
  table.cold_country.push('golden_takin');
  table.primates.push('golden_snub_nosed_monkey');
  table.saltwater.push('koi','giant_salamander');
  table[''].push('quokka');
  table.grasslands.push('numbat');
  table.forest_floor.push('tree_kangaroo','crowned_pigeon','bali_myna','harpy_eagle','fossa');
  table.primates.push('proboscis_monkey');
  table.big_cats.push('sumatran_tiger');
  table.saltwater.push('spiny_lobster','spotted_jelly');
  table.reef_craft.push('bowmouth','cowfish','porcupinefish');
  table.open_ocean.push('irrawaddy','mako','great_hammerhead','right_whale','fin_whale','gray_whale','pilot_whale');
  table['cold_country'].push('andean_condor');
  table['reptile_house'].push('tuatara','thorny_devil','jacksons_chameleon','emerald_boa','gaboon_viper','mata_mata','spectacled_caiman','saltwater_crocodile');
  table[''].push('box_turtle');
  table[''].push('jackalope');
  table['forest_floor'].push('sasquatch');
  table['cold_country'].push('yeti');
  table['saltwater'].push('nessie');
  table.saltwater.push('motoro','discus','cardinal_tetra','arapaima','piranha','arowana','archerfish','blue_ram');
  table[''].push('mallard','wood_duck','shoveler','pintail','ruddy_duck','canada_goose','black_swan');
  table.forest_floor.push('mandarin_duck','hooded_merganser','nene','black_necked_swan');
  table.cold_country.push('bar_headed_goose');
  table.kelp_forest.push('fur_seal','sea_nettle','garibaldi');
  table.open_ocean.push('spinner_dolphin','risso','barracuda');
  table.reef_craft.push('emperor_angelfish','powder_blue_tang','foxface','firefish','sixline_wrasse','banggai_cardinal');
  table.reef_craft.push('hawksbill','epaulette','blue_ring','ribbon_eel','yellow_tang','regal_angelfish','copperband','royal_gramma','mandarinfish','parrotfish','bannerfish','pajama_cardinal','cleaner_wrasse');
  table[''].push('chilean_flamingo','southern_viscacha');
  table.cold_country.push('huemul');
  table.forest_floor.push('kodkod','darwins_fox');
  table.saltwater.push('south_american_sea_lion');
  table.giants.push('forest_elephant','wild_water_buffalo','dragon','griffin','hydra');
  table.forest_floor.push('giant_forest_hog','nine_tailed_fox');
  table.open_ocean.push('basking_shark','giant_oarfish','kraken');
  table.saltwater.push('wels_catfish');
  table.reef_craft.push('hippocampus');
  table.mesozoic.push('ouranosaurus','regaliceratops','gigantoraptor','sauropelta');
  table.apex.push('dreadnoughtus','carcharodontosaurus');
  table[''].push('unicorn');
  table.grasslands.push('phoenix');
  for (const [node, ids] of Object.entries(table)) for (const id of ids) assert.equal(SPECIES[id].research ?? '', node, id);
  assert.equal(Object.values(table).flat().length, 451);
});

test('terrain mixes sum to one and use the right ground', () => {
  for (const s of all) {
    const mix = Object.entries(s.terrain); assert.ok(mix.every(([t, v]) => t in TERRAIN && v > 0), s.id);
    assert.ok(Math.abs(mix.reduce((a, [, v]) => a + v, 0) - 1) < 1e-9, `${s.id} terrain sums to ${mix.reduce((a, [, v]) => a + v, 0)}`);
    const pool = (s.terrain.fresh ?? 0) + (s.terrain.salt ?? 0);
    if (s.water === 'aquatic') { assert.ok(mix.every(([t]) => t === 'sand' || (s.salinity==='fresh' ? t==='mud' : t === 'reef')), s.id); assert.ok(s.salinity, s.id); assert.deepEqual(s.shelter, [], s.id); }
    else { assert.ok(!s.terrain.reef, s.id); assert.equal(s.salinity, s.terrain.salt ? 'salt' : undefined, `${s.id} salinity`); assert.ok(s.water === 'swim' ? pool >= 0.1 : s.water === 'drink' ? pool > 0 && pool < 0.1 : pool === 0, `${s.id}: ${s.water} with ${pool} water`); }
  }
  for (const s of all) if (s.group === 'marine') assert.equal(s.water, 'aquatic', s.id);
});

test('mixes are symmetric and nobody is housed with dinner', () => {
  for (const s of all) {
    assert.ok(!s.mixes.includes(s.id) && !s.prey.includes(s.id), s.id);
    assert.equal(new Set(s.mixes).size, s.mixes.length, s.id); assert.equal(new Set(s.prey).size, s.prey.length, s.id);
    for (const m of s.mixes) { assert.ok(SPECIES[m].mixes.includes(s.id), `${s.id} mixes with ${m}, not the reverse`); assert.ok(!s.prey.includes(m), `${s.id} eats ${m}`); assert.equal(SPECIES[m].water === 'aquatic', s.water === 'aquatic', `${s.id} + ${m}`); }
    if (s.prey.length) assert.ok(['carnivore', 'omnivore', 'piscivore'].includes(s.diet), `${s.id} is a ${s.diet} with prey`);
  }
});

test('each species can be held, a year without repairs included, by a barrier unlocked no later than it is', () => {
  const aged = (b: BarrierDef) => 100 - 12 * b.decay;
  for (const s of land) {
    const have = closure(s.research), ok = Object.values(BARRIERS).filter(b => !b.tank && (!b.research || have.has(b.research)) && holds(b, s, aged(b)));
    assert.ok(ok.length > 0, `${s.id}: nothing available holds it after a year`);
  }
  for (const s of aquatic) assert.ok(holds(BARRIERS.tank_glass, s, aged(BARRIERS.tank_glass)), s.id);
  // Elasmosaurus is reached through Deep time, so the player also needs the marine node that unlocks tanks.
  for (const s of aquatic) if (s.id !== 'elasmosaurus') assert.ok(closure(s.research).has(BARRIERS.tank_glass.research!), s.id);
});

test('light fences do not hold dangerous animals', () => {
  for (const s of all) { if (s.danger >= 1) assert.ok(!holds(BARRIERS.split_rail, s), `${s.id} behind split rail`); if (s.danger >= 2) assert.ok(!holds(BARRIERS.chain_link, s), `${s.id} behind chain link`); }
});

test('barrier choice matters: every barrier suits somebody and few suit all', () => {
  const held = (b: BarrierDef) => land.filter(s => holds(b, s)).length;
  for (const b of Object.values(BARRIERS)) if (!b.tank && b.id !== 'rampart') assert.ok(held(b) > 0 && held(b) < land.length, `${b.id} holds ${held(b)} of ${land.length}`);
  assert.equal(held(BARRIERS.rampart), land.length);
});

test('a shelter each species accepts can be had by its own research tier', () => {
  for (const s of all) if (s.shelter.length) {
    const kinds = Object.values(BUILDINGS).filter(b => b.shelter && s.shelter.includes(b.shelter));
    assert.ok(kinds.some(b => tier(b.research) <= tier(s.research)), `${s.id} wants ${s.shelter.join(', ')}`);
  }
  for (const s of land) if (!s.coldHardy) assert.ok(s.shelter.includes('heated') || s.shelter.includes('great'), `${s.id} feels the cold and accepts no heated shelter`);
});

test('plants and rocks from home can be placed by the time a species arrives', () => {
  for (const s of all) {
    const have = closure(s.research), tank = s.water === 'aquatic'; if (tank) have.add('saltwater');
    const home = Object.values(PROPS).filter(p => (!p.research || have.has(p.research)) && (p.biomes.includes(s.biome) || (tank && s.biome === 'polar' && p.biomes.includes('coast'))) && (tank ? p.needs === 'tank' || (p.needs === 'any' && p.kind === 'rock') : p.needs !== 'tank' && p.needs !== 'water'));
    // A target above half the best plant's cover would mean planting nearly every tile.
    assert.ok(home.some(p => p.kind !== 'rock' && p.cover * 1.2 >= s.foliage), `${s.id} wants ${s.foliage} cover from ${s.biome} plants`);
    if (s.rocks > 0) assert.ok(home.some(p => p.kind === 'rock'), `${s.id} wants ${s.biome} rocks`);
  }
});

test('numbers stay in range', () => {
  for (const s of all) {
    range(s, 'cost', 80, 15000); if(s.group==='cryptid')assert.equal(s.release,0,s.id);else range(s,'release',5,150); range(s, 'popularity', 0, 100); range(s, 'babyAppeal', 1, 2.5);
    range(s, 'lifespan', 6, 40); range(s, 'maturity', 0.5, 5); range(s, 'gestation', 1, 8); range(s, 'breed', 0.04, 0.3); range(s, 'size', 0.15, 3.5);
    range(s, 'space', 6, 90); range(s, 'spaceEach', 1, 40); range(s, 'foliage', 0.05, 0.45); range(s, 'rocks', 0, 2); range(s, 'relief', 0, 4);
    range(s, 'flight', 0.8, 7); range(s, 'force', 1, 96); range(s, 'jump', 0, 5); range(s, 'danger', 0, 3); range(s, 'foodCost', 4, 220); range(s, 'speed', 0.2, 1.2);
    assert.ok(s.groupMin >= 1 && s.groupMax >= s.groupMin && Number.isInteger(s.groupMin) && Number.isInteger(s.groupMax), `${s.id} group`);
    assert.ok(s.litter[0] >= 1 && s.litter[1] >= s.litter[0], `${s.id} litter`); assert.ok(s.spaceEach <= s.space, `${s.id} spaceEach`); assert.ok(s.maturity * 3 < s.lifespan, `${s.id} lives long enough to raise young`);
  }
});

test('orderings that should match life', () => {
  const by = (k: 'flight' | 'lifespan' | 'space' | 'cost' | 'foodCost' | 'size', ids: SpeciesId[]) => ids.reduce((a, b) => { assert.ok(SPECIES[a][k] <= SPECIES[b][k], `${k}: ${a} should not exceed ${b}`); return b; });
  by('flight', ['capybara', 'flamingo', 'lion', 'zebra', 'moose', 'gorilla', 'gray_wolf', 'cheetah', 'pronghorn', 'snow_leopard', 'okapi']);
  by('lifespan', ['octopus', 'capybara', 'warthog', 'lion', 'zebra', 'gorilla', 'elephant', 'giant_tortoise']);
  by('space', ['octopus', 'peafowl', 'capybara', 'zebra', 'lion', 'elephant', 'diplodocus']);
  by('cost', ['peafowl', 'capybara', 'zebra', 'lion', 'elephant', 'giant_panda', 'tyrannosaurus']);
  by('foodCost', ['peafowl', 'capybara', 'zebra', 'lion', 'elephant', 'diplodocus']);
  by('size', ['penguin', 'lemur', 'zebra', 'giraffe', 'elephant', 'tyrannosaurus', 'diplodocus']);
});

test('text is present, short and in the house style', () => {
  for (const s of all) for (const k of ['name', 'plural', 'latin', 'range', 'fact', 'designNote'] as const) {
    const t = s[k]; assert.ok(t.trim().length > 2 && t.length < 220, `${s.id}.${k} is ${t.length} characters`);
    assert.ok(!/[\u2013\u2014!]|\p{Extended_Pictographic}/u.test(t), `${s.id}.${k} punctuation`); assert.ok(!/\s{2}|^\s|\s$/.test(t), `${s.id}.${k} spacing`);
    if (k === 'fact' || k === 'designNote') assert.ok(/\.$/.test(t), `${s.id}.${k} should end with a full stop`);
  }
  for (const s of all) { assert.equal(s.group === 'prehistoric', s.status === 'EX', s.id); if(s.group==='cryptid'){assert.match(s.latin,/^Folklore of /);assert.equal(s.status,'MYTH');}else if(s.id==='golden_takin')assert.equal(s.latin,'Budorcas taxicolor bedfordi');else if(s.id==='amur_leopard')assert.equal(s.latin,'Panthera pardus orientalis');else if(s.id==='sumatran_tiger')assert.equal(s.latin,'Panthera tigris sumatrae');else if(s.id==='amur_tiger')assert.equal(s.latin,'Panthera tigris altaica');else assert.match(s.latin, /^[A-Z][a-z]+ [a-z]+$/, s.id); }
  const FARM = /\b(yards?|paddocks?|visitors?|the public|composure|menagerie|posting|acreage|barns?|hay|19\d\d)\b/i; for (const s of all) for (const k of ['fact', 'designNote'] as const) assert.doesNotMatch(s[k], FARM, `${s.id}.${k}`);
  for (const s of all) assert.ok(s.designNote.length <= 130, `${s.id}.designNote is ${s.designNote.length} characters`);
  for (const s of all) assert.equal((s.fact.replace(/\b[A-Z]\./g, '').match(/[.?](\s|$)/g) ?? []).length <= 2, true, `${s.id}.fact rambles`);
});
