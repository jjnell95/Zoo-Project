// What staff bring out for each species. These are the foods you see at
// feeding time, not a complete list of everything an animal needs.
import type { Diet, SpeciesId } from '../core/types.ts';
import { SPECIES } from './species.ts';

export const RATIONS = {
  grass: ['Cut grass', 'Pulling out grass'],
  browse: ['Leafy branches', 'Stripping a branch'],
  bamboo: ['Bamboo shoots', 'Chewing bamboo'],
  gum: ['Eucalyptus', 'Nibbling eucalyptus'],
  greens: ['Leaves and fruit', 'Eating leaves and fruit'],
  roots: ['Roots and greens', 'Crunching roots'],
  meat: ['Fresh meat', 'Tearing off a bite'],
  fish: ['Whole fish', 'Eating fish'],
  insects: ['Insects', 'Eating insects'],
  seeds: ['Seeds and grain', 'Picking out seeds'],
  fruit: ['Sliced fruit', 'Eating fruit'],
  shellfish: ['Shrimp', 'Eating shrimp'],
  mixed: ['Fish and berries', 'Eating fish and berries'],
  nectar: ['Nectar and fruit', 'Sipping nectar'],
  algae: ['Seaweed', 'Eating seaweed'],
} as const;
export type Ration = keyof typeof RATIONS;

const ordinary: Record<Diet, Ration> = {
  grazer:'grass', browser:'browse', carnivore:'meat', piscivore:'fish',
  omnivore:'greens', insectivore:'insects', filter:'shellfish'
};
const special: Partial<Record<SpeciesId, Ration>> = {
  forest_elephant:'greens',giant_forest_hog:'roots',giant_oarfish:'shellfish',
  hippocampus:'algae',phoenix:'fruit',nine_tailed_fox:'mixed',hydra:'fish',
  emperor_angelfish:'shellfish', powder_blue_tang:'algae', foxface:'algae',
  firefish:'shellfish', sixline_wrasse:'shellfish', banggai_cardinal:'shellfish',
  giant_panda:'bamboo', red_panda:'bamboo', koala:'gum',
  tufted_capuchin:'fruit', atlantic_horseshoe_crab:'shellfish',
  spider_monkey:'fruit', golden_lion_tamarin:'fruit', lion_tailed_macaque:'fruit',
  red_ruffed:'fruit', orangutan:'fruit', siamang:'fruit', lemur:'fruit', mandrill:'fruit',
  cassowary:'fruit', toucan:'fruit', hornbill:'fruit', lorikeet:'nectar',
  brush_tailed_porcupine:'roots', cape_porcupine:'roots', european_badger:'mixed',
  sable:'mixed', roadrunner:'insects', binturong:'fruit',
  warthog:'roots', red_river_hog:'roots', crested_porcupine:'roots', wombat:'roots',
  japanese_macaque:'roots', coati:'roots', prairie_dog:'roots',
  gorilla:'greens', chimpanzee:'greens', green_iguana:'greens', giant_tortoise:'greens',
  radiated_tortoise:'greens', two_toed_sloth:'greens', snowshoe_hare:'greens',
  wild_turkey:'seeds', guineafowl:'seeds', ostrich:'seeds', peafowl:'seeds', emu:'seeds',
  mallard:'seeds',wood_duck:'seeds',mandarin_duck:'seeds',shoveler:'seeds',pintail:'seeds',ruddy_duck:'seeds',
  nene:'seeds',canada_goose:'seeds',bar_headed_goose:'seeds',black_swan:'seeds',black_necked_swan:'seeds',
  trumpeter_swan:'seeds', macaw:'seeds', hyacinth:'seeds', cockatoo:'seeds', dodo:'seeds',
  brown_bear:'mixed', black_bear:'mixed', raccoon:'mixed', arctic_fox:'mixed', red_fox:'mixed',
  darwins_fox:'mixed',south_american_sea_lion:'fish',
  walrus:'shellfish',sea_lion:'fish',harbor_seal:'fish',leopard_seal:'fish',ribbon_seal:'fish',
  skunk:'insects', fennec:'insects', sun_bear:'insects', honey_badger:'insects', blue_tongue:'insects',
  maned_wolf:'meat', coyote:'meat', scarlet_ibis:'shellfish', platypus:'shellfish',
  red_crowned_crane:'seeds',golden_pheasant:'seeds',
  sandhill_crane:'seeds', crowned_crane:'seeds', marine_iguana:'algae'
};

export function rationFor(id:SpeciesId):Ration {
  return special[id] ?? ordinary[SPECIES[id].diet];
}
