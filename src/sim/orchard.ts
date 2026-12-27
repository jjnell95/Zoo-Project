import { PROPS, SPECIES } from '../content/index.ts';
import { bearsFruit, crops, fruitMenu } from '../core/orchard.ts';
import { angDiff, groundY } from '../core/grid.ts';
import { hash2 } from '../core/rng.ts';
import type { Animal, Prop, Sim, SpeciesId } from '../core/types.ts';
import { fits, maskFor, region, standable, straight, tileAt, WATER, type Region } from './animal-nav.ts';
import { bodyFor, setOut, settle } from './animal-mind.ts';
import { seatDistance } from './meals.ts';

// The region only lists dry, accessible planting tiles. It is discarded
// after a terrain, fence, furnishing or planting edit.
const groves=new WeakMap<Region,Map<number,Prop>>();
function grove(s:Sim,r:Region){
  let at=groves.get(r);
  if(!at){
    at=new Map();
    for(const t of r.plants)for(const p of s.d.propsAt.get(t)??[])if(crops[p.def])at.set(p.id,p);
    groves.set(r,at);
  }
  return at;
}
export function fruitSource(s:Sim,a:Animal,r=region(s,a.exhibit)){
  if(!a.fruit||!r)return;
  const menu=fruitMenu(a.species),p=grove(s,r).get(a.fruit.plant);
  if(p&&menu&&bearsFruit(menu,p.def))return p;
}
export function fruitHere(s:Sim,r:Region,id:SpeciesId){
  const menu=fruitMenu(id);
  if(!menu)return false;
  for(const p of grove(s,r).values())if(bearsFruit(menu,p.def))return true;
  return false;
}

function landing(p:Prop,angle:number){
  const d=PROPS[p.def],gap=p.scale*(d.kind==='tree'?(d.size===2?.491:.382):d.height<.21?.199:.253);
  return {x:p.x+gap*Math.cos(angle),y:p.y+gap*Math.sin(angle)};
}

/** Work backwards from a fallen fruit to the feeding pose. A clear
 * final step and a dry reach to the plant matter even for swimmers. */
export function pickFruit(s:Sim,a:Animal,r:Region,peers:readonly Animal[],site?:number){
  const menu=fruitMenu(a.species);
  if(!menu)return false;
  const plants=grove(s,r),taken=new Set(peers.filter(q=>q.id!==a.id&&q.plan==='fruit').map(q=>q.fruit?.plant));
  const options=[...plants.values()].filter(p=>(site===undefined||site===p.id)&&!taken.has(p.id)&&bearsFruit(menu,p.def));
  if(!options.length)return false;
  const sp=SPECIES[a.species],w=s.state.world,mask=maskFor(sp,false)|WATER;
  const body=bodyFor(s,a),out=seatDistance(a,body.fore);
  const distance=(p:Prop)=>Math.hypot(a.x-p.x,a.y-p.y)+hash2(p.id,a.id,s.state.tick)*2.1;
  options.sort((p,q)=>distance(p)-distance(q));
  for(const p of options){
    const seats:{x:number;y:number;angle:number;score:number}[]=[];
    const first=Math.atan2(a.y-p.y,a.x-p.x);
    for(let i=0;i<16;i++){
      const angle=first+(i-8)*Math.PI/8,c=landing(p,angle);
      const x=c.x+out*Math.cos(angle),y=c.y+out*Math.sin(angle),t=tileAt(s,x,y);
      if(s.d.exhibitAt[t]!==a.exhibit||!standable(s,t,mask)||!straight(s,x,y,p.x,p.y,mask,0))continue;
      // The last stride stops within a small radius of its mark. Leave
      // that much clearance on both sides of a pond or building corner.
      const dx=.103*Math.sin(angle),dy=.103*Math.cos(angle);
      if(!straight(s,x-dx,y+dy,p.x,p.y,mask,0)||!straight(s,x+dx,y-dy,p.x,p.y,mask,0))continue;
      // Swimmers can arrive from the water. Give them enough beach to
      // turn and plant their forefeet before lowering the head.
      const space=Math.min(.31,.116+body.half*.71);
      if(sp.water==='swim'&&[tileAt(s,x-space,y-space),tileAt(s,x+space,y-space),
        tileAt(s,x-space,y+space),tileAt(s,x+space,y+space)].some(q=>!standable(s,q,WATER)))continue;
      const grade=Math.abs(groundY(w,x,y)-groundY(w,c.x,c.y));
      if(grade>out*.52+.065||!fits(s,x,y,angle+Math.PI,body))continue;
      let gap=1.43;
      for(const q of peers)if(q.id!==a.id){
        const where=q.plan==='fruit'&&q.act!=='eat'?{x:q.tx,y:q.ty}:q;
        gap=Math.min(gap,Math.hypot(x-where.x,y-where.y)-body.half-bodyFor(s,q).half);
      }
      if(gap<-.01)continue;
      if(a.fruit?.plant===p.id&&Math.hypot(a.tx-x,a.ty-y)<.4)continue;
      const score=Math.hypot(a.x-x,a.y-y)+grade*2.7+Math.max(.7-gap,0)*1.82+.27*(1-Math.cos(first-angle));
      seats.push({x,y,angle,score});
    }
    seats.sort((a,b)=>a.score-b.score);
    for(const q of seats)if(setOut(s,a,sp,'fruit',q.x,q.y)){
      a.fruit={plant:p.id,angle:q.angle,retry:false};
      return true;
    }
  }
  return false;
}

export function reachFruit(s:Sim,a:Animal,r:Region){
  const p=fruitSource(s,a,r);
  if(!p)return false;
  const mask=maskFor(SPECIES[a.species],false)|WATER;
  if(!straight(s,a.x,a.y,p.x,p.y,mask,0))return false;
  let c=landing(p,a.fruit!.angle);
  if(Math.hypot(a.tx-a.x,a.ty-a.y)>.2){
    // A long animal can pass its mark while turning. Take the fruit
    // on this side if the last shuffle is a short, clear one.
    const angle=Math.atan2(a.y-p.y,a.x-p.x),body=bodyFor(s,a),w=s.state.world;
    c=landing(p,angle);
    const out=seatDistance(a,body.fore),x=c.x+out*Math.cos(angle),y=c.y+out*Math.sin(angle);
    if(Math.hypot(a.x-x,a.y-y)>Math.min(.72,.28+out*.48)||!fits(s,x,y,angle+Math.PI,body)||
      !straight(s,x,y,p.x,p.y,mask,0)||Math.abs(groundY(w,x,y)-groundY(w,c.x,c.y))>out*.52+.065)return false;
    a.fruit!.angle=angle;
  }
  const turn=Math.abs(angDiff(a.heading,Math.atan2(c.y-a.y,c.x-a.x)));
  const duration=73+Math.ceil(turn*(.5+SPECIES[a.species].size*.6)/.09);
  settle(s,a,'eat',duration,duration,c.x,c.y);
  return true;
}

export function picking(s:Sim,a:Animal){
  const p=fruitSource(s,a),crop=p&&crops[p.def];
  if(!crop)return;
  if(a.act!=='eat')return 'Looking for '+crop.name;
  return (a.actUntil-s.state.tick>33?'Sniffing out ':'Eating ')+crop.name;
}
