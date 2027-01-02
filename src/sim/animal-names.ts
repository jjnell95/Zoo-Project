import { AQUARIUM_FISH, DUCKS, GEESE, LAKE_SWANS, WATERFOWL_IDS } from '../content/ids.ts';
// Names, words for young, and ailments. Names are ordinary ones a zookeeper might write on a door,
// or ones that fit where a species comes from. None belongs to a well-known animal, real or drawn.
import { THUNDER_ANIMALS, COAST_DINOSAURS } from '../content/ids.ts';
import type { Sim, SpeciesDef, SpeciesId } from '../core/types.ts';
import { SPECIES } from '../content/index.ts';
import { pick, chance } from '../core/rng.ts';

type Names = { m: string; f: string };
const HOUSE: Names = {
  m: 'Archie Banjo Barney Benny Biscuit Bruno Buddy Buster Casey Charlie Chip Cody Cooper Dexter Duke Finn Frankie George Gizmo Gus Hank Harley Henry Hugo Jack Jake Jasper Leo Louie Lucky Max Milo Moose Murphy Nacho Ollie Oscar Otis Ozzy Peanut Pepper Pickles Ralph Rocky Rufus Rusty Sam Scout Sonny Spike Teddy Toby Tucker Waffles Walter Wally Ziggy',
  f: 'Abby Annie Bella Betty Biscuit Bonnie Callie Candy Cleo Clover Coco Cookie Daisy Dixie Dolly Ellie Emma Fern Flora Gigi Ginger Goldie Gracie Hazel Holly Honey Iris Ivy Josie Kiki Lily Lola Lucy Lulu Maggie Maisie Marigold Millie Mimi Molly Nellie Olive Penny Phoebe Pippa Poppy Rosie Ruby Sadie Sally Sophie Stella Tess Tilly Trixie Willow Winnie Zoe',
};
const RANGE: Record<string, Names> = {
  legends:{m:'Aster Auric Balor Bracken Cinder Corin Fable Flint Glimmer Helios Jasper Lumen Merlin Nimbus Oberon Onyx Rune Solstice Thorn Zephyr',f:'Amber Arcadia Astra Briar Clover Coral Dawn Echo Ember Fawn Iris Lyra Mist Opal Pearl Petal Rayne Solstice Sylvie Wisp'},
  highlands: { m:'Angus Blair Dougal Ewan Fergus Findlay Hamish Innes Lachlan Logan Munro Ross', f:'Ailsa Bonnie Eilidh Fiona Flora Freya Iona Isla Mairi Morag Skye Una' },
  india: { m:'Aadi Arjun Dev Kabir Kiran Krishna Ravi Rishi Rohan Sanjay Varun Vijay', f:'Anika Asha Devi Gauri Ira Kavya Leela Mira Nisha Priya Rani Tara' },
  japan: { m: 'Akio Daichi Haru Hiro Kaito Kenji Ren Riku Shiro Sora Taro Yuki', f: 'Aiko Emi Hana Kiko Mika Mio Momo Nana Sakura Sumi Yuki Yuna' },
  africa: { m: 'Abasi Baraka Chege Dakarai Faraji Jabari Kamau Kito Kwame Mosi Neo Obi Rashidi Sefu Simwa Tendai Themba Zuberi', f: 'Abeni Adia Amara Asha Chausiku Dalila Efua Fatima Habiba Imani Kamaria Lulama Makena Neema Nia Panya Sanaa Subira Thandi Zawadi' },
  madagascar: { m: 'Andry Faly Hery Lova Rado Solo Toky', f: 'Haja Lalao Miora Nirina Soa Vola Zo' },
  asia: { m: 'Anand Arjun Bayu Dorje Hari Kiran Kunal Mohan Pemba Ravi Sanjay Suresh Tenzin Vikram', f: 'Anjali Chandra Dechen Indira Kamala Lhamo Meena Padma Priya Rani Sarita Uma' },
  east: { m: 'De Feng Hai Jun Lei Shan Tao Wen Yong', f: 'Bai Fen Hua Lan Mei Ping Qing Xiu Yan Zhen' },
  south: { m: 'Aurelio Benicio Domingo Efrain Hilario Joaquin Lisandro Mateo Osvaldo Ramiro Teo Ulises', f: 'Araceli Celeste Consuelo Esperanza Graciela Inez Jacinta Luz Marisol Paloma Rosaura Yolanda' },
  north: { m: 'Anders Bjorn Einar Gunnar Halvard Ivar Lars Magnus Nils Olaf Sven Torsten', f: 'Astrid Dagny Greta Hedda Ingrid Karin Liv Marit Sigrid Solveig Thora' },
  west: { m: 'Abner Boone Buck Clem Dakota Elko Hank Jubal Laramie Reno Rusty Wyatt Yancy', f: 'Abilene Belle Cheyenne Clementine Dallas Hattie Juniper Laredo Savannah Tulsa Willa Zelda' },
  outback: { m: 'Banjo Darwin Digger Lachlan Murray Perth Sandy Stirling Warra', f: 'Adelaide Alice Coral Kirra Matilda Merindah Tilly Wattle Yarra' },
  desert: { m: 'Altan Batu Bayar Chuluun Dash Erdene Ganbold Jargal Nergui Sukh Temur', f: 'Bolormaa Delger Enkhtuya Khulan Narantuya Oyuna Saran Sarnai Solongo Tsetseg Tuya' },
  sea: { m: 'Barnacle Bosun Breaker Captain Cutter Drake Fathom Harbor Mariner Pilot Tide', f: 'Anemone Bay Calypso Coral Delta Isla Lagoon Marina Misty Nerida Pearl Sandy Tally' },
  stone: { m: 'Agate Basalt Cobble Flint Garnet Gneiss Granite Jasper Marl Onyx Schist Slate Tuff', f: 'Beryl Breccia Crystal Dolomite Gemma Ivory Jade Mica Opal Quartzite Sienna Topaz Umber' },
};
const PLACE: Partial<Record<SpeciesId, keyof typeof RANGE>> = {
  sable:'north',great_grey_owl:'north',canada_lynx:'west',brush_tailed_porcupine:'africa',binturong:'asia',bairds_tapir:'south',
  scottish_wildcat:'highlands',fallow_deer:'highlands',european_badger:'highlands',addax:'africa',sand_cat:'africa',roadrunner:'west',cape_porcupine:'africa',
  gaur:'india',nilgai:'india',chital:'india',blackbuck:'india',sloth_bear:'india',fishing_cat:'india',painted_stork:'india',lion_tailed_macaque:'india',
  bighorn:'west',elk:'west',whitetail:'west',coyote:'west',sandhill_crane:'west',wild_turkey:'west',american_badger:'west',trumpeter_swan:'west',
  mallard:'north',shoveler:'north',pintail:'north',wood_duck:'west',mandarin_duck:'east',ruddy_duck:'west',
  hooded_merganser:'west',canada_goose:'west',bar_headed_goose:'asia',black_swan:'outback',black_necked_swan:'south',
  eland:'africa',waterbuck:'africa',wild_ass:'africa',guineafowl:'africa',honey_badger:'africa',sulcata:'africa',aardwolf:'africa',amur_tiger:'asia',
  gerenuk: 'africa', pallas_cat: 'desert', crested_porcupine: 'africa', japanese_macaque: 'japan',
  red_river_hog: 'africa', dromedary: 'desert', sable_antelope: 'africa', mountain_goat: 'west',
  dhole: 'asia', bat_eared_fox: 'africa', wolverine: 'north', coati: 'south',
  skunk: 'west', armadillo: 'south', pangolin: 'asia', snowshoe_hare: 'west',
  king_cobra: 'asia', anaconda: 'south', reticulated_python: 'asia', rattlesnake: 'west',
  gila_monster: 'west', frilled_lizard: 'outback', panther_chameleon: 'madagascar', green_iguana: 'south',
  leopard_gecko: 'asia', blue_tongue: 'outback', radiated_tortoise: 'madagascar', snapping_turtle: 'west',
  blue_whale: 'sea', commerson: 'sea', sand_tiger: 'sea', wobbegong: 'sea',
  chilean_flamingo:'south',southern_viscacha:'south',huemul:'south',kodkod:'south',darwins_fox:'south',south_american_sea_lion:'south',
  forest_elephant:'africa',wild_water_buffalo:'india',giant_forest_hog:'africa',
  basking_shark:'sea',wels_catfish:'north',giant_oarfish:'sea',
  dragon:'legends',griffin:'legends',unicorn:'legends',phoenix:'legends',nine_tailed_fox:'japan',hydra:'legends',kraken:'sea',hippocampus:'legends',
  red_crowned_crane:'japan',sika_deer:'japan',golden_pheasant:'east',tanuki:'japan',
  golden_takin:'east',golden_snub_nosed_monkey:'east',koi:'japan',giant_salamander:'japan',
  bobcat:'west', jackrabbit:'west', ringtail:'west', gambels_quail:'west',
  quokka:'outback', numbat:'outback', tree_kangaroo:'outback', proboscis_monkey:'asia', crowned_pigeon:'outback', bali_myna:'asia',
  irrawaddy:'sea', bowmouth:'sea', cowfish:'sea', porcupinefish:'sea', spiny_lobster:'sea', spotted_jelly:'sea',
  bowhead_whale:'sea', elasmotherium:'north', irish_elk:'highlands',
  right_whale:'sea', fin_whale:'sea', gray_whale:'sea', pilot_whale:'sea', mako:'sea', great_hammerhead:'sea',
  sumatran_tiger:'asia', harpy_eagle:'south', fossa:'africa',
  humboldt_penguin:'south', lowland_tapir:'south', tufted_capuchin:'south', black_howler:'south', atlantic_horseshoe_crab:'sea',
  guanaco:'south', patagonian_mara:'south', lesser_rhea:'south', southern_pudu:'south', culpeo:'south',
  blue_footed_booby:'south', elephant_seal:'sea', hamadryas_baboon:'africa',
  axolotl:'sea', anglerfish:'sea', frogfish:'sea',
  javan_rhino:'asia', sumatran_rhino:'asia', amur_leopard:'north', crab_raccoon:'south', ground_pangolin:'africa', echidna:'outback', mole_rat:'africa',
  american_kestrel:'west', kestrel:'north', california_condor:'west', andean_condor:'south', brown_pelican:'west', australian_pelican:'outback', kiwi:'outback',
  tuatara:'outback', thorny_devil:'outback', jacksons_chameleon:'africa', emerald_boa:'south', gaboon_viper:'africa', box_turtle:'west', mata_mata:'south', spectacled_caiman:'south', saltwater_crocodile:'outback',
  jackalope:'west', sasquatch:'west', yeti:'asia', nessie:'north',
  moray: 'sea', seahorse: 'sea', cuttlefish: 'sea', spider_crab: 'sea',
  mahi: 'sea', wrasse: 'sea', moorish_idol: 'sea', triggerfish: 'sea',
  asian_elephant: 'asia', indian_rhino: 'asia', red_deer: 'north', kudu: 'africa', scimitar_oryx: 'africa', bongo: 'africa', cougar: 'west', clouded_leopard: 'asia', lynx: 'north', sun_bear: 'asia', prairie_dog: 'west', tasmanian_devil: 'outback', emu: 'outback', koala: 'outback', buffalo: 'africa',
  black_rhino: 'africa', grevy: 'africa', wild_horse: 'desert', caribou: 'north', musk_ox: 'north', yak: 'asia',
  markhor: 'asia', impala: 'africa', saiga: 'desert', pygmy_hippo: 'africa', caracal: 'africa', serval: 'africa',
  ocelot: 'south', arctic_fox: 'north', maned_wolf: 'south', spectacled_bear: 'south', wallaby: 'outback', wombat: 'outback',
  platypus: 'outback', pelican: 'africa', leafy_seadragon: 'sea',
  beaver: 'west', river_otter: 'south', red_ruffed: 'madagascar', patas: 'africa', shoebill: 'africa', scarlet_ibis: 'south',
  hyacinth: 'south', cockatoo: 'outback', lorikeet: 'outback', toucan: 'south',
  hornbill: 'asia', kookaburra: 'outback', kingfisher: 'north', bald_eagle: 'west',
  peregrine: 'west', barn_owl: 'north', snowy_owl: 'north', eagle_owl: 'asia',
  secretary_bird: 'africa', puffin: 'north', macaw: 'south', alligator: 'west', gharial: 'asia', marine_iguana: 'south',
  red_fox: 'north', fennec: 'africa', painted_dog: 'africa', raccoon: 'west', tapir: 'asia', alpaca: 'south', crowned_crane: 'africa', cassowary: 'outback', aardvark: 'africa',
  zebra: 'africa', giraffe: 'africa', lion: 'africa', elephant: 'africa', white_rhino: 'africa', hippo: 'africa', cheetah: 'africa', ostrich: 'africa', warthog: 'africa', gorilla: 'africa', okapi: 'africa', crocodile: 'africa', penguin: 'africa', giant_tortoise: 'africa',
  lemur: 'madagascar', dodo: 'madagascar', orangutan: 'asia', tiger: 'asia', snow_leopard: 'asia', komodo_dragon: 'asia', peafowl: 'asia', red_panda: 'asia', giant_panda: 'east',
  siamang: 'asia', spider_monkey: 'south', golden_lion_tamarin: 'south', two_toed_sloth: 'south',
  camel: 'desert', gray_wolf: 'north', brown_bear: 'north', polar_bear: 'north', bison: 'west', moose: 'north', pronghorn: 'west', jaguar: 'south', giant_anteater: 'south', capybara: 'south', flamingo: 'south', megatherium: 'south',
  kangaroo: 'outback', thylacine: 'outback', gazelle: 'africa', wildebeest: 'africa', gemsbok: 'africa', hyena: 'africa', meerkat: 'africa', mandrill: 'africa', chimpanzee: 'africa', leopard: 'africa', black_panther: 'asia', black_bear: 'west', ibex: 'north', emperor_penguin: 'north', woolly_rhino: 'north', mammoth: 'north', smilodon: 'west',
};
const placeOf = (sp: SpeciesDef) => PLACE[sp.id] ?? (sp.group === 'marine' ? 'sea' : 'stone');
const split = new Map<string, string[]>();
const words = (t: string) => { let l = split.get(t); if (!l) { l = t.split(' '); split.set(t, l); } return l; };

