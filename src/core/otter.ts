import { clamp } from './grid.ts';
import type { Animal, PropId } from './types.ts';

export const shellfish=(id:PropId)=>id==='mussel_bed'||id==='urchin_pool';
export const SHELL_TICKS=184;
const ease=(t:number)=>{
  const v=clamp(t,0,1);
  return v*v*(3-2*v);
};

/** The diver gathers prey with its forepaws, tucks it against the
 * chest, turns over while rising and rests a stone on its belly.
 * Time runs on the animal's clock, including after a save or pause. */
export function shellAt(a:Animal,tick:number){
  if(a.species!=='sea_otter'||a.plan!=='forage'||a.act!=='enrich')return;
  const t=clamp(SHELL_TICKS+tick-a.actUntil,0,SHELL_TICKS);
  const ramp=(from:number,span:number)=>ease((t-from)/span);
  const dig=ramp(0,12)-ramp(24,12);
  const climb=ramp(31,53),turn=ramp(53,30);
  const lift=ramp(33,19)-ramp(53,24);
  const shell=ramp(18,6)-ramp(155,9);
  const stone=ramp(79,12)-ramp(157,14);
  // Four lifts with a shorter downstroke and a moment of contact.
  const k=t-92,phase=k%12;
  const tap=k>=0&&k<48?ease(phase/7)-ease((phase-7)/3):0;
  const impact=k>=0&&k<48?ease((phase-9)/.9)-ease((phase-10)/2):0;
  const open=ramp(136,8);
  const taste=ramp(141,12)-ramp(159,15);
  const chew=(ramp(151,3)-ramp(168,5))*(.5+.5*Math.cos(t*1.42));
  return {t,dig,climb,turn,lift,shell,stone,tap,impact,open,taste,chew};
}
export type ShellMotion=NonNullable<ReturnType<typeof shellAt>>;

export function shellActivity(a:Animal,tick:number){
  const q=shellAt(a,tick);
  if(!q)return 'Diving for shellfish';
  if(q.t<31)return 'Gathering shellfish on the seabed';
  if(q.t<85)return 'Carrying a shell to the surface';
  if(q.t<142)return 'Cracking a shell on a stone';
  if(q.t<167)return 'Eating the shellfish';
  return 'Floating on its back';
}

export type RaftRole='companion'|'mother'|'pup';
export interface Raft{
  peer:number;
  role:RaftRole;
  /** Which bank of the formation this swimmer approaches from. */
  side:-1|1;
  heading:number;
}
export const RAFT_TICKS=168;
export const OTTER_SIZE={len:1.25,young:.49,female:.89};
export const PAW_REACH=.268;

/** Both members of the raft use the same clock. The pup boards from
 * the side after its mother rolls over, then slides back into the water
 * before either animal can set off on another swim. */
export function raftAt(a:Animal,tick:number){
  if(a.plan!=='raft'||!a.raft||a.act!=='social')return;
  const t=clamp(RAFT_TICKS+tick-a.actUntil,0,RAFT_TICKS);
  const roll=ease(t/22);
  const close=ease((t-21)/23)-ease((t-132)/23);
  const tend=close*(.5-.5*Math.cos((t-47)*.158));
  const bob=Math.sin(t*.136)*.009*roll;
  return {t,roll,close,tend,bob,role:a.raft.role,side:a.raft.side};
}
export type RaftMotion=NonNullable<ReturnType<typeof raftAt>>;
