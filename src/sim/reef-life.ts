import { depthOf } from '../core/tank-depth.ts';
import { followClams, seekClams } from './clam-beds.ts';
import { preyFor } from '../core/bottom-hunt.ts';
import { followPrey, huntOnBed } from './bottom-hunt.ts';
import { shellAt, shellfish } from '../core/otter.ts';
import { PROPS, SPECIES } from '../content/index.ts';
import { type Animal, type Prop, type Sim } from '../core/types.ts';
import { dietFor, foragesOn, reefMotion, hunt, sightLine } from '../core/reef-life.ts';
import { angDiff, clamp } from '../core/grid.ts';
import { hash2 } from '../core/rng.ts';
import { advance, keepIn, nudge, straight, tileAt, type Body, type Gait } from './animal-nav.ts';
import { buildStamp, perSim } from './animal-memory.ts';
import { bodyFor } from './animal-mind.ts';
import { bedRadius, tankBed } from './tank-bed.ts';

const beds=perSim(()=>({stamp:-1,plants:new Map<number,Prop[]>()}));
function garden(s:Sim,exhibit:number){
  const cache=beds(s),stamp=buildStamp(s);
  if(cache.stamp!==stamp){cache.stamp=stamp;cache.plants.clear();}
  let plants=cache.plants.get(exhibit);
  if(!plants){
    plants=[];
    for(const tile of s.d.byId.exhibit(exhibit)?.tiles??[]){
      for(const p of s.d.propsAt.get(tile)??[]){
        if(PROPS[p.def].kind==='aquatic'||shellfish(p.def)||p.def==='sea_stars')plants.push(p);
      }
    }
    cache.plants.set(exhibit,plants);
  }
  return plants;
}

export function reefMenu(s:Sim,a:Animal){
  const v=dietFor(a);
  return v&&garden(s,a.exhibit).some(b=>foragesOn(v,b.def))?v.action:null;
}
/** The coordinates pick an individual clump, even when several plants
 * share a tile. Removing a plant, building a wall or moving the animal
 * immediately ends a visit. */
export function reefFood(s:Sim,a:Animal){
  const t=tileAt(s,a.tx,a.ty),v=dietFor(a);
  if(!v||s.d.exhibitAt[t]!==a.exhibit)return;
  return s.d.propsAt.get(t)?.find(p=>p.x===a.tx&&p.y===a.ty&&foragesOn(v,p.def));
}
export const reefLip=(p:Prop)=>bedRadius(PROPS[p.def])*p.scale*.74;
const high=(p:Prop)=>Math.max(.084,PROPS[p.def].height*p.scale*(PROPS[p.def].flexible?.61:.84));
const reach=(body:Body,p:Prop,angle:number,forward?:number)=>shellfish(p.def)?body.fore*.49+reefLip(p)*.61:(forward??Math.cos(angle))*body.fore+reefLip(p);
// Allow the body to drift back on a chew, checking the same position
// when planning. Small reef fish stay close to crevices.
const recoil=(body:Body)=>Math.min(.082,body.fore*.163);
const clearance=(body:Body,p:Prop,angle:number)=>high(p)+body.fore*(shellfish(p.def)?.48:Math.sin(angle));

/** Never force a visit through a glass corner. Check both the way in
 * and the room left for the tail when the nose touches the food. */
