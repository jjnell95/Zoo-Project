// One animal grooming another. The sim and the drawing keep the same clock, read from the time both have left.
import type { Animal, SpeciesId } from './types.ts';
import { BABOON_FEMALE } from './bodies.ts';
import { clamp } from './grid.ts';

/** Species that settle down in pairs, one to groom and one to be groomed. */
export const ALLOGROOM=new Set<SpeciesId>(['hamadryas_baboon','tufted_capuchin','black_howler']);
export const GROOM_TICKS=190;

/** Drawn size beside a grown male. */
const frames={tufted_capuchin:{baby:.426,female:.883},black_howler:{baby:.355,female:.814},hamadryas_baboon:{baby:.36,female:BABOON_FEMALE}};
export const groomingScale=(id:SpeciesId)=>id==='tufted_capuchin'||id==='black_howler'?frames[id]:frames.hamadryas_baboon;
export const groomingFrame=(male:boolean,grown:number,id:SpeciesId='hamadryas_baboon')=>{
  const {baby,female}=groomingScale(id);
  return (baby+(1-baby)*grown)*(male?1:1+(female-1)*grown);
};
export const BABY=.36;

const ease=(u:number)=>{const q=clamp(u,0,1);return q*q*(3-2*q);};
export interface Tending {
  grooming:boolean;               // or else it is the one that sits still
  on:number;                      // 0..1, easing in at the start and out at the end
  t:number;                       // seconds since they settled
  taste:number;                   // 0..1 a hand on its way to the mouth with something it found
}
/** What the two are doing at a moment between ticks. */
export function tendingAt(a:Pick<Animal,'groomWith'|'plan'|'act'|'actUntil'>,tick:number):Tending|undefined{
  if(!a.groomWith||!(a.plan==='groom'&&a.act==='groom'||a.plan==='groomed'&&a.act==='sit'))return;
  const age=clamp(tick+GROOM_TICKS-a.actUntil,0,GROOM_TICKS),t=age/10,left=(GROOM_TICKS-age)/10;
  const u=t%6.2;
  return {grooming:a.plan==='groom',on:ease((t-.5)/1.1)*ease(left/.8),t,taste:ease((u-4.5)/.45)*(1-ease((u-5.4)/.5))};
}
