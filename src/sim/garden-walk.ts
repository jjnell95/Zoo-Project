import { BUILDINGS, EDGING_IDS } from '../content/index.ts';
import { DIRS, idx, inside, tileEdges, tx, ty } from '../core/grid.ts';
import { birdWalkAt } from '../core/aviary.ts';
import { galleryAt } from '../core/gallery.ts';
import { platformAt } from '../core/transport.ts';
import { walks, type Bed, type WalkStyle, type WalkOrder, type WalkFixture } from '../core/garden-walk.ts';
import type { PropId, Rot, Sim } from '../core/types.ts';
import { binsByPath, binRange } from './bin-reach.ts';
import { gardenAccess } from './garden-access.ts';
import type { VisitorReport } from './guest-report.ts';
import { doorTile, entranceTile, nextDoor, route, stepOpen, viewSpotInfo } from './paths.ts';
import { waterAt } from './world.ts';

export const walkLengths=[18,48,Infinity] as const;
export const walkOptions={feet:true,edges:true,replace:false,plants:true,comfort:true,extent:2,style:'blossom' as WalkStyle};
export type WalkOptions=typeof walkOptions;
export function emptyWalk(style:WalkStyle):WalkOrder{
  return {type:'gardenWalk',style,borders:[],previous:[],stops:[],beds:[]};
}

export function plantingTile(s:Sim,bed:Bed){
  const w=s.state.world;
  return nextDoor(s,tx(w,bed.path),ty(w,bed.path),bed.side);
}

/** One or two low drifts face the pavement, the taller specimen sits
 * behind them. Full-size trees always get the whole tile. */
export function plantBed(s:Sim,style:WalkStyle,bed:Bed){
  const t=plantingTile(s,bed),w=s.state.world,design=walks[style];
  const [dx,dy]=DIRS[bed.side],cx=tx(w,t)+.5,cy=ty(w,t)+.5;
  const stem=(def:PropId,along:number,out:number)=>({
    def,x:cx+.25*(dx*out-dy*along),y:cy+.25*(dy*out+dx*along)
  });
  const flip=t%2?-1:1;
  const front=[stem(design.carpet,flip,-1),stem(design.bloom,-flip,-1)];
  switch(bed.layer){
    case 'tree':return [stem(design.tree,0,0)];
    case 'shrub':return [...front,stem(design.small,flip,1)];
    case 'border':return [...front,stem(design.middle,flip,1),stem(design.color,-flip,1)];
    case 'carpet':return [...front,stem(t%3?design.carpet:design.bloom,-flip,1)];
  }
}

/** Resolve the same keep-clear rules both while drawing and when the
 * purchase lands. A later edit may have taken a proposed location. */
export function walkSites(s:Sim){
  const w=s.state.world,gate=entranceTile(s),keep=gardenAccess(s);
  const doors=new Set<number>(),rails=new Set<number>();
  for(const b of s.state.buildings){
    if(BUILDINGS[b.def].onPath)continue;
    const t=doorTile(s,b);
    if(t>=0)doors.add(t);
  }
  for(const e of s.state.exhibits)for(const p of viewSpotInfo(s,e.id))rails.add(p.tile);
  // A path may be open but still part of a gallery, a station or a gate.
  const outside=(t:number)=>Number.isInteger(t)&&t>=0&&t<w.path.length&&w.owned[t]===1&&
    t!==gate&&!s.d.exhibitAt[t]&&!birdWalkAt(s,t)&&!galleryAt(s,t)&&!platformAt(s.state,t)&&!keep(t);
  const path=(t:number)=>outside(t)&&!!w.path[t]&&!doors.has(t);
  const rest=(t:number)=>path(t)&&!s.d.buildingAt[t]&&!rails.has(t)&&!s.d.propsAt.has(t);
  const open=(t:number)=>outside(t)&&!w.path[t]&&!waterAt(w,t)&&!s.d.buildingAt[t]&&!s.d.propsAt.get(t)?.length;
  // Use only ground cover near habitats and lookouts. Its measured
  // height is below the sight model's cutoff, even in a dense bed.
  function low(t:number){
    const x=tx(w,t),y=ty(w,t);
    for(let j=y-5;j<=y+5;j++)for(let i=x-5;i<=x+5;i++){
      if(!inside(w,i,j))continue;
      const a=idx(w,i,j);
      if(s.d.exhibitAt[a])return true;
      const id=s.d.buildingAt[a];
      if(id&&BUILDINGS[s.d.byId.building(id)!.def].role==='view')return true;
    }
    return false;
  }
  function border(t:number,style:WalkStyle){
    const kind=walks[style].border;
    if(kind===EDGING_IDS[(w.edging?.[t]??0)-1])return false;
    const raised=kind==='lanterns'||kind==='lacquer'||kind==='rope';
    if(!raised&&waterAt(w,t))return false;
    const x=tx(w,t),y=ty(w,t),edges=tileEdges(w,x,y);
    return DIRS.some(([a,b],i)=>{
      if(w.barrier[edges[i]]||!inside(w,x+a,y+b))return false;
      const near=idx(w,x+a,y+b);
      return !w.path[near]&&(raised||!waterAt(w,near));
    });
  }
  return {path,rest,open,low,border};
}

