import { PROPS, SPECIES } from '../content/index.ts';
import { angDiff, groundY } from '../core/grid.ts';
import { doorway, GNAW, twigTrees, WEAVE } from '../core/lodge.ts';
import { hash2 } from '../core/rng.ts';
import type { Animal, Building, Prop, Sim } from '../core/types.ts';
import { bodyFor, HIDE_BELOW, setOut, settle, STARVED } from './animal-mind.ts';
import { fits, maskFor, nudge, region, standable, straight, tileAt, TRUNK, wetAt, type Region } from './animal-nav.ts';

const trees=new WeakMap<Region,Map<number,Prop>>();
function supply(s:Sim,r:Region){
  let map=trees.get(r);
  if(!map){
    map=new Map();
    for(const t of r.plants)for(const p of s.d.propsAt.get(t)??[])if(twigTrees.has(p.def))map.set(p.id,p);
    trees.set(r,map);
  }
  return map;
}
export function hasBranches(s:Sim,r:Region){
  return supply(s,r).size>0;
}
const ready=(b:Building)=>b.def==='beaver_lodge'&&b.open&&b.condition>0;
export const hasLodge=(r:Region)=>r.dens.some(ready);
const distance=(p:{x:number;y:number},q:{x:number;y:number})=>Math.hypot(p.x-q.x,p.y-q.y);
export function branchTree(s:Sim,a:Animal){
  const r=a.gather&&region(s,a.exhibit);
  return r&&supply(s,r).get(a.gather!.tree);
}
const mask=maskFor(SPECIES.beaver,false);
const reach=(s:Sim,a:Animal,p:Prop)=>bodyFor(s,a).fore+Math.max(.062,TRUNK[p.def]*p.scale*.81);
const inside=(s:Sim,a:Animal,x:number,y:number)=>{
  const t=tileAt(s,x,y);
  return s.d.exhibitAt[t]===a.exhibit&&standable(s,t,mask);
};

/** First find an open approach to the front of the lodge. A rear
 * wall and a neighbouring exhibit can never receive a delivery. */
function landing(s:Sim,a:Animal,b:Building,alternate=false){
  const body=bodyFor(s,a);
  // Beside the fence a one-tile landing is too short for its tail.
  // Come alongside with the paddle trailing parallel to the bank.
  let wet;
  for(const yaw of [0,.79,-.79,.966,-.966])for(const side of [-.273,.273,0,-.116,.116]){
    const out=body.fore+(yaw?.149:.059);
    const p=doorway(b,side+out*Math.sin(yaw),out*Math.cos(yaw)),aim=doorway(b,side,-.056);
    const angle=Math.atan2(aim.y-p.y,aim.x-p.x);
    if(alternate&&Math.hypot(p.x-a.tx,p.y-a.ty)<.379)continue;
    if(!inside(s,a,p.x,p.y)||!fits(s,p.x,p.y,angle,body)||!straight(s,p.x,p.y,aim.x,aim.y,mask,b.id))continue;
    if(!wetAt(s,tileAt(s,p.x,p.y)))return p;
    wet??=p;
  }
  return wet;
}

export function gather(s:Sim,a:Animal,r:Region,peers:readonly Animal[],site?:number,tree?:number){
  if(a.species!=='beaver')return false;
  const working=peers.filter(q=>q.id!==a.id&&q.plan==='sticks'&&q.gather);
  const choices=[...supply(s,r).values()].filter(p=>(tree===undefined||p.id===tree)&&
    !working.some(q=>q.gather!.tree===p.id&&q.gather!.stage!=='carry'&&q.gather!.stage!=='weave'));
  if(!choices.length)return false;
  const lodges=r.dens.filter(b=>(site===undefined||b.id===site)&&ready(b)&&!working.some(q=>q.gather!.lodge===b.id));
  const lodge=lodges.sort((b,c)=>(b.sticks??0)-(c.sticks??0)||distance(b,a)-distance(c,a)).find(b=>landing(s,a,b));
  if(site!==undefined&&!lodge)return false;
  const home=lodge&&doorway(lodge);
  const value=(p:Prop)=>{
    const dx=home?home.x-p.x:0,dy=home?home.y-p.y:0;
    // Prefer a leafy branch on the opposite shore, but don't set
    // out on a very long journey if a closer tree will do.
    let wet=0;
    for(let i=1;i<7&&home;i++){
      const t=tileAt(s,p.x+dx*i/7,p.y+dy*i/7);
      if(s.d.exhibitAt[t]===r.id&&wetAt(s,t))wet++;
    }
    return .63*wet+hash2(a.id,p.id,s.state.tick)*1.6-.33*distance(a,p)-.58*Math.max(0,Math.hypot(dx,dy)-7);
  };
  choices.sort((p,q)=>value(q)-value(p));
  const body=bodyFor(s,a),w=s.state.world;
  for(const p of choices){
    const out=reach(s,a,p),first=Math.atan2(p.y-a.y,p.x-a.x);
    const seats:{x:number;y:number;score:number}[]=[];
    for(let k=0;k<16;k++){
      const h=first+k*Math.PI/8;
      const x=p.x-out*Math.cos(h),y=p.y-out*Math.sin(h);
      if(!inside(s,a,x,y)||!fits(s,x,y,h,body)||!straight(s,x,y,p.x,p.y,mask,0))continue;
      if(Math.abs(groundY(w,x,y)-groundY(w,p.x,p.y))>.155)continue;
      const gap=peers.some(q=>q.id!==a.id&&distance(q,{x,y})<body.half+bodyFor(s,q).half+.09);
      const retry=a.gather?.stage==='seek'&&tree!==undefined&&Math.hypot(a.tx-x,a.ty-y)<.32;
      const score=(retry?3.4:0)+distance(a,{x,y})+(gap?1.84:0)+(wetAt(s,tileAt(s,x,y))?.74:0);
      seats.push({x,y,score});
    }
    seats.sort((p,q)=>p.score-q.score);
    for(const q of seats)if(setOut(s,a,SPECIES.beaver,'sticks',q.x,q.y)){
      a.gather={tree:p.id,lodge:lodge?.id??0,stage:'seek'};
      return true;
    }
  }
  return false;
}

