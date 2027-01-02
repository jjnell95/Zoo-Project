import { WATERFOWL_IDS, AQUARIA_ANIMALS, LAGOON_ANIMALS, AQUARIUM_FISH, REEF_FISH } from '../content/ids.ts';
import { UNDERSTORY_ANIMALS } from '../content/ids.ts';
import { MYTH_ANIMALS, LIVING_GIANTS, BLOSSOM_ANIMALS, AURORA_ANIMALS, CANYON_ANIMALS, ANDEAN_ANIMALS, ISLAND_ANIMALS, ISLAND_LAND, ISLAND_SEA, OCEAN_WHALES, WILD_HUNTERS, RESERVE_ANIMALS, PATAGONIA_ANIMALS, OUTCROP_ANIMALS } from '../content/ids.ts';
import { SKY_BIRDS_ANIMALS } from '../content/ids.ts';
import { HERPS_ANIMALS } from '../content/ids.ts';
import { LEGENDS_ANIMALS } from '../content/ids.ts';
import { LANDSCAPE_ANIMALS, GRASSLAND_IDS, NORTHERN_IDS, SOUTH_ASIA_IDS, SHORES_IDS, SHORES_REPTILES, type SpeciesId } from '../content/ids.ts';
import { featuredRegion } from '../content/regions.ts';
import { CANOPY_BIRDS } from './canopy.ts';
import type { Animal, SpeciesDef } from './types.ts';

/** Shared display duration, in simulation ticks. */
export const DUET_TICKS=102;
export const SCENT_TICKS=83;
export const WATCH_TICKS=76;
/** A display in the water keeps its position, easing toward a safe
 * depth. Swimmers can still break off to eat, rest or flee. */
export function watchUnderwater(a:Animal,tick:number,depth:number){
  a.tx=a.x;a.ty=a.y;
  a.tz=depth*(a.species==='wels_catfish'?.146:a.species==='giant_oarfish'?.59:.48);
  a.act='enrich';a.plan='observe';a.actUntil=tick+WATCH_TICKS;
}

export const FIELD_ACTIONS:Partial<Record<SpeciesId,[string,string]>>={
  forest_elephant:['Raise the trunk','Fanning its ears and lifting its trunk'],
  wild_water_buffalo:['Toss the horns','Swinging its horns'],
  giant_forest_hog:['Root in the soil','Rooting through the leaf litter'],
  wels_catfish:['Feel for prey','Sweeping the bottom with its whiskers'],
  giant_oarfish:['Rise upright','Hanging head up in the water'],
  dreadnoughtus:['Reach for leaves','Stretching to the treetops'],
  carcharodontosaurus:['Open the jaws','Showing its blade-like teeth'],
  ouranosaurus:['Show the sail','Turning to show its sail'],
  regaliceratops:['Present the crown','Tilting its crown toward the sun'],
  gigantoraptor:['Fan the feathers','Fanning its wing feathers'],
  sauropelta:['Guard the flank','Bracing behind its shoulder spikes'],
  dragon:['Breathe fire','Breathing fire'],
  griffin:['Spread the wings','Spreading its wings'],
  unicorn:['Light the horn','Bowing beneath a shining horn'],
  phoenix:['Fan the flames','Unfurling its fiery train'],
  nine_tailed_fox:['Count the tails','Fanning nine tails'],
  hydra:['Wake all three heads','Raising all three heads'],
  kraken:['Unfurl the arms','Unfurling its arms'],
  hippocampus:['Prance underwater','Prancing in the current'],
  huemul:['Watch the hillside','Watching the hillside'],
  chilean_flamingo:['Show wing feathers','Showing its wing feathers'],
  southern_viscacha:['Listen on the rocks','Listening for danger'],
  kodkod:['Look into the canopy','Watching the canopy'],
  darwins_fox:['Sniff for food','Sniffing for food'],
  elasmotherium:['Sweep the grass','Sweeping its horn through the grass'],
  irish_elk:['Survey the meadow','Raising its head to survey the meadow'],
  sika_deer:['Lift the tail','Flashing its white rump'],
  golden_pheasant:['Show the feathers','Displaying its feathers'],
  tanuki:['Check the breeze','Sniffing the breeze'],
  golden_takin:['Toss the horns','Tossing its head'],
  bobcat:['Track a sound','Turning toward a sound'],
  jackrabbit:['Listen for footsteps','Swiveling its ears'],
  ringtail:['Raise the tail','Balancing with its tail'],
  gambels_quail:['Keep watch','Standing guard over the covey'],
  quokka:['Sniff the air','Sniffing the air'],
  numbat:['Taste for termites','Probing the soil for termites'],
  crowned_pigeon:['Bow and coo','Bowing beneath its crest'],
  bali_myna:['Raise the crest','Raising its crest'],
  harpy_eagle:['Scan the clearing','Surveying the clearing'],
  fossa:['Test a scent','Testing a scent'],
  sumatran_tiger:['Stalk through cover','Crouching in ambush'],
  guanaco:['Scan the horizon','Watching over the herd'],
  patagonian_mara:['Listen for danger','Pricking up its ears'],
  lesser_rhea:['Fan spotted wings','Fanning its wings'],
  southern_pudu:['Test the air','Testing the air'],
  culpeo:['Track a scent','Following a scent'],
  jackalope:['Sing to the hills','Singing to the hills'],
  sasquatch:['Drum on chest','Drumming on chest'],
  yeti:['Call across the pass','Calling across the pass'],
  panther_chameleon:['Catch an insect','Lining up an insect'],
  jacksons_chameleon:['Catch an insect','Lining up an insect'],
  thorny_devil:['Pick up ants','Picking up ants'],
  tuatara:['Hunt a beetle','Hunting a beetle'],
  box_turtle:['Close the shell','Tucked into its shell'],
  gaboon_viper:['Coil in ambush','Waiting in ambush'],
  emerald_boa:['Coil and rest','Resting in a coil'],
};
export const BEARS=new Set<SpeciesId>(['brown_bear','black_bear','polar_bear','sloth_bear','spectacled_bear','sun_bear','giant_panda']);
/** Whole families, as the awards count them. test/awards.test.ts checks them against the Latin names. */
export const GREAT_APES=new Set<SpeciesId>(['gorilla','orangutan','chimpanzee']);
export const PENGUINS=new Set<SpeciesId>(['penguin','emperor_penguin','humboldt_penguin']);

