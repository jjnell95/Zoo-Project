import { depthOf } from '../core/tank-depth.ts';
import { bodyOf, type Body } from '../core/bodies.ts';
// Enter through a real opening below the roof. Ordinary swimmers route
// over the shelter, and a reserved lane keeps two occupants apart.
import { BUILDINGS, SPECIES } from '../content/index.ts';
import { angDiff, clamp, edgeBetween, footprint, inside } from '../core/grid.ts';
import { type Animal, type Building, type Sim, type SpeciesDef } from '../core/types.ts';
import { shelterFor } from '../core/shelter.ts';
import { advance, keepIn, nudge, straight, tileAt, type Gait, type Region } from './animal-nav.ts';
import { bodyFor, live, served, starved } from './animal-mind.ts';
import { tankBed } from './tank-bed.ts';

type Spot={x:number;y:number};
const FRONT=[[0,1],[-1,0],[0,-1],[1,0]] as const;
const bottom=new Set(['giant_salamander','axolotl','blue_ring','epaulette','frogfish','octopus','atlantic_horseshoe_crab','spider_crab','spiny_lobster','bowmouth','eurypterus','motoro','wobbegong','bluespot']);
type Swimmer=Pick<Animal,'species'|'id'|'exhibit'>;
const level=(b:Building,a:Swimmer)=>b.def==='amphora'?.235:bottom.has(a.species)?.044:
  Math.min(.386,BUILDINGS[b.def].height*.262);
const backIn=(a:Animal)=>a.species==='octopus'||a.species==='blue_ring'||a.species==='moray'||a.species==='ribbon_eel';
function places(b:Building,lane:number){
  const def=BUILDINGS[b.def], [w,d]=footprint(def,b.rot);
  const [dx,dy]=FRONT[b.rot];
  const point=(q:number)=>({x:b.x+w*.5+dx*q-dy*lane,y:b.y+d*.5+dy*q+dx*lane});
  return {face:Math.atan2(dy,dx),inside:point(def.d*.117),front:point(def.d*.5+.53),back:point(-def.d*.5-.53)};
}
function clear(s:Sim,a:Swimmer,b:Building,door:Spot,berth:Spot,body:Body){
  const w=s.state.world;
  if(!inside(w,Math.floor(door.x),Math.floor(door.y)))return false;
  const t=tileAt(s,door.x,door.y);
  // The threshold is one tile in from this approach. The rest lies
  // entirely inside the shelter. A preview needn't rebuild zoo routing.
  const threshold=tileAt(s,door.x+Math.sign(berth.x-door.x),door.y+Math.sign(berth.y-door.y));
  if(s.d.exhibitAt[t]!==a.exhibit||s.d.buildingAt[t]||w.barrier[edgeBetween(w,t,threshold)])return false;
  const q={...door,id:a.id,z:level(b,a),exhibit:a.exhibit,heading:Math.atan2(berth.y-door.y,berth.x-door.x)};
  return tankBed(s,q,body,0,undefined,b.id).floor<q.z+.024;
}

function approaches(b:Building,body:Body){
  const w=BUILDINGS[b.def].w,width=w===1?.26:w===2?.482:.797;
  const n=Math.min(3,Math.max(1,Math.floor(width*2/(body.half*2+.182))));
  return (n===3?[1,0,2]:n===2?[0,1]:[0]).map(i=>((i+.5)/n-.5)*2*width);
}

/** Use adult dimensions even when the tank is still waiting for its
 * first occupants. Openings must remain usable as the young grow up. */
export function fitsRefuge(s:Sim,exhibit:number,sp:SpeciesDef,b:Building){
  const body=bodyOf(sp.id,sp.size);
  return approaches(b,body).some(lane=>{
    const p=places(b,lane);
    return clear(s,{exhibit,id:0,species:sp.id},b,p.front,p.inside,body);
  });
}

