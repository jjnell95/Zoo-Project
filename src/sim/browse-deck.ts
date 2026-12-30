import type { Sim, Building, Animal, Exhibit, GuestGroup, Staff } from '../core/types.ts';
import { BARRIER_IDS,SPECIES } from '../content/index.ts';
import { angDiff, edgeBetween, flat, inside, tx, ty } from '../core/grid.ts';
import { atDeck,BROWSE_GROUPS,BROWSE_PORTION,BROWSE_REST,BROWSE_TICKS,deckStop,LEAF_Z,RAIL_X,
  type Station,type BrowseDeck,type BrowseResult } from '../core/browse-deck.ts';
import { connected,doorTile } from './paths.ts';
import { maskFor,standable,tileAt,walkTo } from './animal-nav.ts';
import { grown } from './animal-memory.ts';
import { setOut,takeRation } from './animal-mind.ts';
import { holds } from './animal-escape.ts';

type Schedule=NonNullable<Building['feeding']>;
type Site={issue:string;room?:Exhibit;door:number};
export const deckLimit=(b:Building,usual:number)=>b.feeding?.deck?BROWSE_GROUPS:usual;
const at=(s:Sim,b:Station,u:number,z:number)=>{
  const p=atDeck(b,u,z);
  return inside(s.state.world,p.x,p.y)?tileAt(s,p.x,p.y):-1;
};
const clear=maskFor(SPECIES.giraffe,false);
/** The front belongs to the public, the back is flush with the exhibit.
 * Leave both panels at their ordinary strength, with a gap above them for
 * a browser. No gate, electrified wire, solid wall or moat at this rail. */
export function deckSite(s:Sim,b:Station,door=doorTile(s,b)):Site{
  const w=s.state.world;
  if(door<0||!w.path[door]||!connected(s,door))return {door,issue:'Connect the front of the talk to the entrance by path.'};
  const room=s.d.byId.exhibit(s.d.exhibitAt[at(s,b,.5,-1)]);
  if(!room||room.tank||room.aviary)return {door,issue:'Put the back of the station against a giraffe exhibit.'};
  const bad=(issue:string)=>({issue,door,room});
  for(const side of [-.5,.5]){
    const outer=at(s,b,side,0),first=at(s,b,side,-1),inner=at(s,b,side,-2);
    if(first<0||inner<0||s.d.exhibitAt[first]!==room.id||s.d.exhibitAt[inner]!==room.id)
      return bad('Keep two tiles of the same exhibit behind both panels.');
    const edge=edgeBetween(w,outer,first),name=BARRIER_IDS[w.barrier[edge]-1];
    if(edge===room.gate)return bad('Move the service gate away from the feeding rail.');
    if(name!=='glass_wall'&&name!=='heavy_timber'&&name!=='chain_link')
      return bad('Use glass panels, log fence or chain link behind the deck.');
    if(w.barrierCond[edge]<60)return bad('Repair the fence at the browse rail.');
    for(const t of [first,inner]){
      if(!flat(w,tx(w,t),ty(w,t))||!standable(s,t,clear)||s.d.buildingAt[t]||
         s.d.propsAt.get(t)?.length||w.path[t]||t===room.feedingSpot)
        return bad('Clear a level, dry two by two approach inside the fence. Keep feeders and plants to one side.');
    }
  }
  if(!s.d.animalsIn(room.id).some(a=>a.species==='giraffe'))return bad('Adopt a giraffe in the adjoining habitat.');
  const hold=holds(s,room.id,'giraffe');
  if(!hold.ok)return bad(hold.reason);
  return {room,door,issue:''};
}