export const SNAKES = new Set<SpeciesId>(['emerald_boa','gaboon_viper','king_cobra', 'anaconda', 'reticulated_python', 'rattlesnake']);
/** A fork-supported crossbar has room for one small climber. */
export const BRANCH_CLIMBERS = new Set<SpeciesId>(['emerald_boa','jacksons_chameleon','panther_chameleon','green_iguana']);
export const BRANCH_TICKS = 214;
/** Small reptiles that can climb onto the flat top of a slab to bask. */
export const ROCK_BASKERS = new Set<SpeciesId>([
  'gaboon_viper','tuatara','thorny_devil','jacksons_chameleon','box_turtle',
  'rattlesnake',
  'gila_monster',
  'frilled_lizard',
  'panther_chameleon',
  'green_iguana',
  'leopard_gecko',
  'blue_tongue',
]);
export const LAND_REPTILES = new Set<SpeciesId>([
  'sulcata',
  ...SHORES_REPTILES,...HERPS_ANIMALS,
  'crocodile',
  'komodo_dragon',
  'giant_tortoise',
  'alligator',
  'gharial',
  'marine_iguana',
]);
export const LAND_BIRDS = new Set<SpeciesId>([
  ...WATERFOWL_IDS,
  'roadrunner','great_grey_owl','kiwi','australian_pelican','brown_pelican','blue_footed_booby',
  'painted_stork','wild_turkey','trumpeter_swan','sandhill_crane',
  'gambels_quail','guineafowl','golden_pheasant','red_crowned_crane',
  ...CANOPY_BIRDS,
  'lesser_rhea',
  'ostrich',
  'flamingo','chilean_flamingo',
  'peafowl',
  'penguin','humboldt_penguin',
  'emperor_penguin',
  'crowned_crane',
  'cassowary',
  'emu',
  'shoebill',
  'scarlet_ibis',
  'secretary_bird',
  'puffin',
  'pelican',
]);
export const SHARKS_RAYS = new Set<SpeciesId>([
  'basking_shark',
  'bowmouth','mako','great_hammerhead','motoro','epaulette',
  'reef_shark',
  'hammerhead',
  'manta_ray',
  'great_white',
  'whale_shark',
  'sawfish',
  'eagle_ray',
  'tiger_shark',
  'zebra_shark',
  'bluespot',
  'thresher',
  'lemon_shark',
  'sand_tiger',
  'wobbegong',
]);
export const BONY_FISH = new Set<SpeciesId>([
  'wels_catfish','giant_oarfish','koi','cowfish','porcupinefish',
  ...AQUARIUM_FISH,
  'sunfish',
  'marlin',
  'bluefin',
  'lionfish',
  'clownfish',
  'blue_tang',
  'moray',
  'anglerfish', 'frogfish', 'seahorse',
  'leafy_seadragon',
  'mahi',
  'wrasse',
  'moorish_idol',
  'triggerfish',
]);
const INVERTEBRATES = new Set<SpeciesId>(['spiny_lobster','spotted_jelly','blue_ring','sea_nettle','octopus', 'giant_squid', 'moon_jelly', 'nautilus', 'cuttlefish', 'atlantic_horseshoe_crab', 'spider_crab']);
const SHORES = new Set<SpeciesId>(SHORES_IDS);
const PATAGONIA = new Set<SpeciesId>(PATAGONIA_ANIMALS);
const ANDES=new Set<SpeciesId>(ANDEAN_ANIMALS);
export const MYTHS=new Set<SpeciesId>(MYTH_ANIMALS);
export const GIANTS=new Set<SpeciesId>(LIVING_GIANTS);
export const BLOSSOM = new Set<SpeciesId>(BLOSSOM_ANIMALS);
const ISLES = new Set<SpeciesId>([...ISLAND_LAND,...ISLAND_SEA]);
// Shared by camera routes and guest observation buildings. Extinct
// animals use the dedicated fossil filters in the adoption catalog.
export const WHALES = new Set<SpeciesId>([
  'bowhead_whale',...OCEAN_WHALES,'humpback','blue_whale','sperm_whale','beluga','narwhal','orca','livyatan','basilosaurus',
]);
export const HUNTERS = new Set<SpeciesId>([
  ...WILD_HUNTERS,'kodkod','darwins_fox',
  'lion','leopard','black_panther','tiger','amur_tiger','amur_leopard','snow_leopard','jaguar','cheetah','clouded_leopard','cougar',
  'caracal','serval','lynx','bobcat','canada_lynx','ocelot','fishing_cat','pallas_cat','sand_cat','scottish_wildcat',
  'gray_wolf','painted_dog','dhole','coyote','hyena','brown_bear','polar_bear','wolverine','honey_badger','tasmanian_devil',
  'crocodile','saltwater_crocodile','alligator','gharial','spectacled_caiman','komodo_dragon',
  'king_cobra','gaboon_viper','anaconda','emerald_boa','reticulated_python','rattlesnake',
  'bald_eagle','peregrine','snowy_owl','eagle_owl','great_grey_owl','barn_owl','secretary_bird','kestrel','american_kestrel',
  'great_white','tiger_shark','hammerhead','reef_shark','thresher','lemon_shark','sand_tiger','wobbegong',
  'orca','pilot_whale','sperm_whale','leopard_seal','barracuda','giant_squid','moray','arapaima','piranha','lionfish',
  'tyrannosaurus','giganotosaurus','spinosaurus','velociraptor','smilodon','thylacine','allosaurus','carnotaurus','utahraptor','yutyrannus',
  'megalodon','livyatan','basilosaurus','mosasaurus','tylosaurus','liopleurodon','dunkleosteus',
]);
const RECENT = new Set<SpeciesId>([...MYTH_ANIMALS,...LIVING_GIANTS,...BLOSSOM_ANIMALS,...AURORA_ANIMALS,...CANYON_ANIMALS,...ISLAND_ANIMALS,...ANDEAN_ANIMALS,...RESERVE_ANIMALS,...PATAGONIA_ANIMALS,...OUTCROP_ANIMALS,...REEF_FISH,...WATERFOWL_IDS,...LAGOON_ANIMALS,...LEGENDS_ANIMALS,...HERPS_ANIMALS,...SKY_BIRDS_ANIMALS,...UNDERSTORY_ANIMALS,...AQUARIA_ANIMALS,...GRASSLAND_IDS,...NORTHERN_IDS,...SOUTH_ASIA_IDS,...LANDSCAPE_ANIMALS]);
/** Species eligible for endangered breeding and habitat goals. */
export const endangered = (s:SpeciesDef) => s.status==='EN'||s.status==='CR'||s.status==='EW';
export const isNewArrival = (id: SpeciesId) => RECENT.has(id);

