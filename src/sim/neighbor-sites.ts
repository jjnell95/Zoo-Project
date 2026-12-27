// Compare a shared wall with two enclosures facing the same walk. Match
// the actual perimeter, including cut corners and hand-drawn recesses.
import { BARRIERS, PATH_IDS } from '../content/index.ts';
import type { Blueprint } from '../core/blueprint.ts';
import { DIRS, edgeTiles, idx, inside, tileEdges, tx, ty } from '../core/grid.ts';
import type { Sim, StampCommand } from '../core/types.ts';
import { coverOf, roomTiles, turnPrint } from './blueprint.ts';
import { connected, cutOff } from './paths.ts';
import { boundaries } from './shared-fence.ts';
import { edgeOn } from './stamp.ts';
import { waterAt } from './world.ts';

export interface Neighbor {
  cmd:StampCommand;
  preview:Blueprint;
  reuse:number[];
  change:number[];
  walls:number;
  facing:number;
  paths:number;
  clearing:number;
  direction:number;
  linked:boolean;
  windows:number;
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

/** The existing walk belongs to the visitor district. Lay an incoming
 * design over it without repainting the paving or its edge. */
function keepWalk(s:Sim,p:Blueprint,x:number,y:number){
  const w=s.state.world;
  let copy:Blueprint|undefined;
  for(let i=0;i<p.path.length;i++)if(p.path[i]){
    const t=idx(w,x+i%p.w,y+ty(p,i));
    if(!w.path[t])continue;
    if(!copy)copy={...p,path:p.path.slice(),edging:p.edging?.slice()};
    copy.path[i]=PATH_IDS[w.path[t]-1];
    if(copy.edging)copy.edging[i]=null;
  }
  return copy??p;
}

/** Check the final shared panels, paving, guest paths and quote exactly
 * once, whether the position was suggested or drawn by hand. */
export function siteAt(s:Sim,draft:Blueprint,x:number,y:number,
  info:Pick<Neighbor,'walls'|'facing'|'direction'|'clearing'|'paths'>):Neighbor|string {
  const w=s.state.world,{walls,facing,direction,clearing,paths}=info;
  if(x<0||y<0||x+draft.w>w.w||y+draft.h>w.h)return 'Keep the entire habitat inside the park.';
  const print=keepWalk(s,draft,x,y),r=print.rooms[0];
  const home=new Set(roomTiles(print,r).map(i=>idx(w,x+tx(print,i),y+ty(print,i))));
  const panels=new Map(print.fence.map(([ed,key])=>[edgeOn(w,print,ed,x,y),key]));
  const shared=boundaries(s,panels,home,r.community??(r.species?[r.species]:[]),true);
  if(shared.problem)return shared.problem;
  const cmd:StampCommand={type:'stamp',print,x,y,rot:0,join:true};
  const quote=s.preview(cmd);
  if(!quote.ok)return quote.reason??'There is no room to build here.';
  const {reuse,change,material}=shared;
  const fence:Blueprint['fence']=print.fence.map(([ed,key])=>[ed,material.get(edgeOn(w,print,ed,x,y))??key]);
  // Check the walk as a whole against real paths, steps and rides. A
  // room without a walk can face an already connected path as well.
  const path:number[]=[];
  print.path.forEach((p,i)=>{if(p)path.push(idx(w,x+tx(print,i),y+ty(print,i)));});
  const onNetwork=new Set(path.filter(t=>w.path[t]&&connected(s,t)));
  if(path.length){
    const missing=new Set(cutOff(s,path));
    for(const t of path)if(!missing.has(t))onNetwork.add(t);
  }
  let windows=0;
  for(const [edge,key] of panels){
    const [a,b]=edgeTiles(w,edge),out=home.has(a)?b:a;
    if(out<0)continue;
    if(w.path[out]&&connected(s,out))onNetwork.add(out);
    if(onNetwork.has(out)&&BARRIERS[shared.material.get(edge)??key].view>=.55)windows++;
  }
  const linked=onNetwork.size>0;
  return {cmd,preview:{...print,fence},price:quote.cost,direction,clearing,paths,linked,windows,
    walls,facing,reuse,change,earth:quote.earth};
}

export function neighborSites(s:Sim,id:number,draft:Blueprint,clear=false){
  const w=s.state.world,e=s.d.byId.exhibit(id);
  const choices:Neighbor[]=[];
  if(!e||draft.rooms.length!==1||!draft.fence.length)return choices;
  const alike=e.tank===!!BARRIERS[draft.fence[0][1]].tank;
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
          if(!gap&&!alike)continue;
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
    const site=siteAt(s,spot.print,x,y,{walls,facing,direction,clearing,paths});
    if(typeof site!=='string')choices.push(site);
  }
  return choices.sort((a,b)=>Number(b.windows>0)-Number(a.windows>0)||Number(b.linked)-Number(a.linked));
}
