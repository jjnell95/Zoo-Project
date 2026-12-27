// Seated spectators track individual performers. Use the staged coordinates
// in the small pool, since the simulated swim is in the home aquarium.
import { angDiff, clamp, groundY } from '../core/grid.ts';
import { hash2 } from '../core/rng.ts';
import { segment, type ShowRun } from '../core/marine.ts';
import type { Sim } from '../core/types.ts';
import { P, reach } from './people-pose.ts';

type Location={x:number;y:number;z:number};
interface Watcher extends Location { key:number;heading:number }
export type OnStage=(id:number)=>Location|null;

const ease=(u:number)=>{u=clamp(u,0,1);return u*u*(3-2*u);};

/** Pose relative to the guest's seated heading. Pointing, waving and
 * looking up have individual delays. Hands carrying gifts stay still. */
export function audiencePose(s:Sim,run:ShowRun,body:Watcher,head:number,free:boolean,alpha:number,stage?:OnStage) {
  const {bill,performers}=run;
  if(!run.until||!performers.length)return;
  const t=s.state.tick-1+alpha-run.next;
  const choice=hash2(body.key,run.next,11),id=performers[Math.floor(choice*performers.length)];
  const actor=s.d.byId.animal(id);
  if(!actor)return;
  const tank=bill?.stage==='tank';
  const at=tank?{x:actor.x,y:groundY(s.state.world,actor.x,actor.y)+actor.z,z:actor.y}:stage?.(id);
  if(!at)return;
  const attention=ease((t-6)/6)*ease((run.until-run.next-t-1)/7);
  if(!attention)return;
  const dx=at.x-body.x,dz=at.z-body.z;
  const turn=clamp(angDiff(Math.atan2(dz,dx),body.heading),-.87,.87)*attention;
  const up=clamp(Math.atan2(at.y-head,Math.hypot(dx,dz)),-.51,.63);
  P.twist=turn*.24;
  P.look=P.look*(1-attention)+turn*.76;
  P.nod+=(up*.86-P.nod)*attention;
  if(!bill)return;
  const who=hash2(body.key,run.next,52);
  const cue=segment(bill,t-1.3-who*2.25);
  const phase=cue.progress;
  const excite=cue.act==='bow'?1:cue.act==='twist'||cue.act==='wave'?.78:
    cue.act==='look'||cue.act==='skim'?.51:0;
  if(!excite||hash2(body.key,cue.index,run.next)>excite)return;
  const w=ease((phase-.33)/.23)*ease((1-phase)/.25)*attention;
  P.lean+=w*.045;
  if(who>.63){
    // Follow the high arc with one hand.
    reach(P.L,w,1.46+up*.58,.04,turn,false);
  }else{
    const sweep=2.37+.26*Math.sin(t*.85+body.key*.42);
    reach(P.L,w,sweep,.2+.23*who,0,false);
    if(free&&who<.41)reach(P.R,w,sweep+.12,.26,0,false);
  }
}
