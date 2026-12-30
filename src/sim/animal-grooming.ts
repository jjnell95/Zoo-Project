import type { Animal, Sim, SpeciesId } from '../core/types.ts';
import { ALLOGROOM, GROOM_TICKS, groomingFrame } from '../core/grooming.ts';
import { drawnSize } from '../core/bodies.ts';
import { SPECIES } from '../content/index.ts';
import { free, meet } from './meeting.ts';
import { yearsOld } from './animal-memory.ts';
import { HIDE_BELOW, HUNGRY } from './animal-mind.ts';
import { tileAt, wetAt } from './animal-nav.ts';

export const groomsOthers=(id:SpeciesId)=>ALLOGROOM.has(id);
const frame=(s:Sim,a:Animal)=>groomingFrame(a.sex==='m',Math.min(1,yearsOld(s,a)/SPECIES[a.species].maturity),a.species);
/** Within arm's length: the groomer reaches forward, its partner sits side on. */
export const groomingSpace=(s:Sim,groomer:Animal,partner:Animal)=>
  drawnSize(SPECIES[groomer.species].size)*(.27*frame(s,groomer)+.12*frame(s,partner));

function ready(s:Sim,a:Animal){
  return !a.sick&&!a.escaped&&a.composure>=HIDE_BELOW&&a.hunger>=HUNGRY&&a.energy>24&&
    !a.invitedTo&&!a.familyWith&&!a.displayWith&&!a.aloft&&!a.flight&&!a.ledge&&a.z<.04&&a.sedated<=s.state.tick;
}

/** Asks the nearest companion with nothing better to do, by distance and
 * then by id. Finding room for two is slow work in a large troop, so an
 * animal asks only one before it goes back to its own fur. */
export function groomTogether(s:Sim,a:Animal,peers:readonly Animal[],reach=4,tries=1){
  // An infant's arms are too short to groom anybody else.
  if(!groomsOthers(a.species)||!ready(s,a)||!free(a)||yearsOld(s,a)<SPECIES[a.species].maturity*.5)return false;
  const distance=(b:Animal)=>Math.hypot(a.x-b.x,a.y-b.y);
  const partners=peers.filter(b=>b.id!==a.id&&b.species===a.species&&b.exhibit===a.exhibit&&distance(b)<reach&&free(b)&&ready(s,b));
  return partners.sort((p,q)=>distance(p)-distance(q)||p.id-q.id).slice(0,tries)
    .some(b=>meet(s,a,b,peers,groomingSpace(s,a,b),'groom'));
}

function stop(s:Sim,a:Animal){
  a.groomWith = undefined;
  if(a.plan==='groom'||a.plan==='groomed'){
    a.act='idle';a.plan=null;a.actUntil=s.state.tick+14;a.tx=a.x;a.ty=a.y;
  }
}

/** End it for both when one is moved, frightened, hungry or called away,
 * when a fence comes between them, and when the time is up. */
export function checkGroom(s:Sim,a:Animal){
  const b=a.groomWith?s.d.byId.animal(a.groomWith):undefined;
  const settled=a.act==='groom'||a.act==='sit';
  if(!b||b.groomWith!==a.id||!(a.plan==='groom'&&b.plan==='groomed'||a.plan==='groomed'&&b.plan==='groom')||
    a.exhibit!==b.exhibit||a.species!==b.species||!groomsOthers(a.species)||!ready(s,a)||!ready(s,b)||
    a.actUntil<=s.state.tick||b.actUntil<=s.state.tick||
    settled&&(b.act!==(a.act==='groom'?'sit':'groom')||wetAt(s,tileAt(s,a.x,a.y))||
      Math.abs(Math.hypot(a.x-b.x,a.y-b.y)-(a.plan==='groom'?groomingSpace(s,a,b):groomingSpace(s,b,a)))>.17)){
    stop(s,a);if(b?.groomWith===a.id)stop(s,b);
    return;
  }
  if(settled)a.social=Math.min(100,a.social+.15);
  else if(a.act==='idle'){a.tx=b.x;a.ty=b.y;}
  return b;
}

/** The first to arrive waits. Then one turns its side to the other and
 * both keep the same clock until the last louse is out. */
export function joinGroom(s:Sim,a:Animal){
  const b=checkGroom(s,a);
  if(!b)return;
  a.tx=b.x;a.ty=b.y;a.act='idle';
  if(b.act!=='idle')return;
  const [groomer,partner]=a.plan==='groom'?[a,b]:[b,a];
  // Each stops within a step of its place. As they settle both shuffle to where the hands reach the fur.
  const apart=Math.hypot(partner.x-groomer.x,partner.y-groomer.y),step=apart>.01?(groomingSpace(s,groomer,partner)/apart-1)/2:0;
  const dx=(partner.x-groomer.x)*step,dy=(partner.y-groomer.y)*step;
  groomer.x-=dx;groomer.y-=dy;partner.x+=dx;partner.y+=dy;
  groomer.act='groom';partner.act='sit';
  groomer.tx=partner.x;groomer.ty=partner.y;
  const away=Math.atan2(partner.y-groomer.y,partner.x-groomer.x),turn=away+(partner.id%2?1:-1)*1.35;
  partner.tx=partner.x+Math.cos(turn);partner.ty=partner.y+Math.sin(turn);
  groomer.actUntil=partner.actUntil=s.state.tick+GROOM_TICKS;
  checkGroom(s,a);
}
