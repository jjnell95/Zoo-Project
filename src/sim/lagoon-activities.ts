import { walksOnBed } from '../core/marine.ts';
import type { Animal, Exhibit, Sim, SpeciesId } from '../core/types.ts';
import { BOUND, GAMES } from '../core/breach.ts';
import { angDiff } from '../core/grid.ts';
import { bodyFor } from './animal-mind.ts';
import { depthAt, straight } from './animal-nav.ts';

const bottom:Partial<Record<SpeciesId,string>>={
  giant_salamander:'Walk on the stream bed',epaulette:'Walk on fins',blue_ring:'Crawl across the reef',octopus:'Crawl across the reef',
  spiny_lobster:'Explore the seabed',atlantic_horseshoe_crab:'Search the sand',spider_crab:'Walk on the bottom',axolotl:'Walk among plants',frogfish:'Walk on fins',
  eurypterus:'Walk along the bottom',
};

export function lagoonActions(a:Animal,list:{key:string;label:string}[]){
  const id=a.species,walk=bottom[id];
  if(walk)list.push({key:'walkBed',label:walk});
  if(walk&&!walksOnBed(id)){
    const label=id==='axolotl'||id==='giant_salamander'?'Swim up':id==='blue_ring'||id==='octopus'?'Jet through water':'Swim off the reef';
    list.push({key:'fins',label});
  }
  if(GAMES[id]?.[1])list.push({key:'breach',label:id==='spinner_dolphin'?'Spinning leap':
    id==='mako'?'Make a racing leap':id==='arowana'?'Surface jump':id==='thresher'?'Whip and leap':'Breach the surface'});
}

/** Check the actual tank outline and space for a landing before the
 * animal commits. Keep walks short enough for an octopus or frogfish. */
export function lagoonRoute(s:Sim,e:Exhibit,a:Animal,key:string):string|(()=>void){
  const walk=key==='walkBed',breach=key==='breach';
  const w=s.state.world.w,body=bodyFor(s,a);
  let best=-Infinity,x=0,y=0;
  const length=body.fore+body.aft;
  const min=breach?Math.max(2.75,1.65*length):.78;
  const aim=walk?2.265:breach?Math.max(length*3,5.25):4.547;
  for(const t of e.tiles){
    const i=t%w+.5,j=Math.floor(t/w)+.5;
    const dx=i-a.x,dy=j-a.y,d=Math.hypot(dx,dy);
    if(d<min||(!breach&&d>aim+1.53))continue;
    const clear=depthAt(s,t);
    const turn=Math.abs(angDiff(a.heading,Math.atan2(dy,dx)));
    const score=Math.min(1,clear)*.617-turn*.491-Math.abs(d-aim)*.417;
    if(score<=best)continue;
    const nose=breach?body.fore:0;
    if(!straight(s,a.x,a.y,i+dx*nose/d,j+dy*nose/d,0,0))continue;
    x=i;y=j;best=score;
  }
  if(best===-Infinity)return breach?'Leave a longer stretch of open water for the landing.':'There is no clear route from here.';
  return ()=>{
    a.tx=x;a.ty=y;a.tz=breach?1.284:walk?.033:.64;
    a.plan=breach?'breach':'roam';a.act=breach?'play':walk?'walk':'swim';
    a.actUntil=s.state.tick+(breach?BOUND+4:walk?259:176);
  };
}
