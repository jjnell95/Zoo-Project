import { BUILDINGS,SPECIES,SPECIES_IDS } from '../content/index.ts';
import { idx,tx,ty } from '../core/grid.ts';
import { inRange } from './exhibits.ts';
import { roomTiles } from './blueprint.ts';
import type { Neighbor } from './neighbor-sites.ts';
import type { AnimalGroup, Sim, SpeciesId } from '../core/types.ts';
import { arrivalSex, starterGroup } from './adoption.ts';
import { pinniped } from './coastal.ts';
import { gridFor, newEnclosure, spaceForGroup, type Enclosure } from './habitat-print.ts';
import { measureSite, type SiteMark } from './park-footprint.ts';
import { plannedCare } from './planned-care.ts';

export interface GapChoice {
  id:SpeciesId;
  tank:boolean;
  shore:boolean;
  count:number;
  need:number;
  min:number;
  max:number;
  wanted:boolean;
  present:boolean;
}

export function adultGroup(id:SpeciesId,count:number){
  const g:AnimalGroup={males:0,females:0,youngMales:0,youngFemales:0};
  for(let i=0;i<count;i++){
    if(arrivalSex(i,count,'f',false,id)==='m')g.males++;else g.females++;
  }
  return {[id]:g};
}

export function gapCapacity(id:SpeciesId,area:number){
  const sp=SPECIES[id],min=Math.max(1,sp.groupMin);
  const needed=(n:number)=>spaceForGroup(id,[],adultGroup(id,n));
  if(needed(min)>area)return;
  let max=min,limit=sp.groupMax;
  while(max<limit){
    const n=Math.ceil((max+limit)/2);
    if(needed(n)<=area)max=n;else limit=n-1;
  }
  const count=Math.min(max,starterGroup(sp));
  return {min,max,count,need:needed(count)};
}

/** A fast shortlist for the footprint. A lone animal is only suggested
 * for species which can live alone. Count every animal as fully grown.
 * A shore and a tank are distinct choices for the same pinniped. */
export function gapChoices(s:Sim,area:number,home:'tank'|'land'|'either'='either'){
  const wanted=new Set(s.state.design?.wishlist);
  const present=new Set(s.state.animals.map(a=>a.species));
  const choices:GapChoice[]=[];
  for(const id of SPECIES_IDS){
    const sp=SPECIES[id];
    if(home==='tank'&&sp.water!=='aquatic'||home==='land'&&sp.water==='aquatic'&&!pinniped(id))continue;
    const size=gapCapacity(id,area);
    if(!size||!s.canBuy(id).ok)continue;
    const info={id,...size,wanted:wanted.has(id),present:present.has(id)};
    const aquatic=sp.water==='aquatic';
    if(!aquatic||home!=='land')choices.push({...info,tank:aquatic,shore:false});
    if(pinniped(id)&&home!=='tank')choices.push({...info,tank:false,shore:true});
  }
  return choices.sort((a,b)=>Number(b.wanted)-Number(a.wanted)||Number(a.present)-Number(b.present)||
    b.need-a.need||SPECIES[a.id].name.localeCompare(SPECIES[b.id].name));
}

export interface GapSite {plan:Enclosure;mark:SiteMark}

/** Only geometry and the public approach transfer. Rebuild the habitat
 * for this resident without changing the original authored draft. */
export function gapPlan(s:Sim,site:GapSite,q:GapChoice,count=q.count){
  if(!Number.isInteger(count)||count<q.min||count>q.max||!s.canBuy(q.id).ok)return;
  const {plan:p,mark}=site;
  const plan=newEnclosure(s,q.id);
  if(q.shore!==!!plan.shore){
    delete plan.window;delete plan.fence;
  }
  plan.shore=q.shore;
  plan.filter=false;
  const drawing=gridFor(p);
  plan.drawing=drawing;
  plan.width=drawing.w;plan.depth=drawing.h;
  plan.groups=adultGroup(q.id,count);
  plan.walk=p.walk;plan.wide=p.wide;plan.edging=p.edging;plan.surface=p.surface;
  plan.sign=p.sign;plan.lamps=p.lamps;plan.benches=p.benches;
  return {plan,mark};
}

/** Test the nearest point of the new floor in world coordinates. The
 * working plant can be outside the current map or across another tank. */
export function filtration(s:Sim,site:Neighbor){
  const {cmd,preview:p}=site;
  if(!p.rooms[0]?.salinity)return;
  if(p.stands.some(b=>BUILDINGS[b.def].role==='filter'))return 'Included';
  const tiles=roomTiles(p,p.rooms[0]).map(i=>idx(s.state.world,cmd.x+tx(p,i),cmd.y+ty(p,i)));
  return s.state.buildings.some(b=>BUILDINGS[b.def].role==='filter'&&b.open&&
    inRange(s.state.world,b,{tiles}))?'Existing filter in reach':'Add a filter nearby';
}

/** Finalists must fit at the intended coordinates. This checks the
 * enclosure, furniture, connected viewing panels and proposed guests'
 * route against the same construction quote as Build here. */
export function checkGap(s:Sim,site:GapSite,q:GapChoice,count=q.count){
  const choice=gapPlan(s,site,q,count);
  if(!choice)return 'Choose an available adult group.';
  let fit=measureSite(s,choice.plan,choice.mark);
  if(typeof fit==='string')return fit;
  if(q.tank&&s.unlocked(BUILDINGS.filtration_plant)&&filtration(s,fit.site)==='Add a filter nearby'){
    const withFilter={...choice.plan,filter:true};
    const complete=measureSite(s,withFilter,choice.mark);
    // Leave an otherwise usable space available for an aquarium with
    // a separate plant. Never clear extra foliage without a decision.
    if(typeof complete!=='string'&&complete.site.clearing<=fit.site.clearing){
      choice.plan=withFilter;fit=complete;
    }
  }
  if(fit.need>fit.area)return 'This group needs more room.';
  const care=plannedCare(s,fit.site.preview).get(q.id);
  if(!care)return 'Choose a habitat with a complete fence.';
  return {choice,fit,care};
}
