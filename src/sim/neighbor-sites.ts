// Compare a shared wall with two enclosures facing the same walk. Match
// the actual perimeter, including cut corners and hand-drawn recesses.
import { shareWalk } from './shared-walk.ts';
import { BARRIERS } from '../content/index.ts';
import type { Blueprint } from '../core/blueprint.ts';
import { DIRS, edgeTiles, idx, inside, tileEdges, tx, ty } from '../core/grid.ts';
import type { BarrierId, Sim, StampCommand } from '../core/types.ts';
import { coverOf, roomTiles, turnPrint } from './blueprint.ts';
import { connected, entranceTile, pathDistance, route } from './paths.ts';
import { bankWalls, boundaries, printFloors } from './shared-fence.ts';
import { edgeOn } from './stamp.ts';
import { waterAt } from './world.ts';

export interface Neighbor {
  cmd:StampCommand;
  preview:Blueprint;
  reuse:number[];
  change:number[];
  walls:number;
  retaining:number;
  facing:number;
  paths:number;
  clearing:number;
  direction:number;
  linked:boolean;
  windows:number;
  approach:number[];
  frontage:number[];
  moved:number;
  reused:number;
  earth?:[number,number][];
  price:number;
}
interface Candidate {
  x:number;y:number;
  print:Blueprint;
  across:number[];
  against:number[];
  clearing:number;
  paths:number;
  linked:boolean;
  score:number;
}

/** Check the final shared panels, paving, guest paths and quote exactly
 * once, whether the position was suggested or drawn by hand. */
export function siteAt(s:Sim,draft:Blueprint,x:number,y:number,
  info:Pick<Neighbor,'walls'|'facing'|'direction'|'clearing'|'paths'>,bank?:BarrierId):Neighbor|string {
  const w=s.state.world,{walls,facing,direction,clearing,paths}=info;
  if(x<0||y<0||x+draft.w>w.w||y+draft.h>w.h)return 'Keep the entire habitat inside the park.';
  const {print,moved,reused,blocked}=shareWalk(s,draft,x,y);
  if(blocked)return 'No free spot on this path. Move the furniture or change the design under Paths.';
  const floors=printFloors(print);
  const population=floors.at(i=>idx(w,x+tx(print,i),y+ty(print,i)),e=>edgeOn(w,print,e,x,y));
  const home=new Set(population.keys());
  // Bake the explicit choice into the proposed design only where wet
  // and dry rooms touch. Pricing, undo and later moves see the same plan.
  const panels=new Map<number,BarrierId>();
  let retaining=0;
  if(bank&&!bankWalls(s).includes(bank))return 'Choose an available retaining wall.';
  const fitted:Blueprint['fence']=print.fence.map(([ed,key])=>{
    const edge=edgeOn(w,print,ed,x,y);
    const [a,b]=edgeTiles(w,edge),[inner,out]=home.has(a)?[a,b]:[b,a];
    const near=out>=0&&!home.has(out)&&s.d.byId.exhibit(s.d.exhibitAt[out]);
    const own=population.get(inner);
    if(own&&near&&near.tank!==own.tank){
      retaining++;
      if(bank)key=bank;
    }
    panels.set(edge,key);
    return [ed,key];
  });
  const shared=boundaries(s,panels,home,population,true);
  if(shared.problem)return shared.problem;
  const cmd:StampCommand={type:'stamp',print:retaining&&bank?{...print,fence:fitted}:print,x,y,rot:0,join:true};
  const quote=s.preview(cmd);
  if(!quote.ok)return quote.reason??'There is no room to build here.';
  const {reuse,change,material}=shared;
  const fence:Blueprint['fence']=print.fence.map(([ed,key])=>[ed,material.get(edgeOn(w,print,ed,x,y))??key]);
  // Project the final grades and paths. A connected path outside a
  // habitat can reach its viewing windows without being joined to the
  // proposed avenue. Only count it as the approach for a pathless plan.
  const path:number[]=[],paving=w.path.slice();
  print.path.forEach((p,i)=>{
    if(!p)return;
    const t=idx(w,x+tx(print,i),y+ty(print,i));
    path.push(t);paving[t]=1;
  });
  const heights=quote.earth?w.heights.slice():w.heights;
  for(const [v,h] of quote.earth??[])heights[v]=h;
  const projected:Sim={...s,state:{...s.state,world:{...w,path:paving,heights}}};
  const gate=entranceTile(s);
  let at=-1,distance=Infinity,windows=0;
  const check=(t:number)=>{
    const d=pathDistance(projected,t,gate);
    if(d<distance){distance=d;at=t;}
  };
  path.forEach(check);
  const frontage=print.rooms.map(()=>0);
  const owners=print.rooms.map(r=>population.get(idx(w,x+tx(print,r.at),y+ty(print,r.at))));
  for(const [edge,key] of panels){
    const [a,b]=edgeTiles(w,edge),out=home.has(a)?b:a;
    if(out<0||home.has(out)||!paving[out]||!connected(projected,out))continue;
    if(!path.length)check(out);
    if(BARRIERS[shared.material.get(edge)??key].view>=.55){
      windows++;
      const room=owners.indexOf(population.get(out===a?b:a));
      if(room>=0)frontage[room]++;
    }
  }
  const linked=at>=0;
  const approach=linked?[at,...route(projected,at,gate)??[]]:[];
  return {cmd,preview:{...print,fence},price:quote.cost,direction,clearing,paths,linked,windows,approach,frontage,moved,reused,
    walls,retaining,facing,reuse,change,earth:quote.earth};
}