export function refuge(s:Sim,a:Animal,r:Region,site?:number){
  const sp=SPECIES[a.species],body=bodyFor(s,a);
  const dens=r.dens.filter(b=>(site===undefined||b.id===site)&&b.open&&b.condition>0&&shelterFor(sp,BUILDINGS[b.def]));
  const peers=s.d.animalsIn(a.exhibit);
  for(const b of dens.sort((p,q)=>Math.hypot(a.x-p.x,a.y-p.y)-Math.hypot(a.x-q.x,a.y-q.y))){
    const def=BUILDINGS[b.def];
    const used=peers.filter(o=>o!==a&&o.haven?.site===b.id);
    for(const lane of approaches(b,body)){
      if(used.some(o=>Math.abs(lane-o.haven!.lane)<body.half+bodyFor(s,o).half+.081))continue;
      const p=places(b,lane);
      if(!clear(s,a,b,p.front,p.inside,body))continue;
      const through=!backIn(a)&&def.w>1&&clear(s,a,b,p.back,p.inside,body);
      return ()=>{
        a.haven={site:b.id,stage:'approach',lane,through};
        a.plan='shelter';a.act='swim';a.tx=p.front.x;a.ty=p.front.y;a.tz=level(b,a);
        const distance=Math.hypot(a.x-p.front.x,a.y-p.front.y);
        a.actUntil=s.state.tick+161+Math.ceil(distance*52);
      };
    }
  }
}

/** Return true while in control of this swim. A removed or moved shelter
 * must never drag an animal with it, even if the game was reloaded. */
export function shelterSwim(s:Sim,a:Animal,peers:readonly Animal[],was:number){
  const job=a.haven;
  if(!job||a.plan!=='shelter')return false;
  const b=s.d.byId.building(job.site),sp=SPECIES[a.species],tick=s.state.tick;
  if(!b||!b.open||b.condition<=0||!shelterFor(sp,BUILDINGS[b.def]))return false;
  const p=places(b,job.lane);
  if(Math.hypot(a.tx-p.front.x,a.ty-p.front.y)>.01||!straight(s,p.front.x,p.front.y,p.inside.x,p.inside.y,0,0)||
      s.d.exhibitAt[tileAt(s,p.inside.x,p.inside.y)]!==a.exhibit)return false;
  const tired=starved(s,a)&&served(s,a);
  const canExit=job.stage==='rest'||job.stage==='enter';
  if(tick>=a.actUntil||tired&&job.stage!=='exit'){
    if(!canExit)return false;
    if(job.stage==='enter')job.through=false;
    job.stage='exit';a.actUntil=tick+172;a.act='swim';
  }
  const body=bodyFor(s,a);
  if(job.stage==='exit'&&job.through&&!clear(s,a,b,p.back,p.inside,body))job.through=false;
  const speed=clamp(sp.speed*.118,.043,.114);
  const g:Gait={mask:0,body,speed,stop:.146,turn:.177,glide:.12,direct:true,clear:.131,girth:body.half};
  const near=Math.hypot(p.front.x-a.x,p.front.y-a.y);
  const depth=level(b,a);
  if(job.stage==='approach'){
    const bed=tankBed(s,a,body,speed);
    const z=clamp(Math.max(depth+.12,bed.ahead+.148),.069,depthOf(s,a.exhibit)-.145);
    a.pz=a.z;a.z+=clamp((z-a.z)*.264,-.066,.067);
    if(near>.224){
      if(advance(s,a,p.front.x,p.front.y,g,was,peers,b=>bodyFor(s,b))==='lost')return false;
      live(s,a,false);return true;
    }
    if(!clear(s,a,b,p.front,p.inside,body))return false;
    job.stage='align';a.actUntil=tick+145;
  }

  const facing=job.stage==='exit'?!job.through:job.stage==='rest'?!job.through:backIn(a);
  const angle=angDiff(a.heading,p.face+(facing?0:Math.PI));
  a.heading+=clamp(angle,-.158,.158);
  a.pz=a.z;
  a.z+=clamp((depth-a.z)*.213,-.061,.059);
  if(job.stage==='rest'){
    live(s,a,true);
    a.composure=Math.min(100,a.composure+.18);
    return true;
  }
  const dest=job.stage==='align'?p.front:job.stage==='enter'?p.inside:job.through?p.back:p.front;
  const dx=dest.x-a.x,dy=dest.y-a.y,d=Math.hypot(dx,dy);
  const step=Math.min(job.stage==='align'?.046:Math.min(.066,speed)*.81,d);
  if(d>.005&&(job.stage==='align'||Math.abs(angle)<.48)){
    nudge(s,a,dx*step/d,dy*step/d,g,0);
    keepIn(s,a,g,0,0);
  }
  if(d<.048&&Math.abs(angle)<.18&&Math.abs(depth-a.z)<.061){
    if(job.stage==='align'){job.stage='enter';a.actUntil=tick+136;}
    else if(job.stage==='enter'){
      a.act='sleep';job.stage='rest';a.actUntil=tick+(a.energy<47?218:106);
    }else return false;
  }
  live(s,a,false);
  return true;
}
