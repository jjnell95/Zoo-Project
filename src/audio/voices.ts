// Animal calls: a throat that buzzes (or air that rushes) and a mouth that shapes it. Short, and softer than life. Every species has one, so that touching any animal gets an answer.
import { REEF_FISH } from '../content/ids.ts';
import type { SpeciesId } from '../core/types.ts';
import { curve, dice, level, lift, Peak } from './dsp.ts';

export type Voice = 'quack' | 'drake' | 'lakeWhistle' | 'wildGoose' | 'roar' | 'growl' | 'trumpet' | 'snort' | 'hum' | 'grunt' | 'hoot' | 'giggle' | 'howl' | 'rattle' | 'bray' | 'seal' | 'bellow' | 'wahoo' | 'honk' | 'squawk' | 'cluck' | 'whistle' | 'song' | 'bubble' | 'hiss' | 'squeak' | 'rex' | 'horn' | 'screech' | 'toco' | 'hornbill' | 'laugh' | 'peep' | 'falcon' | 'rasp' | 'owl' | 'siamang' | 'bleat' | 'bugle' | 'mew' | 'gobble' | 'crane' | 'bugleSwan' | 'yip' | 'wheeze' | 'wolf';
/** Which call, how high (1 as made) and how loud. */
export const VOICE: Record<SpeciesId, readonly [Voice, number?, number?]> = {
  mallard:['drake',1,.67],wood_duck:['lakeWhistle',1.12,.72],mandarin_duck:['lakeWhistle',.83,.68],
  shoveler:['drake',.86,.61],pintail:['lakeWhistle',.91,.69],ruddy_duck:['grunt',2.18,.45],hooded_merganser:['drake',.71,.62],
  canada_goose:['wildGoose',1,.8],nene:['wildGoose',.74,.59],bar_headed_goose:['wildGoose',1.35,.75],
  black_swan:['bugleSwan',1.3,.68],black_necked_swan:['lakeWhistle',.68,.73],
  scottish_wildcat:['growl',1.65,.68],sand_cat:['rasp',1.66,.69],canada_lynx:['rasp',.92,.75],
  brush_tailed_porcupine:['rattle',1.26,.66],cape_porcupine:['rattle',.59,.92],
  great_grey_owl:['owl',.68,.82],roadrunner:['hoot',1.4,.68],binturong:['wheeze',1.53,.64],
  fallow_deer:['grunt',.85,.77],addax:['snort',.82,.77],bairds_tapir:['whistle',.93,.63],
  sable:['squeak',1.6,.52],european_badger:['growl',1.14,.59],
  gaur:['grunt',.62,.87],nilgai:['snort',1.16,.69],chital:['mew',.99,.74],blackbuck:['bleat',1.48,.62],
  sloth_bear:['growl',.93,.79],fishing_cat:['rasp',1.27,.68],painted_stork:['cluck',.74,.64],lion_tailed_macaque:['hoot',1.63,.73],
  bighorn:['bleat',1,.68],elk:['bugle',1,.81],whitetail:['snort',1.43,.68],coyote:['yip',1,.81],
  sandhill_crane:['crane',1,.67],wild_turkey:['gobble',1,.82],american_badger:['growl',1.34,.66],trumpeter_swan:['bugleSwan',1,.77],
  eland:['grunt',.71,.8],waterbuck:['snort',.98,.69],wild_ass:['bray',1.1,.86],guineafowl:['cluck',1.54,.88],
  honey_badger:['growl',1.55,.71],sulcata:['hiss',1.36,.52],aardwolf:['growl',1.78,.57],amur_tiger:['roar',.83,.95],
  gerenuk: ['snort', 1.58, .62], pallas_cat: ['growl', 1.86, .72], crested_porcupine: ['rattle', .74, .9], japanese_macaque: ['hoot', 1.62, .8],
  ceratosaurus: ['rex', 1.22, .92],
  acrocanthosaurus: ['rex', .87],
  yutyrannus: ['growl', .7, .95],
  gallimimus: ['cluck', .81],
  deinocheirus: ['grunt', .66],
  citipati: ['rasp', 1.48, .72],
  apatosaurus: ['horn', .42],
  shunosaurus: ['horn', .85, .91],
  borealopelta: ['snort', .88],
  pachyrhinosaurus: ['snort', .62],
  lambeosaurus: ['horn', 1.12, .83],
  psittacosaurus: ['squawk', .81, .74],
  archelon: ['bubble', .8, .64],
  plesiosaurus: ['bubble', .72, .91],
  tylosaurus: ['hiss', .44, .58],
  shonisaurus: ['hum', .57, .81],
  basilosaurus: ['hum', .4],
  livyatan: ['bubble', .38],
  helicoprion: ['bubble', .63],
  xiphactinus: ['bubble', .83],
  leedsichthys: ['bubble', .56],
  asteroceras: ['bubble', 1.61, .52],
  anomalocaris: ['bubble', 1.38, .71],
  eurypterus: ['rattle', 1.7, .36],
  red_river_hog: ['grunt', 1.34],
  dromedary: ['bray', .92],
  sable_antelope: ['snort', 1.29],
  mountain_goat: ['honk', 1.62, .77],
  dhole: ['whistle', 1.19],
  bat_eared_fox: ['squeak', 1.31],
  wolverine: ['growl', 1.11],
  coati: ['squeak', .92],
  skunk: ['hiss', 1.14, .56],
  armadillo: ['snort', 2.1, .54],
  pangolin: ['snort', 2.36, .55],
  snowshoe_hare: ['squeak', 1.39, .6],
  king_cobra: ['hiss', .86],
  anaconda: ['hiss', .71],
  reticulated_python: ['hiss', .82],
  rattlesnake: ['rattle', 1.02],
  gila_monster: ['hiss', 1.28, .71],
  frilled_lizard: ['hiss', 1.46],
  panther_chameleon: ['hiss', 1.7, .44],
  green_iguana: ['hiss', 1.12, .72],
  leopard_gecko: ['squeak', 1.7, .65],
  blue_tongue: ['hiss', 1.35, .63],
  radiated_tortoise: ['grunt', 1.67, .48],
  snapping_turtle: ['hiss', .78],
  blue_whale: ['song', .46],
  commerson: ['whistle', 1.1],
  sand_tiger: ['bubble', .71],
  wobbegong: ['bubble', .64],
  spinner_dolphin:['whistle',1.3],risso:['whistle',.774],fur_seal:['seal',1.21],
  hawksbill:['bubble',1.50,.38], epaulette:['bubble',1.47,.38], blue_ring:['bubble',1.69,.38],
  ribbon_eel:['bubble',1.45,.38], sea_nettle:['bubble',1.45,.38], motoro:['bubble',1.32,.38],
  emperor_angelfish:['bubble',1.58,.39], powder_blue_tang:['bubble',1.65,.38], foxface:['bubble',1.66,.38],
  firefish:['bubble',1.77,.35], sixline_wrasse:['bubble',1.74,.36], banggai_cardinal:['bubble',1.7,.37],
  yellow_tang:['bubble',1.67,.38], regal_angelfish:['bubble',1.62,.38], copperband:['bubble',1.66,.38],
  royal_gramma:['bubble',1.71,.38], mandarinfish:['bubble',1.71,.38], parrotfish:['bubble',1.57,.38],
  bannerfish:['bubble',1.66,.38], pajama_cardinal:['bubble',1.71,.38], garibaldi:['bubble',1.64,.38],
  cleaner_wrasse:['bubble',1.71,.38], barracuda:['bubble',1.39,.38], discus:['bubble',1.67,.38],
  cardinal_tetra:['bubble',1.71,.38], arapaima:['bubble',0.80,.38], piranha:['bubble',1.63,.38],
  arowana:['bubble',1.39,.38], archerfish:['bubble',1.66,.38], blue_ram:['bubble',1.71,.38],
  huemul:['snort',1.23,.67], kodkod:['mew',1.38,.55], southern_viscacha:['squeak',1.45,.54],
  darwins_fox:['yip',1.42,.68],south_american_sea_lion:['seal',.77,.94],chilean_flamingo:['wildGoose',1.28,.6],
  red_crowned_crane:['crane',.86,.74],sika_deer:['bugle',1.5,.63],golden_pheasant:['cluck',1.08,.61],
  tanuki:['mew',.93,.63],golden_takin:['snort',.82,.8],golden_snub_nosed_monkey:['wahoo',1.27,.61],
  forest_elephant:['trumpet',.84,1],wild_water_buffalo:['snort',.51,.93],giant_forest_hog:['grunt',.77,.78],
  basking_shark:['bubble',.57,.36],wels_catfish:['bubble',.79,.41],giant_oarfish:['bubble',1.16,.36],
  dreadnoughtus:['horn',.46,1],carcharodontosaurus:['rex',.7,1],regaliceratops:['horn',.76,.91],
  ouranosaurus:['hum',.8,.93],gigantoraptor:['screech',.52,.85],sauropelta:['growl',.61,.82],
  dragon:['rex',.56,1],griffin:['screech',.78,.99],unicorn:['bray',1.12,.84],phoenix:['lakeWhistle',.83,.86],
  nine_tailed_fox:['yip',1.32,.78],hydra:['hiss',.56,.91],kraken:['song',.4,.71],hippocampus:['whistle',1.08,.69],
  koi:['bubble',1.28,.4],giant_salamander:['bubble',.77,.38],
  bobcat:['rasp',1.15,.76], jackrabbit:['squeak',1.54,.35], ringtail:['squeak',.89,.55], gambels_quail:['whistle',1.41,.6],
  quokka:['cluck',1.28,.52], numbat:['squeak',1.34,.44], tree_kangaroo:['cluck',.91,.62], proboscis_monkey:['wahoo',.82,.8],
  crowned_pigeon:['hoot',.71,.52], bali_myna:['lakeWhistle',1.56,.68], irrawaddy:['whistle',1.18,.57],
  bowmouth:['bubble',.78], cowfish:['bubble',1.62], porcupinefish:['bubble',1.26], spiny_lobster:['bubble',1.47], spotted_jelly:['bubble',1.88],
  bowhead_whale:['song',.52,.94],elasmotherium:['snort',.53,.94],irish_elk:['bugle',.74,.87],
  right_whale:['song',.62], fin_whale:['song',.41], gray_whale:['song',.78], pilot_whale:['whistle',.63],
  mako:['bubble',.73], great_hammerhead:['bubble',.52], sumatran_tiger:['roar',1.05,.96], harpy_eagle:['peep',.59,.77], fossa:['growl',1.62,.64],
  humboldt_penguin:['bray',1.67,.62], lowland_tapir:['whistle',.86,.68], tufted_capuchin:['giggle',1.57,.55],
  black_howler:['bellow',.91,.82], atlantic_horseshoe_crab:['bubble',1.32,.27], quetzalcoatlus:['rasp',.81,.79],
  guanaco:['whistle',.78,.56], patagonian_mara:['squeak',1.41,.52], lesser_rhea:['grunt',.93,.7], southern_pudu:['squeak',.66,.44], culpeo:['wolf',1.62,.72],
  blue_footed_booby:['whistle',.66,.6], elephant_seal:['bellow',1,.98], hamadryas_baboon:['wahoo',1,.86],
  axolotl:['bubble',1.7,0.4], anglerfish:['bubble',0.82,0.4], frogfish:['bubble',1.23,0.5],
  javan_rhino:['snort',0.92], sumatran_rhino:['snort',1.12], amur_leopard:['growl',1.02], crab_raccoon:['squeak',1.17], ground_pangolin:['snort',1.98,0.6], echidna:['snort',2.2,0.57], mole_rat:['squeak',2.03,0.64],
  american_kestrel:['falcon',1.74,0.77], kestrel:['falcon',1.51,0.74], california_condor:['wheeze',0.85,0.78], andean_condor:['wheeze',0.74,0.87], brown_pelican:['grunt',1.14,0.61], australian_pelican:['grunt',0.72,0.68], kiwi:['whistle',1.18,0.7],
  tuatara:['hiss',1.22,0.42], thorny_devil:['hiss',1.55,0.34], jacksons_chameleon:['hiss',1.47,0.44], emerald_boa:['hiss',1.04,0.55], gaboon_viper:['hiss',0.81,0.78], box_turtle:['hiss',1.65,0.3], mata_mata:['hiss',0.93,0.42], spectacled_caiman:['grunt',1.28,0.62], saltwater_crocodile:['grunt',0.49,0.93],
  jackalope:['whistle',0.86,0.74], sasquatch:['howl',0.69,0.78], yeti:['howl',0.63,0.87], nessie:['hum',0.75,0.91],
  moray: ['bubble', 1.09],
  seahorse: ['bubble', 2.13, .6],
  cuttlefish: ['bubble', 1.3],
  spider_crab: ['bubble', .9],
  mahi: ['bubble', 1.91],
  wrasse: ['bubble', 1.05],
  moorish_idol: ['bubble', 1.87],
  triggerfish: ['bubble', 1.39],
  asian_elephant: ['trumpet', 1.17],
  indian_rhino: ['snort', 0.86],
  red_deer: ['horn', 1.08],
  kudu: ['snort', 1.31],
  scimitar_oryx: ['snort', 1.21],
  bongo: ['hum', 1.23],
  cougar: ['growl', 1.14],
  clouded_leopard: ['growl', 1.43],
  lynx: ['growl', 1.55],
  sun_bear: ['grunt', 1.22],
  prairie_dog: ['squeak', 1.47],
  tasmanian_devil: ['screech', 0.82],
  emu: ['grunt', 0.72],
  koala: ['grunt', 0.61],
  buffalo: ['grunt', 0.66],
  tiger_shark: ['bubble', 0.54],
  zebra_shark: ['bubble', 0.89],
  pacific_dolphin: ['whistle', 1.24],
  leatherback: ['bubble', 0.76],
  bluefin: ['bubble', 1.13],
  harbor_seal: ['seal', 1.41],
  bluespot: ['bubble', 1.32],
  allosaurus: ['rex', 1.13],
  iguanodon: ['horn', 0.75],
  protoceratops: ['grunt', 1.39],
  dimetrodon: ['hiss', 0.62],
  therizinosaurus: ['screech', 0.5],
  ichthyosaurus: ['whistle', 0.71],
  black_rhino: ['snort', .81],
  grevy: ['bray', .9],
  wild_horse: ['bray', 1.23],
  caribou: ['grunt', 1.19],
  musk_ox: ['grunt', .73],
  yak: ['grunt', .66],
  markhor: ['bray', 1.49],
  impala: ['snort', 1.66],
  saiga: ['snort', 1.37],
  pygmy_hippo: ['grunt', 1.29],
  caracal: ['growl', 1.76],
  serval: ['hiss', 1.49],
  ocelot: ['growl', 1.6],
  arctic_fox: ['squeak', 1.15],
  maned_wolf: ['howl', .83],
  spectacled_bear: ['grunt', .91],
  wallaby: ['cluck', .82],
  wombat: ['grunt', 1.42],
  beaver: ['squeak', .76],
  river_otter: ['screech', 1.42, .8],
  platypus: ['growl', 1.92, .5],
  pelican: ['grunt', .81, .8],
  leafy_seadragon: ['bubble', 1.86, .35],      // only the water round it: see MUTE
  red_ruffed: ['screech', 1.23],
  patas: ['hoot', 1.34],
  shoebill: ['cluck', .53],
  scarlet_ibis: ['honk', 1.69],
  secretary_bird: ['screech', .9],
  puffin: ['grunt', 1.96],
  hyacinth: ['squawk', 0.71],
  cockatoo: ['squawk', 1.27],
  lorikeet: ['squawk', 1.72],
  toucan: ['toco', 1],
  hornbill: ['hornbill', 1],
  kookaburra: ['laugh', 1],
  kingfisher: ['peep', 1.22],
  bald_eagle: ['peep', 0.64],
  peregrine: ['falcon', 1],
  barn_owl: ['rasp', 1],
  snowy_owl: ['owl', 1.38],
  eagle_owl: ['owl', 0.95],
  macaw: ['squawk', .9],
  alligator: ['hiss', .7],
  gharial: ['hiss', .93],
  marine_iguana: ['hiss', 1.37],
  dugong: ['squeak', .56],
  leopard_seal: ['seal', .71],
  vaquita: ['whistle', 1.68],
  sperm_whale: ['song', .48],
  thresher: ['bubble', .67],
  lemon_shark: ['bubble', .79],
  giant_squid: ['bubble', .48],
  lionfish: ['bubble', 1.5],
  moon_jelly: ['bubble', 1.81],
  nautilus: ['bubble', 1.61],
  clownfish: ['bubble', 1.93],
  blue_tang: ['bubble', 1.73],
  giganotosaurus: ['rex', .77],
  baryonyx: ['growl', .68],
  utahraptor: ['screech', .69],
  corythosaurus: ['horn', 1.28],
  edmontonia: ['grunt', .55],
  centrosaurus: ['horn', .81],
  plateosaurus: ['hum', .92],
  argentinosaurus: ['horn', .42],
  liopleurodon: ['rex', .94],
  dunkleosteus: ['bubble', .44],
  red_fox: ['squeak', 0.77],
  painted_dog: ['giggle', 0.74],
  raccoon: ['squeak', 1.12],
  tapir: ['whistle', 0.75],
  alpaca: ['hum', 1.8],
  crowned_crane: ['crane',1.28,.67],
  cassowary: ['horn', 0.64],
  fennec: ['squeak', 1.37],
  aardvark: ['snort', 1.23],
  whale_shark: ['bubble', 0.64],
  narwhal: ['whistle', 0.83],
  manatee: ['squeak', 0.64],
  sawfish: ['bubble', 1.38],
  marlin: ['bubble', 1.55],
  eagle_ray: ['bubble', 1.12],
  humpback: ['song', 0.62],
  ribbon_seal: ['seal', 1.21],
  carnotaurus: ['rex', 1.26],
  styracosaurus: ['horn', 0.9],
  pachycephalosaurus: ['grunt', 1.1],
  kentrosaurus: ['grunt', 0.83],
  dilophosaurus: ['screech', 0.76],
  amargasaurus: ['horn', 0.68],
  mosasaurus: ['rex', 0.72],
  megalodon: ['bubble', 0.44],
  siamang: ['siamang'], spider_monkey: ['bray', 1.75, .8], golden_lion_tamarin: ['peep', 1.42, .8], two_toed_sloth: ['rasp', .62, .6],
  zebra: ['bray', 1.1], giraffe: ['hum', 0.8], lion: ['roar'], elephant: ['trumpet'], white_rhino: ['snort', 0.75], hippo: ['wheeze'], cheetah: ['squeak', 0.62], ostrich: ['horn', 1.05, 0.7], warthog: ['snort', 1.25],
  gorilla: ['grunt'], lemur: ['giggle', 0.9], okapi: ['hum', 1.2], orangutan: ['hoot', 0.62], tiger: ['roar', 1.12], red_panda: ['squeak', 0.9], giant_panda: ['hum', 1.7], snow_leopard: ['growl', 1.25], camel: ['hum', 1],
  gray_wolf: ['wolf'], brown_bear: ['growl', 0.82], bison: ['snort', 0.68], moose: ['horn', 1.25, 0.8], pronghorn: ['snort', 1.5], jaguar: ['growl', 1.05], giant_anteater: ['snort', 1.35, 0.8], capybara: ['squeak', 0.72], flamingo: ['honk', 1.25],
  kangaroo: ['grunt', 1.5, 0.8], crocodile: ['hiss', 0.7], komodo_dragon: ['hiss', 0.85], giant_tortoise: ['hiss', 1.1, 0.7], polar_bear: ['growl', 0.76], penguin: ['honk'], peafowl: ['squawk'],
  gazelle: ['snort', 1.7, 0.8], wildebeest: ['grunt', 0.85], gemsbok: ['snort', 1.05], hyena: ['giggle'], meerkat: ['squeak', 1.2], black_bear: ['growl', 0.98], mandrill: ['grunt', 1.35], chimpanzee: ['hoot'], leopard: ['growl', 1.12], black_panther: ['growl', 1.1], ibex: ['snort', 1.4], emperor_penguin: ['honk', 0.78],
  dolphin: ['whistle'], beluga: ['whistle', 0.8], sea_lion: ['seal'], sea_otter: ['squeak', 1.1], sea_turtle: ['bubble', 0.8], reef_shark: ['bubble', 0.7], hammerhead: ['bubble', 0.62], manta_ray: ['bubble', 0.75], octopus: ['bubble', 1.15], sunfish: ['bubble', 0.9], walrus: ['seal', 0.6], orca: ['song'], great_white: ['bubble', 0.55],
  triceratops: ['rex', 1.35, 0.8], tyrannosaurus: ['rex'], stegosaurus: ['horn', 0.62], diplodocus: ['horn', 0.5], velociraptor: ['screech'], ankylosaurus: ['growl', 0.6], parasaurolophus: ['horn', 0.9], elasmosaurus: ['song', 0.5],
  spinosaurus: ['rex', 0.9], brachiosaurus: ['horn', 0.45], mammoth: ['trumpet', 0.78], woolly_rhino: ['snort', 0.7], smilodon: ['roar', 0.9], megatherium: ['growl', 0.68], thylacine: ['bray', 1.35, 0.8], dodo: ['cluck', 0.8],
};

