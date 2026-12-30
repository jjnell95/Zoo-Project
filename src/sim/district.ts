// A district dresses existing objects by ID, with no replacement, cost or
// new path graph. Blueprints copy the clothes, never a foreign district ID.
import { PAVING,DISTRICT_NAME,DISTRICT_LIMIT,type District,type DistrictOrder,type Plan,type Finish } from '../core/district.ts';
import { cleanText } from '../core/text.ts';
import type { Building,Command,GameState,Outcome } from '../core/types.ts';
import { readBlend,type GardenMix } from '../core/plant-mix.ts';
import { canDesign,isFacade,facadeKey } from '../content/architecture.ts';
import { isCoat,paintable,tidyCoat } from '../content/paints.ts';
import { PROP_IDS } from '../content/ids.ts';
import type { Edit,SimCore } from './sim-core.ts';
import { DENSITIES,PALETTE_SIZE } from './planting.ts';
import { isLayout } from './planting-layout.ts';
import { dress,same } from './paint.ts';

export const linkedTo=(z:GameState,id:number)=>z.districts?.find(d=>d.buildings.includes(id));
const plants=new Set<string>(PROP_IDS);
const named=(v:unknown,n=32)=>typeof v==='string'&&v.length>0&&v===cleanText(v,n);
function mixOK(g:GardenMix){
  return !!g&&named(g.name)&&[3,5,7].includes(g.width)&&typeof g.density==='string'&&Object.hasOwn(DENSITIES,g.density)&&
    (g.layout===undefined||isLayout(g.layout))&&Array.isArray(g.ids)&&g.ids.length>0&&g.ids.length<=PALETTE_SIZE&&
    new Set(g.ids).size===g.ids.length&&g.ids.every(id=>plants.has(id))&&
    (g.blend===undefined||same(g.blend,readBlend(g.blend,g.ids)));
}
const validStyle=(style:Finish)=>!!style&&named(style.name,64)&&isFacade(style.facade)&&!style.facade.sign&&isCoat(style.paint);
const unique=(list:number[],limit:number)=>Array.isArray(list)&&list.length<=limit&&list.every(Number.isSafeInteger)&&new Set(list).size===list.length;
function issue(z:GameState,q:Plan,sites:Map<number,Building>){
  if(!q||!named(q.name,DISTRICT_NAME))return 'Give this district a short name.';
  if(!validStyle(q.style))return 'Choose a Workshop style and two valid colors.';
  if(!PAVING.includes(q.paving))return 'Choose a paving finish.';
  if(q.garden!==undefined&&!mixOK(q.garden))return 'Choose a valid planting mix.';
  if(!unique(q.buildings,sites.size)||q.buildings.some(id=>{
    const b=sites.get(id);return !b||!paintable(b.def);
  }))return 'Choose buildings and fittings that can be painted.';
  const here=new Set(q.buildings);
  if(!unique(q.held,here.size)||q.held.some(id=>!here.has(id)))return 'Only linked buildings can keep individual designs.';
  if(!unique(q.paths,z.world.path.length)||q.paths.some(t=>!z.world.path[t]))return 'Choose existing paths for the district.';
}
export function follows(b:Building,s:Finish){
  return same(b.paint,tidyCoat(s.paint))&&(!canDesign(b.def)||facadeKey(b.facade)===facadeKey(s.facade));
}
export function validDistricts(z:GameState){
  const list=z.districts;
  if(list===undefined)return true;
  if(!Array.isArray(list)||list.length>DISTRICT_LIMIT)return false;
  const sites=new Map(z.buildings.map(b=>[b.id,b]));
  const ids=new Set<number>(),names=new Set<string>(),linked=new Set<number>(),paths=new Set<number>();
  for(const d of list){
    if(issue(z,d,sites)||!Number.isInteger(d.id)||d.id<1||d.id>DISTRICT_LIMIT||ids.has(d.id)||names.has(d.name.toLowerCase()))return false;
    ids.add(d.id);names.add(d.name.toLowerCase());
    const keep=new Set(d.held);
    for(const id of d.buildings){
      if(linked.has(id)||!keep.has(id)&&!follows(sites.get(id)!,d.style))return false;
      linked.add(id);
    }
    for(const t of d.paths){if(paths.has(t))return false;paths.add(t);}
  }
  return true;
}
type Work={id:number;paint:Building['paint'];facade:Building['facade']};
export type DistrictPreview=Outcome&{
  district?:District;changes:Work[];freed:number[];added:number[];
};
const refuse=(reason:string):DistrictPreview=>({ok:false,reason,cost:0,changes:[],freed:[],added:[]});
/** Shared by the batch preview, its model portraits and the command. */
export function seeDistrict(z:GameState,{id,plan}:DistrictOrder):DistrictPreview{
  const list=z.districts??[],old=list.find(d=>d.id===id);
  if(!old&&id!==0)return refuse('This district is no longer here.');
  if(plan===null)return old?{ok:true,cost:0,changes:[],freed:[...old.buildings],added:[]}:refuse('Select a district to unlink.');
  if(!old&&list.length>=DISTRICT_LIMIT)return refuse('There is room for '+DISTRICT_LIMIT+' districts in one park.');
  const sites=new Map(z.buildings.map(b=>[b.id,b]));
  const error=issue(z,plan,sites);if(error)return refuse(error);
  const now=new Set(plan.buildings),before=new Set(old?.buildings),held=new Set(plan.held),paths=new Set(plan.paths);
  for(const other of list){
    if(other===old)continue;
    if(other.name.toLowerCase()===plan.name.toLowerCase())return refuse('A district already has that name.');
    if(other.buildings.some(i=>now.has(i))||other.paths.some(t=>paths.has(t)))return refuse('Unlink these pieces from '+other.name+' first.');
  }
  // A single building can be the start of a whole district. An empty
  // existing district is still a reusable style after the last shop moves.
  if(!old&&!now.size&&!paths.size)return refuse('Pick buildings or a stretch of path on the map.');
  const changes:Work[]=[];
  for(const i of now){
    const b=sites.get(i)!;
    if(held.has(i)||follows(b,plan.style))continue;
    const facade=canDesign(b.def)?{...plan.style.facade,sign:b.facade?.sign??''}:undefined;
    changes.push({id:i,paint:tidyCoat(plan.style.paint),facade});
  }
  const added=plan.buildings.filter(i=>!before.has(i)),freed=[...before].filter(i=>!now.has(i));
  let serial=id;
  if(!old){serial=1;while(list.some(d=>d.id===serial))serial++;}
  const district:District={id:serial,name:plan.name,style:structuredClone(plan.style),
    buildings:[...plan.buildings],held:[...plan.held],paving:plan.paving,paths:[...plan.paths],
    ...(plan.garden?{garden:structuredClone(plan.garden)}:{})};
  if(old&&same(district,old)&&!changes.length)return {ok:false,cost:0,reason:'All changes applied.',district,changes,added,freed};
  return {ok:true,cost:0,district,changes,added,freed};
}
function replace(z:GameState,ed:Edit,next:District[]){
  dress(()=>z,'districts',next.length?next:undefined).build!(ed);
}
export function planDistrict(c:SimCore,cmd:DistrictOrder){
  const z=c.state,p=seeDistrict(z,cmd);
  if(!p.ok)return {ok:false,cost:0,reason:p.reason};
  return {ok:true,cost:0,build:(ed:Edit)=>{
    if(cmd.plan){
      const sites=new Map(z.buildings.map(b=>[b.id,b]));
      ed.districtSites=cmd.plan.buildings.map(id=>{
        const b=sites.get(id)!;
        return {id,tile:b.y*z.world.w+b.x,def:b.def};
      });
    }
    for(const v of p.changes){
      const find=()=>c.d.byId.building(v.id);
      if(v.facade)dress(find,'facade',v.facade).build!(ed);
      dress(find,'paint',v.paint).build!(ed);
    }
    const list=z.districts??[];
    replace(z,ed,p.district?(cmd.id?list.map(d=>d.id===cmd.id?p.district!:d):[...list,p.district]):list.filter(d=>d.id!==cmd.id));
  }};
}
/** An edit to the sign alone is retained without breaking the style.
 * A new color, restored original or changed architecture is an override.
 * A demolition cannot transfer a link to the next owner of a tile. */
