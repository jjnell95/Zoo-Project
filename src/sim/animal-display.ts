import { isSwan } from '../core/waterfowl.ts';
import { groundDancer } from '../core/display-ground.ts';
import type { Animal, Sim, SpeciesId } from '../core/types.ts';
import { DUET_TICKS } from '../core/wildlife.ts';
import { free, meet } from './meeting.ts';
import { kinship } from './animal-memory.ts';
import { canPair, waitingFor } from './breeding.ts';
import { HIDE_BELOW, HUNGRY } from './animal-mind.ts';
import { tileAt, wetAt } from './animal-nav.ts';

export const dancers=(id:SpeciesId)=>groundDancer(id)||isSwan(id);
export const fanTail=(id:SpeciesId)=>id==='peafowl'||id==='wild_turkey';
const spacing=(id:SpeciesId)=>isSwan(id)?1.54:id==='blue_footed_booby'?1.2:1.94;

function ready(s:Sim,a:Animal) {
  return a.composure>=HIDE_BELOW&&a.hunger>=HUNGRY&&a.energy>24&&
    !a.invitedTo&&!a.familyWith&&!a.aloft&&!a.flight&&a.z<.04&&a.sedated<=s.state.tick&&!waitingFor(s,a);
}

export function dance(s:Sim,a:Animal,peers:readonly Animal[]) {
  if(!dancers(a.species)||!ready(s,a)||!free(a))return false;
  const distance=(b:Animal)=>Math.hypot(a.x-b.x,a.y-b.y);
  const partners=peers.filter(b=>b.species===a.species&&a.sex!==b.sex&&a.exhibit===b.exhibit&&
    canPair(a,b)&&free(b)&&ready(s,b)&&distance(b)<10&&kinship(s,a.id,b.id)===0);
  return partners.sort((p,q)=>distance(p)-distance(q)||p.id-q.id).some(b=>meet(s,a,b,peers,spacing(a.species),'court'));
}

function stop(s:Sim,a:Animal) {
  a.displayWith = undefined;
  if(a.plan==='court'){
    a.act='idle';a.plan=null;a.actUntil=s.state.tick+14;a.tx=a.x;a.ty=a.y;
  }
}

/** Clean up both sides on a transfer, interrupted route, end of a
 * performance, or a change in the breeding plan. */
export function checkDisplay(s:Sim,a:Animal){
  const b=a.displayWith?s.d.byId.animal(a.displayWith):undefined;
  if(!b||b.displayWith!==a.id||a.plan!=='court'||b.plan!=='court'||a.exhibit!==b.exhibit||
    b.species!==a.species||a.sex===b.sex||!dancers(a.species)||!canPair(a,b)||!ready(s,a)||!ready(s,b)||
    a.actUntil<=s.state.tick||b.actUntil<=s.state.tick||
    (a.act==='court'&&(b.act!=='court'||Math.abs(Math.hypot(a.x-b.x,a.y-b.y)-spacing(a.species))>.42||
      (!isSwan(a.species)&&wetAt(s,tileAt(s,a.x,a.y)))))){
    stop(s,a);if(b?.displayWith===a.id)stop(s,b);
    return;
  }
  if(a.act==='court'||a.act==='idle'){
    a.tx=b.x;a.ty=b.y;
    if(a.act==='court')a.social=Math.min(100,a.social+.15);
  }
  return b;
}

export function joinDisplay(s:Sim,a:Animal){
  const b=checkDisplay(s,a);
  if(!b)return;
  a.tx=b.x;a.ty=b.y;a.act='idle';
  if(b.act!=='idle')return;
  b.tx=a.x;b.ty=a.y;
  a.act=b.act='court';
  a.actUntil=b.actUntil=s.state.tick+DUET_TICKS;
  checkDisplay(s,a);
}
