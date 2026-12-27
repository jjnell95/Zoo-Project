// Use the same clock for swimming, the close-up pose and the show editor.
// All acts meet just below the surface, travelling at the same pace.
import type { SpeciesId } from '../core/types.ts';
import { TANK_DEPTH } from '../core/types.ts';
import { clamp } from '../core/grid.ts';
import { segment, type MarineProgram } from '../core/marine.ts';

const TAU = Math.PI * 2;
const smooth = (n:number) => { const a=clamp(n,0,1); return a*a*(3-2*a); };
const ease = (t:number) => t-Math.sin(TAU*t)/TAU;
const spins = new Set<string>(['dolphin','commerson','pacific_dolphin','spinner_dolphin']);
export interface DisplayPose {
  z:number; // height over the bottom of the tank
  travel:number; // integrated swim time, for a continuous turn through every transition
  roll:number; rise:number; pitch?:number;
}
export function displayPose(p: MarineProgram, id: SpeciesId, time:number, i:number, n:number): DisplayPose {
  const cue=segment(p,time), u=cue.progress, h=Math.sin(Math.PI*u)**2;
  const seal=id==='sea_lion'||id==='harbor_seal'||String(id)==='fur_seal';
  const leap=seal?.72:id==='beluga'?.91:id==='orca'?1.53:1.21;
  const base=TANK_DEPTH-.105;
  let z=base, travel=time, roll=0, rise=0, pitch:number|undefined;
  // A submerged stroke builds speed, the body clears the water on a
  // parabolic arc, then the nose cuts in and the tail follows it down.
  function breach(t:number, high:number, duration:number) {
    if (t<0 || t>1) return;
    const air=clamp((t-.26)/.48,0,1);
    if (t<.26 || t>.74) {
      const a=Math.min(t,1-t)/.26;
      z-=high*.56*Math.sin(a*Math.PI)**2;
    } else z+=high*4*air*(1-air);
    pitch=Math.atan2(4*high*(1-2*air),.48*duration*.19)*smooth((t-.135)/.17)*smooth((.865-t)/.17);
  }
  switch (cue.act) {
    case 'parade':
      z+=.095*h+.038*h*Math.sin(TAU*(u*2-i/n));
      break;
    case 'wave':
      breach((u-(n===1?.18:.36*i/(n-1)))/.64,leap*.87,cue.ticks*.64);
      break;
    case 'sound':
      z-=h*1.38;
      pitch=-.82*Math.sin(u*TAU);
      break;
    case 'look':
      rise=smooth((u-.1)/.24)*smooth((.9-u)/.24);
      z+=rise*(seal?.21:.29)+h*.046*Math.sin(TAU*2*u);
      pitch=rise*(1.32+.075*Math.sin(TAU*u*2));
      roll=rise*.28*Math.sin(TAU*u);
      // Pause at the crest and make up the distance on entry and exit.
      travel+=Math.sin(TAU*u)*cue.ticks*.95/TAU;
      break;
    case 'roll':
      z+=.064*h;
      roll=TAU*ease(u)*(i%2?-1:1);
      break;
    case 'skim':
      breach((u*2)%1,leap*.46,cue.ticks*.5);
      break;
    case 'twist':
      breach(u,leap,cue.ticks);
      roll=spins.has(id)?TAU*ease(clamp((u-.24)/.52,0,1))*(String(id)==='spinner_dolphin'?2:1):1.36*h;
      break;
    case 'bow':
      breach(u,leap*1.16,cue.ticks);
      break;
    default:
      z-=.72*(cue.index===-1?1-smooth(u):smooth(u));
  }
  return {z, travel, roll, rise, pitch};
}