function stop(s:Sim,a:Animal){
  a.gather = undefined;a.plan=null;
  settle(s,a,'idle',6,12);
}
function work(s:Sim,a:Animal,x:number,y:number,span:number){
  const turn=Math.abs(angDiff(a.heading,Math.atan2(y-a.y,x-a.x)));
  const ticks=span+Math.ceil(turn*.68/.09);
  settle(s,a,'enrich',ticks,ticks,x,y);
}

export function arriveWithSticks(s:Sim,a:Animal,r:Region,peers:readonly Animal[]){
  const g=a.gather;
  // The final stride can end a few centimetres short, on the edge of
  // a toy or on the wet side of the bank. Finish that small step.
  if(!inside(s,a,a.x,a.y)&&Math.hypot(a.tx-a.x,a.ty-a.y)<.067&&inside(s,a,a.tx,a.ty))
    nudge(s,a,a.tx-a.x,a.ty-a.y,{mask},0);
  if(g?.stage==='seek'){
    const p=supply(s,r).get(g.tree);
    if(p&&inside(s,a,a.x,a.y)&&Math.abs(distance(p,a)-reach(s,a,p))<.181&&straight(s,a.x,a.y,p.x,p.y,mask,0)){
      g.stage='gnaw';work(s,a,p.x,p.y,GNAW);return;
    }
    if(!g.retry&&gather(s,a,r,peers,g.lodge||undefined,g.tree)){
      a.gather!.retry=true;return;
    }
  }else if(g?.stage==='carry'){
    const b=r.dens.find(b=>b.id===g.lodge&&ready(b));
    if(b){
      const target=doorway(b,0,-.053);
      if(distance(a,target)<bodyFor(s,a).fore+.548&&straight(s,a.x,a.y,target.x,target.y,mask,b.id)){
        g.stage='weave';work(s,a,target.x,target.y,WEAVE);return;
      }
      const q=landing(s,a,b,true)??landing(s,a,b);
      if(!g.retry&&q&&setOut(s,a,SPECIES.beaver,'sticks',q.x,q.y)){
        g.retry=true;return;
      }
    }
  }
  stop(s,a);
}

/** A twig belongs to the animal as soon as it separates from the tree.
 * Clearing that tree can interrupt the cutting but never the return trip.
 * Check again for a working lodge on every leg after a scenery edit. */
export function tendLodge(s:Sim,a:Animal,r:Region){
  const g=a.gather,tick=s.state.tick;
  if(!g||a.species!=='beaver'||a.sick||a.hunger<STARVED||a.composure<HIDE_BELOW)return stop(s,a);
  const b=g.lodge&&r.dens.find(q=>q.id===g.lodge&&ready(q));
  if(g.lodge&&!b)return stop(s,a);
  if(g.stage==='gnaw'||g.stage==='seek'){
    const p=supply(s,r).get(g.tree);
    const here=g.stage==='gnaw'?a:{x:a.tx,y:a.ty};
    if(!p||!inside(s,a,here.x,here.y)||!straight(s,here.x,here.y,p.x,p.y,mask,0))return stop(s,a);
  }else if(!b||g.stage==='carry'&&!inside(s,a,a.tx,a.ty)||
    g.stage==='weave'&&!straight(s,a.x,a.y,a.tx,a.ty,mask,b.id))return stop(s,a);
  if(g.stage==='weave'&&b){
    // Step from the landing to the sill. A diagonal approach leaves
    // the forepaws farther from the entrance until the tail has turned.
    const dx=a.tx-a.x,dy=a.ty-a.y,len=Math.hypot(dx,dy);
    if(len>.02&&Math.abs(angDiff(a.heading,Math.atan2(dy,dx)))<.29){
      const step=Math.min(.044,len-bodyFor(s,a).fore*.79);
      if(step>0)nudge(s,a,dx*step/len,dy*step/len,{mask},b.id);
    }
  }
  // A companion in the way or a crowded corner can use up the
  // travel time. Try the other side once before giving up the trip.
  if(tick<a.actUntil)return;
  if(a.act!=='enrich'){
    if(!g.retry)arriveWithSticks(s,a,r,s.d.animalsIn(a.exhibit));
    return;
  }
  if(g.stage==='gnaw'){
    a.gnawedAt=tick;
    a.hunger=Math.min(100,a.hunger+2);
    const q=b&&landing(s,a,b);
    if(q&&setOut(s,a,SPECIES.beaver,'sticks',q.x,q.y)){
      g.stage='carry';delete g.retry;return;
    }
  }else if(b&&g.stage==='weave'){
    b.sticks=(b.sticks??0)+1;
    a.stimulation=Math.min(100,a.stimulation+6);
  }
  stop(s,a);
}

export function workingOnLodge(s:Sim,a:Animal){
  const g=a.gather;
  if(!g)return;
  if(g.stage==='weave')return 'Weaving a branch into the lodge';
  if(g.stage==='carry')return wetAt(s,tileAt(s,a.x,a.y))?'Ferrying a branch across the pond':'Carrying a branch home';
  const p=branchTree(s,a);
  if(p)return (g.stage==='seek'?'Looking for branches by the ':'Gnawing the ')+PROPS[p.def].name.toLowerCase();
}