export const guideHere=(s:Sim,p:Staff,f:Schedule)=>{
  const w=s.state.world;
  return p.state==='work'&&p.role==='educator'&&p.task.type==='talk'&&p.task.id===f.exhibit&&p.task.tile===f.tile&&
    (!p.assigned.length||p.assigned.includes(f.exhibit))&&f.tile>=0&&
    Math.hypot(p.x-tx(w,f.tile)-.5,p.y-ty(w,f.tile)-.5)<.72;
};
function guestHere(g:GuestGroup|undefined,b:Building,f:Schedule){
  return !!g&&g.goal.type==='building'&&g.goal.id===b.id&&g.state==='use'&&g.visit?.feeding===f.next&&!g.visit.line;
}
function atRail(g:GuestGroup,b:Building){
  const p=deckStop(b,0);
  return Math.hypot(g.x-p.x,g.y-p.y)<.12;
}
export function joinDeck(b:Building,g:GuestGroup){
  const d=b.feeding?.deck;
  if(!d||!g.members.some(m=>m.kind!=='child')||d.queue.includes(g.id)||d.queue.length>=BROWSE_GROUPS)return false;
  d.queue.push(g.id);
  return true;
}
const nose=(b:Station)=>atDeck(b,RAIL_X,LEAF_Z);
export const browseFeet=(b:Station,a:Animal)=>atDeck(b,RAIL_X,LEAF_Z-(a.sex==='m'?1.255:1.088));

function healthy(s:Sim,a:Animal){
  return a.species==='giraffe'&&grown(s,a)&&!a.escaped&&!a.sick&&a.health>=60&&a.energy>23&&
    a.sedated<=s.state.tick&&a.composure>=50&&a.hunger>43&&a.hunger<88;
}
function betweenMeals(s:Sim,a:Animal){
  return a.browsedAt!==undefined&&s.state.tick-a.browsedAt<BROWSE_REST;
}
function openToBrowse(s:Sim,a:Animal){
  if(!healthy(s,a)||betweenMeals(s,a)||a.invitedTo||a.offeredUntil&&a.offeredUntil>s.state.tick||
     a.groomWith||a.familyWith||a.displayWith||a.lure)return false;
  if(a.act==='eat')return a.plan==='browse'||a.plan==='graze';
  if(a.act==='walk')return a.plan==='roam'||a.plan==='herd'||a.plan==='browse'||a.plan==='graze';
  return a.act==='idle'&&a.plan!=='leave'&&a.plan!=='handfeed';
}
export function browseAvailability(s:Sim,b:Station,e:Exhibit){
  const herd=s.d.animalsIn(e.id).filter(a=>a.species==='giraffe');
  const choices=herd.filter(a=>openToBrowse(s,a)).map(a=>{
    const p=browseFeet(b,a);
    return {a,p,d:walkTo(s,tileAt(s,a.x,a.y),tileAt(s,p.x,p.y),clear)};
  }).filter(q=>Number.isFinite(q.d)).sort((a,b)=>a.d-b.d||a.a.hunger-b.a.hunger||a.a.id-b.a.id);
  return {herd,choices,rest:herd.filter(a=>betweenMeals(s,a)).length};
}

// This program leaves a specific animal entirely alone once it opts out.
// Group and staff membership are references into the existing visit/task.
function stopAnimal(s:Sim,f:Schedule){
  const a=s.d.byId.animal(f.animal);
  if(a?.plan==='handfeed'){
    a.plan=null;
    if(a.act==='eat')a.actUntil=Math.min(a.actUntil,s.state.tick+5);
    else{a.act='idle';a.actUntil=s.state.tick+2;a.tx=a.x;a.ty=a.y;}
  }
}
export function endBrowse(s:Sim,f:Schedule,cancel?:BrowseResult){
  const d=f.deck;
  if(!d)return;
  stopAnimal(s,f);
  if(cancel&&d.phase!=='eating'){
    d.last=cancel;d.canceled++;
  }
  d.queue.length=0;d.phase='waiting';d.since=0;
}
function decline(s:Sim,f:Schedule,d:BrowseDeck,reason:BrowseResult){
  stopAnimal(s,f);
  f.animal=0;
  d.phase='talk';d.since=s.state.tick;d.last=reason;d.refused++;
}
function accept(s:Sim,b:Building,f:Schedule,e:Exhibit,d:BrowseDeck){
  if(e.food<BROWSE_PORTION)return decline(s,f,d,'ration');
  const {choices,herd,rest}=browseAvailability(s,b,e);
  for(const {a,p} of choices){
    if(!setOut(s,a,SPECIES.giraffe,'handfeed',p.x,p.y))continue;
    f.animal=a.id;d.phase='coming';d.since=s.state.tick;
    return;
  }
  decline(s,f,d,rest===herd.length?'rest':'declined');
}