/** Those that never make a sound of their own. Touched, one only stirs the water, and from afar nobody hears it. */
export const MUTE: ReadonlySet<SpeciesId> = new Set<SpeciesId>([
  ...REEF_FISH,
  'hawksbill','epaulette','blue_ring','ribbon_eel','sea_nettle','motoro','yellow_tang','regal_angelfish',
  'copperband','royal_gramma','mandarinfish','parrotfish','bannerfish','pajama_cardinal','garibaldi','cleaner_wrasse',
  'barracuda','discus','cardinal_tetra','arapaima','piranha','arowana','archerfish','blue_ram',
  'leafy_seadragon','koi','giant_salamander','axolotl','anglerfish','frogfish']);
/** Which call of a long song this is. Other animals call once each time they open their mouths. A pair of siamangs goes on, by turns, for as long as they sing. */
export const verse = (a: { id: number; species: SpeciesId; actUntil: number }, now: number): number => a.species === 'siamang' ? a.actUntil + Math.floor((now + (a.id % 2) * 1.35) / 2.7) / 1e7 : a.actUntil;

const TAU = Math.PI * 2;
interface Throat { /** Pitch in hertz over the length of the call, 0..1. */ f: readonly (readonly [number, number])[]; on: readonly (readonly [number, number])[]; mouth: readonly (readonly (readonly [number, number])[])[]; q?: number; rough?: number; rasp?: number; air?: number; sharp?: number }
/** A buzz through a mouth. `rough` is how much the voice gravels, `rasp` how fast, `air` how much breath is in it, `sharp` how bright the buzz is. */
function call(sr: number, long: number, k: number, o: Throat, seed: number): Float32Array {
  const d = new Float32Array(Math.ceil(sr * long)), r = dice(seed), f = curve(o.f), on = curve(o.on), shapes = o.mouth.map(m => curve(m)), peaks = o.mouth.map(() => new Peak(sr, o.q ?? 4)), rough = o.rough ?? 0, rasp = o.rasp ?? 30, sharp = o.sharp ?? 0.7; let ph = 0, sub = 0, grit = 0, wander = 0, breath = 0;
  let f0 = 0, vol = 0, goal = 0; const at = o.mouth.map(() => 0), wide = k ** 0.6, share = o.mouth.map((_, m) => 1 / (m + 1) ** 0.4), air = o.air ?? 0;
  for (let i = 0; i < d.length; i++) {
    // Pitch, mouth and strength are looked up now and then, and strength glides between.
    if ((i & 31) === 0) { const u = i / d.length; f0 = f(u) * k; goal = on(u); for (let m = 0; m < at.length; m++) at[m] = shapes[m](u) * wide; } vol += (goal - vol) * 0.06;
    if ((i & 63) === 0) wander += (r() - 0.5 - wander) * 0.3; ph += (f0 * (1 + wander * 0.05 * (0.3 + rough))) / sr; sub += (rasp * (0.8 + 0.5 * grit)) / sr; if ((i & 255) === 0) grit = r();
    const p = ph % 1, buzz = p < sharp ? 1 - 2 * (p / sharp) : -1 + (2 * (p - sharp)) / (1 - sharp), gate = rough ? 1 - rough * (0.5 + 0.5 * Math.sin(TAU * sub)) * (0.7 + 0.3 * grit) : 1; breath += ((r() * 2 - 1) - breath) * 0.6; const x = (buzz * (1 - air) + breath * air * 2.2) * gate;
    let y = 0; for (let m = 0; m < peaks.length; m++) y += peaks[m].step(x, at[m]) * share[m]; d[i] = Math.tanh(y * 1.6) * vol;
  } return d;
}
/** Put short sounds one after another. */
function row(sr: number, parts: readonly (readonly [at: number, d: Float32Array, v?: number])[]): Float32Array { const n = Math.max(...parts.map(([at, d]) => Math.ceil(at * sr) + d.length)), o = new Float32Array(n); for (const [at, d, v = 1] of parts) { const s = Math.floor(at * sr); for (let i = 0; i < d.length; i++) o[s + i] += d[i] * v; } return o; }
/** A clean tone along a line of pitches: whistles and howls. */
function sweep(sr: number, long: number, f: readonly (readonly [number, number])[], on: readonly (readonly [number, number])[], over: readonly number[], wob = 0): Float32Array { const d = new Float32Array(Math.ceil(sr * long)), F = curve(f), E = curve(on); let ph = 0; for (let i = 0; i < d.length; i++) { const u = i / d.length, t = i / sr; ph += (F(u) * (1 + wob * Math.sin(TAU * 5.6 * t))) / sr; let y = Math.sin(TAU * ph); over.forEach((a, k) => { y += a * Math.sin(TAU * ph * (k + 2)); }); d[i] = y * E(u); } return d; }
const PUFF = [[0, 0], [0.12, 1], [0.5, 0.7], [1, 0]] as const;

