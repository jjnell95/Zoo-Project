// How large an animal is drawn, and the ground its body covers. The renderer draws to these measures and the sim keeps the same body inside its fence,
// off rocks and shelters and clear of its neighbors, so nothing pokes through anything.
import type { SpeciesId } from '../content/ids.ts';

/** Body length in tiles as drawn, for a species of the given true size. Animals are drawn larger than life, small ones most of all, and the order of size is kept. */
export const drawnSize = (size: number): number => 1.68 * size ** 0.548;

// Preserve the size difference while keeping the little male visible.
export const SEADEVIL_MALE=.36;
/** A cow elephant seal beside her bull. */
export const SEAL_COW=.56;
/** A female hamadryas beside the big caped male. */
export const BABOON_FEMALE=.76;

/** Fraction of body length ahead and behind the centre used to follow a slope. */
export const STANCE_SAMPLE = .36;

/** Reach of the drawn body in shares of that length: ahead of its middle, behind it, and half its width, ears and antlers aside. Measured from the drawings (`npm test -- bodies` says so when one has changed). */
const BODIES: Partial<Record<SpeciesId, [fore: number, aft: number, half: number]>> = {
  unicorn:[.659,.638,.134], nine_tailed_fox:[.523,.887,.119], hydra:[.42,.578,.116],
  kraken:[.612,.434,.132], hippocampus:[.405,.596,.092],
  dragon:[.431,.575,.095], griffin:[.459,.558,.115], phoenix:[.321,.72,.083],
  gigantoraptor:[.421,.574,.096], sauropelta:[.418,.588,.239],
  dreadnoughtus:[.526,.481,.096], carcharodontosaurus:[.467,.537,.066],
  ouranosaurus:[.448,.554,.086], regaliceratops:[.485,.517,.129],
  basking_shark:[.432,.564,.094], wels_catfish:[.448,.552,.11], giant_oarfish:[.395,.61,.026],
  forest_elephant:[.477,.364,.177], wild_water_buffalo:[.467,.444,.152], giant_forest_hog:[.584,.493,.164],
  red_crowned_crane:[.549,.488,.131], sika_deer:[.606,.424,.134], golden_pheasant:[.310,.638,.113],
  tanuki:[.623,.805,.224], golden_takin:[.627,.453,.166], golden_snub_nosed_monkey:[.415,.808,.146],
  koi:[.423,.588,.103], giant_salamander:[.373,.627,.118],
  bobcat:[.574,.494,.145], jackrabbit:[.502,.522,.192], ringtail:[.628,1.167,.146], gambels_quail:[.503,.538,.235],
  quokka:[.473,.752,.204], numbat:[.639,.944,.148], tree_kangaroo:[.44,.861,.146], proboscis_monkey:[.504,.822,.144],
  crowned_pigeon:[.445,.546,.165], bali_myna:[.466,.526,.167], harpy_eagle:[.444,.555,.156],
  irrawaddy:[.495,.508,.083], bowmouth:[.477,.524,.139], cowfish:[.495,.552,.222], porcupinefish:[.495,.552,.215],
  spiny_lobster:[.691,.477,.113], spotted_jelly:[.483,.483,.48],
  bowhead_whale:[.498,.508,.099], elasmotherium:[.678,.453,.183], irish_elk:[.614,.412,.130],
  right_whale:[.495,.508,.092], fin_whale:[.497,.508,.061], gray_whale:[.494,.508,.071], pilot_whale:[.489,.508,.083],
  mako:[.513,.522,.074], great_hammerhead:[.49,.522,.15], sumatran_tiger:[.553,.613,.117], fossa:[.503,1.023,.10],
  scottish_wildcat:[.63,.81,.15],sand_cat:[.66,.85,.15],canada_lynx:[.58,.47,.14],
  sable:[.61,.88,.14],european_badger:[.62,.57,.18],binturong:[.59,1.15,.17],bairds_tapir:[.62,.42,.18],
  brush_tailed_porcupine:[.53,.85,.16],cape_porcupine:[.54,.52,.16],
  fallow_deer:[.59,.44,.13],addax:[.6,.45,.14],great_grey_owl:[.35,.6,.17],roadrunner:[.44,.53,.1],
  gaur:[.59,.46,.15],nilgai:[.64,.50,.15],chital:[.59,.43,.13],blackbuck:[.6,.44,.13],
  sloth_bear:[.62,.4,.16],fishing_cat:[.63,.67,.13],painted_stork:[.59,.45,.13],lion_tailed_macaque:[.42,.68,.12],
  bighorn:[.58,.45,.15],elk:[.62,.42,.13],whitetail:[.62,.45,.13],coyote:[.69,.72,.12],
  mallard:[.56,.45,.17],wood_duck:[.514,.45,.166],mandarin_duck:[.514,.45,.166],shoveler:[.585,.42,.16],pintail:[.51,.511,.15],
  hooded_merganser:[.59,.45,.168],ruddy_duck:[.534,.52,.174],nene:[.506,.45,.168],canada_goose:[.506,.45,.17],
  bar_headed_goose:[.506,.45,.17],black_swan:[.51,.46,.167],black_necked_swan:[.51,.46,.167],
  sandhill_crane:[.57,.48,.15],wild_turkey:[.38,.63,.19],american_badger:[.61,.67,.22],trumpeter_swan:[.51,.45,.16],
  eland:[.59,.44,.17],waterbuck:[.61,.45,.14],wild_ass:[.57,.39,.14],guineafowl:[.45,.49,.22],
  honey_badger:[.61,.67,.15],sulcata:[.57,.43,.29],aardwolf:[.7,.76,.13],amur_tiger:[.58,.63,.13],
  gerenuk: [0.53, 0.35, 0.09], pallas_cat: [0.58, 0.83, 0.2], crested_porcupine: [0.55, 0.62, 0.17], japanese_macaque: [0.62, 0.42, 0.22],
  zebra: [0.57, 0.39, 0.14], giraffe: [0.55, 0.3, 0.1], lion: [0.56, 0.58, 0.12], elephant: [0.49, 0.35, 0.17], white_rhino: [0.61, 0.44, 0.17],
  hippo: [0.63, 0.44, 0.2], cheetah: [0.51, 0.71, 0.09], ostrich: [0.45, 0.47, 0.18], warthog: [0.65, 0.46, 0.13], gorilla: [0.45, 0.37, 0.25],
  lemur: [0.32, 0.39, 0.08], okapi: [0.61, 0.4, 0.13], orangutan: [0.41, 0.35, 0.22], tiger: [0.55, 0.6, 0.11], red_panda: [0.384, 0.639, 0.113],
  giant_panda: [0.573, 0.414, 0.221], snow_leopard: [0.55, 0.88, 0.12], camel: [0.64, 0.36, 0.12], gray_wolf: [0.7, 0.535, 0.13], brown_bear: [0.56, 0.39, 0.15],
  bison: [0.56, 0.48, 0.16], moose: [0.59, 0.41, 0.12], pronghorn: [0.59, 0.38, 0.13], jaguar: [0.56, 0.6, 0.12], giant_anteater: [0.52, 0.66, 0.09],
  capybara: [0.6, 0.47, 0.18], flamingo: [0.48, 0.38, 0.11], kangaroo: [0.32, 0.82, 0.14], crocodile: [0.45, 0.55, 0.16], komodo_dragon: [0.48, 0.66, 0.18],
  giant_tortoise: [0.64, 0.45, 0.34], polar_bear: [0.61, 0.4, 0.14], penguin: [0.24, 0.2, 0.21], peafowl: [0.29, 1.46, 0.1], gazelle: [0.63, 0.42, 0.14],
  wildebeest: [0.59, 0.43, 0.14], gemsbok: [0.62, 0.47, 0.16], hyena: [0.72, 0.46, 0.14], meerkat: [0.55, 0.79, 0.12], black_bear: [0.57, 0.38, 0.16],
  mandrill: [0.67, 0.42, 0.2], chimpanzee: [0.44, 0.36, 0.2], leopard: [0.65, 0.85, 0.12], black_panther: [0.65, 0.85, 0.12], ibex: [0.63, 0.43, 0.16],
  emperor_penguin: [0.22, 0.19, 0.19], dolphin: [0.5, 0.52, 0.1], beluga: [0.48, 0.52, 0.12], sea_lion: [0.48, 0.54, 0.18], sea_otter: [0.46, 0.56, 0.12],
  sea_turtle: [0.61, 0.51, 0.43], reef_shark: [0.5, 0.5, 0.13], hammerhead: [0.48, 0.5, 0.13], manta_ray: [0.35, 0.6, 0.34], octopus: [0.51, 0.31, 0.17],
  sunfish: [0.5, 0.5, 0.11], walrus: [0.49, 0.53, 0.17], orca: [0.48, 0.53, 0.13], great_white: [0.5, 0.48, 0.13], triceratops: [0.48, 0.52, 0.14],
  tyrannosaurus: [0.43, 0.57, 0.07], stegosaurus: [0.41, 0.61, 0.11], diplodocus: [0.45, 0.55, 0.07], velociraptor: [0.38, 0.66, 0.07], ankylosaurus: [0.4, 0.61, 0.22],
  parasaurolophus: [0.44, 0.56, 0.09], elasmosaurus: [0.6, 0.4, 0.14], spinosaurus: [0.44, 0.56, 0.07], brachiosaurus: [0.44, 0.55, 0.1], mammoth: [0.66, 0.35, 0.19],
  woolly_rhino: [0.66, 0.45, 0.19], smilodon: [0.6, 0.4, 0.15], megatherium: [0.5, 0.51, 0.18], thylacine: [0.47, 0.53, 0.06], dodo: [0.61, 0.45, 0.19],
  red_fox: [0.52, 0.71, 0.09], painted_dog: [0.64, 0.5, 0.12], raccoon: [0.58, 0.81, 0.18], tapir: [0.61, 0.4, 0.19],
  alpaca: [0.62, 0.52, 0.17], crowned_crane: [0.55, 0.4, 0.14], cassowary: [0.6, 0.44, 0.22], fennec: [0.48, 0.71, 0.09],
  aardvark: [0.58, 0.63, 0.14], whale_shark: [0.51, 0.51, 0.11], narwhal: [0.61, 0.41, 0.08], manatee: [0.45, 0.59, 0.13],
  sawfish: [0.56, 0.45, 0.09], marlin: [0.57, 0.47, 0.06], eagle_ray: [0.32, 0.79, 0.11], humpback: [0.51, 0.51, 0.1],
  ribbon_seal: [0.49, 0.55, 0.11], carnotaurus: [0.38, 0.61, 0.08], styracosaurus: [0.49, 0.52, 0.15], pachycephalosaurus: [0.42, 0.62, 0.09],
  kentrosaurus: [0.41, 0.61, 0.18], dilophosaurus: [0.41, 0.61, 0.08], amargasaurus: [0.44, 0.58, 0.09], mosasaurus: [0.51, 0.5, 0.07],
  megalodon: [0.51, 0.48, 0.12],
  asian_elephant: [0.5, 0.37, 0.18], indian_rhino: [0.63, 0.44, 0.18], red_deer: [0.59, 0.4, 0.15], kudu: [0.59, 0.43, 0.15],
  scimitar_oryx: [0.59, 0.43, 0.15], bongo: [0.59, 0.43, 0.17], cougar: [0.51, 0.64, 0.09], clouded_leopard: [0.4, 0.67, 0.08],
  lynx: [0.57, 0.44, 0.13], sun_bear: [0.58, 0.4, 0.17], prairie_dog: [0.54, 0.56, 0.2], tasmanian_devil: [0.53, 0.63, 0.14],
  emu: [0.51, 0.45, 0.19], koala: [0.61, 0.47, 0.25], buffalo: [0.58, 0.45, 0.16], tiger_shark: [0.5, 0.5, 0.1],
  zebra_shark: [0.42, 0.59, 0.08], pacific_dolphin: [0.46, 0.55, 0.1], leatherback: [0.52, 0.46, 0.25], bluefin: [0.45, 0.55, 0.09],
  harbor_seal: [0.49, 0.54, 0.13], bluespot: [0.28, 0.73, 0.14], allosaurus: [0.42, 0.58, 0.07], iguanodon: [0.45, 0.56, 0.09],
  protoceratops: [0.48, 0.52, 0.15], dimetrodon: [0.39, 0.62, 0.11], therizinosaurus: [0.42, 0.55, 0.12], ichthyosaurus: [0.51, 0.49, 0.08],
  // Lakeside animals
  black_rhino: [0.62, 0.44, 0.17], grevy: [0.57, 0.39, 0.14], wild_horse: [0.57, 0.44, 0.14], caribou: [0.57, 0.42, 0.16],
  musk_ox: [0.58, 0.46, 0.2], yak: [0.58, 0.54, 0.2], markhor: [0.57, 0.42, 0.14], impala: [0.57, 0.43, 0.12],
  saiga: [0.63, 0.42, 0.13], pygmy_hippo: [0.58, 0.44, 0.16], caracal: [0.65, 0.54, 0.1], serval: [0.6, 0.55, 0.08],
  ocelot: [0.61, 0.81, 0.1], arctic_fox: [0.48, 0.71, 0.12], maned_wolf: [0.6, 0.48, 0.1], spectacled_bear: [0.6, 0.47, 0.17],
  wallaby: [0.32, 0.71, 0.14], wombat: [0.62, 0.49, 0.24], beaver: [0.5, 0.71, 0.19], river_otter: [0.46, 0.64, 0.08], platypus: [0.51, 0.51, 0.13], pelican: [0.56, 0.45, 0.16],
  red_ruffed: [0.42, 0.61, 0.12], patas: [0.31, 0.73, 0.09], shoebill: [0.56, 0.45, 0.13], scarlet_ibis: [0.62, 0.48, 0.1],
  hyacinth: [0.35, 0.67, 0.14], cockatoo: [0.44, 0.57, 0.2], lorikeet: [0.36, 0.66, 0.17],
  toucan: [0.56, 0.44, 0.15], hornbill: [0.51, 0.49, 0.13], kookaburra: [0.46, 0.54, 0.17],
  kingfisher: [0.53, 0.47, 0.16], bald_eagle: [0.45, 0.56, 0.18], peregrine: [0.37, 0.64, 0.18],
  barn_owl: [0.38, 0.63, 0.2], snowy_owl: [0.38, 0.63, 0.2], eagle_owl: [0.38, 0.63, 0.2],
  secretary_bird: [0.28, 0.57, 0.08], puffin: [0.68, 0.57, 0.24], macaw: [0.33, 0.67, 0.14], alligator: [0.44, 0.56, 0.09],
  gharial: [0.52, 0.48, 0.08], marine_iguana: [0.33, 0.68, 0.09], dugong: [0.49, 0.51, 0.12], leopard_seal: [0.5, 0.5, 0.09],
  vaquita: [0.49, 0.49, 0.09], sperm_whale: [0.51, 0.49, 0.08], thresher: [0.26, 0.74, 0.05], lemon_shark: [0.43, 0.57, 0.07],
  giant_squid: [0.64, 0.36, 0.05], lionfish: [0.46, 0.54, 0.16], moon_jelly: [0.47, 0.49, 0.47], nautilus: [0.59, 0.4, 0.21],
  clownfish: [0.46, 0.54, 0.11], blue_tang: [0.47, 0.54, 0.11], giganotosaurus: [0.43, 0.58, 0.07], baryonyx: [0.44, 0.56, 0.07],
  utahraptor: [0.38, 0.61, 0.08], corythosaurus: [0.44, 0.56, 0.09], edmontonia: [0.41, 0.6, 0.26], centrosaurus: [0.48, 0.52, 0.15],
  plateosaurus: [0.42, 0.59, 0.08], argentinosaurus: [0.49, 0.51, 0.1], liopleurodon: [0.5, 0.5, 0.13], dunkleosteus: [0.45, 0.55, 0.13],
  // Wild Shores. Include the swing of the spine on snakes and the crab’s walking legs.
  red_river_hog: [0.63, 0.53, 0.17], dromedary: [0.64, 0.41, 0.15], sable_antelope: [0.58, 0.46, 0.15],
  mountain_goat: [0.58, 0.43, 0.16], dhole: [0.49, 0.56, 0.1], bat_eared_fox: [0.44, 0.57, 0.09],
  wolverine: [0.48, 0.52, 0.14], coati: [0.39, 0.36, 0.09], skunk: [0.36, 0.52, 0.11],
  armadillo: [0.42, 0.6, 0.1], pangolin: [0.43, 0.65, 0.11], snowshoe_hare: [0.5, 0.52, 0.2],
  king_cobra: [0.56, 0.5, 0.17], anaconda: [0.56, 0.5, 0.18], reticulated_python: [0.56, 0.5, 0.18],
  rattlesnake: [0.56, 0.49, 0.17], gila_monster: [0.45, 0.55, 0.11], frilled_lizard: [0.31, 0.69, 0.06],
  panther_chameleon: [0.75, 0.54, 0.11], green_iguana: [0.29, 0.71, 0.07], leopard_gecko: [0.41, 0.59, 0.08],
  blue_tongue: [0.55, 0.54, 0.11], radiated_tortoise: [0.57, 0.43, 0.27], snapping_turtle: [0.48, 0.54, 0.19],
  blue_whale: [0.5, 0.5, 0.07], commerson: [0.5, 0.51, 0.1], sand_tiger: [0.5, 0.5, 0.07],
  spinner_dolphin:[.52,.49,.083], risso:[.45,.55,.114], fur_seal:[.48,.54,.118], hawksbill:[.598,.46,.298],
  epaulette:[.42,.58,.083], blue_ring:[.49,.30,.306], ribbon_eel:[.47,.57,.046], sea_nettle:[.48,.66,.48],
  emperor_angelfish:[.47,.54,.093], powder_blue_tang:[.47,.53,.088], foxface:[.47,.53,.086],
  firefish:[.47,.54,.079], sixline_wrasse:[.47,.54,.079], banggai_cardinal:[.47,.53,.102],
  motoro:[.29,.72,.297], yellow_tang:[.47,.53,.087], regal_angelfish:[.47,.54,.09], copperband:[.47,.54,.093],
  royal_gramma:[.47,.54,.079], mandarinfish:[.47,.54,.103], parrotfish:[.47,.53,.101], bannerfish:[.47,.53,.089],
  pajama_cardinal:[.47,.53,.102], garibaldi:[.47,.53,.104], cleaner_wrasse:[.47,.53,.082], barracuda:[.49,.51,.049],
  discus:[.47,.54,.102], cardinal_tetra:[.47,.53,.082], arapaima:[.47,.53,.098], piranha:[.47,.53,.103],
  arowana:[.54,.53,.067], archerfish:[.47,.53,.084], blue_ram:[.47,.54,.094],
  chilean_flamingo:[.478,.368,.136],southern_viscacha:[.432,.627,.166],huemul:[.607,.47,.182],
  kodkod:[.574,.755,.119],darwins_fox:[.514,.739,.133],south_american_sea_lion:[.477,.527,.14],
  humboldt_penguin:[.278,.215,.211], lowland_tapir:[.605,.432,.194], tufted_capuchin:[.522,.607,.145],
  black_howler:[.522,.633,.145], atlantic_horseshoe_crab:[.349,.659,.252], quetzalcoatlus:[.795,.208,.114],
  guanaco:[.605,.47,.14], patagonian_mara:[.56,.48,.185], lesser_rhea:[.545,.5,.205], southern_pudu:[.56,.46,.17], culpeo:[.525,.71,.095],
  blue_footed_booby:[.47,.53,.14], elephant_seal:[.5,.52,.15], hamadryas_baboon:[.53,.5,.17],
  axolotl:[.32,.68,.15], anglerfish:[.47,.55,.21], frogfish:[0.51,0.55,0.22],
  javan_rhino:[.622,.438,.169], sumatran_rhino:[.606,.438,.169], amur_leopard:[.636,.865,.115],
  crab_raccoon:[.582,.832,.157], ground_pangolin:[.474,.617,.118], echidna:[.621,.498,.231], mole_rat:[.56,.721,.118],
  american_kestrel:[.35,.67,.175], kestrel:[.35,.67,.175], california_condor:[.475,.57,.18], andean_condor:[.475,.57,.18],
  brown_pelican:[.56,.46,.15], australian_pelican:[.56,.46,.15], kiwi:[.63,.35,.21],
  tuatara:[.38,.62,.11], thorny_devil:[.44,.60,.12], jacksons_chameleon:[.75,.54,.11],
  emerald_boa:[0.56,0.5,0.18], gaboon_viper:[0.56,0.5,0.18], box_turtle:[.58,.43,.28],
  mata_mata:[.59,.43,.23], spectacled_caiman:[.44,.57,.09], saltwater_crocodile:[.48,.53,.09],
  jackalope:[.5,.52,.2], sasquatch:[.38,.27,.34], yeti:[.38,.27,.34], nessie:[.52,.5,.12],
  wobbegong: [0.53, 0.49, 0.17], moray: [0.44, 0.62, 0.12], seahorse: [0.33, 0.19, 0.1], leafy_seadragon: [0.47, 0.56, 0.06],
  cuttlefish: [0.52, 0.54, 0.23], spider_crab: [0.53, 0.49, 0.46], mahi: [0.49, 0.51, 0.09],
  wrasse: [0.49, 0.52, 0.15], moorish_idol: [0.46, 0.54, 0.12], triggerfish: [0.51, 0.5, 0.14],
  ceratosaurus: [0.408, 0.594, 0.063], acrocanthosaurus: [0.396, 0.606, 0.061], yutyrannus: [0.414, 0.601, 0.074],
  gallimimus: [0.421, 0.580, 0.067], deinocheirus: [0.504, 0.496, 0.092], citipati: [0.447, 0.559, 0.093],
  apatosaurus: [0.440, 0.561, 0.071], shunosaurus: [0.435, 0.568, 0.086], borealopelta: [0.460, 0.544, 0.259],
  pachyrhinosaurus: [0.524, 0.479, 0.128], lambeosaurus: [0.456, 0.547, 0.087], psittacosaurus: [0.482, 0.515, 0.103],
  archelon: [0.577, 0.447, 0.323], plesiosaurus: [0.566, 0.438, 0.125], tylosaurus: [0.481, 0.521, 0.065],
  shonisaurus: [0.506, 0.496, 0.100], basilosaurus: [0.504, 0.500, 0.047], livyatan: [0.488, 0.518, 0.116],
  helicoprion: [0.511, 0.491, 0.095], xiphactinus: [0.481, 0.523, 0.067], leedsichthys: [0.489, 0.512, 0.121],
  asteroceras: [0.587, 0.428, 0.139], anomalocaris: [0.514, 0.488, 0.188], eurypterus: [0.510, 0.496, 0.117],
  siamang: [0.19, 0.18, 0.17], spider_monkey: [0.57, 0.79, 0.14], golden_lion_tamarin: [0.4, 0.78, 0.09], two_toed_sloth: [0.6, 0.37, 0.17],
};
export interface Body { fore: number; aft: number; half: number }
const cache = new Map<SpeciesId, Body & { size: number }>();
/** Scale of a live drawing, allowing for a calf or hatchling. */
export function bodyLength(id:SpeciesId,b:Body){
  const r=BODIES[id];
  return r?b.fore/r[0]:b.fore+b.aft;
}
/** The grown body of a species, in tiles. */
export function bodyOf(id: SpeciesId, size: number): Body {
  let b = cache.get(id); if (b && b.size === size) return b;
  const l = drawnSize(size), [f, a, h] = BODIES[id] ?? [0.5, 0.5, 0.14]; cache.set(id, b = { fore: f * l, aft: a * l, half: h * l, size }); return b;
}
