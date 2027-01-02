import type { Animal, SpeciesId } from './types.ts';
import { clamp } from './grid.ts';
import { octopod } from './octopus.ts';

export const CRAB_TICKS=86,SHRIMP_TICKS=63;
export const isSalamander=(id:SpeciesId)=>id==='axolotl'||id==='giant_salamander';
export const preyFor=(id:SpeciesId)=>isSalamander(id)?'shrimp':octopod(id)?'crab':undefined;

// The crab sidles out from cover. Two leading arms spread round it,
// then the web closes and the arm tips carry the catch under the head.
// Axolotls wait for a much closer approach and draw prey into the mouth
// in a single beat. Both clocks can be resumed partway through a meal.
export function ambushAt(a:Animal,tick:number){
  if(a.plan!=='forage'||a.act!=='enrich')return;
  const kind=preyFor(a.species);
  if(!kind)return;
  const crab=kind==='crab',t=(crab?CRAB_TICKS:SHRIMP_TICKS)+tick-a.actUntil;
  const ease=(at:number,length:number)=>{
    const u=clamp((t-at)/length,0,1);
    return u*u*(3-2*u);
  };
  const appear=ease(0,7);
  const approach=crab?ease(12,31):ease(15,14);
  const spread=crab?ease(12,20)-ease(39,8):0;
  const lunge=crab?ease(32,12)-ease(66,19):ease(31,4)-ease(41,18);
  const close=crab?ease(39,7)-ease(63,17):ease(30,4)-ease(35,4);
  const take=crab?ease(46,17):ease(32,3.5);
  const swallow=crab?ease(60,9):ease(35,3);
  const visible=appear*(1-swallow);
  const sideways=(1-take)*(1-close)*(.74*Math.sin(5.2*approach+.58)+.18*Math.sin(t*.507));
  return {kind,t,approach,spread,lunge,close,take,visible,sideways};
}
export type Ambush=NonNullable<ReturnType<typeof ambushAt>>;

export function huntingText(a:Animal,tick:number){
  const m=ambushAt(a,tick);
  if(!m)return isSalamander(a.species)?'Following a shrimp through the leaves':'Searching for crabs on the reef';
  if(m.kind==='shrimp')return m.t<31?'Stalking a freshwater shrimp':m.t<38?'Drawing in a shrimp':'Swallowing a shrimp';
  return m.t<16?'Watching a crab emerge':m.t<39?'Spreading its arms around a crab':
    m.t<60?'Trapping a crab in its web':'Feeding under its arms';
}