const MAKE: Record<Voice, (sr: number, k: number) => Float32Array> = {
  // Hen mallard. The first note carries and the next notes fall away.
  quack:(sr,k)=>{
    const note=(f:number,d:number,s:number)=>call(sr,d,k,{
      f:[[0,.68*f],[.093,f],[.23,1.07*f],[.66,.78*f],[.86,.72*f],[1,.64*f]],
      on:[[0,0],[.06,.88],[.21,1],[.55,.84],[.87,.68],[1,0]],
      mouth:[[[0,1057],[.17,1321],[1,882]],[[0,2250],[.35,1925],[1,1380]],[[0,3175],[1,2524]]],
      q:5.1,rough:.37,air:.21,rasp:47,sharp:.18},s);
    return row(sr,[[0,note(395,.238,2164)],[.345,note(368,.162,2167),.79],[.57,note(350,.146,2169),.55]]);
  },
  drake:(sr,k)=>{
    const buzz=(s:number,f:number)=>call(sr,.252,k,{
      f:[[0,.7*f],[.22,f],[.79,.84*f],[1,.57*f]],on:PUFF,
      mouth:[[[0,704],[1,590]],[[0,1170],[.23,1455],[1,1071]],[[0,2320],[1,1920]]],
      q:3.4,rough:.67,sharp:.18,rasp:56,air:.61},s);
    return row(sr,[[0,buzz(2213,183)],[.391,buzz(2218,155),.77]]);
  },
  lakeWhistle:(sr,k)=>row(sr,[[0,sweep(sr,.16,[[0,990*k],[.54,1750*k],[1,1350*k]],PUFF,[.07,.025])],
    [.185,sweep(sr,.31,[[0,1130*k],[.29,1960*k],[.65,2060*k],[1,1490*k]],PUFF,[.091,.04])]]),
  wildGoose:(sr,k)=>{
    const boom=(s:number,f:number,d:number)=>call(sr,d,k,{
      f:[[0,.69*f],[.15,f],[.46,.95*f],[.57,1.52*f],[.72,1.42*f],[1,.97*f]],
      on:[[0,0],[.11,.7],[.29,.92],[.44,.82],[.58,1],[.88,.67],[1,0]],
      mouth:[[[0,544],[.38,843],[1,683]],[[0,1024],[.5,1423],[1,1072]],[[0,1622],[1,1720]]],
      q:4.2,rough:.32,sharp:.17,air:.16,rasp:31},s);
    return row(sr,[[0,boom(2233,311,.395)],[.528,boom(2236,285,.34),.7]]);
  },
  // A baboon barks in two parts, a hard open shout and a lower one with the lips closing: wa-hoo.
  wahoo:(sr,k)=>{
    const wa=call(sr,.21,k,{f:[[0,176],[.3,322],[1,262]],on:[[0,0],[.08,1],[.7,.8],[1,0]],
      mouth:[[[0,520],[.35,940],[1,820]],[[0,1180],[.35,1520],[1,1330]]],q:3.6,rough:.42,rasp:46,air:.16},2451);
    const hoo=call(sr,.34,k,{f:[[0,214],[.25,188],[1,118]],on:[[0,0],[.1,.9],[.5,.6],[1,0]],
      mouth:[[[0,560],[.4,360],[1,300]],[[0,1080],[.4,760],[1,700]]],q:4,rough:.25,rasp:38,air:.14},2452);
    return row(sr,[[0,wa],[.23,hoo,.8],[.86,wa,.82],[1.09,hoo,.66]]);
  },
  // A bull elephant seal draws a wet breath, then lets go a train of slow, hard pulses at one low pitch.
  // The trunk works as a drum, so each knock rings on before the next.
  bellow:(sr,k)=>{
    const gulp=call(sr,.52,k,{f:[[0,58],[1,83]],on:[[0,0],[.6,.5],[1,0]],
      mouth:[[[0,310],[1,540]],[[0,820],[1,1190]]],q:2.6,air:.83,rough:.4,rasp:22},2411);
    const knock=(i:number)=>call(sr,.27,k,{f:[[0,71],[.13,112],[.45,86],[1,58]],on:[[0,0],[.06,1],[.32,.68],[1,0]],
      mouth:[[[0,212],[.2,395],[1,238]],[[0,560],[.2,905],[1,610]],[[0,1720],[1,1310]]],q:5,rough:.6,rasp:27,air:.17,sharp:.2},2420+i);
    return row(sr,[[0,gulp,.5],...[.47,.65,.82,.99,1.16,1.34,1.53,1.74,1.97,2.23].map((at,i)=>
      [at,knock(i),i<2?.7+.15*i:1-.055*(i-2)] as const)]);
  },
  // Hippos start with a long breathy note followed by a descending
  // series of clipped, very low, resonant honks across the pool.
  wheeze:(sr,k)=>{
    const breath=call(sr,.974,k,{f:[[0,92],[.17,157],[.38,169],[.56,158],[.78,127],[1,65]],
      on:[[0,0],[.13,.55],[.33,1],[.63,.83],[.84,.59],[1,0]],
      mouth:[[[0,441],[.48,553],[.87,425],[1,328]],[[0,968],[.45,1107],[1,497]]],
      q:3.87,air:.52,rough:.61,rasp:39,sharp:.24},1534);
    const honk=(f:number,d:number,s:number)=>call(sr,d,k,{f:[[0,f*.74],[.16,f*1.22],[.39,f],[.78,f*.72],[1,f*.59]],
      on:[[0,0],[.16,1],[.43,.73],[.78,.56],[1,0]],
      mouth:[[[0,302],[.23,409],[1,241]],[[0,592],[.31,761],[1,524]]],q:4.5,rough:.73,rasp:31,air:.22,sharp:.14},s);
    return row(sr,[[0,breath,.83],[.86,honk(103,.367,1552)],[1.227,honk(98,.336,1553),.92],
      [1.583,honk(97,.29,1554),.86],[1.938,honk(89,.227,1555),.61]]);
  },
  // Two sources sound together in an elk bugle. A low rough bellow
  // carries on under a rising, almost pure whistle, followed by grunts.
  bugle:(sr,k)=>{
    const base=call(sr,1.89,k,{f:[[0,118],[.22,161],[.69,147],[.83,124],[1,74]],
      on:[[0,0],[.08,.84],[.2,1],[.49,.59],[.73,.67],[.84,.92],[1,0]],
      mouth:[[[0,422],[.26,581],[.64,763],[1,327]],[[0,861],[.5,1150],[1,740]]],
      q:4.3,air:.21,rough:.65,rasp:29,sharp:.2},1011);
    const pipe=sweep(sr,1.63,[[0,487*k],[.14,782*k],[.35,1330*k],[.48,1587*k],[.57,1641*k],
      [.66,1619*k],[.75,1591*k],[.83,1424*k],[.91,840*k],[1,464*k]],
      [[0,0],[.14,.46],[.33,.82],[.56,1],[.76,.81],[.91,.47],[1,0]],[.23,.05],.009);
    const chuck=(s:number)=>call(sr,.162,k,{f:[[0,163],[.26,196],[1,112]],on:PUFF,
      mouth:[[[0,584],[1,339]],[[0,1410],[1,840]]],rough:.68,air:.34,rasp:37},s);
    return row(sr,[[0,base],[.126,pipe,.47],[1.92,chuck(1013),.56],[2.15,chuck(1017),.39]]);
  },
  // Soft rising mew, used by cows to keep contact with the herd.
  mew:(sr,k)=>call(sr,.814,k,{f:[[0,274],[.15,339],[.47,508],[.7,534],[.89,432],[1,301]],
    on:[[0,0],[.16,.53],[.4,.92],[.63,1],[.84,.65],[1,0]],
    mouth:[[[0,660],[.47,991],[1,679]],[[0,1505],[1,1800]]],rough:.21,air:.064,sharp:.39,rasp:9},1103),
  // A wolf slides up into a sustained note, tightening its mouth
  // into a small O and letting the note fall away as the air runs out.
  // A pup wavers and cracks on the way up. Use one phase throughout.
  wolf:(sr,k)=>{
    const pup=k>1.5;
    const pitch=curve(pup?[[0,216],[.1,360],[.2,318],[.26,404],[.41,429],[.57,397],[.63,425],[.81,393],[.89,318],[1,261]]:
      [[0,197],[.047,253],[.093,337],[.14,379],[.23,409],[.32,414],[.48,399],[.61,418],[.7,413],[.8,386],[.91,363],[.97,326],[1,219]]);
    const envelope=curve(pup?[[0,0],[.09,.57],[.185,.13],[.25,.85],[.54,1],[.86,.42],[1,0]]:
      [[0,0],[.042,.33],[.11,.72],[.19,.86],[.37,1],[.59,.89],[.66,.92],[.82,.71],[.942,.37],[1,0]]);
    const out=new Float32Array(Math.round(sr*(pup?1.77:k>1?2.24:2.495)));
    const rand=dice(pup?79:24);
    let breath=0,wander=0,phase=0;
    for(let i=0;i<out.length;i++){
      const u=i/out.length,t=i/sr;
      if(i%125===0)wander+=.29*((rand()-.5)-wander);
      const quaver=(pup?.022:.005)*Math.sin(TAU*4.36*t+Math.sin(t*6.2));
      const f=pitch(u)*k*(1+quaver+.008*Math.sin(t*17.1)+wander*(pup?.089:.042));
      const air=1-Math.sin(u*Math.PI)**.31;
      phase+=TAU*f/sr;
      breath=.72*breath+.28*(rand()*2-1);
      const rough=.022+air*.56+(pup?.041:.018);
      const voice=Math.sin(phase)+(.43-.21*Math.sin(Math.PI*u))*Math.sin(2*phase-.4)+
        (.096+.14*air)*Math.sin(3*phase+.91)+.037*Math.sin(4*phase+1.5)+.015*Math.sin(5*phase);
      out[i]=envelope(u)*(voice*(1+rough*.58*Math.sin(37*t))+breath*rough);
    }
    return out;
  },
  // Coyotes break a rising howl into high yips. No two notes have the
  // same spacing or length, and a second voice overlaps the first.
  yip:(sr,k)=>{
    const yelp=(f:number,d:number,s:number)=>call(sr,d,k,{f:[[0,f*.68],[.34,f*1.19],[.58,f],[1,f*.47]],
      on:[[0,0],[.12,.85],[.29,1],[.63,.76],[1,0]],mouth:[[[0,820],[.52,1220],[1,706]],
      [[0,1655],[1,2254]]],air:.11,rough:.27,sharp:.3,rasp:32},s);
    const howl=sweep(sr,1.286,[[0,438*k],[.17,629*k],[.43,833*k],[.56,769*k],[.76,842*k],[1,602*k]],
      [[0,0],[.24,.7],[.48,1],[.75,.82],[.9,.54],[1,0]],[.22,.094,.056],.019);
    return row(sr,[[0,yelp(782,.129,151)],[.167,yelp(924,.17,172),.81],[.315,howl,.48],
      [1.04,yelp(1072,.137,190),.34],[1.31,yelp(798,.18,192),.45],[1.67,yelp(892,.194,199),.91]]);
  },
  // A rolling string of gobbles. Start fast and bright, then let both
  // pitch and spacing fall away toward the end of the breath.
  gobble:(sr,k)=>row(sr,[434,569,531,477,512,443,476,421,403,374,349,316].map((f,i)=>{
    const d=.067+i*.0038;
    return [.063*i+.0019*i*i,call(sr,d,k,{f:[[0,f*.75],[.26,f*1.11],[.6,f],[1,f*.41]],
      on:[[0,0],[.19,1],[.47,.88],[.79,.51],[1,0]],mouth:[[[0,744],[.36,957],[1,588]],
      [[0,1420],[1,1024]],[[0,2160],[1,1841]]],q:3.8,sharp:.18,air:.2,rough:.46,rasp:46},1535+i),
      i===0?.62:1-.48*(i/11)**2] as const;
  })),
  crane:(sr,k)=>{
    const rattle=(f:number,d:number,s:number)=>call(sr,d,k,{f:[[0,f*.68],[.17,f],[.54,f*.934],[.85,f*1.04],[1,f*.82]],
      on:[[0,0],[.08,.79],[.29,1],[.81,.76],[1,0]],mouth:[[[0,743],[.5,940],[1,715]],
      [[0,1190],[1,1315]],[[0,2444],[1,1875]]],q:5,rough:.84,sharp:.14,rasp:21,air:.2},s);
    return row(sr,[[0,rattle(401,.615,1885)],[.747,rattle(486,.217,1889),.86],[1.08,rattle(463,.31,1892),.86]]);
  },
  // Brass tone of the swan, with a darker, shorter reply.
  bugleSwan:(sr,k)=>{
    const note=(f:number,d:number,s:number)=>call(sr,d,k,{f:[[0,.73*f],[.12,.94*f],[.27,f],[.65,.984*f],[1,.83*f]],
      on:[[0,0],[.11,.72],[.28,1],[.76,.87],[.89,.59],[1,0]],mouth:[[[0,512],[.22,623],[1,536]],
      [[0,957],[1,899]],[[0,1690],[1,1392]]],rough:.14,sharp:.134,rasp:12,air:.084},s);
    return row(sr,[[0,note(274,.512,1921)],[.681,note(242,.315,1927),.76]]);
  },
  bleat:(sr,k)=>call(sr,.91,k,{f:[[0,204],[.16,317],[.26,304],[.34,321],[.45,286],
    [.54,295],[.63,266],[.78,288],[.86,218],[1,187]],
    on:[[0,0],[.13,1],[.75,.78],[1,0]],mouth:[[[0,580],[.16,817],[1,642]],
    [[0,1180],[.64,1480],[1,1109]]],rough:.64,rasp:12,sharp:.26,air:.096},1479),
  // The throat sac booms on a closed mouth, and between two booms the mouth opens for a bark that jumps up at the end.
  siamang: (sr,k) => {
    const boom = (f:number,t:number) => sweep(sr,t,[[0,.86*f*k],[.3,f*k],[1,.93*f*k]],[[0,0],[.16,1],[.7,.86],[1,0]],[.34,.09,.03],.004);
    const bark = (f:number,t:number,s:number) => call(sr,t,k,{f:[[0,.72*f],[.55,f],[1,1.34*f]],on:PUFF,mouth:[[[0,620],[1,1080]],[[0,1500],[1,2300]]],air:.07,rough:.1,rasp:40,q:5},s);
    return row(sr,[[0,boom(212,.36)],[.41,bark(560,.2,301),.8],[.68,boom(218,.32)],[1.04,bark(640,.2,302),.85],[1.29,bark(780,.3,303),.8]]);
  },
  // A low round hoot, then a shorter note. The rasp of a barn owl
  // comes almost entirely from air through a narrow band of resonance.
  owl: (sr,k) => {
    const note = (f:number, t:number) => sweep(sr,t,[[0,.9*f*k],[.19,f*k],[.6,.94*f*k],[1,.76*f*k]],
      [[0,0],[.19,1],[.5,.87],[.86,.38],[1,0]],[.29,.064,.018],.006);
    return row(sr,[[0,note(296,.54)],[.72,note(232,.32),.76]]);
  },
  rasp: (sr,k) => call(sr,.93,k,{f:[[0,820],[.6,1270],[1,820]],on:[[0,0],[.13,.43],[.68,1],[1,0]],
    mouth:[[[0,1880],[.64,2550],[1,1700]],[[0,3530],[1,4200]]],air:.975,rough:.28,rasp:90,q:2},221),
  peep: (sr,k) => {
    const whistle=(f:number,t:number) => sweep(sr,t,[[0,.79*f*k],[.32,f*k],[.7,.92*f*k],[1,.63*f*k]], PUFF,[.125,.03],.02);
    return row(sr,[[0,whistle(2280,.206)],[.285,whistle(2660,.134),.95],[.465,whistle(2410,.142),.72]]);
  },
  falcon: (sr,k) => row(sr,[1440,1380,1500,1350,1160].map((f,i)=>[i*.135,
    call(sr,.117,k,{f:[[0,.9*f],[.25,f],[1,f*.62]],on:PUFF,mouth:[[[0,1450],[1,1140]],[[0,2810],[1,2380]]],air:.12,rough:.28,rasp:65},92+i),
    1-.054*i])),
  toco: (sr,k) => row(sr,[450,428,463].map((f,i)=>[i*.39,
    call(sr,.19,k,{f:[[0,f],[.5,.75*f],[1,.68*f]],on:PUFF,mouth:[[[0,486],[1,371]],[[0,1210],[1,770]]],air:.21,rough:.28,rasp:37},71+i)])),
  hornbill: (sr,k) => row(sr,[311,395].map((f,i)=>[i*.47,
    call(sr,.37,k,{f:[[0,.78*f],[.45,f],[1,.93*f]],on:PUFF,mouth:[[[0,751],[1,664]],[[0,1405],[1,1120]]],air:.065,rough:.18,rasp:42,q:7},64+i)])),
  // A kookaburra's rising chuckle accelerates into loud, falling cackles.
  laugh: (sr,k) => row(sr,[472,521,553,665,783,935,871,926,779,638,498].map((f,i)=>[
    [0,.165,.307,.432,.544,.64,.77,.92,1.091,1.27,1.47][i],
    call(sr,i<5?.108:.152,k,{f:[[0,.76*f],[.23,f],[.65,.84*f],[1,.57*f]],on:PUFF,
      mouth:[[[0,985],[1,651]],[[0,2180],[1,1220]]],air:.065,rough:.21,rasp:39},87+i),
    Math.min(.48+.092*i,1)-.14*Math.max(0,i-7)])),
  roar: (sr, k) => call(sr, 1.75, k, { f: [[0, 92], [0.25, 138], [0.5, 124], [1, 66]], on: [[0, 0], [0.1, 0.5], [0.24, 1], [0.55, 0.85], [1, 0]], mouth: [[[0, 300], [0.3, 620], [0.6, 560], [1, 280]], [[0, 900], [0.3, 1350], [1, 800]], [[0, 2300], [1, 2100]]], rough: 0.62, rasp: 27, air: 0.3, q: 3 }, 11),
  growl: (sr, k) => call(sr, 1.15, k, { f: [[0, 78], [0.4, 96], [1, 62]], on: [[0, 0], [0.18, 0.9], [0.6, 1], [1, 0]], mouth: [[[0, 300], [0.5, 480], [1, 300]], [[0, 980], [1, 860]]], rough: 0.8, rasp: 23, air: 0.34, q: 3 }, 12),
  rex: (sr, k) => row(sr, [[0, call(sr, 2.1, k, { f: [[0, 60], [0.22, 104], [0.55, 88], [1, 40]], on: [[0, 0], [0.08, 0.7], [0.25, 1], [0.6, 0.8], [1, 0]], mouth: [[[0, 220], [0.28, 560], [0.6, 430], [1, 190]], [[0, 700], [0.3, 1250], [1, 600]], [[0, 1900], [1, 1500]]], rough: 0.7, rasp: 19, air: 0.36, q: 3 }, 13)], [0.05, call(sr, 0.9, k, { f: [[0, 340], [0.3, 460], [1, 210]], on: [[0, 0], [0.2, 1], [1, 0]], mouth: [[[0, 1400], [1, 900]], [[0, 2600], [1, 2000]]], rough: 0.55, rasp: 44, air: 0.25, q: 5 }, 14), 0.42]]),
  trumpet: (sr, k) => call(sr, 1.15, k, { f: [[0, 300], [0.12, 470], [0.35, 560], [0.6, 540], [1, 380]], on: [[0, 0], [0.06, 0.7], [0.3, 1], [0.75, 0.8], [1, 0]], mouth: [[[0, 700], [0.3, 1250], [1, 900]], [[0, 1900], [0.4, 2500], [1, 1900]]], rough: 0.34, rasp: 62, air: 0.12, q: 2.4, sharp: 0.88 }, 15),
  snort: (sr, k) => { const p = (l: number, s: number) => call(sr, l, k, { f: [[0, 90], [1, 60]], on: PUFF, mouth: [[[0, 700], [1, 420]], [[0, 1500], [1, 1100]]], rough: 0.7, rasp: 34, air: 0.85, q: 2 }, s); return row(sr, [[0, p(0.24, 16)], [0.33, p(0.4, 17), 0.85]]); },
  hum: (sr, k) => call(sr, 0.95, k, { f: [[0, 108], [0.4, 132], [1, 98]], on: [[0, 0], [0.2, 1], [0.7, 0.8], [1, 0]], mouth: [[[0, 280], [0.5, 380], [1, 270]], [[0, 850], [1, 760]]], rough: 0.16, rasp: 18, air: 0.06, q: 3 }, 18),
  grunt: (sr, k) => { const h = (s: number, f: number) => call(sr, 0.2, k, { f: [[0, f * 1.15], [1, f * 0.8]], on: PUFF, mouth: [[[0, 420], [1, 330]], [[0, 950], [1, 760]]], rough: 0.35, rasp: 40, air: 0.24, q: 3.4 }, s); return row(sr, [[0, h(19, 118), 0.75], [0.24, h(20, 126), 0.9], [0.47, h(21, 134)], [0.72, h(22, 112), 0.7]]); },
  hoot: (sr, k) => { const h = (s: number, f: number, l: number, ah: boolean) => call(sr, l, k, { f: [[0, f * 0.9], [0.4, f * 1.12], [1, f * 0.85]], on: PUFF, mouth: ah ? [[[0, 850], [1, 900]], [[0, 1500], [1, 1350]]] : [[[0, 420], [1, 380]], [[0, 820], [1, 760]]], air: ah ? 0.14 : 0.1, rough: ah ? 0.25 : 0, rasp: 50, q: 5 }, s); return row(sr, [[0, h(23, 290, 0.17, false), 0.6], [0.22, h(24, 320, 0.17, false), 0.75], [0.43, h(25, 360, 0.16, false), 0.9], [0.62, h(26, 520, 0.18, true)], [0.83, h(27, 560, 0.22, true)]]); },
  giggle: (sr, k) => row(sr, [0, 1, 2, 3, 4, 5].map(i => [i * 0.115, call(sr, 0.1, k, { f: [[0, 520 + i * 45], [0.5, 640 + i * 40], [1, 470]], on: PUFF, mouth: [[[0, 900], [1, 1100]], [[0, 2100], [1, 1900]]], air: 0.12, q: 4 }, 30 + i), 0.7 + 0.06 * i] as const)),
  howl: (sr, k) => sweep(sr, 1.9, [[0, 285], [0.16, 430], [0.55, 452], [0.8, 420], [1, 300]].map(([u, f]) => [u, f * k] as const), [[0, 0], [0.12, 0.8], [0.5, 1], [0.8, 0.6], [1, 0]], [0.42, 0.18, 0.07], 0.007),
  bray: (sr, k) => { const h = (s: number, a: number, b: number, l: number) => call(sr, l, k, { f: [[0, a], [0.4, b], [1, a * 0.8]], on: PUFF, mouth: [[[0, 900], [1, 700]], [[0, 1900], [1, 1500]]], rough: 0.3, rasp: 48, air: 0.18, q: 3.4 }, s); return row(sr, [[0, h(40, 420, 760, 0.17)], [0.2, h(41, 330, 420, 0.13), 0.8], [0.37, h(42, 420, 740, 0.17), 0.95], [0.57, h(43, 320, 400, 0.15), 0.7]]); },
  seal: (sr, k) => { const h = (s: number, l: number) => call(sr, l, k, { f: [[0, 300], [0.3, 390], [1, 270]], on: PUFF, mouth: [[[0, 620], [0.4, 980], [1, 640]], [[0, 1500], [1, 1700]]], rough: 0.5, rasp: 52, air: 0.14, q: 3 }, s); return row(sr, [[0, h(44, 0.24), 0.8], [0.3, h(45, 0.22)], [0.58, h(46, 0.24)], [0.9, h(47, 0.34), 0.75]]); },
  honk: (sr, k) => { const h = (s: number, l: number, f: number) => call(sr, l, k, { f: [[0, f], [0.5, f * 1.12], [1, f * 0.9]], on: PUFF, mouth: [[[0, 760], [1, 820]], [[0, 1650], [1, 1500]]], rough: 0.42, rasp: 38, air: 0.08, q: 4 }, s); return row(sr, [[0, h(48, 0.14, 300), 0.7], [0.2, h(49, 0.14, 310), 0.8], [0.4, h(50, 0.5, 350)]]); },
  squawk: (sr, k) => { const h = (s: number, l: number, f: number) => call(sr, l, k, { f: [[0, f * 0.8], [0.35, f * 1.25], [1, f * 0.85]], on: PUFF, mouth: [[[0, 1100], [0.4, 1700], [1, 1200]], [[0, 2700], [1, 2400]]], rough: 0.1, rasp: 60, q: 4 }, s); return row(sr, [[0, h(51, 0.34, 680)], [0.42, h(52, 0.5, 720), 0.9]]); },
  cluck: (sr, k) => row(sr, [0, 0.16, 0.3, 0.52].map((at, i) => [at, call(sr, i === 3 ? 0.24 : 0.09, k, { f: [[0, 420], [0.3, i === 3 ? 640 : 480], [1, 330]], on: PUFF, mouth: [[[0, 760], [1, 900]], [[0, 1700], [1, 1500]]], q: 4 }, 53 + i)] as const)),
  whistle: (sr, k) => { const d = row(sr, [[0, sweep(sr, 0.42, [[0, 1500 * k], [0.5, 2900 * k], [1, 2100 * k]], PUFF, [0.08])], [0.46, sweep(sr, 0.5, [[0, 2300 * k], [0.4, 1700 * k], [1, 3300 * k]], PUFF, [0.08]), 0.85]]), r = dice(57); for (let c = 0; c < 22; c++) { const at = Math.floor((0.05 + c * 0.021 + c * c * 0.0009) * sr); for (let i = 0; i < sr * 0.0016 && at + i < d.length; i++) d[at + i] += (r() * 2 - 1) * 0.35 * Math.exp(-i / (sr * 0.0005)); } return d; },
  song: (sr, k) => row(sr, [[0, sweep(sr, 0.7, [[0, 520 * k], [0.3, 840 * k], [0.7, 760 * k], [1, 1050 * k]], PUFF, [0.5, 0.32, 0.18, 0.08], 0.004)], [0.78, sweep(sr, 0.75, [[0, 900 * k], [0.5, 620 * k], [1, 540 * k]], PUFF, [0.42, 0.24, 0.1], 0.006), 0.8]]),
  bubble: (sr, k) => { const r = dice(58); return row(sr, Array.from({ length: 8 }, (_, i) => { const f = (330 + r() * 380) * k; return [i * 0.085 + r() * 0.05, sweep(sr, 0.07 + r() * 0.05, [[0, f], [1, f * 2.1]], [[0, 0], [0.1, 1], [1, 0]], []), 0.5 + 0.5 * r()] as const; })); },
  // A rattle is a series of short, dry impacts. Speed up and vary the
  // spacing slightly as the tail shakes.
  rattle: (sr, k) => {
    const d = new Float32Array(Math.ceil(sr * 1.19)), r = dice(122), a = new Peak(sr, 1.4), b = new Peak(sr, 1.8);
    let phase = 0, pulse = 0;
    for (let i = 0; i < d.length; i++) {
      const t = i / d.length;
      phase += (33 + 39 * Math.sin(t * Math.PI)) * k / sr;
      if (phase >= 1) { phase = r() * .13; pulse = .73 + .27 * r(); }
      const hit = (r() * 2 - 1) * pulse;
      pulse *= Math.exp(-370 / sr);
      d[i] = (a.step(hit, 2850) + .68 * b.step(hit, 5400)) * Math.min(1, t * 9, (1-t) * 6);
    }
    return d;
  },
  hiss: (sr, k) => { const d = new Float32Array(Math.ceil(sr * 1.1)), r = dice(59), a = new Peak(sr, 1.1), b = new Peak(sr, 1.6), on = curve([[0, 0], [0.15, 0.8], [0.35, 1], [0.7, 0.45], [1, 0]]); for (let i = 0; i < d.length; i++) { const x = r() * 2 - 1, u = i / d.length; d[i] = (a.step(x, 3600 * k) + 0.7 * b.step(x, 900 * k)) * on(u) * (0.82 + 0.18 * Math.sin(TAU * 21 * i / sr)); } return d; },
  squeak: (sr, k) => { const h = (a: number, b: number, l: number) => sweep(sr, l, [[0, a * k], [0.35, b * k], [1, a * 0.9 * k]], PUFF, [0.32, 0.14]); return row(sr, [[0, h(1250, 1750, 0.09), 0.8], [0.13, h(1300, 1900, 0.09)], [0.27, h(1200, 1650, 0.14), 0.85]]); },
  horn: (sr, k) => call(sr, 1.6, k, { f: [[0, 118], [0.2, 164], [0.55, 172], [0.75, 150], [1, 104]], on: [[0, 0], [0.12, 0.8], [0.5, 1], [0.8, 0.6], [1, 0]], mouth: [[[0, 330], [0.4, 520], [1, 320]], [[0, 760], [0.4, 1050], [1, 720]]], rough: 0.14, rasp: 30, air: 0.05, q: 3 }, 60),
  screech: (sr, k) => { const h = (s: number, l: number, f: number) => call(sr, l, k, { f: [[0, f], [0.25, f * 1.35], [1, f * 0.7]], on: PUFF, mouth: [[[0, 1300], [1, 1000]], [[0, 2700], [1, 2100]]], rough: 0.5, rasp: 58, air: 0.18, q: 3.4 }, s); return row(sr, [[0, h(61, 0.14, 560), 0.7], [0.18, h(62, 0.14, 600), 0.8], [0.38, h(63, 0.48, 760)]]); },
};
const DEEP: ReadonlySet<Voice> = new Set(['roar', 'growl', 'rex', 'hum', 'grunt', 'horn', 'snort','wheeze','bellow','wahoo']);
export type VoiceStage='adult'|'female'|'young';
const FEMALE:Partial<typeof VOICE>={
  blue_footed_booby:['honk',.83,.62],        // he whistles, she honks
  elephant_seal:['growl',1.42,.7],          // a sputtering croak, far above his
  hamadryas_baboon:['grunt',1.62,.66],
  mallard:['quack',1,.76],pintail:['quack',.94,.63],wood_duck:['lakeWhistle',.84,.78],mandarin_duck:['quack',1.14,.56],
  shoveler:['quack',.86,.6],ruddy_duck:['drake',1.3,.53],hooded_merganser:['quack',.78,.52],
  gray_wolf:['wolf',1.175,.96],coyote:['yip',1.11,.8],elk:['mew',1,.7],wild_turkey:['cluck',.96,.77],
  lion:['roar',1.15,.89],moose:['mew',.64,.74],bighorn:['bleat',1.17,.68]};
