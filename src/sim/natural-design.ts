// Favor habitat features over equipment where the group's care allows it.
// All comparisons run on independent drawings, including the mixed-species
// checks. Hand-placed objects, cleared tiles and painted ground are kept.
import { isTreetop } from '../core/treetops.ts';
import { BUILDINGS, PROPS, TERRAIN, TERRAIN_IDS, soilType } from '../content/index.ts';
import { forageMenus } from '../core/foraging.ts';
import { idx, tx, ty } from '../core/grid.ts';
import type { Sim, SpeciesDef, TerrainId } from '../core/types.ts';
import { arrange, type Layout } from './arrange-exhibit.ts';
import { BATHERS, ROLLERS } from './animal-ground.ts';
import { soundPrint, standTiles } from './blueprint.ts';
import { designSpecies } from './coastal.ts';
import { manualPlant, plantingOptions } from './exhibit-plants.ts';
import { habitatPrint, type Enclosure } from './habitat-print.ts';
import { furnishings } from './habitats.ts';
import { plannedCare } from './planned-care.ts';

function paints(sp:SpeciesDef):TerrainId[]{
  const choices:TerrainId[]=[];
  if(sp.diet==='grazer')choices.push('pasture','tall_grass');
  if(BATHERS.has(sp.id))choices.push('wallow');
  if(ROLLERS[sp.id])choices.push('wind_sand');
  return choices;
}

function siteChoices(p:Enclosure,{frame,print}:Layout){
  const skip=new Set(print.stands.flatMap(b=>standTiles(print,b)));
  for(const q of p.arrangement?.plants??[])skip.add(idx(print,frame.x+Math.floor(q.x*frame.w),frame.y+Math.floor(q.y*frame.h)));
  const planted=new Set(print.plants.map(q=>idx(print,Math.floor(q.x),Math.floor(q.y))));
  const out:{key:number;tile:number;soil:TerrainId;rank:number}[]=[];
  for(let i=0;i<frame.w*frame.h;i++){
    const x=tx(frame,i),y=ty(frame,i),t=idx(print,x+frame.x,y+frame.y);
    const soil=print.soil[t];
    if(!soil||skip.has(t)||p.feedingSpot&&x===p.feedingSpot.x&&y===p.feedingSpot.y)continue;
    const rank=(planted.has(t)?6:0)+Math.abs((x+.5)/frame.w-.35)+Math.abs((y+.5)/frame.h-.53);
    out.push({key:i,tile:t,soil,rank});
  }
  return out.sort((l,r)=>l.rank-r.rank);
}

function plan(sim:Sim,p:Enclosure,layout=habitatPrint(sim,p)){
  if(!layout||!soundPrint(layout.print))return;
  const scores=plannedCare(sim,layout.print);
  const count=(sp:SpeciesDef)=>scores.get(sp.id)?.parts.find(q=>q.key==='enrichment')?.activities?.length??0;
  return {p,layout,scores,count};
}

type Option=NonNullable<ReturnType<typeof plan>>;
function keepsCare(before:Option,after:Option){
  for(const [id,a] of before.scores){
    const b=after.scores.get(id);
    if(!b||b.score<a.score-1e-5)return false;
    for(const q of a.parts){
      if(q.key==='foliage'||q.key==='rocks'||q.key==='relief')continue;
      if((b.parts.find(v=>v.key===q.key)?.score??100)<q.score-1e-5)return false;
    }
  }
  const original=before.layout.print,result=after.layout.print;
  if(before.p.feedingSpot&&original.rooms[0].feedingSpot!==result.rooms[0].feedingSpot)return false;
  if(before.p.course&&original.stands.some(b=>b.course)&&!result.stands.some(b=>b.course))return false;
  for(const place of before.p.arrangement?.plants??[]){
    const {frame}=before.layout;
    const x=frame.x+Math.floor(place.x*frame.w),y=frame.y+Math.floor(place.y*frame.h);
    const present=(q:typeof original)=>q.plants.some(v=>Math.floor(v.x)===x&&Math.floor(v.y)===y&&(!place.id||v.def===place.id));
    if(present(original)!==present(result))return false;
  }
  for(const place of before.p.arrangement?.furnishings??[]){
    const at=(q:Option)=>q.layout.print.stands.filter(b=>b.def===place.id)[place.index];
    const a=at(before),b=at(after);
    if(a&&(!b||b.x!==a.x||b.y!==a.y))return false;
  }
  return true;
}

export function livingPlan(s:Sim,p:Enclosure){
  const residents=designSpecies(p);
  const start=plan(s,structuredClone(p));
  if(!start)return;
  let best=start;
  const {toys}=furnishings(s,residents);
  const changes:string[]=[];
  const available=plantingOptions(s,residents,start.layout.print.soil);
  for(const sp of residents){
    if(isTreetop(sp.id))continue;
    const wants=(q?:Option)=>!!q&&q.count(sp)>best.count(sp)&&keepsCare(start,q)&&keepsCare(best,q);
    const eats=forageMenus([sp.id])[0];
    if(eats){
      const water=sp.water==='aquatic';
      const sources=available.filter(q=>eats(q.id));
      const sites=siteChoices(best.p,best.layout);
      let tries=0;
      for(const {tile,soil} of sites){
        const food=sources.filter(v=>eats(v.id,water||!!TERRAIN[soil].water)&&manualPlant(s,residents,v,soil));
        if(!food.length)continue;
        const q=food[tries%food.length];
        const planted=arrange(s,best.p,best.layout,{plant:q.id},tile);
        if(typeof planted!=='string'){
          const alternative=plan(s,{...best.p,arrangement:planted.arrangement},planted.layout);
          if(alternative&&wants(alternative)){
            changes.push(PROPS[q.id].name);best=alternative;break;
          }
        }
        if(++tries>=5)break;
      }
    }
    if(sp.water==='aquatic')continue;
    for(const ground of paints(sp)){
      const {frame}=best.layout;
      const old=best.p.paint;
      if(old&&(frame.w!==old.w||frame.h!==old.h))break;
      const sites=siteChoices(best.p,best.layout).filter(q=>!old?.tiles[q.key]&&soilType(q.soil)===soilType(ground));
      if(!sites.length)continue;
      const paint={w:frame.w,h:frame.h,tiles:old?old.tiles.slice():new Uint8Array(frame.w*frame.h)};
      const center=sites[0].key;
      for(const {key} of sites){
        const d=Math.abs(tx(frame,key)-tx(frame,center))+Math.abs(ty(frame,key)-ty(frame,center));
        if(d<=1)paint.tiles[key]=1+TERRAIN_IDS.indexOf(ground);
      }
      const q=plan(s,{...best.p,paint});
      if(q&&wants(q)){changes.push(TERRAIN[ground].name);best=q;}
    }
  }

  // Spare a course, a specific arrangement or anything a player added by hand.
  const removed:string[]=[];
  if(!p.toys&&residents.some(sp=>best.count(sp))){
    let installed=toys.filter(id=>best.layout.print.stands.some(q=>q.def===id));
    for(const id of installed.slice().reverse()){
      if(id==='lure_reel'&&p.course||id==='hot_spring'||id==='browse_rack'||p.arrangement?.furnishings.some(q=>q.id===id))continue;
      const left=installed.filter(v=>v!==id);
      const q=plan(s,{...best.p,toys:left});
      if(q&&residents.every(sp=>q.count(sp)>=best.count(sp))&&keepsCare(start,q)&&keepsCare(best,q)){
        removed.push(BUILDINGS[id].name);installed=left;best=q;
      }
    }
  }
  if(best===start)return;
  return {design:best.p,changes,removed,layout:best.layout};
}
