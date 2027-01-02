import { MAX_GUEST_LIMIT, MAX_SIDE } from '../core/types.ts';
// Everything needed to start the same custom scenario again. Keep the
// drawing and its rules separate from the evolving zoo and its save.
import type { GameState, Goal, LinePlan, PathId, EdgingId, SchemeId, SpeciesId, World } from '../core/types.ts';
import { cleanText } from '../core/text.ts';
import { MAX_LINES, MAX_STOPS, planError, planOfLine } from '../core/transport.ts';
import { isRegion, type RegionId } from './regions.ts';
import { PATH_IDS } from './ids.ts';
import { SPECIES } from './species.ts';
import { EDGINGS } from './edgings.ts';
import { STYLES } from './architecture.ts';
import { SCHEMES } from './paints.ts';

export const CLIMATES={temperate:'Temperate',continental:'Continental',tropical:'Tropical',arid:'Arid',coastal:'Coastal'};
export const LANDSCAPES={plain:'Meadow',river:'River',lakes:'Lakes',islands:'Islands',bay:'Bay',ridge:'Highlands'};
export const BIG_MAPS=[160,192,MAX_SIDE] as const;
export const MAP_SIZES=[40,56,60,64,72,96,128,...BIG_MAPS];
export const MARKS={land:'Clear land',forest:'Woods',fresh:'Pond',salt:'Sea',rise:'Hill',summit:'Mountain',mesa:'Mesa',foothills:'Foothills',sand:'Beach',path:'Path',bridge:'Boardwalk'};
export type Mark=keyof typeof MARKS;
export type Landscape=keyof typeof LANDSCAPES;
export const MAX_BRIEF=280, WALK_TO_STOP=8;
export const TASKS={
  stations:['Connected stops',2,MAX_LINES*MAX_STOPS,4],
  transport_rides:['Passenger rides',10,50000,250],
  facilities:['Custom buildings',1,100,4],
  served_exhibits:['Exhibits near stops',1,80,3],
  decorated_paths:['Path borders',1,1000,60],
  planted_paths:['Garden paths',1,5000,40],
  trail_passports:['Full trail passports',1,50000,60],
  raised_crossings:['Raised boardwalk crossings',1,50000,100],
  glass_crossings:['Aquarium gallery crossings',1,50000,100],
  lines:['Operating lines',1,MAX_LINES,2],
  loops:['Loop routes',1,MAX_LINES,1],
  exhibits:['Occupied exhibits',1,80,5],
  have_species:['Animals of one species',1,40,3],
  species_count:['Different species',1,100,12],
  mixed_exhibits:['Mixed exhibits',1,40,2],
  exhibit_quality:['Habitat suitability',10,100,90],
  endangered_species:['Endangered species',1,40,3],
  rating:['Zoo rating',5,100,75],
  guests_month:['Guests in one month',10,5000,240],
  attendance:['Guests in the zoo at once',10,MAX_GUEST_LIMIT,500],
  ranger_pins:['Junior ranger pins',1,50000,100],
  whale_sightings:['Whale sightings',1,50000,60],
  predator_sightings:['Predator sightings',1,50000,45],
  glider_rides:['Manta glider rides',1,50000,30],
  guest_happiness:['Guest happiness',10,100,75],
  animal_happiness:['Animal happiness',10,100,85],
  births:['Births',1,500,8],
  conservation:['Conservation points',1,10000,100],
} as const;
export type TaskKind=keyof typeof TASKS;
export type Task={kind:TaskKind;target:number;species?:SpeciesId;grant?:number};
export const MAX_TASKS=6;
export interface ZooDesign {
  version:1;
  name:string; seed:string; size:number; climate:GameState['climate']; month:number;
  terrain:Landscape; hills:number; water:number; trees:number; clearing:number;
  /** Painted districts override the default biome without replacing
   * topography, water, paths or hand-painted clearings. */
  region?:RegionId; patches?:Record<number,RegionId>;
  /** Leave out to preserve the landscape and planting on earlier maps. */
  banks?:'low'|'wooded';
  path:PathId; border:EdgingId|null; gate:string; colors:SchemeId|null;
  budget:number; research:boolean; admission:number;
  tasks:Task[]; months:number; brief?:string; staged?:boolean;
  /** Species the designer wants to build for, in order. No reserved funds or animals. */
  wishlist?:SpeciesId[];
  marks:Record<number,Mark>; service:LinePlan|null;
  // Keep single-line designs portable. Additional routes are optional.
  extraLines?:LinePlan[]; manualPaths?:boolean;
}

export const starterLines=(d:ZooDesign)=>d.service?[d.service,...(d.extraLines??[])]:[];
export function setStarterLines(d:ZooDesign, lines:LinePlan[]){
  d.service=lines[0]??null;
  if(lines.length>1)d.extraLines=lines.slice(1);else delete d.extraLines;
}

