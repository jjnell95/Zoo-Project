// Where the leaves are on a plant, and where the mouth of a leaf eater gets to. Both are measured from the drawings, in tiles
// (`npm test -- browse` says so when one has changed), so that the sim can stand an animal with its head in the leaves.
import type { PropDef, PropId, SpeciesId } from './types.ts';

export interface Crown { low: number; high: number; wide: number; top: number }
type Row = [low: number, high: number, wide: number, top: number];
/** Trees: from where to where the leaves go on one of ordinary size, and how far out from the trunk they stand low down and high up. A tree that is not here has none worth eating. */
const CROWNS: Partial<Record<PropId, Row>> = {
  weeping_cherry:[.79,1.77,.57,.38],flowering_plum:[.48,1.17,.338,.27],
  cloud_pine:[.76,1.86,.51,.34],fringe_tree:[.76,1.46,.49,.38],katsura:[.73,2.26,.48,.29],
  moreton_fig:[1.17,2.13,.535,.42],lychee:[.632,1.375,.423,.31],
  rainbow_gum:[1.423,2.74,.493,.34],silk_tree:[.821,1.408,.531,.396],
  lenga:[.46,1.30,.42,.29],
  crabapple:[.48,1.13,.31,.34],persimmon:[.679,1.543,.429,.322],marula:[.975,1.697,.49,.37],
  guava:[.372,.908,.305,.271],mulberry:[.547,1.39,.449,.382],mesquite:[.425,1.24,.407,.329],
  coast_redwood:[2.03,5.46,.448,.23],sequoia:[2.21,4.33,.47,.38],vine_maple:[.53,1.21,.38,.288],
  whitebark_pine:[.676,1.56,.409,.268],incense_cedar:[.389,2.31,.32,.24],
  acacia: [1, 1.38, 0.44, 0.41], baobab: [1.27, 1.82, 0.47, 0.42], kapok: [1.63, 2.49, 0.44, 0.38], banana: [0.4, 0.96, 0.33, 0.25], tree_fern: [0.42, 0.92, 0.37, 0.24], bamboo: [0.25, 1.38, 0.26, 0.31],
  oak: [0.87, 1.82, 0.49, 0.31], maple: [0.64, 1.56, 0.44, 0.26], birch: [0.53, 1.53, 0.28, 0.2], spruce: [0.12, 1.63, 0.24, 0.09], larch: [0.28, 1.7, 0.25, 0.08], date_palm: [1.35, 1.9, 0.47, 0.29],
  eucalyptus: [1, 1.92, 0.48, 0.34], willow: [0.3, 1.47, 0.53, 0.35], monkey_puzzle: [0.5, 2.4, 0.48, 0.22], ginkgo: [0.57, 1.63, 0.32, 0.14], cherry: [0.76, 1.39, 0.5, 0.32], jacaranda: [1, 1.76, 0.49, 0.3],
  redwood: [1.08, 2.97, 0.43, 0.24], mangrove: [0.68, 1.24, 0.49, 0.29], fan_palm: [0.85, 1.46, 0.35, 0.29], cypress: [0.32, 1.76, 0.23, 0.17], dragon_tree: [0.96, 1.32, 0.52, 0.39], flame_tree: [1, 1.44, 0.52, 0.37],
  japanese_maple: [0.59, 1.04, 0.38, 0.22], banyan: [1.11, 2.13, 0.53, 0.39], stone_pine: [1.32, 1.9, 0.5, 0.28], quiver_tree: [0.91, 1.21, 0.34, 0.41], wattle: [0.53, 1.11, 0.36, 0.28], bald_cypress: [0.7, 2.01, 0.44, 0.23],
  coconut: [1, 1.84, 0.41, 0.31], snow_gum: [0.82, 1.39, 0.39, 0.34], wollemi: [0.41, 2.46, 0.42, 0.26], aspen: [0.68, 1.74, 0.26, 0.24], cottonwood: [0.9, 2.08, 0.45, 0.34], beech: [0.71, 1.73, 0.44, 0.34],
  elm: [0.95, 1.98, 0.34, 0.34], rowan: [0.52, 1.32, 0.33, 0.25], magnolia: [0.55, 1.51, 0.47, 0.34], dogwood: [0.58, 1.07, 0.34, 0.25], olive: [0.46, 1.12, 0.34, 0.26], cacao: [0.71, 1.3, 0.34, 0.26],
  mango: [0.77, 1.69, 0.46, 0.33], coral_tree: [0.81, 1.48, 0.43, 0.32], sausage_tree: [0.93, 1.65, 0.45, 0.36], palo_verde: [0.47, 1.15, 0.32, 0.26], joshua_tree: [0.46, 1.24, 0.35, 0.33], traveller_palm: [0.45, 1.55, 0.5, 0.27],
  royal_palm: [1.24, 2.13, 0.42, 0.21], douglas_fir: [0.11, 2.43, 0.36, 0.13], blue_spruce: [0.15, 1.86, 0.26, 0.1], bristlecone: [0.37, 1.21, 0.32, 0.3], cedar: [0.89, 2.36, 0.43, 0.24], dawn_redwood: [0.53, 2.52, 0.37, 0.14],
  balsam_fir:[.277,2.055,.4,.21], strangler_fig:[1.099,2.341,.54,.38],
  hornbeam:[.772,1.724,.456,.338], camel_thorn:[1.043,1.369,.523,.341],
  lycopod: [1.96, 2.48, 0.41, 0.39], water_tupelo: [0.81, 1.79, 0.43, 0.36], mountain_hemlock: [0.3, 1.75, 0.4, 0.14], orchard_tree: [0.73, 1.24, 0.49, 0.29], street_tree: [1.23, 2.01, 0.47, 0.28],
};
/** All spines, or it smells of old meat. */
const NASTY = new Set<PropId>(['red_spider_lily','croton','rex_begonia','blue_puya','bracken','jack_in_pulpit','arrowhead','agave', 'barrel_cactus', 'rafflesia', 'foxglove', 'desert_rose']);
const crowns = new Map<PropId, Crown | null>();
/** The leaves of a plant, or null when there is nothing on it to eat: rocks, garden ornaments, fossils, dead trees, what grows under the sea. Bushes and tufts are leaves nearly all the way down. */
export function crownOf(d: PropDef): Crown | null {
  let c = crowns.get(d.id); if (c !== undefined) return c;
  const r: Row | undefined = d.kind === 'tree' ? CROWNS[d.id] : d.kind === 'rock' || d.kind === 'garden' || d.needs === 'tank' || d.needs === 'tidal' || NASTY.has(d.id) ? undefined : [d.height * 0.15, d.height * 0.8, 0.22, 0.15];
  crowns.set(d.id, c = r ? { low: r[0], high: r[1], wide: r[2], top: r[3] } : null); return c;
}
/** How far from the trunk the leaves stand at height y, on a plant of this scale. */
export const spreadAt = (c: Crown, y: number, scale: number) => scale * (c.wide + (c.top - c.wide) * Math.min(1, Math.max(0, (y / scale - c.low) / (c.high - c.low))));