/** Suggestions are local to the naming sheet and never advance the simulation. */
export function suggestions(sp: SpeciesDef, sex: 'm' | 'f', id: number) {
  const local = words(RANGE[placeOf(sp)][sex]), house = words(HOUSE[sex]);
  const rotate = (list: string[]) => list.slice(id % list.length).concat(list.slice(0, id % list.length));
  return [...new Set([...rotate(local), ...rotate(house)])];
}

/** A name nobody in the zoo is using, numbered when the lists run dry. */
export function nameFor(s: Sim, sp: SpeciesDef, sex: 'm' | 'f'): string {
  const taken = new Set(s.state.animals.map(a => a.name)), local = words(RANGE[placeOf(sp)][sex]), house = words(HOUSE[sex]);
  for (let i = 0; i < 12; i++) { const n = pick(s.state, chance(s.state, 0.6) ? local : house); if (!taken.has(n)) return n; }
  const free = [...local, ...house].find(n => !taken.has(n));
  if (free) return free;
  const base = pick(s.state, house), numeral = ['II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'].find(r => !taken.has(`${base} ${r}`));
  return numeral ? `${base} ${numeral}` : `${base} ${s.state.animals.length}`;
}

const YOUNG: Partial<Record<SpeciesId, string>> = {
  sable:'kit',great_grey_owl:'owlet',canada_lynx:'kitten',brush_tailed_porcupine:'porcupette',binturong:'cub',bairds_tapir:'calf',
  scottish_wildcat:'kitten',fallow_deer:'fawn',european_badger:'cub',addax:'calf',sand_cat:'kitten',roadrunner:'chick',cape_porcupine:'porcupette',
  gaur:'calf',nilgai:'calf',chital:'fawn',blackbuck:'fawn',sloth_bear:'cub',fishing_cat:'kitten',painted_stork:'chick',lion_tailed_macaque:'infant',
  bighorn:'lamb',elk:'calf',whitetail:'fawn',coyote:'pup',sandhill_crane:'colt',wild_turkey:'poult',american_badger:'cub',trumpeter_swan:'cygnet',
  eland:'calf',waterbuck:'calf',wild_ass:'foal',guineafowl:'keet',honey_badger:'cub',sulcata:'hatchling',aardwolf:'cub',amur_tiger:'cub',
  gerenuk: 'fawn', pallas_cat: 'kitten', crested_porcupine: 'porcupette', japanese_macaque: 'infant',
  archelon: 'hatchling', plesiosaurus: 'pup', tylosaurus: 'pup', shonisaurus: 'pup',
  basilosaurus: 'calf', livyatan: 'calf', helicoprion: 'pup', xiphactinus: 'fry',
  leedsichthys: 'fry', asteroceras: 'hatchling', anomalocaris: 'juvenile', eurypterus: 'juvenile',
  red_river_hog: 'piglet', dromedary: 'calf', sable_antelope: 'calf', mountain_goat: 'kid',
  dhole: 'pup', bat_eared_fox: 'kit', wolverine: 'kit', coati: 'kit',
  skunk: 'kit', armadillo: 'pup', pangolin: 'pup', snowshoe_hare: 'leveret',
  king_cobra: 'hatchling', anaconda: 'newborn', reticulated_python: 'hatchling', rattlesnake: 'newborn',
  gila_monster: 'hatchling', frilled_lizard: 'hatchling', panther_chameleon: 'hatchling', green_iguana: 'hatchling',
  leopard_gecko: 'hatchling', blue_tongue: 'newborn', radiated_tortoise: 'hatchling', snapping_turtle: 'hatchling',
  blue_whale: 'calf', commerson: 'calf', sand_tiger: 'pup', wobbegong: 'pup',
  ...Object.fromEntries(AQUARIUM_FISH.map(id=>[id,'fry'])),
  ...Object.fromEntries(DUCKS.map(id=>[id,'duckling'])),...Object.fromEntries(GEESE.map(id=>[id,'gosling'])),
  ...Object.fromEntries(LAKE_SWANS.map(id=>[id,'cygnet'])),
  spinner_dolphin:'calf',risso:'calf',fur_seal:'pup',hawksbill:'hatchling',epaulette:'pup',motoro:'pup',
  blue_ring:'hatchling',sea_nettle:'ephyra',
  chilean_flamingo:'chick',southern_viscacha:'pup',huemul:'fawn',kodkod:'kitten',darwins_fox:'kit',south_american_sea_lion:'pup',
  forest_elephant:'calf',wild_water_buffalo:'calf',giant_forest_hog:'piglet',basking_shark:'pup',wels_catfish:'fry',giant_oarfish:'fry',
  dreadnoughtus:'hatchling',carcharodontosaurus:'hatchling',ouranosaurus:'hatchling',
  regaliceratops:'hatchling',gigantoraptor:'hatchling',sauropelta:'hatchling',
  dragon:'hatchling',griffin:'chick',unicorn:'foal',phoenix:'chick',nine_tailed_fox:'kit',hydra:'hatchling',kraken:'hatchling',hippocampus:'foal',
  red_crowned_crane:'colt',sika_deer:'fawn',golden_pheasant:'chick',tanuki:'pup',
  golden_takin:'kid',golden_snub_nosed_monkey:'infant',koi:'fry',giant_salamander:'larva',
  bobcat:'kitten', jackrabbit:'leveret', ringtail:'kit', gambels_quail:'chick',
  quokka:'joey', numbat:'joey', tree_kangaroo:'joey', proboscis_monkey:'infant', crowned_pigeon:'squab', bali_myna:'chick',
  irrawaddy:'calf', bowmouth:'pup', cowfish:'fry', porcupinefish:'fry', spiny_lobster:'larva', spotted_jelly:'ephyra',
  bowhead_whale:'calf', elasmotherium:'calf', irish_elk:'calf',
  right_whale:'calf', fin_whale:'calf', gray_whale:'calf', pilot_whale:'calf', mako:'pup', great_hammerhead:'pup',
  sumatran_tiger:'cub', harpy_eagle:'eaglet', fossa:'pup',
  humboldt_penguin:'chick', lowland_tapir:'calf', tufted_capuchin:'infant', black_howler:'infant', atlantic_horseshoe_crab:'larva', quetzalcoatlus:'hatchling',
  guanaco:'cria', patagonian_mara:'pup', lesser_rhea:'chick', southern_pudu:'fawn', culpeo:'pup',
  blue_footed_booby:'chick', elephant_seal:'pup', hamadryas_baboon:'infant',
  axolotl:'larva', anglerfish:'fry', frogfish:'fry',
  javan_rhino:'calf', sumatran_rhino:'calf', amur_leopard:'cub', crab_raccoon:'kit', ground_pangolin:'pup', echidna:'puggle', mole_rat:'pup',
  american_kestrel:'chick', kestrel:'chick', california_condor:'chick', andean_condor:'chick', brown_pelican:'chick', australian_pelican:'chick', kiwi:'chick',
  tuatara:'hatchling', thorny_devil:'hatchling', jacksons_chameleon:'newborn', emerald_boa:'newborn', gaboon_viper:'newborn', box_turtle:'hatchling', mata_mata:'hatchling', spectacled_caiman:'hatchling', saltwater_crocodile:'hatchling',
  jackalope:'leveret', sasquatch:'young', yeti:'cub', nessie:'calf',
  moray: 'larva', seahorse: 'fry', cuttlefish: 'hatchling', spider_crab: 'larva',
  mahi: 'fry', wrasse: 'fry', moorish_idol: 'fry', triggerfish: 'fry',
  asian_elephant: 'calf', indian_rhino: 'calf', red_deer: 'calf', kudu: 'calf', scimitar_oryx: 'calf', bongo: 'calf', cougar: 'cub',
  clouded_leopard: 'cub', lynx: 'kitten', sun_bear: 'cub', prairie_dog: 'pup', tasmanian_devil: 'joey', emu: 'chick', koala: 'joey',
  buffalo: 'calf', tiger_shark: 'pup', zebra_shark: 'pup', pacific_dolphin: 'calf', leatherback: 'hatchling', bluefin: 'fry', harbor_seal: 'pup',
  bluespot: 'pup', allosaurus: 'hatchling', iguanodon: 'hatchling', protoceratops: 'hatchling', dimetrodon: 'hatchling', therizinosaurus: 'hatchling', ichthyosaurus: 'pup',
  black_rhino: 'calf', grevy: 'foal', wild_horse: 'foal', caribou: 'calf', musk_ox: 'calf', yak: 'calf',
  markhor: 'kid', impala: 'lamb', saiga: 'calf', pygmy_hippo: 'calf', caracal: 'kitten', serval: 'kitten',
  ocelot: 'kitten', arctic_fox: 'kit', maned_wolf: 'pup', spectacled_bear: 'cub', wallaby: 'joey', wombat: 'joey',
  platypus: 'puggle', pelican: 'chick', leafy_seadragon: 'fry',
  beaver: 'kit', river_otter: 'pup', red_ruffed: 'infant', patas: 'infant', shoebill: 'chick', scarlet_ibis: 'chick',
  hyacinth: 'chick', cockatoo: 'chick', lorikeet: 'chick', toucan: 'chick',
  hornbill: 'chick', kookaburra: 'chick', kingfisher: 'chick', bald_eagle: 'chick',
  peregrine: 'chick', barn_owl: 'owlet', snowy_owl: 'owlet', eagle_owl: 'owlet',
  secretary_bird: 'chick', puffin: 'chick', macaw: 'chick', alligator: 'hatchling', gharial: 'hatchling', marine_iguana: 'hatchling',
  dugong: 'calf', leopard_seal: 'pup', vaquita: 'calf', sperm_whale: 'calf', thresher: 'pup', lemon_shark: 'pup',
  giant_squid: 'paralarva', lionfish: 'fry', moon_jelly: 'ephyra', nautilus: 'hatchling', clownfish: 'fry', blue_tang: 'fry',
  giganotosaurus: 'hatchling', baryonyx: 'hatchling', utahraptor: 'hatchling', corythosaurus: 'hatchling', edmontonia: 'hatchling', centrosaurus: 'hatchling',
  plateosaurus: 'hatchling', argentinosaurus: 'hatchling', liopleurodon: 'pup', dunkleosteus: 'fry',
  red_fox: 'kit', fennec: 'kit', painted_dog: 'pup', raccoon: 'kit', tapir: 'calf', alpaca: 'cria', crowned_crane: 'chick', cassowary: 'chick', aardvark: 'cub',
  whale_shark: 'pup', narwhal: 'calf', manatee: 'calf', sawfish: 'pup', marlin: 'fry', eagle_ray: 'pup', humpback: 'calf', ribbon_seal: 'pup', mosasaurus: 'pup', megalodon: 'pup',
  siamang: 'infant', spider_monkey: 'infant', golden_lion_tamarin: 'infant', two_toed_sloth: 'infant',
  zebra: 'foal', giraffe: 'calf', lion: 'cub', elephant: 'calf', white_rhino: 'calf', hippo: 'calf', cheetah: 'cub', ostrich: 'chick', warthog: 'piglet', gorilla: 'infant', lemur: 'infant', okapi: 'calf', orangutan: 'infant', tiger: 'cub', red_panda: 'cub', giant_panda: 'cub', snow_leopard: 'cub',
  camel: 'calf', gray_wolf: 'pup', brown_bear: 'cub', bison: 'calf', moose: 'calf', pronghorn: 'fawn', jaguar: 'cub', giant_anteater: 'pup', capybara: 'pup', flamingo: 'chick', kangaroo: 'joey', polar_bear: 'cub', penguin: 'chick', peafowl: 'chick',
  dolphin: 'calf', beluga: 'calf', sea_lion: 'pup', sea_otter: 'pup', reef_shark: 'pup', hammerhead: 'pup', manta_ray: 'pup', mammoth: 'calf', smilodon: 'cub', megatherium: 'calf', thylacine: 'joey', dodo: 'chick', elasmosaurus: 'calf',
  gazelle: 'fawn', wildebeest: 'calf', gemsbok: 'calf', hyena: 'cub', meerkat: 'pup', black_bear: 'cub', mandrill: 'infant', chimpanzee: 'infant', leopard: 'cub', black_panther: 'cub', ibex: 'kid', emperor_penguin: 'chick', walrus: 'calf', orca: 'calf', great_white: 'pup', woolly_rhino: 'calf',
};
export const youngWord = (id: SpeciesId) => YOUNG[id] ?? 'hatchling';
const EGGS = new Set<SpeciesId>([...THUNDER_ANIMALS,'dragon','griffin','phoenix','hydra','kraken','wels_catfish','giant_oarfish','golden_pheasant','red_crowned_crane','koi','giant_salamander','gambels_quail','chilean_flamingo','crowned_pigeon','bali_myna','harpy_eagle','cowfish','porcupinefish','spiny_lobster','humboldt_penguin','quetzalcoatlus','atlantic_horseshoe_crab','lesser_rhea','blue_footed_booby',...WATERFOWL_IDS,...AQUARIUM_FISH,'epaulette','hawksbill','blue_ring','tuatara','thorny_devil','box_turtle','mata_mata','spectacled_caiman','saltwater_crocodile','american_kestrel','kestrel','california_condor','andean_condor','brown_pelican','australian_pelican','kiwi','echidna','axolotl','anglerfish','frogfish','great_grey_owl','roadrunner','painted_stork','guineafowl','sulcata','sandhill_crane','wild_turkey','trumpeter_swan','platypus', 'pelican', 'leafy_seadragon', ...COAST_DINOSAURS, 'archelon', 'asteroceras', 'anomalocaris', 'eurypterus', 'leedsichthys', 'xiphactinus', 'king_cobra', 'reticulated_python', 'gila_monster', 'frilled_lizard', 'panther_chameleon', 'green_iguana', 'leopard_gecko', 'radiated_tortoise', 'snapping_turtle', 'moray', 'cuttlefish', 'spider_crab', 'mahi', 'wrasse', 'moorish_idol', 'triggerfish', 'hyacinth', 'cockatoo', 'lorikeet', 'toucan', 'hornbill', 'kookaburra', 'kingfisher', 'bald_eagle', 'peregrine', 'barn_owl', 'snowy_owl', 'eagle_owl', 'shoebill', 'scarlet_ibis', 'secretary_bird', 'puffin', 'macaw', 'alligator', 'gharial', 'marine_iguana', 'giant_squid', 'lionfish', 'nautilus', 'clownfish', 'blue_tang', 'giganotosaurus', 'baryonyx', 'utahraptor', 'corythosaurus', 'edmontonia', 'centrosaurus', 'plateosaurus', 'argentinosaurus', 'emu', 'leatherback', 'bluefin', 'zebra_shark', 'allosaurus', 'iguanodon', 'protoceratops', 'dimetrodon', 'therizinosaurus', 'crowned_crane', 'cassowary', 'marlin', 'carnotaurus', 'styracosaurus', 'pachycephalosaurus', 'kentrosaurus', 'dilophosaurus', 'amargasaurus', 'ostrich', 'flamingo', 'penguin', 'peafowl', 'crocodile', 'komodo_dragon', 'giant_tortoise', 'sea_turtle', 'octopus', 'sunfish', 'triceratops', 'tyrannosaurus', 'stegosaurus', 'diplodocus', 'velociraptor', 'ankylosaurus', 'parasaurolophus', 'dodo', 'emperor_penguin', 'spinosaurus', 'brachiosaurus']);
export const hatches = (id: SpeciesId) => EGGS.has(id);

