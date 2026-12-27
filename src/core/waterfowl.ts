import { DUCKS, GEESE, type PropId, type SpeciesId } from '../content/ids.ts';

const ducks=new Set<SpeciesId>(DUCKS);
const geese=new Set<SpeciesId>(GEESE);
export const isDuck=(id:SpeciesId)=>ducks.has(id);
export const isGoose=(id:SpeciesId)=>geese.has(id);
export const isSwan=(id:SpeciesId)=>id==='trumpeter_swan'||id==='black_swan'||id==='black_necked_swan';
export const waterfowl=(id:SpeciesId)=>isDuck(id)||isGoose(id)||isSwan(id);
export const divingDuck=(id:SpeciesId)=>id==='hooded_merganser'||id==='ruddy_duck';

const leaves=new Set<PropId>(['water_lily','water_hyacinth','water_poppy','spatterdock','water_clover',
  'water_hawthorn','frogbit','duckweed','arrowhead','sedge','reeds','cattail','soft_rush']);
const shallows=new Set<PropId>([...leaves,'papyrus','buckbean','golden_club','umbrella_palm','scouring_rush']);
export function pondMenu(id:SpeciesId){
  if(!waterfowl(id)||id==='nene')return;
  // A fish or a cloud of invertebrates can shelter under plants the
  // geese and swans would never eat.
  return isDuck(id)?shallows:leaves;
}

export const DABBLE_TICKS=74;
export type PondMeal='sift'|'dip'|'tip'|'dive';
export function pondStyle(id:SpeciesId,deep:number):PondMeal{
  if(id==='shoveler'||deep<.12)return 'sift';
  if(divingDuck(id))return 'dive';
  if(isSwan(id)||isGoose(id))return 'dip';
  return 'tip';
}
const ease=(t:number)=>{
  const f=Math.max(0,Math.min(1,t));
  return f*f*(3-2*f);
};
const pulse=(t:number,start:number,down:number,up:number,end:number)=>ease((t-start)/(down-start))*ease((end-t)/(end-up));

/** Timing in simulation ticks, including an unhurried turn towards
 * the plant, two small bites or a longer dive, then a swallow. */
export function dabbleAt(meal:PondMeal,left:number){
  const t=Math.max(0,DABBLE_TICKS-left);
  const long=meal==='dive',skim=meal==='sift';
  const first=pulse(t,9,19,27,36),second=pulse(t,37,46,57,67);
  const reach=long?pulse(t,9,20,50,63):skim?pulse(t,8,19,53,65):first+second;
  const under=long?pulse(t,18,29,43,55):0;
  const tip=meal==='tip'?.77*first+second:long?pulse(t,12,21,23,33)-.5*pulse(t,41,51,54,64):0;
  const scoop=reach*Math.sin(t*(skim?.286:.161));
  const nibble=reach*(.5+.5*Math.sin(t*2.184));
  const swallow=long?pulse(t,56,64,66,73):skim?pulse(t,58,65,67,73):
    pulse(t,31,36,38,42)+pulse(t,62,67,68,73);
  // The catch moves with the lower bill on the return stroke. A
  // shoveler strains tiny prey too small to show individually.
  const catchTime=long?43:t<41?26:56;
  const gulp=long?62:t<41?34:65;
  const throat=ease((t-gulp)/5);
  const grip=skim?0:ease((t-catchTime)/4)*(1-throat);
  return {meal,t,reach,under,tip,scoop,nibble,swallow,grip,throat};
}
export type Dabbling=ReturnType<typeof dabbleAt>;

/** Swim a common arc in a line. Each bird saves its own starting point
 * in tx/ty and the tangent there, so a park expansion can move the pond. */
export interface Brood {
  mother:number; size:number;
  heading:number; curve:number; length:number; behind:number;
  ready:boolean; start:number; ticks:number; rider:boolean;
}
export function onBack(b:Brood,t:number){
  if(!b.rider||!b.start)return 0;
  const u=(t-b.start)/b.ticks;
  return pulse(u,.024,.297,.606,.946);
}

export function arcPoint(x:number,y:number,angle:number,curve:number,d:number){
  const head=angle+d*curve;
  if(Math.abs(curve)<1e-5)return {x:x+d*Math.cos(angle),y:y+d*Math.sin(angle),head};
  return {x:x+(Math.sin(head)-Math.sin(angle))/curve,y:y+(Math.cos(angle)-Math.cos(head))/curve,head};
}

export function paddleAt(b:Brood,x:number,y:number,tick:number){
  const u=Math.max(0,Math.min(1,(tick-b.start)/b.ticks));
  const seat=onBack(b,tick);
  // Short acceleration at the ends, with the youngsters fanning out
  // slightly on each stroke before they fall back into line.
  const run=u-Math.sin(2*Math.PI*u)*.082;
  const flutter=b.behind?(1-seat)*Math.sin(Math.PI*u):0;
  const d=run*b.length+seat*Math.max(0,b.behind-.113)+flutter*.036*Math.sin(u*12+b.behind*27);
  const p=arcPoint(x,y,b.heading,b.curve,d);
  const side=flutter*.053*Math.sin(u*8+b.behind*12);
  p.x-=Math.sin(p.head)*side;p.y+=Math.cos(p.head)*side;
  return p;
}
