import { ISLAND_ANIMALS, type IslandAnimal, type SpeciesId } from '../content/ids.ts';
import { TANK_DEPTH, type Animal } from './types.ts';
import { WATCH_TICKS } from './wildlife.ts';

type Move='observe'|'breach'|'climb'|'walkBed'|'forage'|'current_jet'|'plankton_spring';
type Moment=readonly [action:Move, name:string];

// The camera hints, invitation defaults and spotting book share one list.
// Stars depend on the actual performance, whether invited or spontaneous.
export const MOMENTS:Record<IslandAnimal,Moment>={
  right_whale:['breach','Right whale breach'],
  fin_whale:['plankton_spring','Plankton sweep'],
  gray_whale:['breach','Gray whale breach'],
  pilot_whale:['breach','Pilot whale leap'],
  mako:['breach','Racing leap'],
  great_hammerhead:['current_jet','Hammerhead in the current'],
  sumatran_tiger:['observe','Tiger stalk'],
  fossa:['observe','Scent check'],
  harpy_eagle:['observe','Eagle on watch'],
  quokka:['observe','Quokka sniff'],
  numbat:['observe','Termite search'],
  tree_kangaroo:['climb','Tree-kangaroo climb'],
  proboscis_monkey:['climb','Monkey in the canopy'],
  crowned_pigeon:['observe','Courtship bow'],
  bali_myna:['observe','Crest display'],
  irrawaddy:['current_jet','Dolphin in the current'],
  bowmouth:['forage','Sand sweep'],
  cowfish:['forage','Reef search'],
  porcupinefish:['forage','Shellfish hunt'],
  spiny_lobster:['walkBed','Seabed walk'],
  spotted_jelly:['plankton_spring','Jellyfish feeding'],
};
const ids=new Set<string>(ISLAND_ANIMALS);
export const hasMoment=(id:string):id is IslandAnimal=>ids.has(id);
export const momentOf=(id:SpeciesId)=>hasMoment(id)?MOMENTS[id]:undefined;

export function observed(a:Animal,tick:number){
  if(!a.exhibit||a.escaped)return false;
  switch(momentOf(a.species)?.[0]){
    case 'breach':return a.act==='play'&&a.z>TANK_DEPTH+.12;
    case 'observe':return a.act==='enrich'&&a.plan==='observe'&&tick>=a.actUntil-WATCH_TICKS+9&&tick<a.actUntil;
    case 'climb':return !!a.aloft&&a.z>.3;
    case 'walkBed':return a.act==='walk'&&Math.hypot(a.x-a.px,a.y-a.py)>.001;
    case 'forage':return a.plan==='forage'&&a.act==='enrich';
    case 'current_jet':return a.plan==='current'&&a.act==='enrich'&&a.current?.method==='rise';
    case 'plankton_spring':return a.plan==='current'&&a.act==='enrich'&&(a.current?.method==='filter'||a.current?.method==='skim');
    default:return false;
  }
}