const HOOF = ['colic', 'a foot abscess', 'lungworm', 'foot rot'], CAT = ['a head cold', 'a tooth abscess', 'ringworm'], BEAR = ['a tooth abscess', 'a chest cold', 'mange'], DOG = ['mange', 'kennel cough', 'a tooth abscess'], APE = ['a chest cold', 'an ear infection', 'an upset stomach'];
const BIRD = ['bumblefoot', 'a crop infection', 'a respiratory infection'], REPTILE = ['mouth rot', 'a chest infection', 'a gut parasite'], WHALE = ['pneumonia', 'a skin infection', 'an eye infection'], FISH = ['white spot', 'fin rot', 'a parasite'], SOFT = ['a skin infection', 'a bitten arm', 'a parasite'], GIANT = ['a bone infection', 'an upset stomach', 'a fever the textbooks do not cover'];
const SMALL = ['a chest cold', 'mites', 'an upset stomach'];
const AILMENT: Partial<Record<SpeciesId, string[]>> = {
  sable:SMALL,great_grey_owl:BIRD,canada_lynx:CAT,brush_tailed_porcupine:SMALL,binturong:SMALL,bairds_tapir:HOOF,
  scottish_wildcat:CAT,fallow_deer:HOOF,european_badger:SMALL,addax:HOOF,sand_cat:CAT,roadrunner:BIRD,cape_porcupine:SMALL,
  gaur:HOOF,nilgai:HOOF,chital:HOOF,blackbuck:HOOF,sloth_bear:SMALL,fishing_cat:CAT,painted_stork:BIRD,lion_tailed_macaque:APE,
  bighorn:HOOF,elk:HOOF,whitetail:HOOF,coyote:DOG,sandhill_crane:BIRD,wild_turkey:BIRD,american_badger:SMALL,trumpeter_swan:BIRD,
  eland:HOOF,waterbuck:HOOF,wild_ass:HOOF,guineafowl:BIRD,honey_badger:SMALL,sulcata:REPTILE,aardwolf:SMALL,amur_tiger:CAT,
  gerenuk: HOOF, pallas_cat: CAT, crested_porcupine: SMALL, japanese_macaque: APE,
  archelon: REPTILE, plesiosaurus: REPTILE, tylosaurus: REPTILE, shonisaurus: REPTILE,
  basilosaurus: WHALE, livyatan: WHALE, helicoprion: FISH, xiphactinus: FISH,
  leedsichthys: FISH, asteroceras: SOFT, anomalocaris: ['a torn flap', 'a parasite'], eurypterus: ['a cracked shell', 'a parasite'],
  red_river_hog: HOOF, dromedary: HOOF, sable_antelope: HOOF, mountain_goat: HOOF,
  dhole: DOG, bat_eared_fox: DOG, wolverine: SMALL, coati: SMALL,
  skunk: SMALL, armadillo: SMALL, pangolin: SMALL, snowshoe_hare: SMALL,
  king_cobra: REPTILE, anaconda: REPTILE, reticulated_python: REPTILE, rattlesnake: REPTILE,
  gila_monster: REPTILE, frilled_lizard: REPTILE, panther_chameleon: REPTILE, green_iguana: REPTILE,
  leopard_gecko: REPTILE, blue_tongue: REPTILE, radiated_tortoise: REPTILE, snapping_turtle: REPTILE,
  blue_whale: WHALE, commerson: WHALE, sand_tiger: FISH, wobbegong: FISH,
  ...Object.fromEntries(WATERFOWL_IDS.map(id=>[id,BIRD])),
  ...Object.fromEntries(AQUARIUM_FISH.map(id=>[id,FISH])),
  spinner_dolphin:WHALE,risso:WHALE,fur_seal:WHALE,hawksbill:REPTILE,epaulette:FISH,motoro:FISH,
  blue_ring:SOFT,sea_nettle:SOFT,
  chilean_flamingo:BIRD,southern_viscacha:SMALL,huemul:HOOF,kodkod:CAT,darwins_fox:DOG,south_american_sea_lion:WHALE,
  forest_elephant:HOOF,wild_water_buffalo:HOOF,giant_forest_hog:HOOF,basking_shark:FISH,wels_catfish:FISH,giant_oarfish:FISH,
  dragon:REPTILE,griffin:BIRD,unicorn:HOOF,phoenix:BIRD,nine_tailed_fox:DOG,hydra:REPTILE,kraken:SOFT,hippocampus:FISH,
  red_crowned_crane:BIRD,sika_deer:HOOF,golden_pheasant:BIRD,tanuki:DOG,golden_takin:HOOF,
  golden_snub_nosed_monkey:APE,koi:FISH,giant_salamander:['a skin infection','an upset stomach'],
  bobcat:CAT, jackrabbit:SMALL, ringtail:SMALL, gambels_quail:BIRD,
  quokka:SMALL, numbat:SMALL, tree_kangaroo:SMALL, proboscis_monkey:APE, crowned_pigeon:BIRD, bali_myna:BIRD,
  irrawaddy:WHALE, bowmouth:FISH, cowfish:FISH, porcupinefish:FISH, spiny_lobster:['a shell injury','a parasite'], spotted_jelly:SOFT,
  bowhead_whale:WHALE, elasmotherium:HOOF, irish_elk:HOOF,
  right_whale:WHALE, fin_whale:WHALE, gray_whale:WHALE, pilot_whale:WHALE, mako:FISH, great_hammerhead:FISH,
  sumatran_tiger:CAT, harpy_eagle:BIRD, fossa:SMALL,
  humboldt_penguin:BIRD, lowland_tapir:HOOF, tufted_capuchin:APE, black_howler:APE, atlantic_horseshoe_crab:['a shell injury','a parasite'], quetzalcoatlus:REPTILE,
  guanaco:HOOF, patagonian_mara:SMALL, lesser_rhea:BIRD, southern_pudu:HOOF, culpeo:DOG,
  blue_footed_booby:BIRD, elephant_seal:WHALE, hamadryas_baboon:APE,
  axolotl:['a skin infection','a gill infection','an upset stomach'], anglerfish:FISH, frogfish:FISH,
  javan_rhino:HOOF, sumatran_rhino:HOOF, amur_leopard:CAT, crab_raccoon:SMALL, ground_pangolin:SMALL, echidna:SMALL, mole_rat:SMALL,
  american_kestrel:BIRD, kestrel:BIRD, california_condor:BIRD, andean_condor:BIRD, brown_pelican:BIRD, australian_pelican:BIRD, kiwi:BIRD,
  tuatara:REPTILE, thorny_devil:REPTILE, jacksons_chameleon:REPTILE, emerald_boa:REPTILE, gaboon_viper:REPTILE, box_turtle:REPTILE, mata_mata:REPTILE, spectacled_caiman:REPTILE, saltwater_crocodile:REPTILE,
  jackalope:SMALL, sasquatch:APE, yeti:APE, nessie:WHALE,
  moray: FISH, seahorse: FISH, cuttlefish: SOFT, spider_crab: SOFT,
  mahi: FISH, wrasse: FISH, moorish_idol: FISH, triggerfish: FISH,
  cougar: CAT, lynx: CAT, clouded_leopard: CAT, sun_bear: BEAR, emu: BIRD, koala: SMALL, prairie_dog: SMALL, tasmanian_devil: SMALL,
  pacific_dolphin: WHALE, harbor_seal: WHALE, tiger_shark: FISH, zebra_shark: FISH, bluefin: FISH, bluespot: FISH, ichthyosaurus: REPTILE, leatherback: REPTILE, dimetrodon: REPTILE,
  caracal: CAT, serval: CAT, ocelot: CAT,
  arctic_fox: DOG, maned_wolf: DOG,
  spectacled_bear: BEAR,
  platypus: SMALL, pelican: BIRD, leafy_seadragon: FISH,
  wallaby: SMALL, wombat: SMALL, beaver: SMALL, river_otter: SMALL, red_ruffed: SMALL, patas: SMALL,
  hyacinth: BIRD, cockatoo: BIRD, lorikeet: BIRD, toucan: BIRD, hornbill: BIRD, kookaburra: BIRD,
  kingfisher: BIRD, bald_eagle: BIRD, peregrine: BIRD, barn_owl: BIRD, snowy_owl: BIRD, eagle_owl: BIRD,
  shoebill: BIRD, scarlet_ibis: BIRD, secretary_bird: BIRD, puffin: BIRD, macaw: BIRD,
  alligator: REPTILE, gharial: REPTILE, marine_iguana: REPTILE, liopleurodon: REPTILE,
  dugong: WHALE, leopard_seal: WHALE, vaquita: WHALE, sperm_whale: WHALE,
  thresher: FISH, lemon_shark: FISH, giant_squid: FISH, lionfish: FISH, moon_jelly: FISH, nautilus: FISH, clownfish: FISH, blue_tang: FISH, dunkleosteus: FISH,
  lion: CAT, cheetah: CAT, tiger: CAT, snow_leopard: CAT, jaguar: CAT, smilodon: CAT, gray_wolf: DOG, thylacine: DOG, brown_bear: BEAR, polar_bear: BEAR, sea_lion: WHALE, sea_otter: WHALE, dolphin: WHALE, beluga: WHALE,
  gorilla: APE, orangutan: APE, lemur: APE, ostrich: BIRD, flamingo: BIRD, penguin: BIRD, peafowl: BIRD, dodo: BIRD, crocodile: REPTILE, komodo_dragon: REPTILE, giant_tortoise: REPTILE, sea_turtle: REPTILE,
  reef_shark: FISH, hammerhead: FISH, manta_ray: FISH, octopus: SOFT, elasmosaurus: REPTILE, sunfish: FISH, red_panda: SMALL, giant_panda: SMALL, giant_anteater: SMALL, capybara: SMALL, kangaroo: SMALL, warthog: SMALL,
  siamang: APE, spider_monkey: APE, golden_lion_tamarin: APE, two_toed_sloth: SMALL,
  leopard: CAT, black_panther: CAT, hyena: DOG, black_bear: BEAR, mandrill: APE, chimpanzee: APE, emperor_penguin: BIRD, walrus: WHALE, orca: WHALE, great_white: FISH, meerkat: SMALL,
};
export const ailment = (s: Sim, sp: SpeciesDef): string => pick(s.state, AILMENT[sp.id] ?? (sp.group === 'prehistoric' && sp.biome === 'mesozoic' ? GIANT : HOOF));