/** Leaf eaters, grown: the highest the mouth or the tip of the trunk gets, and how far ahead of the animal's middle it is at a quarter, half, three quarters and all of that height. */
const MOUTHS: Partial<Record<SpeciesId, [top: number, ...ahead: [number, number, number, number]]>> = {
  forest_elephant:[1.15,1.165,1.323,1.309,1.055],
  dreadnoughtus:[1.41,1.779,1.8,1.717,1.541],
  ouranosaurus:[.74,.972,1.026,1.005,.949],
  sauropelta:[.37,.842,.882,.908,.894],
  huemul:[.774,.673,.732,.708,.531],
  golden_takin:[.632,.645,.719,.731,.715],
  golden_snub_nosed_monkey:[.389,.29,.34,.353,.29],
  quokka:[.43,.184,.267,.302,.251],tree_kangaroo:[.425,.366,.391,.374,.312],proboscis_monkey:[.412,.338,.362,.373,.342],
  southern_pudu:[.46,.421,.471,.46,.363],
  black_howler:[.445,.279,.321,.343,.309],
  lowland_tapir:[.53,.699,.754,.811,.774],
  bairds_tapir:[.5,.69,.76,.824,.788],
  nilgai:[.916,.819,.866,.796,.604],
  whitetail: [.731, .663, .703, .648, .533],
  gerenuk: [1.26, 0.65, 0.73, 0.55, 0.22],
  giraffe: [2, 1.27, 1.4, 1.26, 0.6], elephant: [1.18, 1.19, 1.35, 1.32, 1.05], okapi: [1.03, 0.85, 0.91, 0.82, 0.6], camel: [1.01, 1.03, 1.07, 1, 0.81], moose: [0.79, 0.58, 0.74, 0.79, 0.79], pronghorn: [0.7, 0.63, 0.67, 0.61, 0.46],
  triceratops: [0.53, 1.07, 1.17, 1.21, 1.21], stegosaurus: [0.5, 0.85, 0.9, 0.91, 0.89], diplodocus: [1, 1.44, 1.49, 1.49, 1.41], ankylosaurus: [0.42, 0.83, 0.88, 0.9, 0.89], parasaurolophus: [0.82, 1.11, 1.16, 1.13, 1.05],
  brachiosaurus: [2.74, 2.32, 2.32, 2.02, 0.89], megatherium: [1.14, 0.97, 0.98, 0.88, 0.67], tapir: [0.48, 0.68, 0.74, 0.8, 0.77], styracosaurus: [0.43, 0.87, 0.95, 0.98, 0.98], pachycephalosaurus: [0.88, 0.67, 0.79, 0.77, 0.58],
  kentrosaurus: [0.41, 0.7, 0.74, 0.75, 0.73], amargasaurus: [1.1, 1.21, 1.24, 1.18, 1.03], asian_elephant: [1.22, 1.24, 1.4, 1.38, 1.09], red_deer: [0.83, 0.72, 0.78, 0.74, 0.61], kudu: [0.88, 0.76, 0.83, 0.78, 0.65],
  bongo: [0.85, 0.73, 0.8, 0.75, 0.63], koala: [0.36, 0.37, 0.4, 0.38, 0.34], iguanodon: [0.82, 1.16, 1.2, 1.18, 1.1], protoceratops: [0.25, 0.51, 0.56, 0.58, 0.58], therizinosaurus: [1.79, 1.23, 1.43, 1.39, 0.89],
  javan_rhino:[.43,.992,1.046,1.098,1.077],sumatran_rhino:[.37,.872,.909,.971,.957],mole_rat:[.087,.308,.315,.31,.314],
  black_rhino: [0.46, 1.05, 1.12, 1.16, 1.13], caribou: [0.87, 0.72, 0.78, 0.73, 0.59], markhor: [0.72, 0.6, 0.65, 0.61, 0.49], pygmy_hippo: [0.44, 0.63, 0.68, 0.69, 0.67], macaw: [0.31, 0.24, 0.28, 0.23, 0.27],
  corythosaurus: [0.77, 1.04, 1.08, 1.05, 0.98], edmontonia: [0.41, 0.81, 0.87, 0.89, 0.88], centrosaurus: [0.45, 0.92, 1, 1.04, 1.04], plateosaurus: [1.12, 1.03, 1.1, 1.04, 0.8], argentinosaurus: [1.49, 1.71, 1.75, 1.64, 1.41],
  hyacinth: [0.31, 0.24, 0.28, 0.27, 0.28], cockatoo: [0.36, 0.26, 0.3, 0.3, 0.28], lorikeet: [0.29, 0.18, 0.23, 0.23, 0.2], dromedary: [1.22, 1.12, 1.15, 1.03, 0.73], mountain_goat: [0.78, 0.57, 0.65, 0.62, 0.48],
  jackalope:[.39,.368,.393,.373,.326],
  jackrabbit:[.36,.34,.35,.33,.29],
  snowshoe_hare: [0.32, 0.3, 0.32, 0.31, 0.27], green_iguana: [0.17, 0.3, 0.3, 0.3, 0.28], apatosaurus: [0.99, 1.45, 1.47, 1.44, 1.33], shunosaurus: [0.85, 1.12, 1.16, 1.14, 1.06], lambeosaurus: [0.8, 1.07, 1.11, 1.11, 1.04],
  psittacosaurus: [0.36, 0.45, 0.51, 0.53, 0.52],
  // These sit down to it and pull the leaves to them by hand.
  two_toed_sloth: [0.23, 0.36, 0.38, 0.37, 0.36],
  gorilla: [0.9, 0.35, 0.35, 0.35, 0.35], red_panda: [0.46, 0.25, 0.25, 0.25, 0.25], giant_panda: [0.8, 0.45, 0.45, 0.45, 0.45], beaver: [0.65, 0.33, 0.33, 0.33, 0.33],
};
/** Adult female size relative to the male, used when reaching for food. */
const COWS: Partial<Record<SpeciesId, number>> = {
  forest_elephant:.89,wild_water_buffalo:.867,giant_forest_hog:.809,basking_shark:1.064,
  dreadnoughtus:1.035,carcharodontosaurus:1.044,ouranosaurus:.948,regaliceratops:.916,gigantoraptor:.936,sauropelta:.966,
  dragon:.932,griffin:.938,unicorn:.963,phoenix:.976,nine_tailed_fox:.926,hydra:1.032,kraken:1.024,hippocampus:.924,
  red_crowned_crane:.945,sika_deer:.854,golden_pheasant:.881,tanuki:.96,golden_snub_nosed_monkey:.816,golden_takin:.863,
  bobcat:.91,jackrabbit:1.064,ringtail:.89,gambels_quail:.97,
  quokka:.919,numbat:.91,tree_kangaroo:.934,proboscis_monkey:.817,harpy_eagle:1.184,fossa:.86,
  scottish_wildcat:.895,sand_cat:.922,canada_lynx:.91,
  fallow_deer:.845,addax:.923,bairds_tapir:1.025,lowland_tapir:1.064,black_howler:.814,binturong:1.055,sable:.875,
  giant_panda:.91,red_panda:.955,
  lion:.88,tiger:.9,amur_tiger:.86,sumatran_tiger:.89,hyena:1.06,cheetah:.93,black_panther:.88,leopard:.86,jaguar:.88,snow_leopard:.92,
  huemul:.92, guanaco:.93, lesser_rhea:.92, southern_pudu:.94, culpeo:.94,
  hamadryas_baboon:.76,jackalope:1.068,sasquatch:.855,yeti:.855,nessie:1.055,
  javan_rhino:.87,sumatran_rhino:.917,mole_rat:1.014,echidna:.93,amur_leopard:.851,ground_pangolin:.958,
  nilgai:.874,black_rhino:.917,whitetail:.854, gerenuk: 0.93, giraffe: 0.88, elephant: 0.84, asian_elephant: 0.84, gorilla: 0.76, moose: 0.9, red_deer: 0.81, kudu: 0.87, koala: 0.84, caribou: 0.82, markhor: 0.77, pygmy_hippo: 0.93, dromedary: 0.91, mountain_goat: 0.82, green_iguana: 0.82 };
