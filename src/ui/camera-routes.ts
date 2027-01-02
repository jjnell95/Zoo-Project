import { momentOf, type FieldAnimal } from '../core/field-moments.ts';
import { SPECIES } from '../content/species.ts';
import { THUNDER_ANIMALS, ISLAND_LAND, ISLAND_SEA } from '../content/ids.ts';
import { GIANTS, MYTHS, BLOSSOM, HUNTERS, WHALES } from '../core/wildlife.ts';
import { fossilGroups } from '../core/prehistory.ts';
import { grown } from '../sim/animal-memory.ts';
import type { Animal, Sim, SpeciesId } from '../core/types.ts';

const categories = ['All species', 'Fossil Coast', 'Dinosaurs', 'Ancient seas', 'Thunder Basin'] as const;
const groups = new Map<SpeciesId, string[]>();
const isles=new Set<SpeciesId>([...ISLAND_LAND,...ISLAND_SEA]);

// Interleave the two shores. The rest of the programme adapts to each
// player's collection, in guest appeal order, including older saves.
const programme:SpeciesId[]=[
  'right_whale','sumatran_tiger','great_hammerhead','fin_whale','harpy_eagle','pilot_whale','mako','fossa','gray_whale',
  'irrawaddy','quokka','tree_kangaroo','bowmouth','crowned_pigeon','cowfish','proboscis_monkey','spotted_jelly',
  'bali_myna','porcupinefish','numbat','spiny_lobster',
  'bowhead_whale','irish_elk','elasmotherium',
  ...BLOSSOM,...GIANTS,...THUNDER_ANIMALS,...MYTHS,
  'jackrabbit','bobcat','ringtail','gambels_quail',
];
const order=new Map(programme.map((id,i)=>[id,i]));
function rank(id:SpeciesId) {
  return order.get(id)??(programme.length+100-SPECIES[id].popularity);
}

export const SHOWCASE='Must-see animals';
export type WildlifeRoute=typeof SHOWCASE|'Whales'|'Predators';
const subjects=[['Whales',WHALES],['Predators',HUNTERS],['Emerald Isles',isles],['Blossom Valley',BLOSSOM],['Living giants',GIANTS],['Mythical creatures',MYTHS]] as const;

/** The first member of a family may be resting or in the pool. Check the
 * actual invitation before the notebook jumps into a newly opened tour. */
export function fieldSubject(sim:Sim,id:FieldAnimal){
  const group=sim.state.animals.filter(a=>a.species===id&&a.exhibit&&!a.escaped);
  const adults=group.filter(a=>grown(sim,a)&&(id!=='golden_pheasant'||a.sex==='m'));
  const key=momentOf(id)![0];
  return adults.find(a=>sim.preview({type:'animalActivity',id:a.id,key}).ok)??adults[0]??group[0];
}

/** Keep the original within-exhibit shortcuts. Longer routes visit one
 * animal per species, favouring the one already in front of the camera. */
export function cameraRoutes(sim: Sim, current: Animal) {
  const family = current.exhibit ? sim.d.animalsIn(current.exhibit) : [];
  const nearby = family.length > 1;
  const routes = new Map<string, readonly Animal[]>([[nearby ? 'This habitat' : 'All animals', nearby ? family : sim.state.animals]]);
  const species = new Map<SpeciesId, Animal>(), residents = new Map<SpeciesId, Animal>();
  for (const a of sim.state.animals) {
    if (a.id === current.id || !species.has(a.species)) species.set(a.species, a);
    if (!a.exhibit || a.escaped) continue;
    const first=residents.get(a.species);
    if (!first || a===current || (first!==current && !grown(sim,first) && grown(sim,a))) residents.set(a.species,a);
  }
  const roster = Array.from(species.values());
  const programme=Array.from(residents.values()).sort((a,b)=>rank(a.species)-rank(b.species));
  if(programme.length){
    routes.set(SHOWCASE,programme.slice(0,12));
    for(const [title,list] of subjects){
      const stops=programme.filter(a=>list.has(a.species));
      if(stops.length)routes.set(title,stops);
    }
  }
  for (const group of categories) {
    const stops =
      group === 'All species'
        ? roster
        : roster.filter(({ species: id }) => {
            if (!groups.has(id)) groups.set(id, fossilGroups(SPECIES[id]));
            return groups.get(id)!.includes(group);
          });
    if (stops.length && (stops.length > 1 || group !== 'All species')) routes.set(group, stops);
  }
  return routes;
}