export function tickBrowse(s:Sim,b:Building,f:Schedule,e:Exhibit,length:number){
  const d=f.deck!,now=s.state.tick,latest=f.next+length-BROWSE_TICKS-6;
  const front=d.queue[0];
  for(let i=d.queue.length-1;i>=0;i--)if(!guestHere(s.d.byId.group(d.queue[i]),b,f))d.queue.splice(i,1);
  if(d.phase==='talk'||d.phase==='eating')return;
  if(front&&front!==d.queue[0])return decline(s,f,d,'withdrawn');
  const g=s.d.byId.group(front);
  if(d.phase==='waiting'){
    if(now>f.next+22)return decline(s,f,d,'empty');
    if(g&&now>=f.next-44)accept(s,b,f,e,d);
    return;
  }
  const a=s.d.byId.animal(f.animal);
  if(!g?.members.some(m=>m.kind!=='child'))return decline(s,f,d,'withdrawn');
  if(!a||a.exhibit!==e.id||!healthy(s,a)||a.plan!=='handfeed')return decline(s,f,d,'quiet');
  if(e.food<BROWSE_PORTION)return decline(s,f,d,'ration');
  if(betweenMeals(s,a))return decline(s,f,d,'rest');
  const p=browseFeet(b,a);
  const q=nose(b);
  if(d.phase==='coming'&&now>latest)return decline(s,f,d,'late');
  if(a.act==='walk')return;
  if(a.act!=='idle')return decline(s,f,d,'quiet');
  a.tx=q.x;a.ty=q.y;
  a.actUntil=f.next+length;
  const next=Math.atan2(q.y-a.y,q.x-a.x);
  const aligned=Math.abs(angDiff(a.heading,next))<.09&&Math.hypot(a.x-p.x,a.y-p.y)<.122;
  if(d.phase==='coming'){
    if(!f.until||!aligned||!atRail(g,b))return;
    d.phase='offering';d.since=now;
    return;
  }
  if(!aligned||!atRail(g,b))return decline(s,f,d,'withdrawn');
  if(now-d.since<BROWSE_TICKS)return;
  // Only this transition consumes stock. Cooling down lives on the animal,
  // not on a building the player could replace to get another portion.
  if(!takeRation(s,a,BROWSE_PORTION))return decline(s,f,d,'ration');
  a.browsedAt=now;a.act='eat';a.actUntil=f.until;a.ateAt=now;
  d.phase='eating';d.since=now;d.last='shared';d.total++;
}

export function deckChecks(s:Sim,b:Building,f:Schedule,claims:Set<number>){
  const d=f.deck!;
  const a=f.animal?s.d.byId.animal(f.animal):undefined;
  if(d.since>s.state.tick||new Set(d.queue).size!==d.queue.length||d.queue.some(id=>!guestHere(s.d.byId.group(id),b,f)))return false;
  if((d.queue.length||f.until||f.animal)&&(!b.open||!f.guide||!f.exhibit))return false;
  if(f.guide&&(!s.d.byId.staff(f.guide)||!guideHere(s,s.d.byId.staff(f.guide)!,f)))return false;
  if(f.guide){
    const site=deckSite(s,b);
    if(site.room?.id!==f.exhibit||site.issue||f.tile!==site.door)return false;
  }
  if(d.phase==='waiting'||d.phase==='talk')return !f.animal;
  if(!f.animal||!a||claims.has(a.id)||a.exhibit!==f.exhibit||a.plan!=='handfeed'||a.species!=='giraffe'||!d.queue.length)return false;
  if(d.phase==='eating'&&(!f.until||a.browsedAt!==d.since||d.last!=='shared'))return false;
  if(d.phase==='offering'&&(!f.until||a.act!=='idle'))return false;
  claims.add(a.id);
  return true;
}