/** Does an animal of the share g of a full-grown bull have to stand up on its hind legs for leaves at height y? The sloths and dinosaurs that rear lean on their tails and keep their length. A gerenuk stands straight up and takes a third of the room. */
export const upright = (id: SpeciesId, y: number, g: number): boolean => id === 'gerenuk' && y > 0.94 * g;
export const cowOf = (id: SpeciesId): number => COWS[id] ?? 1;
export const eatsLeaves = (id: SpeciesId): boolean => !!MOUTHS[id];
export const topOf = (id: SpeciesId): number => MOUTHS[id]?.[0] ?? 0;
/** How far ahead of its middle the mouth is with the leaves at height y, for an animal of the share g of a full-grown bull. */
export function aheadAt(id: SpeciesId, y: number, g: number): number {
  // When the shoulders sink between the forelegs the muzzle comes
  // closer to the chest than the first, standing sample.
  if (id === 'moose' && y < .25 * g) {
    return y < .2 * g ? .438 * g + .425 * y : .523 * g + 2 * (y - .2 * g);
  }
  const m = MOUTHS[id]!, q = Math.min(4, Math.max(1, y / (m[0] * g) * 4)), i = Math.min(3, Math.floor(q)); return g * (m[i] + (m[i + 1] - m[i]) * (q - i));
}
// Nearly as high as it could: nobody eats at full stretch all day. The tall ones do not stoop for a bush either. The lowest sprays hang a little under the rest.
const COMFORT = 0.96, TALL = 1.3, SPRAY = 0.06;
/** Share of its reach at which it likes to eat. A gerenuk does stretch: it is how it lives. */
export const easyAt = (id: SpeciesId): number => (id === 'gerenuk' ? 0.93 : 0.82);
/** The height at which this animal eats from a plant whose foot is `rise` above the ground it stands on, or 0 when the leaves are out of its reach. */
export function biteAt(id: SpeciesId, g: number, c: Crown, scale: number, rise = 0): number {
  const m = topOf(id), top = m * g * COMFORT, least = m * g * (id==='moose' ? .075 : m > TALL ? 0.35 : 0.2), in0 = (c.high - c.low) * scale * 0.15, lo = Math.max(least, c.low * scale + in0 + rise), hi = Math.min(top, c.high * scale - in0 + rise);
  return lo <= hi ? Math.min(hi, Math.max(lo, m * g * easyAt(id))) : hi >= least && hi === top && hi > c.low * scale + rise - SPRAY ? hi : 0;
}