const YOUNG:Partial<typeof VOICE>={
  red_crowned_crane:['peep',.91,.55],sika_deer:['bleat',1.46,.57],golden_pheasant:['peep',1.4,.39],
  tanuki:['squeak',1.3,.41],golden_takin:['bleat',.93,.6],golden_snub_nosed_monkey:['peep',1.48,.47],
  bobcat:['mew',1.58,.62], jackrabbit:['squeak',1.81,.29], ringtail:['peep',1.34,.43], gambels_quail:['peep',1.78,.37],
  quokka:['squeak',1.31,.53], tree_kangaroo:['squeak',1.18,.47], proboscis_monkey:['peep',1.55,.49],
  sumatran_tiger:['mew',1.16,.6], harpy_eagle:['peep',1.27,.59], fossa:['squeak',1.19,.54],
  humboldt_penguin:['peep',1.06,.51], lowland_tapir:['whistle',1.42,.58], tufted_capuchin:['squeak',1.41,.47],
  black_howler:['peep',1.18,.42], quetzalcoatlus:['rasp',1.54,.46],
  guanaco:['hum',2.23,.55], patagonian_mara:['squeak',1.72,.49], lesser_rhea:['peep',.95,.45], southern_pudu:['squeak',1.12,.45], culpeo:['squeak',.87,.58],
  blue_footed_booby:['peep',.91,.56], elephant_seal:['seal',1.6,.52], hamadryas_baboon:['squeak',.82,.56],
  mallard:['peep',1.2,.55],pintail:['peep',1.27,.52],shoveler:['peep',1.11,.5],wood_duck:['peep',1.32,.51],
  mandarin_duck:['peep',1.36,.5],ruddy_duck:['peep',1.4,.53],hooded_merganser:['peep',1.14,.54],
  nene:['peep',1.08,.53],canada_goose:['peep',.86,.59],bar_headed_goose:['peep',1,.56],
  black_swan:['peep',.85,.57],black_necked_swan:['peep',.9,.56],
  scottish_wildcat:['mew',1.89,.55],sand_cat:['mew',1.93,.5],canada_lynx:['mew',1.36,.68],
  brush_tailed_porcupine:['squeak',1.39,.54],cape_porcupine:['squeak',1.11,.54],crested_porcupine:['squeak',1.16,.54],
  great_grey_owl:['peep',.84,.56],roadrunner:['peep',1.27,.5],binturong:['mew',1.38,.51],
  fallow_deer:['bleat',1.71,.5],addax:['bleat',1.25,.61],bairds_tapir:['whistle',1.34,.59],
  sable:['squeak',1.88,.51],european_badger:['squeak',1.28,.58],
  gaur:['mew',.79,.63],nilgai:['mew',1.11,.64],chital:['mew',1.59,.61],blackbuck:['bleat',1.82,.58],
  sloth_bear:['grunt',1.39,.64],fishing_cat:['mew',1.5,.64],painted_stork:['peep',.86,.57],lion_tailed_macaque:['hoot',2.17,.58],
  irish_elk:['mew',1.48,.57],elasmotherium:['bleat',.69,.6],
  elk:['mew',1.7,.62],moose:['mew',1.24,.6],bighorn:['bleat',1.58,.55],whitetail:['mew',1.55,.6],
  sandhill_crane:['peep',.86,.64],crowned_crane:['peep',.94,.64],trumpeter_swan:['peep',.74,.6],
  wild_turkey:['peep',1.19,.64],guineafowl:['peep',1.14,.67],peafowl:['peep',1.05,.64],
  coyote:['yip',1.26,.64],gray_wolf:['wolf',1.87,.56],bison:['mew',.91,.59],
  lion:['mew',.82,.62],tiger:['mew',.94,.59],amur_tiger:['mew',.91,.59],cheetah:['mew',1.47,.59],
  hippo:['grunt',1.16,.63],elephant:['trumpet',1.82,.55],asian_elephant:['trumpet',1.93,.55]
};
/** Use the shared adult buffer where age and sex do not change the call. */
export function voiceStage(id:SpeciesId,sex?:'m'|'f',young=false):VoiceStage {
  return young&&YOUNG[id]?'young':sex==='f'&&FEMALE[id]?'female':'adult';
}
/** The call of a species, ready to play. Whistles and squeaks sit where the ear is keenest, so they are held back. */
export function voiceOf(s:SpeciesId,sr:number,kind:VoiceStage='adult'):Float32Array {
  const [v,k=1,loud=1]=(kind==='young'?YOUNG[s]:kind==='female'?FEMALE[s]:undefined)??VOICE[s];
  const hold = v==='bugle'||v==='yip'?.64:v === 'peep' || v === 'rasp' || v === 'falcon' || v === 'whistle' || v === 'squeak' || v === 'squawk' || v === 'giggle' || v === 'screech' ? 0.55 : v === 'wolf' || v === 'howl' || v === 'song' || v === 'trumpet' ? 0.72 : 1; const d = MAKE[v](sr, k); if (DEEP.has(v)) lift(d, Math.min(0.85, 0.62 / k ** 0.5), sr); return level(d, 0.17 * loud * hold, 0.8); }
