import type { Animal, Building, GuestGroup, Sim } from '../core/types.ts';
import { SPECIES } from '../content/index.ts';
import { watchPosition, watchSubject, WATCH_RAILS } from '../core/watch.ts';
import { sightings } from './exposure.ts';
import { NOTICE } from './paths.ts';
import { saw } from './guest-day.ts';
import { feel, stamp, type Visit } from './guest-memory.ts';

type WatchSite=Pick<Building,'x'|'y'|'rot'|'def'>;

/** Watch only the animal in front of the instruments. The normal viewing
 * ray accounts for terrain, planting, fences, distance and hiding. */
export function atRail(s:Sim,b:WatchSite,slot:number){
  const {x,y,dx,dy}=watchPosition(b,slot);
  return sightings(s,x,y,true).filter(({animal:a,clarity})=>{
    if(!a.exhibit||a.escaped||clarity<NOTICE||!watchSubject(b.def,a.species))return false;
    if(s.d.byId.exhibit(a.exhibit)?.viewPlan?.pace==='pause')return false;
    const forward=dx*(a.x-x)+dy*(a.y-y),across=dy*(a.x-x)-dx*(a.y-y);
    return forward>.38&&Math.abs(across)<forward*1.43+.56;
  });
}

/** The planner and inspector use the clearest sighting across all rails.
 * A visible animal can appear at several telescopes at once. */
export function watchViews(s:Sim,b:WatchSite){
  const views=new Map<number,{animal:Animal;clarity:number}>();
  for(let i=0;i<WATCH_RAILS.length;i++)for(const view of atRail(s,b,i)){
    const id=view.animal.id,previous=views.get(id);
    if(!previous||previous.clarity<view.clarity)views.set(id,view);
  }
  return [...views.values()].sort((a,b)=>b.clarity-a.clarity||a.animal.id-b.animal.id).map(v=>v.animal);
}

export function watchVisit(s:Sim,b:Building,g:GuestGroup,v:Visit){
  if(!b.open||v.line||v.seen.length||s.state.tick-v.looked<5)return;
  const p=watchPosition(b,v.slot);
  if(Math.hypot(p.x-g.x,p.y-g.y)>.18)return;
  v.looked=s.state.tick;
  const views=atRail(s,b,v.slot);
  const best=views.find(q=>g.loves.includes(q.animal.species))??views.find(q=>!g.seen.includes(q.animal.species))??views[0];
  if(!best)return;
  const a=best.animal,id=a.species,first=!g.seen.includes(id),group=SPECIES[id].group;
  v.seen.push(id);v.best=best.clarity;
  if(first){
    g.seen.push(id);
    stamp(s,g,v,group==='cryptid'?'discovery':group,id);
  }
  saw(s,g,v,a.exhibit,id,first);
  const whale=b.def==='whale_watch';
  const display=whale?a.act==='play'||a.act==='fish':
    a.plan==='observe'||a.act==='eat'||a.act==='run'||a.act==='fish'||a.act==='fly';
  // A family can share a journal even if only one person bought a turn.
  const admitted=Math.min(g.members.length,v.railUsers??g.members.length);
  const count=admitted*v.parties,counts=s.state.counters,key=whale?'whaleSightings':'predatorSightings';
  counts[key]=(counts[key]??0)+count;
  b.watch={visitors:(b.watch?.visitors??0)+count,species:id,tick:s.state.tick,display};
  g.learning=Math.min(100,g.learning+(display?16:8));
  feel(g,(display?8:4)+(g.loves.includes(id)?3:0));
  g.thought=whale?'We spotted '+a.name+' through the telescope!':'Look, there’s '+a.name+' just beyond the reeds!';
  g.thoughtTone=1;
}