/** Species names inside a sentence: lower case, but places and genera keep their capitals. The interface uses this too. */
const PROPER = new Set(['Patagonian','Amur', 'Pallas\'s', 'Japanese', 'Grevy\'s', 'Przewalski\'s', 'Arctic', 'American', 'North', 'Giganotosaurus', 'Baryonyx', 'Utahraptor', 'Corythosaurus', 'Edmontonia', 'Centrosaurus', 'Plateosaurus', 'Argentinosaurus', 'Liopleurodon', 'Dunkleosteus', 'Asian', 'Eurasian', 'Atlantic', 'Tasmanian', 'Allosaurus', 'Iguanodon', 'Protoceratops', 'Dimetrodon', 'Therizinosaurus', 'Ichthyosaurus', 'Nile', 'Komodo', 'Aldabra', 'African', 'American', 'Indian', 'Bactrian', 'Bornean', 'California', 'Pacific', 'Triceratops', 'Tyrannosaurus', 'Stegosaurus', 'Diplodocus', 'Velociraptor', 'Ankylosaurus', 'Parasaurolophus', 'Elasmosaurus', 'Spinosaurus', 'Spinosaurs', 'Brachiosaurus', 'Brachiosaurs', "Thomson's", 'Alpine']);
export const inline = (t: string) => t.split(' ').map(w => (PROPER.has(w) ? w : w.toLowerCase())).join(' ');
export const oneOf = (sp: SpeciesDef) => inline(sp.name);
export const manyOf = (sp: SpeciesDef) => inline(sp.plural);
/** What people call them. Nobody at the fence says "African savanna elephant". Whoever is not here goes by the catalog name. */
const SPOKEN: Partial<Record<SpeciesId, [string, string]>> = {
  hamadryas_baboon: ['baboon', 'baboons'], elephant_seal: ['elephant seal', 'elephant seals'], pelican: ['pelican', 'pelicans'], painted_dog: ['African wild dog', 'African wild dogs'], tapir: ['tapir', 'tapirs'], crowned_crane: ['crowned crane', 'crowned cranes'],
  cassowary: ['cassowary', 'cassowaries'], manatee: ['manatee', 'manatees'], sawfish: ['sawfish', 'sawfish'], eagle_ray: ['eagle ray', 'eagle rays'],
  zebra: ['zebra', 'zebras'], elephant: ['elephant', 'elephants'], white_rhino: ['rhino', 'rhinos'], hippo: ['hippo', 'hippos'], warthog: ['warthog', 'warthogs'], gorilla: ['gorilla', 'gorillas'], lemur: ['lemur', 'lemurs'],
  orangutan: ['orangutan', 'orangutans'], giant_panda: ['panda', 'pandas'], camel: ['camel', 'camels'], gray_wolf: ['wolf', 'wolves'], bison: ['bison', 'bison'], giant_anteater: ['anteater', 'anteaters'], chilean_flamingo:['flamingo','flamingos'], southern_viscacha:['viscacha','viscachas'], darwins_fox:['fox','foxes'], south_american_sea_lion:['sea lion','sea lions'], flamingo: ['flamingo', 'flamingos'], kangaroo: ['kangaroo', 'kangaroos'],
  crocodile: ['crocodile', 'crocodiles'], giant_tortoise: ['tortoise', 'tortoises'], penguin: ['penguin', 'penguins'], peafowl: ['peacock', 'peacocks'], dolphin: ['dolphin', 'dolphins'], beluga: ['beluga', 'belugas'], sea_lion: ['sea lion', 'sea lions'], sea_turtle: ['sea turtle', 'sea turtles'],
  reef_shark: ['reef shark', 'reef sharks'], hammerhead: ['hammerhead', 'hammerheads'], manta_ray: ['manta ray', 'manta rays'], octopus: ['octopus', 'octopuses'], sunfish: ['sunfish', 'sunfish'],
  mammoth: ['mammoth', 'mammoths'], smilodon: ['saber-tooth', 'saber-tooths'], megatherium: ['ground sloth', 'ground sloths'],
  golden_lion_tamarin: ['tamarin', 'tamarins'], two_toed_sloth: ['sloth', 'sloths'],
  gazelle: ['gazelle', 'gazelles'], hyena: ['hyena', 'hyenas'], black_bear: ['black bear', 'black bears'], ibex: ['ibex', 'ibex'], great_white: ['great white shark', 'great white sharks'], woolly_rhino: ['woolly rhino', 'woolly rhinos'],
};
/** The everyday word for one of them, and for more. */
export const spoken = (id: SpeciesId): [string, string] => { const own = SPOKEN[id]; if (own) return own; const sp = SPECIES[id]; return (SPOKEN[id] = [oneOf(sp), manyOf(sp)]); };
/** "a zebra", "an African savanna elephant", "a unicorn". */
export const withA = (t: string) => (/^(eu|uni|one)/i.test(t) || !/^[aeiou]/i.test(t) ? 'a ' : 'an ') + t;