/** Common ways people look for an animal in the plan, exhibit picker
 * and adoption catalogue. Keep these apart from named display groups. */
export function wildlifeSearch({id,biome}:SpeciesDef) {
  const local=featuredRegion(id);
  const names=id==='dragon'?'fire breathing winged dragon drake wyrm':
    id==='griffin'?'gryphon griffon eagle lion':
    id==='phoenix'?'firebird fire bird':
    id==='hippocampus'?'hippocamp sea horse fish tail':
    id==='nine_tailed_fox'?'kitsune kumiho nine tail fox':
    id==='hydra'?'many headed serpent lerna':
    id==='kraken'?'giant sea monster octopus squid':
    id==='wels_catfish'?'sheatfish european freshwater catfish':
    id==='giant_oarfish'?'ribbon fish king of herrings':
    id==='wild_water_buffalo'?'asian buffalo arna':
    id==='giant_forest_hog'?'wild pig':
    id==='tanuki'?'tanuki japanese raccoon dog racoon dog':
    id==='sika_deer'?'spotted deer japanese stag fawn':
    id==='red_crowned_crane'?'japanese crane red crowned manchurian tancho':
    id==='golden_pheasant'?'chinese pheasant game bird':
    id==='golden_snub_nosed_monkey'?'snub nose snubnose snubnosed golden monkey sichuan primate':
    id==='golden_takin'?'qinling mountain goat antelope':
    id==='koi'?'freshwater fish koi carp nishikigoi kohaku':
    id==='giant_salamander'?'freshwater amphibian japanese giant salamander':
    id==='elasmotherium'?'siberian unicorn giant rhinoceros rhino ice age steppe':
    id==='irish_elk'?'giant deer giant elk megaceros ice age':
    id==='bowhead_whale'?'greenland right whale bow head arctic baleen':
    id==='bobcat'?'bob cat red lynx desert southwest canyon':
    id==='jackrabbit'?'jack rabbit hare black tail desert southwest canyon':
    id==='ringtail'?'ring tail ring-tailed cat cacomistle raccoon desert southwest canyon':
    id==='gambels_quail'?'gambels gambel desert quail covey southwest canyon':
    id==='quokka'?'marsupial rottnest wallaby':
    id==='tree_kangaroo'?'tree kangaroo goodfellow tree roo marsupial':
    id==='numbat'?'banded anteater marsupial':
    id==='bali_myna'?'mynah bali starling':
    id==='crowned_pigeon'?'victoria crown pigeon':
    id==='proboscis_monkey'?'long nosed monkey primate':
    id==='bowmouth'?'shark ray guitar fish':
    id==='cowfish'?'boxfish cow fish long horn':
    id==='porcupinefish'?'porcupine fish puffer balloonfish pufferfish':
    id==='spiny_lobster'?'painted rock lobster crustacean':
    id==='spotted_jelly'?'australian jelly fish jellyfish':
    id==='irrawaddy'?'orcaella dolphin':
    id==='mako'?'short fin mako shark':
    id==='gray_whale'?'grey whale':
    id==='great_hammerhead'?'great hammerhead shark hammer head':
    id==='pilot_whale'?'short finned pilot whale dolphin':
    id==='harpy_eagle'?'raptor eagle':
    id==='fossa'?'madagascar mongoose':
    id==='chilean_flamingo'?'flamenco austral salt lagoon':
    id==='southern_viscacha'?'mountain vizcacha chinchilla rodent':
    id==='huemul'?'south Andean deer Patagonian':
    id==='kodkod'?'guiña guina forest cat':
    id==='darwins_fox'?'darwin darwins fox zorro chilote Chiloé':
    id==='south_american_sea_lion'?'otaria byronia maned sea lion Patagonian':
    id==='quetzalcoatlus'?'pterosaur azhdarchid flying reptile big bend':
    id==='black_howler'?'black and gold howler southern black howler primate monkey':
    id==='tufted_capuchin'?'brown capuchin monkey primate black capped capuchin':
    id==='lowland_tapir'?'south american tapir brazilian tapir anta':
    id==='atlantic_horseshoe_crab'?'american horseshoe crab chelicerate':
    id==='humboldt_penguin'?'peruvian penguin south america Chile Peru':id==='guanaco'?'llama camelid':
    id==='patagonian_mara'?'cavy rodent hare':
    id==='lesser_rhea'?"Darwin's rhea nandu flightless bird":
    id==='southern_pudu'?'deer pudú pudu':
    id==='culpeo'?'Andean fox zorro':
    id==='nessie'?'Nessie Loch Ness lake monster sea serpent legend':
    id==='sasquatch'?'Bigfoot big foot legend':
    id==='jackalope'?'horned rabbit jackrabbit antlered hare legend':
    id==='yeti'?'abominable snowman legend':
    id==='hamadryas_baboon'?'sacred baboon monkey':
    id==='mole_rat'?'mole rat naked molerat burrow':
    id==='echidna'?'enchinda echinda spiny anteater short beaked':
    id==='crab_raccoon'?'raccoon racoon racoons crab eating':
    id==='amur_leopard'?'amur lepoard far eastern leopard':
    id==='ground_pangolin'?'Temmincks African ground pangolin':
    id==='motoro'?'freshwater river ray motoro Amazon stingray':
    id==='blue_ring'?'blue ring blue ringed octopus':
    id==='blue_ram'?'German blue ram freshwater dwarf cichlid':
    id==='barracuda'?'barracuda cuda':
    id==='firefish'?'fire goby dartfish fire fish':
    id==='sixline_wrasse'?'sixline wrasse six lined wrasse':
    id==='foxface'?'fox face rabbit fish':
    id==='banggai_cardinal'?'Banggai cardinal fish':
    id==='powder_blue_tang'?'powderblue surgeonfish surgeon fish':
    id==='emperor_angelfish'?'emperor angel fish imperial angelfish':
    id==='copperband'?'copperband butterfly fish':
    id==='arapaima'?'pirarucu paiche freshwater':
    id==='epaulette'?'walking shark':
    id==='axolotl'?'salamander amphibian freshwater Mexican walking fish':
    id==='anglerfish'?'angler fish black seadevil deep sea lantern lure':
    id==='frogfish'?'angler fish painted frog fish coral camouflage':
    id==='raccoon'?'racoon racoons raccoons':id==='scottish_wildcat'?'Scottish wild cat highland tiger':
    id==='crested_porcupine'?'African porcupine North African crested porcupine':
    id==='cape_porcupine'?'South African porcupine':'';
  const habitat=biome==='boreal'?'taiga tagia boreal':
    biome==='temperate'?'temperate deciduous woodland':biome==='rainforest'?'rain forest tropical':'';
  return [local??'',MYTHS.has(id)?'mythical creature folklore legend fantasy mythology':GIANTS.has(id)?'living giants':'',BLOSSOM.has(id)?'Blossom Valley East Asia':'',habitat,names,ISLES.has(id)?'Emerald Isles':'',ANDES.has(id)?'Andes Pacific coast Chile South America':'',PATAGONIA.has(id)?'Patagonia steppe Andes Chile Argentina South America':''].join(' ');
}