export function reefVisit(s:Sim,a:Animal,peers:readonly Animal[]){
  const v=dietFor(a);
  if(!v)return;
  if(a.species==='walrus')return seekClams(s,a,peers,garden(s,a.exhibit));
  if(preyFor(a.species))return huntOnBed(s,a,peers,garden(s,a.exhibit));
  const body=bodyFor(s,a),huntFlying=a.species==='archerfish';
  let goal:Prop|undefined,best=-Infinity,heading=0;
  for(const p of garden(s,a.exhibit)){
    if(!foragesOn(v,p.def)||!huntFlying&&clearance(body,p,v.angle)>depthOf(s,a.exhibit)-.234)continue;
    if(peers.some(b=>b!==a&&b.plan==='forage'&&b.tx===p.x&&b.ty===p.y))continue;
    const dx=p.x-a.x,dy=p.y-a.y,d=Math.hypot(dx,dy);
    const bearing=Math.atan2(dy,dx),r=huntFlying?sightLine:reach(body,p,v.angle,v.forward);
    const score=1.39*hash2(p.id,a.id,Math.floor(s.state.tick/113))-.184*d-.23*Math.abs(angDiff(a.heading,bearing));
    if(score<best)continue;
    if(!straight(s,a.x,a.y,p.x,p.y,0,0))continue;
    const z=huntFlying?depthOf(s,a.exhibit)-.18:clearance(body,p,v.angle)+.038;
    // A tall sponge next to this patch might block the direct
    // approach. Test the entire body from alternating directions.
    for(let i=0;i<16;i++){
      const delta=Math.ceil(i*.5)*Math.PI/8,rank=score-delta*.23;
      if(rank<=best)break;
      const angle=bearing+delta*(i%2?-1:1),c=Math.cos(angle),h=Math.sin(angle);
      const x=p.x-c*r,y=p.y-h*r;
      if(!straight(s,a.x,a.y,x,y,0,0)||
        !straight(s,p.x,p.y,x-body.aft*c,y-body.aft*h,0,0))continue;
      const room=body.half*1.14;
      if(!straight(s,x,y,x-h*room,y+c*room,0,0)||!straight(s,x,y,x+h*room,y-c*room,0,0))continue;
      if(tankBed(s,{x,y,z,exhibit:a.exhibit,id:a.id,heading:angle},body,0,p).floor>z-.115)continue;
      if(!huntFlying&&!shellfish(p.def)){
        const back=recoil(body),bx=x-back*c,by=y-back*h;
        if(!straight(s,x,y,bx-body.aft*c,by-body.aft*h,0,0)||
          tankBed(s,{x:bx,y:by,z,exhibit:a.exhibit,id:a.id,heading:angle},body,0,p).floor>z-.115)continue;
      }
      best=rank;goal=p;heading=angle;
      break;
    }
  }
  if(!goal)return;
  const p=goal;
  return ()=>{
    a.tx=p.x;a.ty=p.y;a.tz=huntFlying?depthOf(s,a.exhibit):high(p);a.biteHeading=heading;
    a.plan='forage';a.act='swim';
    a.actUntil=s.state.tick+91+Math.ceil(Math.hypot(a.x-p.x,a.y-p.y)*27/SPECIES[a.species].speed);
  };
}

export function visitPlant(s:Sim,a:Animal,peers:readonly Animal[],was:number){
  const p=reefFood(s,a),v=dietFor(a);
  if(p&&a.species==='walrus')return followClams(s,a,peers,was,p);
  if(p&&preyFor(a.species))return followPrey(s,a,peers,was,p);
  if(!p||!v||(a.act!=='swim'&&a.act!=='enrich')||!straight(s,a.x,a.y,p.x,p.y,0,0))return false;
  const jump=hunt(a,s.state.tick),insect=a.species==='archerfish';
  const body=bodyFor(s,a),range=insect?sightLine-(jump?.lunge??0)*(sightLine-body.fore):reach(body,p,v.angle,v.forward);
  const angle=a.biteHeading??Math.atan2(p.y-a.y,p.x-a.x);
  if(!Number.isFinite(angle))return false;
  const c=Math.cos(angle),h=Math.sin(angle);
  const x=p.x-c*range,y=p.y-h*range,d=Math.hypot(x-a.x,y-a.y);
  if(!straight(s,x,y,p.x,p.y,0,0))return false;
  const feeding=a.act==='enrich';
  const speed=clamp(SPECIES[a.species].speed*.095,.031,.086);
  const g:Gait={mask:0,body,speed,stop:.117,turn:.146,glide:.119,direct:true,clear:.081,girth:body.half};
  const pose=reefMotion(a,s.state.tick),shell=shellAt(a,s.state.tick);
  const near=d<.293;
  const bed=tankBed(s,a,body,near?0:speed,p);
  const target=insect?depthOf(s,a.exhibit)-.181+(jump?.catching??0)*.097:clearance(body,p,v.angle)+.038;
  const move=pose?(1-pose.reach)*recoil(body)*pose.engage:0;
  const depth=target+move+(depthOf(s,a.exhibit)-.1-target)*(shell?.climb??0);
  const z=clamp(Math.max(depth,bed.ahead+.116),.062,depthOf(s,a.exhibit)-(insect?.059:shell?.1:.23));
  a.pz=a.z;
  a.z+=clamp((z-a.z)*(jump?.69:shell?.56:.25),-.049,.061);
  if(!near){
    if(feeding)return false;
    const result=advance(s,a,x,y,g,was,peers,b=>bodyFor(s,b));
    return result!=='lost';
  }
  a.heading+=clamp(angDiff(a.heading,angle),-.172,.172);
  const step=jump?clamp(d,.009,.114):clamp(d*.446,.009,.033);
  nudge(s,a,clamp(x-c*move-a.x,-step,step),clamp(y-h*move-a.y,-step,step),g,0);
  keepIn(s,a,g);
  const facing=Math.abs(angDiff(a.heading,angle))<.18;
  if(!feeding&&facing&&d<.059&&Math.abs(a.z-target)<.117){
    a.act='enrich';a.actUntil=s.state.tick+v.ticks;
  }
  return true;
}
