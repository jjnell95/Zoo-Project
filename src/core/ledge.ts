import type {Animal, PropId, SpeciesId} from './types.ts';
import {clamp} from './grid.ts';

export const isLedgeStone=(id:PropId)=>id==='sun_ledge'||id==='sandstone_slab'||id==='ice_slab';
export const CAVE_TOP=1.225;
export const LEAPERS=new Set<SpeciesId>([
  'bobcat','ringtail','fossa','sumatran_tiger','lion','tiger','amur_tiger','jaguar','black_panther','amur_leopard','leopard','snow_leopard',
  'cheetah','cougar','lynx','clouded_leopard','ocelot','caracal','serval','fishing_cat',
  'kodkod','southern_viscacha','scottish_wildcat','canada_lynx','sand_cat','sable',
  'smilodon','pallas_cat','mountain_goat','ibex','bighorn','markhor','hamadryas_baboon'
]);
/** A baboon climbs low rocks to look about and sun itself, and leaves the roof of a den to the cats and goats. */
export const leapsCaves=(id:SpeciesId)=>LEAPERS.has(id)&&id!=='hamadryas_baboon';

/** The launch spot is kept for the trip back. start=0 while still
 * walking to it. A resting animal can leave early for food or cover. */
export interface Ledge {
  stone:number; cave:boolean;
  x:number; y:number; top:number; along:number;
  fromX:number; fromY:number; start:number; down:number;
}

export const flightTime=(l:Ledge)=>l.cave?9:7;
export const PREPARE=15,RECOVER=6;
export const onTopAt=(l:Ledge)=>l.start+PREPARE+flightTime(l)+RECOVER;
export const offAt=(l:Ledge)=>l.down+PREPARE+flightTime(l)+RECOVER;
const smooth=(x:number)=>{const u=clamp(x,0,1);return u*u*(3-2*u);};

/** Ten simulation ticks per second. Travel across the gap at constant
 * horizontal velocity, accelerating down under gravity. The same clock
 * drives the torso, the reaching paws and the camera between ticks. */
export function ledgeAt(l:Ledge,tick:number){
  const descending=tick>=l.down;
  const age=tick-(descending?l.down:l.start);
  const time=flightTime(l),u=clamp((age-PREPARE)/time,0,1);
  const across=descending?1-u:u;
  const land=age-PREPARE-time;
  const air=Math.sin(u*Math.PI);
  const ready=smooth((age-PREPARE+5)/5)*(1-smooth((age-PREPARE+1)/2));
  const cushion=smooth((land+1)/2)*(1-smooth((land-.7)/4.9));
  return {
    age,u,across,descending,ready,cushion,air,
    x:l.fromX+(l.x-l.fromX)*across,y:l.fromY+(l.y-l.fromY)*across,
    arc:4.905*(time/10)**2*u*(1-u),
    rest:smooth((tick-onTopAt(l)+2)/7)*smooth((l.down-tick)/8)
  };
}
export type LedgePose=ReturnType<typeof ledgeAt>;

export function ledgeWord(a:Animal,tick:number){
  const l=a.ledge;
  if(!l||a.plan!=='perch')return;
  if(!l.start)return l.cave?'Walking to the cave':'Approaching the rock';
  if(tick>=l.down)return 'Jumping down';
  if(tick<onTopAt(l))return tick<l.start+PREPARE?'Preparing to leap':'Leaping onto the ledge';
  return l.cave?'Resting above the cave':'Basking on the rock';
}