export function combineSections(style:WalkStyle,sections:WalkOrder[],skip:Set<number>){
  const order=emptyWalk(style);
  for(const [i,q] of sections.entries())if(!skip.has(i)){
    order.beds.push(...q.beds);order.borders.push(...q.borders);order.previous.push(...q.previous);order.stops.push(...q.stops);
  }
  return order;
}

export function walkBill(s:Sim,cmd:WalkOrder){
  const plants=cmd.beds.flatMap(b=>plantBed(s,cmd.style,b));
  const upkeep=cmd.stops.reduce((n,p)=>n+BUILDINGS[p.def].upkeep,0);
  const quote=plants.length||cmd.stops.length||cmd.borders.length?s.preview(cmd):undefined;
  return {plants,quote,upkeep};
}

export function walkProposal(s:Sim,r:VisitorReport,rail:number,opt:WalkOptions){
  const gate=entranceTile(s),w=s.state.world,journey=route(s,gate,rail,opt.feet);
  const points=journey?[gate,...journey]:[];
  const sections:(WalkOrder&{mark:number;points:number[]})[]=[];
  const sites=walkSites(s),bins=binsByPath(s);
  const reserved=new Set<number>(),added={bench:new Set<number>(),bin:new Set<number>(),drinking_fountain:new Set<number>()};
  const gaps=(at:number,def:WalkFixture)=>{
    if(added[def].has(at))return false;
    if(def==='bin')return !bins.has(at);
    return r.service[def==='bench'?'energy':'thirst'].distance[at]>10;
  };
  const extent=walkLengths[opt.extent];
  let steps=0,riders=0,sinceBed=3,sinceStop=3,feature=0;
  // Cut at every vehicle ride. Never paint a straight line from one
  // station to the other, even if both ends are in the same section.
  let segment:number[]=[];
  function finish(){
    if(!segment.length)return;
    const part={...emptyWalk(opt.style),points:segment,mark:segment[Math.floor(segment.length/2)]};
    for(const t of segment){
      sinceBed++;sinceStop++;
      if(!sites.path(t))continue;
      if(opt.edges&&(opt.replace||!w.edging?.[t])&&sites.border(t,opt.style)){
        part.borders.push(t);part.previous.push(w.edging?.[t]??0);
      }
      if(opt.plants&&sinceBed>=3){
        // Alternate verges. When one is fenced use a free side instead.
        const sides=([0,1,2,3] as const).map(side=>({side,plot:nextDoor(s,tx(w,t),ty(w,t),side)}));
        const free=sides.filter(q=>sites.open(q.plot)&&!reserved.has(q.plot));
        const p=free[feature%2?free.length-1:0];
        if(p){
          const layer=sites.low(p.plot)?'carpet':feature%4===0?'tree':feature%2===0?'shrub':'border';
          part.beds.push({path:t,side:p.side,layer});reserved.add(p.plot);
          sinceBed=0;feature++;
        }
      }
      if(opt.comfort&&sinceStop>=3&&sites.rest(t)){
        const order:WalkFixture[]=r.service.energy.distance[t]>r.service.thirst.distance[t]?
          ['bench','drinking_fountain','bin']:['drinking_fountain','bench','bin'];
        const def=order.find(f=>gaps(t,f));
        if(!def)continue;
        // Keep the furniture facing the footway. The standard placement
        // rules still check every tile and its connection to the gate.
        const rot=(stepOpen(s,t,t-1)||stepOpen(s,t,t+1)?0:1) as Rot;
        part.stops.push({at:t,def,rot});
        for(const a of binRange(s,t,def==='bin'?6:15).keys())added[def].add(a);
        sinceStop=0;
      }
    }
    const spots=new Set([...part.beds.map(b=>b.path),...part.borders,...part.stops.map(b=>b.at)]);
    const changed=segment.filter(t=>spots.has(t));
    if(changed.length){
      part.mark=changed[Math.floor(changed.length/2)];
      sections.push(part);
    }
    segment=[];
  }
  const span:number[]=[];
  for(let i=points.length-1;i>=0;i--){
    const t=points[i];
    if(i<points.length-1){
      if(!stepOpen(s,t,points[i+1])){finish();riders++;sinceBed=sinceStop=3;}
      else steps++;
    }
    if(steps>extent)break;
    span.push(t);
    segment.push(t);
    if(segment.length===12)finish();
  }
  finish();
  return {sections,span,points,steps:Math.min(steps,extent),hops:riders};
}
