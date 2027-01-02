import type { LivingGiant, ThunderAnimal, MythAnimal, BlossomAnimal, AuroraAnimal, CANYON_ANIMALS, IslandAnimal, SpeciesId } from '../content/ids.ts';
import { TANK_DEPTH, type Animal } from './types.ts';
import { WATCH_TICKS } from './wildlife.ts';

type Move='dance'|'shoal'|'observe'|'breach'|'climb'|'walkBed'|'forage'|'current_jet'|'plankton_spring';
type Moment=readonly [action:Move, name:string];

// The camera hints, invitation defaults and spotting book share one list.
// Stars depend on the actual performance, whether invited or spontaneous.
export type FieldAnimal=LivingGiant|ThunderAnimal|MythAnimal|BlossomAnimal|IslandAnimal|AuroraAnimal|typeof CANYON_ANIMALS[number];
export const MOMENTS:Record<FieldAnimal,Moment>={
  forest_elephant:['observe','Forest trumpet'],
  wild_water_buffalo:['observe','Crescent horns'],
  giant_forest_hog:['observe','Rooting in the leaves'],
  basking_shark:['plankton_spring','Plankton sieve'],
  wels_catfish:['observe','Whisker sweep'],
  giant_oarfish:['observe','Silver ribbon'],
  dreadnoughtus:['observe','Canopy reach'],
  carcharodontosaurus:['observe','Shark teeth'],
  ouranosaurus:['observe','Striped sail'],
  regaliceratops:['observe','Royal frill'],
  gigantoraptor:['observe','Feather fan'],
  sauropelta:['observe','Shoulder guard'],
  dragon:['observe','Dragon fire'],
  griffin:['observe','Wings of gold'],
  unicorn:['observe','Starlight bow'],
  phoenix:['observe','Fiery train'],
  nine_tailed_fox:['observe','Nine tails'],
  hydra:['observe','Three heads'],
  kraken:['observe','Deep sea embrace'],
  hippocampus:['observe','Underwater prance'],
  bowhead_whale:['breach','Bowhead breach'],
  elasmotherium:['observe','Horn sweep'],
  irish_elk:['observe','Meadow watch'],
  red_crowned_crane:['dance','Crane duet'],
  sika_deer:['observe','White flag'],
  golden_pheasant:['observe','Feather display'],
  tanuki:['observe','Nose to the wind'],
  golden_takin:['observe','Horn toss'],
  golden_snub_nosed_monkey:['climb','Golden climber'],
  koi:['shoal','School of koi'],
  giant_salamander:['walkBed','Stream bed stroll'],
  bobcat:['observe','Bobcat on alert'],
  jackrabbit:['observe','Ear swivel'],
  ringtail:['observe','Tail balance'],
  gambels_quail:['observe','Covey lookout'],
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
export const FIELD_TOTAL=Object.keys(MOMENTS).length;
export const hasMoment=(id:string):id is FieldAnimal=>Object.hasOwn(MOMENTS,id);
export const momentOf=(id:SpeciesId)=>hasMoment(id)?MOMENTS[id]:undefined;

export function observed(a:Animal,tick:number,water:number=TANK_DEPTH){
  if(!a.exhibit||a.escaped)return false;
  switch(momentOf(a.species)?.[0]){
    case 'dance':return a.act==='court'&&!!a.displayWith;
    case 'shoal':return a.act==='swim'&&a.plan==='shoal'&&Math.hypot(a.x-a.px,a.y-a.py)>.001;
    case 'breach':return a.act==='play'&&a.z>water+.12;
    case 'observe':return a.act==='enrich'&&a.plan==='observe'&&tick>=a.actUntil-WATCH_TICKS+9&&tick<a.actUntil;
    case 'climb':return !!a.aloft&&a.z>.3;
    case 'walkBed':return a.act==='walk'&&Math.hypot(a.x-a.px,a.y-a.py)>.001;
    case 'forage':return a.plan==='forage'&&a.act==='enrich';
    case 'current_jet':return a.plan==='current'&&a.act==='enrich'&&a.current?.method==='rise';
    case 'plankton_spring':return a.plan==='current'&&a.act==='enrich'&&(a.current?.method==='filter'||a.current?.method==='skim');
    default:return false;
  }
}
