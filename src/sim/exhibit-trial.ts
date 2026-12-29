import { diveIssue, diveRoute } from './diving.ts';
import { gateTiles } from './staff-nav.ts';
import { tickStaff } from './staff.ts';
import type { Sim } from '../core/types.ts';
import { TICKS_PER_MONTH } from '../core/types.ts';
import type { Blueprint } from '../core/blueprint.ts';
import { SANDBOX, SPECIES } from '../content/index.ts';
import { createSim } from './sim.ts';
import { happinessTarget, moveAnimals } from './animals.ts';
import { suitability } from './suitability.ts';
import { plannedArrival } from './community.ts';
import { maskFor, region, standable } from './animal-nav.ts';
import { bodyFor, setOut } from './animal-mind.ts';
import { drinkingEdge, drinkingPlaces, drinks } from './waterhole.ts';
import { feedingSite } from './feeding-spot.ts';
import { waterAt } from './world.ts';
import { activitiesFor, tryActivity } from './animal-activities.ts';

/** A fresh zoo for this drawing only. Build and adopt through the same
 * commands a player would use. No callbacks, save slots or undo stack
 * are shared with the park, even if the editor was opened mid-game. */
export function tryExhibit(park:Sim, print:Blueprint) {
  const room=print.rooms[0],ids=room?.community??(room?.species?[room.species]:[]);
  if(!ids.length)return 'Choose animals for this exhibit first.';
  const size=Math.max(36,Math.max(print.w,print.h)+16);
  const {climate,startMonth,tick,colors}=park.state;
  const s=createSim({scenario:{...SANDBOX,setup:undefined,startMonth},climate,size:[size,size],
    seed:4132,freeBuild:true,allResearch:true,zooName:park.state.zooName});
  if(colors)s.state.colors=structuredClone(colors);
  s.state.tick=tick%(TICKS_PER_MONTH*12);
  const x=Math.floor((size-print.w)/2),y=Math.floor((size-print.h)/2);
  const stamp=s.apply({type:'stamp',print:structuredClone(print),x,y,rot:0});
  if(!stamp.ok)return stamp.reason??'Check the layout of this exhibit.';
  const e=s.state.exhibits[0];
  if(!e)return 'The fence must enclose an exhibit.';
  for(const id of ids){
    const {cmd,reason}=plannedArrival(s,e,id);
    if(!cmd)return SPECIES[id].name+' · '+(reason||'Cannot place this group.');
    const buy=s.apply(cmd);
    if(!buy.ok)return buy.reason??'No room for this group.';
  }
  // Start exploring as soon as the view opens. Stagger the first
  // decisions so a whole herd does not step off on the same frame.
  const animals=s.state.animals;
  animals.forEach((a,i)=>{
    // The whole group must be present before scoring space and company.
    a.suitability=suitability(s,a).score;
    a.happiness=happinessTarget(a,e.dirt,false);
    a.actUntil=s.state.tick+i*2;
  });
  const xs=e.tiles.map(t=>t%size),ys=e.tiles.map(t=>Math.floor(t/size));
  const left=Math.min(...xs),right=Math.max(...xs)+1,top=Math.min(...ys),bottom=Math.max(...ys)+1;
  const center={x:(left+right)/2,y:(top+bottom)/2,side:(right-left+bottom-top)/Math.SQRT2};
  const step=()=>{
    s.state.tick++;
    moveAnimals(s);
    const p=s.state.staff[0];
    if(p&&(p.diveFor||p.task.type==='dive'))tickStaff(s);
  };
  // Show why access to the food matters. Animals choose their routes and
  // finish a dive, flight or other activity on their own.
  const suitable=(t:number)=>s.d.exhibitAt[t]===e.id&&!s.d.buildingAt[t]&&!s.d.propsAt.get(t)?.length&&
    (e.tank||(!waterAt(s.state.world,t)&&ids.every(id=>standable(s,t,maskFor(SPECIES[id],false)))));
  const feed=(tile?:number)=>{
    if(tile===undefined){
      const distance=(t:number)=>Math.hypot(t%size+.5-center.x,Math.floor(t/size)+.5-center.y);
      tile=e.feedingSpot!==undefined&&suitable(e.feedingSpot)?e.feedingSpot:
        e.tiles.filter(suitable).sort((a,b)=>distance(a)-distance(b))[0];
    }
    if(tile===undefined||!suitable(tile))return e.tank?'Choose open water in the tank.':'Choose clear, dry ground inside the fence.';
    e.foodAt=tile;e.food=animals.length;
    for(const a of animals){
      if(a.act==='eat')continue;
      a.hunger=34;
      // The previous food target may be across the exhibit. Reroute
      // walkers as well as swimmers before they can eat at the old spot.
      if(a.plan==='feed'){a.plan=null;a.actUntil=s.state.tick;}
    }
    return '';
  };
  const pool=()=>!e.tank&&!!region(s,e.id)?.shore.some(t=>drinkingEdge(s,t,e.id));
  const drink=(id:number)=>{
    const a=s.d.byId.animal(id),r=region(s,e.id);
    if(!a||!r||!pool()||!drinks(SPECIES[a.species]))return 'Add a fresh water pool under Terrain first.';
    if(a.act==='drink'||a.plan==='drink')return '';
    if(a.plan==='bank'||a.brood||a.displayWith||a.familyWith||a.groomWith||a.aloft||a.flight||a.z>.1||a.act==='sleep'||a.act==='eat'||a.plan==='feed'||a.invitedTo)
      return 'Let '+a.name+' finish first.';
    const sp=SPECIES[a.species];
    const sites=drinkingPlaces(s,a,sp,r,animals,bodyFor(s,a),(x,y)=>-Math.hypot(x-a.x,y-a.y));
    if(!sites.some(q=>setOut(s,a,sp,'drink',q.x,q.y)))
      return 'No open bank for '+a.name+'. Leave clear ground beside fresh water.';
    a.hunger=90;
    return '';
  };
  const mealSite=()=>{
    const {reason}=feedingSite(s,e,e.foodAt);
    if(reason)return {reason};
    return {tile:e.foodAt%size-x+(Math.floor(e.foodAt/size)-y)*print.w};
  };
  const diving=e.tank&&!diveIssue(s,e)&&!!diveRoute(s,e,0,false);
  const activities=(id:number)=>{
    const a=s.d.byId.animal(id);
    const choices=a?activitiesFor(s,a):[];
    if(diving)choices.push({key:'diver',label:'Invite a diver'});
    return choices;
  };
  const perform=(id:number,key:string)=>{
    const a=s.d.byId.animal(id);
    if(a&&diving&&key==='diver'){
      if(!s.state.staff.length){
        const t=gateTiles(s,e).out;
        const hire=s.apply({type:'hire',role:'aquarist',x:t%size+.5,y:Math.floor(t/size)+.5});
        if(!hire.ok)return hire.reason??'Clear a place by the service ladder.';
      }
      const check=s.apply({type:'dive',exhibit:e.id});
      return check.ok?'':check.reason??'The biologist is busy.';
    }
    return a?tryActivity(s,a,key):'Choose an animal first.';
  };
  return {sim:s,center,step,feed,pool,drink,mealSite,activities,perform};
}
export type ExhibitTrial=Exclude<ReturnType<typeof tryExhibit>,string>;
