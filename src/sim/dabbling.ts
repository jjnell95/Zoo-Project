import { PROPS, SPECIES, TERRAIN_IDS } from '../content/index.ts';
import { waterDepth } from '../content/terrain.ts';
import { angDiff } from '../core/grid.ts';
import { hash2 } from '../core/rng.ts';
import type { Animal, Prop, Sim, SpeciesId } from '../core/types.ts';
import { DABBLE_TICKS, divingDuck, pondStyle, isSwan, pondMenu, type PondMeal } from '../core/waterfowl.ts';
import { fits, maskFor, region, standable, straight, tileAt, wetAt, type Region } from './animal-nav.ts';
import { bodyFor, setOut, settle } from './animal-mind.ts';

const beds=new WeakMap<Region,Map<number,Prop>>();
function margin(s:Sim,r:Region){
  let plants=beds.get(r);
  if(plants)return plants;
  plants=new Map();
  for(const t of r.wet)for(const p of s.d.propsAt.get(t)??[])plants.set(p.id,p);
  beds.set(r,plants);
  return plants;
}
export function pondFood(s:Sim,r:Region,id:SpeciesId){
  const menu=pondMenu(id);
  if(!menu)return false;
  for(const p of margin(s,r).values())if(menu.has(p.def))return true;
  return false;
}
function source(s:Sim,a:Animal,r:Region|null){
  if(!a.pond||!r)return;
  const p=margin(s,r).get(a.pond.plant);
  if(p&&pondMenu(a.species)?.has(p.def))return p;
}
const depth=(s:Sim,t:number)=>waterDepth(TERRAIN_IDS[s.state.world.terrain[t]]);
function clear(s:Sim,a:Animal,x:number,y:number,p:Prop){
  const here=tileAt(s,x,y),mask=maskFor(SPECIES[a.species],false);
  return s.d.exhibitAt[here]===a.exhibit&&standable(s,here,mask)&&wetAt(s,here)&&!s.d.buildingAt[here]&&
    straight(s,x,y,p.x,p.y,mask,0);
}
function feedingStyle(s:Sim,a:Animal,p:Prop,x:number,y:number):PondMeal{
  const id=a.species,deep=Math.min(depth(s,tileAt(s,p.x,p.y)),depth(s,tileAt(s,x,y)));
  return pondStyle(id,deep);
}

/** Choose an open approach in the same pond as the food. Reserve a
 * clump until the bird has swallowed so flock mates spread out. */
export function seekBed(s:Sim,a:Animal,r:Region,peers:readonly Animal[],site?:number){
  const menu=pondMenu(a.species);
  if(!menu)return false;
  const sp=SPECIES[a.species],body=bodyFor(s,a);
  const occupied=new Set(peers.filter(b=>b.id!==a.id&&b.plan==='dabble').map(b=>b.pond?.plant));
  const options:{p:Prop;score:number}[]=[];
  for(const p of margin(s,r).values()){
    if(!menu.has(p.def)||occupied.has(p.id)||site!==undefined&&site!==p.id)continue;
    const pool=depth(s,tileAt(s,p.x,p.y));
    const bonus=divingDuck(a.species)&&pool>.45?5:pool<.12&&a.species==='shoveler'?2.5:0;
    options.push({p,score:Math.hypot(a.x-p.x,a.y-p.y)+hash2(a.id,p.id,s.state.tick)*2.9-bonus});
  }
  options.sort((a,b)=>a.score-b.score);
  for(const {p} of options){
    const root=p.scale*(PROPS[p.def].height>.31?.224:.122);
    const out=root+body.fore*(isSwan(a.species)?1.22:divingDuck(a.species)?.81:.94);
    const approach=Math.atan2(p.y-a.y,p.x-a.x);
    const spots:{x:number;y:number;score:number}[]=[];
    for(let k=0;k<16;k++){
      const h=approach+k*Math.PI/8,dx=Math.cos(h),dy=Math.sin(h);
      const x=p.x-out*dx,y=p.y-out*dy;
      if(!clear(s,a,x,y,p)||!fits(s,x,y,h,body))continue;
      let gap=1;
      for(const q of peers)if(q.id!==a.id){
        const stance=q.plan==='dabble'&&q.act!=='enrich'?{x:q.tx,y:q.ty}:q;
        gap=Math.min(gap,Math.hypot(x-stance.x,y-stance.y)-body.half-bodyFor(s,q).half);
      }
      if(gap<-.04)continue;
      let open=0;
      for(const side of [-1,1]){
        const t=tileAt(s,x-side*dy*body.half*1.27,y+side*dx*body.half*1.27);
        if(s.d.exhibitAt[t]===a.exhibit&&wetAt(s,t))open++;
      }
      const depthHere=depth(s,tileAt(s,x,y));
      const rank=Math.hypot(a.x-x,a.y-y)+Math.max(.57-gap,0)*1.77+
        (1-Math.cos(approach-h))*.26-open*.52-(divingDuck(sp.id)?depthHere*2:0);
      spots.push({x,y,score:rank});
    }
    spots.sort((a,b)=>a.score-b.score);
    for(const {x,y} of spots)if(setOut(s,a,sp,'dabble',x,y)){
      a.pond={plant:p.id,retry:false,meal:feedingStyle(s,a,p,x,y)};
      return true;
    }
  }
  return false;
}

export function atBed(s:Sim,a:Animal,r:Region,peers:readonly Animal[]){
  const p=source(s,a,r);
  if(p&&a.pond&&clear(s,a,a.x,a.y,p)&&Math.hypot(p.x-a.x,p.y-a.y)<bodyFor(s,a).fore*1.6+.39){
    const angle=Math.atan2(p.y-a.y,p.x-a.x);
    const extra=Math.ceil(Math.abs(angDiff(a.heading,angle))*(.51+SPECIES[a.species].size*.6)/.09);
    const time=DABBLE_TICKS+extra;
    a.pond.meal=feedingStyle(s,a,p,a.x,a.y);
    settle(s,a,'enrich',time,time,p.x,p.y);
  }else if(!a.pond?.retry&&seekBed(s,a,r,peers)){
    a.pond!.retry=true;
  }else{
    a.pond = undefined;a.plan=null;settle(s,a,'idle',4,10);
  }
}
export function tendBed(s:Sim,a:Animal,r:Region){
  const p=source(s,a,r),feeding=a.act==='enrich';
  if(!p||!clear(s,a,feeding?a.x:a.tx,feeding?a.y:a.ty,p)){
    a.pond = undefined;a.plan=null;settle(s,a,'idle',4,10);
  }else if(feeding&&a.actUntil-s.state.tick===6){
    a.hunger=Math.min(100,a.hunger+3);
    a.stimulation=Math.min(100,a.stimulation+5);
    a.dabbledAt=s.state.tick;
  }
}
export function dabbling(s:Sim,a:Animal){
  const p=source(s,a,region(s,a.exhibit));
  if(!p||!a.pond)return;
  const food=PROPS[p.def].name.toLowerCase();
  if(a.act!=='enrich')return 'Paddling toward the '+food;
  switch(a.pond.meal){
    case 'dive':return (a.species==='hooded_merganser'?'Diving for fish by the ':'Diving for insects by the ')+food;
    case 'sift':return 'Sifting through the shallows by the '+food;
    case 'dip':return 'Feeding on '+food;
    case 'tip':return 'Dabbling among the '+food;
  }
}