export function reconcileDistricts(z:GameState,ed:Edit,cmd:Command){
  const {paths,buildingsOut}=ed.touched;
  if(!z.districts||cmd.type==='district'||!paths.size&&!buildingsOut.length&&
      cmd.type!=='paint'&&cmd.type!=='renovate'&&cmd.type!=='stamp')return;
  const sites=new Map(z.buildings.map(b=>[b.id,b]));
  const moved=(id:number)=>ed.movedLinks?.get(id)??id;
  const repaved=new Set<number>();
  if(cmd.type==='path'||cmd.type==='stamp')for(const b of ed.bytes){
    if(b.a===z.world.path&&b.was!==b.a[b.i])repaved.add(b.i);
  }
  let change=false;
  const next=z.districts.map(d=>{
    const buildings=d.buildings.map(moved).filter(i=>sites.has(i));
    const keep=new Set(d.held.map(moved)),held=buildings.filter(i=>keep.has(i)||!follows(sites.get(i)!,d.style));
    const saved=d.paths.filter(t=>z.world.path[t]&&!repaved.has(t));
    if(same(buildings,d.buildings)&&saved.length===d.paths.length&&same(held,d.held))return d;
    change=true;
    return {...d,buildings,held,paths:saved};
  });
  if(change)replace(z,ed,next);
}
/** Shift is the only operation that moves a stretch of path. A copy
 * made with the blueprint tool is independent until explicitly linked. */
export function shiftPaving(z:GameState,ed:Edit,move:Map<number,number>){
  if(!z.districts||!move.size)return;
  const dest=new Set(move.values());
  replace(z,ed,z.districts.map(d=>({...d,paths:d.paths.filter(t=>move.has(t)||!dest.has(t)).map(t=>move.get(t)??t)})));
}
