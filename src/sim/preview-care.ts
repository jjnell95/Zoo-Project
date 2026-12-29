import { turnCourse } from '../core/lure.ts';
import type { Building, Command, Exhibit, Outcome, Prop, Sim, SpeciesId, Suitability } from '../core/types.ts';
import { BUILDINGS, PROPS, SPECIES, TERRAIN } from '../content/index.ts';
import { growsOn } from '../core/roots.ts';
import { buildingTiles, tileOf } from './derive.ts';
import { terrainIndex, tilesAt } from './world.ts';
import { forecast, groupForecast, FELT } from './suitability.ts';

export interface Change {
  species:SpeciesId;
  before:number;
  after:number;
  reason:string;
}
export interface CarePreview {
  exhibit:number;
  plan:boolean;
  rows:Change[];
}

export function assess(s:Sim,e:Exhibit,who=new Set(s.d.animalsIn(e.id).map(a=>a.species))) {
  if(!who.size)return groupForecast(s,e);
  return new Map([...who].map(id=>[id,forecast(s,e.id,id,0)]));
}

/** The most affected need in the direction the score moves. */
function reason(a:Suitability,b:Suitability){
  const sign=Math.sign(b.score-a.score);
  let amount=0,why='';
  for(const p of b.parts){
    const old=a.parts.find(q=>q.key===p.key);
    if(!old)continue;
    const swing=(p.score-old.score)*p.weight*sign;
    if(swing>amount){amount=swing;why=p.label;}
  }
  return why;
}

/** A read-only view of the proposed ground, props and buildings. Only
 * the changed layers are copied. Use the accepted subset of a stroke,
 * including any automatic leveling or loss of plants under a new pond.
 * The real assessment reads this view with its own, short-lived caches. */