export function newDesign():ZooDesign {
  return {
    version:1,name:'My Zoo',seed:'Oak Valley',size:72,climate:'temperate',month:3,
    terrain:'river',hills:27,water:41,trees:32,clearing:12,
    path:'brick',border:null,gate:'Park lodge',colors:null,
    budget:0,research:true,admission:1.25,tasks:[],months:0,marks:{},service:null,
  };
}
export function seedFrom(text:string) {
  const t=text.trim(); if(/^\d{1,9}$/.test(t))return Number(t);
  let x=2166136261;for(const c of t)x=Math.imul(x^c.codePointAt(0)!,16777619);
  return (x>>>0)%1_000_000_000;
}
export function customGoal(t:Task):Goal {
  const n=t.target, count=(one:string,many=one+'s')=>n+' '+(n===1?one:many);
  const title=():string=>{
    switch(t.kind) {
      case 'served_exhibits':return 'Keep '+count('occupied exhibit')+' within a '+WALK_TO_STOP+'-tile walk of a connected stop';
      case 'decorated_paths':return 'Add borders to '+count('path tile')+' within reach of the entrance';
      case 'planted_paths':return 'Grow plants outside exhibits beside '+count('connected path tile');
      case 'trail_passports':return 'Help '+count('guest')+' see animals at every stop on a trail';
      case 'raised_crossings':return 'Log '+count('guest crossing')+' from end to end on raised boardwalks';
      case 'glass_crossings':return 'Log '+count('guest crossing')+' from end to end in aquarium galleries';
      case 'lines':return 'Operate '+count('transport line')+' connected to the entrance';
      case 'loops':return 'Operate '+count('loop route')+' connected to the entrance';
      case 'stations':return 'Connect '+count('transport stop')+' to the entrance';
      case 'transport_rides':return 'Log '+count('passenger ride')+' on your lines';
      case 'facilities':return 'Build '+count('facility','facilities')+' with the workshop';
      case 'exhibits':return 'Keep animals in '+count('exhibit');
      case 'have_species':return 'House '+n+' '+(n===1?SPECIES[t.species!].name:SPECIES[t.species!].plural);
      case 'species_count':return n===1?'House one species':'House '+n+' different species';
      case 'mixed_exhibits':return 'Keep '+count('mixed exhibit')+' with compatible species and at least 80% suitability for every animal';
      case 'exhibit_quality':return 'Keep every occupied exhibit at '+n+'% suitability for a month';
      case 'endangered_species':return 'House '+n+' species listed as Endangered, Critically Endangered or Extinct in the Wild at 80% suitability or above';
      case 'rating':return 'Reach a zoo rating of '+n;
      case 'attendance':return 'Have '+count('guest')+' in the zoo at once';
      case 'ranger_pins':return 'Award '+count('junior ranger pin')+' to guests who spotted three species';
      case 'whale_sightings':return 'Record '+count('guest sighting')+' from whale watch decks';
      case 'predator_sightings':return 'Record '+count('guest sighting')+' from predator hides';
      case 'glider_rides':return 'Send guests on '+count('manta glider ride');
      case 'guests_month':return 'Welcome '+count('guest')+' in one month';
      case 'guest_happiness':return 'Keep guest happiness at '+n+' for a month';
      case 'animal_happiness':return 'Keep '+(t.species?SPECIES[t.species].name:'animal')+' happiness at '+n+' for a month';
      case 'births':return t.species?'Breed '+n+' '+(n===1?SPECIES[t.species].name:SPECIES[t.species].plural)+' at the zoo':'Celebrate '+count('birth');
      case 'conservation':return 'Earn '+count('conservation point');
    }
  };
  return {...t,label:title()};
}
export const validGround=(n:number,i:number)=>{
  const x=i%n,y=Math.floor(i/n);
  return x>=2 && x<n-2 && y>=2 && y<n-1 && !(y===n-2 && Math.abs(x-Math.floor(n/2))<=1);
};
export const isGate=(n:number,tile:number)=>tile===(n-3)*n+Math.floor(n/2);

const member=(o:object,v:unknown)=>typeof v==='string'&&Object.hasOwn(o,v);
const whole=(x:unknown,low:number,high:number)=>typeof x==='number'&&Number.isInteger(x)&&x>=low&&x<=high;
const word=(x:unknown,n:number)=>typeof x==='string' && x.length>0 && cleanText(x,n)===x;
/** Validate designs arriving from files, storage or saves. Do not keep
 * unknown fields or use labels, prices or executable setup from a file. */
