import { clamp } from './grid.ts';
import type { Animal } from './types.ts';

export const CLAM_TICKS=99,CLAM_FEED=69;
export const clamFood=(a:Animal)=>a.species==='walrus'&&a.plan==='forage';

/** The pulse clock is part of the animation and the simulation. A pause,
 * reload, or a return to the wildlife camera resumes the same mouthful. */
export function clamAt(a:Animal,tick:number){
  if(!clamFood(a)||a.act!=='enrich')return;
  const t=CLAM_TICKS+tick-a.actUntil;
  const ease=(from:number,duration:number)=>{
    const u=clamp((t-from)/duration,0,1);
    return u*u*(3-2*u);
  };
  const down=ease(1,22)-ease(73,25);
  const probe=ease(13,9)-ease(49,10);
  const puff=(at:number)=>ease(at,2)-ease(at+2,5);
  const sift=puff(24)+puff(35)+puff(46);
  const draw=ease(56,8),take=ease(62,7);
  const tip=down*(.064+.026*Math.cos(.389*t)*probe-.033*sift-.042*(draw-take)+.111*take);
  const sweep=.109*probe*Math.sin((t-14)*.32);
  const shell=ease(32,18)*(1-ease(74,12));
  return {t,down,probe,sift,draw,take,tip,sweep,shell};
}
export type ClamMeal=NonNullable<ReturnType<typeof clamAt>>;

export function clamAction(a:Animal,tick:number){
  const pose=clamAt(a,tick);
  if(!pose)return 'Looking for buried clams';
  return pose.t<23?'Feeling for a clam with its whiskers':pose.t<55?'Blowing sand off a clam':
    pose.t<70?'Drawing a clam from its shell':'Leaving the shell on the seabed';
}