export function previewGround(s:Sim,cmd:Command,quote:Outcome) {
  if(!quote.ok || !s.state.exhibits.length)return;
  const w=s.state.world,bad=new Set(quote.bad),areas=new Set<number>();
  const mark=(t:number)=>{const e=s.d.exhibitAt[t];if(e)areas.add(e);};
  switch(cmd.type){
    case 'terrain':case 'bulldoze':
      for(const t of cmd.tiles)if(!bad.has(t))mark(t);
      break;
    case 'sculpt':break;
    case 'prop':for(const p of quote.planting??[])mark(tileOf(w,p));break;
    case 'furnish':case 'building':for(const t of buildingTiles(w,cmd))mark(t);break;
    case 'removeBuilding':{
      const old=s.d.byId.building(cmd.id);
      if(old)for(const t of buildingTiles(w,old))mark(t);
      break;
    }
    default:return;
  }
  if(quote.earth)for(const [v] of quote.earth)for(const t of tilesAt(w,v))mark(t);
  if(!areas.size)return;

  const world={...w}, state={...s.state,world}, d={...s.d};
  const preview:Sim=Object.assign(Object.create(s),{state,d});
  const remove=new Set<number>(),removedProps=new Set<number>(),placed:Prop[]=[];
  function clear(t:number,keep?:(p:Prop)=>boolean){
    const list=d.propsAt.get(t);
    if(!list?.length)return;
    if(d.propsAt===s.d.propsAt)d.propsAt=new Map(d.propsAt);
    const left=list.filter(p=>{
      if(keep?.(p))return true;
      removedProps.add(p.id);return false;
    });
    if(left.length)d.propsAt.set(t,left);
    else d.propsAt.delete(t);
  }
  if(quote.earth?.length) {
    world.heights=w.heights.slice();
    for(const [v,height] of quote.earth)world.heights[v]=height;
  }
  if(quote.soils?.length){
    world.terrain=w.terrain.slice();
    for(const [t,id] of quote.soils)world.terrain[t]=terrainIndex(id);
  }
  let incoming:Building|undefined;
  if(cmd.type==='terrain'){
    world.terrain=w.terrain.slice();
    const paints=new Map(cmd.tiles.map((t,i)=>[t,cmd.soils?.[i]??cmd.terrain]));
    for(const [t,id] of paints){
      if(bad.has(t)||w.terrain[t]===terrainIndex(id))continue;
      world.terrain[t]=terrainIndex(id);
      if(!s.d.byId.exhibit(s.d.exhibitAt[t])?.tank)clear(t,p=>growsOn(PROPS[p.def],TERRAIN[id].water??null));
    }
  }
  if(cmd.type==='prop'){
    d.propsAt=new Map(d.propsAt);
    for(const spot of quote.planting??[]){
      const t=tileOf(w,spot),p={...spot,id:state.nextId++};
      placed.push(p);
      d.propsAt.set(t,[...d.propsAt.get(t)??[],p]);
    }
  }
  if(cmd.type==='building'&&cmd.from!==undefined)remove.add(cmd.from);
  if(cmd.type==='building'||cmd.type==='furnish'){
    const old=cmd.type==='furnish'&&cmd.from!==undefined?s.d.byId.building(cmd.from):undefined;
    if(old)remove.add(old.id);
    incoming=old&&old.def===cmd.def?relocated(old,cmd):newStructure(state.nextId++,cmd);
    if(!BUILDINGS[cmd.def].onPath)for(const t of buildingTiles(w,cmd))clear(t);
  }
  if(cmd.type==='removeBuilding')remove.add(cmd.id);
  if(cmd.type==='bulldoze'){
    for(const t of cmd.tiles){
      if(bad.has(t))continue;
      if(cmd.what!=='buildings'&&cmd.what!=='paths')clear(t);
      const id=d.buildingAt[t];
      if(id&&cmd.what!=='props'&&cmd.what!=='paths')remove.add(id);
    }
  }
  if(removedProps.size||placed.length)
    state.props=state.props.filter(p=>!removedProps.has(p.id)).concat(placed);
  if(incoming || remove.size){
    d.buildingAt=d.buildingAt.slice();
    state.buildings=state.buildings.filter(b=>!remove.has(b.id));
    for(const id of remove){
      const old=s.d.byId.building(id);
      if(old)for(const t of buildingTiles(w,old))d.buildingAt[t]=0;
    }
    if(incoming){
      state.buildings.push(incoming);
      for(const t of buildingTiles(w,incoming))d.buildingAt[t]=incoming.id;
    }
    d.byId={...s.d.byId,building:id=>id===incoming?.id?incoming:remove.has(id)?undefined:s.d.byId.building(id)};
  }
  return {preview,areas,incoming};
}

export function previewCare(s:Sim,cmd:Command,quote:Outcome,all=false):CarePreview[]{
  const change=previewGround(s,cmd,quote);
  if(!change)return [];
  const {preview,areas}=change;
  const out:CarePreview[]=[];
  for(const id of areas){
    const ex=s.d.byId.exhibit(id);
    if(!ex)continue;
    const who=new Set(s.d.animalsIn(id).map(a=>a.species));
    if(!who.size&&!ex.intended&&!ex.community&&!ex.groups)continue;
    const before=assess(s,ex,who),after=assess(preview,ex,who);
    const rows=[...before].map(([species,old])=>{
      const next=after.get(species)!;
      return {species,before:old.score,after:next.score,reason:reason(old,next)};
    });
    if(all||rows.some(x=>Math.abs(x.after-x.before)>FELT))out.push({exhibit:id,plan:!who.size,rows});
  }
  return out;
}

/** Keep the animal's own work on the roof and the player's paint,
 * condition and chase course. Its coordinates remain local to the reel. */
export function relocated(b:Building,{x,y,rot}:Pick<Building,'x'|'y'|'rot'>):Building{
  const next={...b,x,y,rot};
  if(b.course)next.course=turnCourse(b.course,((rot-b.rot+4)%4) as Building['rot']);
  return next;
}

/** The new building used for both the preview and actual placement. */
export function newStructure(id:number,{def,x,y,rot}:Pick<Building,'def'|'x'|'y'|'rot'>):Building{
  return {id,def,x,y,rot,price:BUILDINGS[def].price??0,open:true,condition:100,queue:0,used:0,income:0,incomeLast:0,litterLoad:0};
}