export function neighborSites(s:Sim,id:number,draft:Blueprint,clear=false,bank?:BarrierId){
  const w=s.state.world,e=s.d.byId.exhibit(id);
  const choices:Neighbor[]=[];
  if(!e||draft.rooms.length!==1||!draft.fence.length)return choices;
  const alike=e.tank===!!draft.rooms[0].salinity;
  const edge=DIRS.map(()=>[] as number[]);
  for(const t of e.tiles){
    const x=tx(w,t),y=ty(w,t);
    for(const [d,[dx,dy]] of DIRS.entries()){
      if(!inside(w,x+dx,y+dy))continue;
      const i=idx(w,x+dx,y+dy);
      if(w.owned[i]&&!s.d.exhibitAt[i])edge[d].push(t);
    }
  }
  const candidates:Candidate[]=[];
  for(const rot of [0,1,2,3] as const){
    const print=turnPrint(draft,rot),room=roomTiles(print,print.rooms[0]),home=new Set(room);
    const cover=coverOf(print);
    const bits=new Map<number,Candidate>();
    for(const t of room){
      const u=tx(print,t),v=ty(print,t);
      for(const [d,[dx,dy]] of DIRS.entries()){
        if(inside(print,u-dx,v-dy)&&home.has(idx(print,u-dx,v-dy)))continue;
        let walk=0;
        while(walk<3&&inside(print,u-dx*(walk+1),v-dy*(walk+1))&&print.path[idx(print,u-dx*(walk+1),v-dy*(walk+1))])walk++;
        for(const first of edge[d]){
          const col=tx(w,first),row=ty(w,first);
          let kept=0;
          while(kept<3&&inside(w,col+dx*(kept+1),row+dy*(kept+1))&&w.path[idx(w,col+dx*(kept+1),row+dy*(kept+1))])kept++;
          const gap=Math.max(kept,walk);
          if(!gap&&!alike&&!bank)continue;
          const x=col+dx*(gap+1)-u,y=row+dy*(gap+1)-v;
          if(x<0||y<0||x+print.w>w.w||y+print.h>w.h)continue;
          const key=idx(w,x,y);
          let spot=bits.get(key);
          if(!spot){
            spot={x,y,print,across:[0,0,0,0],against:[0,0,0,0],paths:0,clearing:0,linked:false,score:0};
            bits.set(key,spot);
          }
          (gap?spot.across:spot.against)[d]++;
        }
      }
    }
    const covered:number[]=[];
    cover.forEach((v,i)=>{if(v)covered.push(i);});
    next:for(const spot of bits.values()){
      for(const i of covered){
        const x=spot.x+tx(print,i),y=spot.y+ty(print,i),t=idx(w,x,y);
        const path=cover[i]===2;
        if(!w.owned[t]||s.d.exhibitAt[t]||!path&&(w.path[t]||s.d.buildingAt[t])||
           !w.path[t]&&waterAt(w,t))continue next;
        const count=s.d.propsAt.get(t)?.length??0;
        if(count&&!clear)continue next;
        spot.clearing+=count;
        if(!path)continue;
        if(w.path[t])spot.paths++;
        if(!spot.linked)spot.linked=connected(s,t)||DIRS.some(([dx,dy],d)=>inside(w,x+dx,y+dy)
          &&!w.barrier[tileEdges(w,x,y)[d]]&&connected(s,idx(w,x+dx,y+dy)));
      }
      // Keep a continuous frontage high on the list. Prefer doors which
      // open on the existing guest network and spare established planting.
      const ends=spot.against.reduce((a,v)=>a+v,0),front=spot.across.reduce((a,v)=>a+v,0);
      spot.score=ends*3+front*2.36+Math.min(front,spot.paths)*.74+(spot.linked?8:0)
        -spot.clearing*1.35-.05*rot;
      candidates.push(spot);
    }
  }
  candidates.sort((a,b)=>b.score-a.score);
  let checked=0;
  for(const spot of candidates){
    if(checked>=28||choices.length>=10)break;
    const {x,y,clearing,paths}=spot;
    const walls=spot.against.reduce((a,v)=>a+v,0),facing=spot.across.reduce((a,v)=>a+v,0);
    const sides=spot.against.map((n,i)=>n+spot.across[i]);
    const direction=sides.indexOf(Math.max(...sides));
    // A single long straight fence may have dozens of equivalent sites.
    // Keep the best at each end and leave room to try the other sides.
    const peers=choices.filter(v=>v.direction===direction&&!!walls===!!v.walls);
    if(peers.length>=2||peers.some(v=>Math.hypot(x-v.cmd.x,y-v.cmd.y)<Math.min(spot.print.w,spot.print.h)*.61))continue;
    checked++;
    const site=siteAt(s,spot.print,x,y,{walls,facing,direction,clearing,paths},bank);
    if(typeof site!=='string')choices.push(site);
  }
  return choices.sort((a,b)=>Number(b.windows>0)-Number(a.windows>0)||Number(b.linked)-Number(a.linked));
}
