import { galleryTiles } from '../core/gallery.ts';
import { fitsRefuge } from './refuges.ts';
// Making room inside an existing exhibit. The ordinary building order
// still prices and levels the site. These checks are specific to a
// furnished enclosure with animals, gates and other active equipment.
import { BUILDINGS, BUILDING_IDS, PROPS, SPECIES } from '../content/index.ts';
import type { Building, BuildingId, Command, Exhibit, Outcome, Sim, SpeciesDef } from '../core/types.ts';
import { DIRS, edgeTiles, tileEdges } from '../core/grid.ts';
import { isPost } from '../core/treetops.ts';
import { springSides } from '../core/springs.ts';
import { shelterFor } from '../core/shelter.ts';
import { homeSpecies } from './coastal.ts';
import { exhibitSpecies } from './adoption.ts';
import { buildingTiles, tileOf } from './derive.ts';
import { animalTiles } from './resize-exhibit.ts';
import { wallsOf } from './animal-nav.ts';
import { likedToys } from './suitability.ts';
import { previewGround } from './preview-care.ts';
import { waterAt } from './world.ts';
import { bedRadius } from './tank-bed.ts';
import { courseFor, reserveCourse, BLOCKED } from './lure-lane.ts';
import { springWarning } from './spring-access.ts';

export type Furnish=Extract<Command,{type:'furnish'}>;

export function likesFixture(sp:SpeciesDef,id:BuildingId){
  const def=BUILDINGS[id];
  return def.shelter?shelterFor(sp,def):likedToys(sp.id).includes(id);
}
// Made on the first question: while the modules are still loading, the tastes may not be there yet.
let dual:Set<BuildingId>|undefined;
const forSwimmers=(id:BuildingId)=>(dual??=new Set(Object.values(SPECIES).filter(sp=>sp.water==='aquatic').flatMap(sp=>likedToys(sp.id)))).has(id);

export function fixture(id:BuildingId,tank:boolean){
  const b=BUILDINGS[id];
  return (b.role==='shelter'||b.role==='enrich')&&!isPost(id)&&
    (tank?b.place==='tank'||forSwimmers(id):b.place==='exhibit');
}

export function furnishingMenu(s:Sim,e:Exhibit){
  const herd=s.d.animalsIn(e.id);
  const residents=exhibitSpecies(e,herd).map(id=>homeSpecies(id,e.tank));
  const stock=BUILDING_IDS.filter(id=>fixture(id,e.tank)&&s.unlocked(BUILDINGS[id]));
  const match=(id:BuildingId)=>residents.filter(sp=>likesFixture(sp,id));
  const installed=s.state.buildings.filter(b=>s.d.exhibitAt[tileOf(s.state.world,b)]===e.id&&fixture(b.def,e.tank));
  return {stock,installed,residents,herd,match};
}

/** Both an approach and use reserve the fixture. This is checked again
 * on a delayed undo, when somebody might have moved in. */
export function busy(s:Sim,b:Building){
  const w=s.state.world,keys=buildingTiles(w,b);
  const e=s.d.exhibitAt[keys[0]];
  for(const a of s.d.animalsIn(e)){
    if(a.haven?.site===b.id||a.gather?.lodge===b.id||a.invitedTo===b.id||a.current?.at===b.id||
      ((a.plan==='toy'||a.plan==='shelter')&&keys.includes(tileOf(w,{x:a.tx,y:a.ty})))||
      keys.includes(tileOf(w,a)))return 'Wait for '+a.name+' to finish here.';
  }
  if(s.state.staff.some(p=>p.task.type==='repair'&&p.task.id===b.id||keys.includes(tileOf(w,p))))
    return 'Wait for the staff member to finish here.';
}

export function floorLocks(s:Sim,e:Exhibit,old?:Building){
  const w=s.state.world,locks=new Map<number,string>(),lanes=new Set<number>();
  if(e.aviary)for(const t of galleryTiles(w.w,e.aviary))locks.set(t,'Keep the aviary boardwalk clear.');
  if(e.gallery)for(const t of galleryTiles(w.w,e.gallery))locks.set(t,'Keep the aquarium passage clear.');
  for(const [t,name] of animalTiles(s,s.d.animalsIn(e.id)))locks.set(t,'Wait for '+name+' to move away.');
  for(const p of s.state.staff)locks.set(tileOf(w,p),'Leave room for the staff member here.');
  if(e.gate>=0)for(const t of edgeTiles(w,e.gate))locks.set(t,'Leave the service gate clear.');
  for(const t of [e.foodAt,e.feedingSpot])if(t!==undefined&&t>=0)locks.set(t,'Keep the feeding spot clear.');
  for(const b of s.state.buildings)if(b.def==='lure_reel'&&b!==old&&s.d.exhibitAt[tileOf(w,b)]===e.id)
    reserveCourse(s,b,lanes);
  for(const t of lanes)locks.set(t,'Leave the chase course clear.');
  return locks;
}