/** The groups apply within the two living collections. A penguin is in Land
 * even though it swims, and the prehistoric collection has its own filters. */
export function animalGroups({ id, group, salinity }: SpeciesDef): string[] {
  if (group === 'prehistoric') return [];
  if(group==='cryptid')return MYTHS.has(id)?['Mythical creatures','New arrivals']:['Cryptids','New arrivals'];
  const tags =
    group === 'land'
      ? LAND_BIRDS.has(id)
        ? ['Birds']
        : LAND_REPTILES.has(id)
          ? ['Reptiles']
          : ['Mammals']
      : id==='axolotl'||id==='giant_salamander'?['Amphibians']:BONY_FISH.has(id)
        ? ['Bony fish']
        : SHARKS_RAYS.has(id)
          ? ['Sharks and rays']
          : INVERTEBRATES.has(id)
            ? ['Invertebrates']
            : id === 'sea_turtle' || id === 'hawksbill' || id === 'leatherback'
              ? ['Sea turtles']
              : ['Marine mammals'];
  if (group==='marine'&&salinity==='fresh')tags.push('Freshwater');
  if (CANOPY_BIRDS.has(id)) tags.push('Flying birds');
  if (SNAKES.has(id)) tags.push('Snakes');
  if (ANDES.has(id)) tags.push('Andes & Pacific');
  if (GIANTS.has(id)) tags.push('Living giants');
  if (BLOSSOM.has(id)) tags.push('Blossom Valley');
  if (ISLES.has(id)) tags.push('Emerald Isles');
  if (WHALES.has(id)) tags.push('Whales');
  if (HUNTERS.has(id)) tags.push('Predators');
  if (PATAGONIA.has(id)) tags.push('Patagonia');
  if (SHORES.has(id)) tags.push('Wild Shores');
  if (isNewArrival(id)) tags.push('New arrivals');
  return tags;
}