export function readDesign(input:unknown):ZooDesign | undefined {
  if(!input || typeof input!=='object')return;
  const d=input as ZooDesign;
  if(d.brief!==undefined && !word(d.brief,MAX_BRIEF))return;
  if(d.version!==1 || !word(d.name,32) || !word(d.seed,24) || !MAP_SIZES.includes(d.size) ||
     !member(CLIMATES,d.climate) || !member(LANDSCAPES,d.terrain) || !whole(d.month,0,11) ||
     ![d.hills,d.water,d.trees].every(v=>whole(v,0,100)) || !whole(d.clearing,4,24) ||
     !PATH_IDS.includes(d.path) || !(d.border===null || member(EDGINGS,d.border)) ||
     !(d.gate==='Classic' || STYLES.some(t=>t.name===d.gate)) ||
     !(d.colors===null || member(SCHEMES,d.colors)) || !whole(d.budget,0,1000000) || typeof d.research!=='boolean' ||
     typeof d.admission!=='number' || !(d.admission>=0 && d.admission<=20 && Math.round(d.admission*100)/100===d.admission) || !whole(d.months,0,240) ||
     !Array.isArray(d.tasks) || d.tasks.length>MAX_TASKS || !d.marks || typeof d.marks!=='object' || Array.isArray(d.marks))return;
  if(d.staged!==undefined && typeof d.staged!=='boolean')return;
  if(d.banks!==undefined && d.banks!=='low' && d.banks!=='wooded')return;
  const wish=d.wishlist;
  if(wish!==undefined && (!Array.isArray(wish) || wish.length>Object.keys(SPECIES).length ||
    new Set(wish).size!==wish.length || !Array.from(wish).every(id=>member(SPECIES,id))))return;
  const tasks:Task[]=[];
  for(const t of d.tasks){
    if(!t || !member(TASKS,t.kind))return;
    const [,min,max]=TASKS[t.kind];
    if(!whole(t.target,min,max))return;
    const copy:Task={kind:t.kind,target:t.target};
    if(t.grant!==undefined){
      if(!whole(t.grant,0,1000000))return;
      if(t.grant)copy.grant=t.grant;
    }
    if(t.kind==='have_species'||(t.kind==='births'||t.kind==='animal_happiness')&&t.species!==undefined){
      if(!member(SPECIES,t.species))return;
      copy.species=t.species;
    }
    tasks.push(copy);
  }
  const marks:ZooDesign['marks']={};
  for(const [key,v] of Object.entries(d.marks)){
    const t=Number(key);
    if(!whole(t,0,d.size*d.size-1) || String(t)!==key || !validGround(d.size,t) || !member(MARKS,v))return;
    marks[t]=v;
  }
  if(d.region!==undefined&&!isRegion(d.region))return;
  const patches:Record<number,RegionId>={};
  if(d.patches!==undefined){
    if(!d.patches||typeof d.patches!=='object'||Array.isArray(d.patches))return;
    for(const [key,v] of Object.entries(d.patches)){
      const t=Number(key);
      if(!whole(t,0,d.size*d.size-1)||String(t)!==key||!validGround(d.size,t)||isGate(d.size,t)||!isRegion(v))return;
      patches[t]=v;
    }
  }
  if(d.manualPaths!==undefined && typeof d.manualPaths!=='boolean')return;
  if(d.extraLines!==undefined && (!Array.isArray(d.extraLines)||d.extraLines.length>=MAX_LINES||!d.service))return;
  const stops=new Set<number>();
  const lines=starterLines(d);
  if(d.service!==null && !lines.length)return;
  for(const line of lines){
    if(planError({w:d.size,h:d.size} as World,line) || !line.open)return;
    for(const {tile} of line.stops){
      if(!validGround(d.size,tile)||isGate(d.size,tile)||stops.has(tile))return;
      stops.add(tile);
    }
  }
  return {
    ...(d.brief?{brief:d.brief}:{}),...(d.staged&&tasks.length?{staged:true}:{}),
    version:1,name:d.name,seed:d.seed,size:d.size,climate:d.climate,month:d.month,
    terrain:d.terrain,hills:d.hills,water:d.water,trees:d.trees,clearing:d.clearing,
    ...(d.banks?{banks:d.banks}:{}),
    ...(d.region?{region:d.region}:{}),...(Object.keys(patches).length?{patches}:{}),
    path:d.path,border:d.border,gate:d.gate,colors:d.colors,
    budget:d.budget,research:d.research,admission:d.admission,tasks,months:d.months,marks,
    service:d.service?planOfLine(d.service):null,
    ...(lines.length>1?{extraLines:lines.slice(1).map(planOfLine)}:{}),
    ...(d.manualPaths?{manualPaths:true}:{}),
    ...(wish?.length?{wishlist:[...wish]}:{}),
  };
}