/** Openings facing an adjoining habitat or a fence never count. */
export function openings(s:Sim,e:Exhibit,b:Building){
  const w=s.state.world;
  const steps=b.def==='hot_spring'?springSides(w,b.x,b.y).map(q=>q[1]):
    wallsOf(w,b).front.filter(edge=>!w.barrier[edge]).map(edge=>edgeTiles(w,edge)[b.rot===0||b.rot===3?1:0]);
  return steps.filter(t=>t>=0&&s.d.exhibitAt[t]===e.id&&!s.d.buildingAt[t]&&
    (e.tank?!s.d.propsAt.get(t)?.some(p=>bedRadius(PROPS[p.def])>0):
      (!waterAt(w,t)||b.def==='hot_spring')&&!s.d.propsAt.get(t)?.some(p=>PROPS[p.def].size===2)));
}

function routes(s:Sim,e:Exhibit,swim:boolean){
  const w=s.state.world,at=s.d.buildingAt,district=new Map<number,number>();
  const open=(t:number)=>s.d.exhibitAt[t]===e.id&&(swim||!waterAt(w,t))&&
    (!at[t]||s.d.byId.building(at[t])?.def==='mud_wallow')&&
    !s.d.propsAt.get(t)?.some(p=>PROPS[p.def].kind==='rock'&&PROPS[p.def].size===2);
  for(const start of e.tiles){
    if(district.has(start)||!open(start))continue;
    district.set(start,start);
    const queue=[start];
    for(let i=0;i<queue.length;i++){
      const t=queue[i],edges=tileEdges(w,t%w.w,Math.floor(t/w.w));
      for(let k=0;k<4;k++){
        if(w.barrier[edges[k]])continue;
        const [x,y]=DIRS[k],next=t+x+y*w.w;
        if(x&&Math.abs(next%w.w-t%w.w)>1||district.has(next)||!open(next))continue;
        district.set(next,start);queue.push(next);
      }
    }
  }
  return district;
}

export function preservesAccess(s:Sim,e:Exhibit,cmd:Furnish,quote:Outcome,old?:Building){
  const result=previewGround(s,cmd,quote);
  if(!result?.incoming)return 'Choose a spot inside the exhibit.';
  const {preview:p,incoming:b}=result;
  const ids=exhibitSpecies(e,s.d.animalsIn(e.id));
  const swimmers=e.tank?ids.map(id=>homeSpecies(id,true)):[];
  if(BUILDINGS[b.def].shelter&&!openings(p,e,b).length)
    return e.tank?'Turn the opening toward clear water inside the tank.':'Turn the door toward open, dry ground inside this exhibit.';
  if(e.tank&&BUILDINGS[b.def].shelter)for(const sp of swimmers){
    if(shelterFor(sp,BUILDINGS[b.def])&&!fitsRefuge(p,e.id,sp,b))
      return 'Leave space for '+sp.name+' to swim in. Turn the opening away from rocks and coral.';
  }
  if(b.def==='hot_spring'){
    const issue=springWarning(p,b);
    if(issue)return issue;
  }
  if(b.def==='lure_reel'&&!courseFor(p,b))return b.course?'The chosen chase course would be blocked. Turn the reel or move it.':BLOCKED;
  for(const q of s.state.buildings){
    if(q===old||s.d.exhibitAt[tileOf(s.state.world,q)]!==e.id)continue;
    if((BUILDINGS[q.def].shelter||q.def==='hot_spring')&&openings(s,e,q).length&&!openings(p,e,q).length)
      return 'Keep the entrance to '+BUILDINGS[q.def].name+' clear.';
    if(e.tank&&BUILDINGS[q.def].shelter)for(const sp of swimmers){
      if(shelterFor(sp,BUILDINGS[q.def])&&!fitsRefuge(p,e.id,sp,q)&&fitsRefuge(s,e.id,sp,q))
        return 'Keep room for '+sp.name+' at the entrance to '+BUILDINGS[q.def].name+'.';
    }
  }
  if(e.tank||b.def==='mud_wallow')return;
  const swim=!!ids.length&&ids.every(id=>homeSpecies(id,false).water==='swim');
  const before=routes(s,e,swim),after=routes(p,e,swim),link=new Map<number,number>();
  for(const [t,start] of before){
    const end=after.get(t);
    if(end===undefined)continue;
    if(link.has(start)&&link.get(start)!==end)return 'Leave a route around the building so the animals can cross the exhibit.';
    link.set(start,end);
  }
  if(after.size<2)return 'Leave room for the animals to move.';
}
