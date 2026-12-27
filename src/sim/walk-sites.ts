// Fit the whole walk inside the rectangle the player picked. Rank
// possible sites cheaply, then quote only the most promising distinct
// placements through the usual fence, furniture, terrain and stamp rules.
import { PROPS } from '../content/index.ts';
import { PRINT_SIDE, type Area, type Blueprint } from '../core/blueprint.ts';
import { DIRS, idx, inside, tileEdges, tx, ty } from '../core/grid.ts';
import type { Rot, Sim } from '../core/types.ts';
import { coverOf, turnPrint } from './blueprint.ts';
import { fitWalk, type WalkBox, type WalkFit } from './compact-walk.ts';
import type { ExhibitRow } from './exhibit-row.ts';
import { siteAt, type Neighbor } from './neighbor-sites.ts';
import { connected } from './paths.ts';
import { waterAt } from './world.ts';

export interface WalkSite extends Neighbor {
  fit:WalkFit;
  turn:Rot;
}
export interface WalkSearch extends Omit<WalkBox,'width'|'depth'> {
  turn:Rot;
  rotate?:boolean;
  clear?:boolean;
  /** Keep the exact exhibit layout and just search for a position. */
  exact?:WalkFit;
}
export interface WalkSurvey {
  sites:WalkSite[];
  problem?:string;
}
interface Choice {
  fit:WalkFit;turn:Rot;print:Blueprint;
  x:number;y:number;
  score:number;paths:number;walls:number;clearing:number;
}

export function walkSites(s:Sim,row:ExhibitRow,area:Area,options:WalkSearch):WalkSurvey{
  const w=s.state.world,{x:left,y:top,w:width,h:height}=area;
  const sites:WalkSite[]=[];
  if(![left,top,width,height].every(Number.isInteger)||width<1||height<1||
    width>PRINT_SIDE||height>PRINT_SIDE||!inside(w,left,top)||!inside(w,left+width-1,top+height-1)){
    return {sites,problem:'Choose up to '+PRINT_SIDE+' × '+PRINT_SIDE+' tiles inside the zoo.'};
  }
  const cells=width*height,available=new Uint8Array(cells),paths=new Uint8Array(cells);
  const growth=new Uint16Array(cells),contact=new Uint8Array(cells),links=new Uint8Array(cells);
  let trees=0;
  for(let i=0;i<cells;i++){
    const x=left+tx(area,i),y=top+ty(area,i),t=idx(w,x,y);
    if(!w.owned[t]||s.d.exhibitAt[t]||!w.path[t]&&(s.d.buildingAt[t]||waterAt(w,t)))continue;
    const props=s.d.propsAt.get(t);
    if(props?.some(p=>PROPS[p.def].relic))continue;
    if(props?.length){
      trees+=props.length;
      if(!options.clear)continue;
      growth[i]=props.length;
    }
    available[i]=1;
    if(w.path[t]){paths[i]=1;if(connected(s,t))links[i]=1;}
    const edges=tileEdges(w,x,y);
    for(const [d,[dx,dy]] of DIRS.entries()){
      if(!inside(w,x+dx,y+dy))continue;
      const u=idx(w,x+dx,y+dy);
      if(s.d.exhibitAt[u])contact[i]++;
      if(!w.barrier[edges[d]]&&w.path[u]&&connected(s,u))links[i]=1;
    }
  }

  const candidates:Choice[]=[];
  const tried=new Map<number,WalkFit|string>();
  let fits=false,shortfall=Infinity,issue='';
  for(let j=0;j<(options.rotate?4:1);j++){
    const turn=(options.turn+j)%4 as Rot;
    const a=turn%2?height:width,b=turn%2?width:height;
    let fit=options.exact??tried.get(a);
    if(!fit){
      fit=fitWalk(s,row,{width:a,depth:b,keepSides:options.keepSides,extra:options.extra,fixed:options.fixed});
      tried.set(a,fit);
    }
    if(typeof fit==='string'){issue=fit;continue;}
    const print=turnPrint(fit.layout.print,turn);
    if(print.w>width||print.h>height){
      const over=Math.max(print.w-width,0)+Math.max(print.h-height,0);
      if(over<shortfall){
        shortfall=over;
        issue='Allow '+print.w+' × '+print.h+' tiles for this walk or adjust the spacing.';
      }
      continue;
    }
    fits=true;
    const path:number[]=[],rest:number[]=[],soil:number[]=[];
    coverOf(print).forEach((v,i)=>{
      const t=idx(area,tx(print,i),ty(print,i));
      if(v===2)path.push(t);
      else if(v){rest.push(t);if(print.soil[i])soil.push(t);}
    });
    for(let y=0;y<=height-print.h;y++)next:for(let x=0;x<=width-print.w;x++){
      const start=idx(area,x,y);
      let clearing=0,shared=0,linked=false,walls=0;
      for(const k of rest){
        const i=start+k;
        if(!available[i]||paths[i])continue next;
        clearing+=growth[i];
      }
      for(const k of path){
        const i=start+k;
        if(!available[i])continue next;
        clearing+=growth[i];shared+=paths[i];
        if(links[i])linked=true;
      }
      for(const k of soil)walls+=contact[start+k];
      const distance=Math.abs(x+(print.w-width)/2)+Math.abs(y+(print.h-height)/2);
      const score=Number(linked)*160+walls*2.14+shared*1.91-clearing*1.83-distance*.37-j*.07;
      candidates.push({fit,turn,print,x:x+left,y:y+top,score,paths:shared,walls,clearing});
    }
  }
  if(!fits)return {sites,problem:issue};
  candidates.sort((a,b)=>b.score-a.score);
  let attempts=0;
  for(const q of candidates){
    if(attempts>=18||sites.length>=6)break;
    const {x,y,print,walls,paths,clearing,fit,turn}=q;
    // Offer a few distinct sites instead of showing the same position
    // with a one-tile offset. A different orientation can change access.
    if(sites.some(p=>p.turn===turn&&Math.abs(p.cmd.x-x)+Math.abs(p.cmd.y-y)<Math.min(print.w,print.h)*.53))continue;
    attempts++;
    const site=siteAt(s,print,x,y,{walls,facing:0,direction:turn,clearing,paths});
    if(typeof site==='string'){
      if(attempts===1)issue=site;
      continue;
    }
    sites.push({...site,fit,turn,walls:site.reuse.length+site.change.length});
  }
  if(sites.length)return {sites:sites.sort((a,b)=>Number(b.linked)-Number(a.linked)||b.frontage.filter(Boolean).length-a.frontage.filter(Boolean).length)};
  if(attempts&&issue)return {sites,problem:issue};
  return {sites,problem:!options.clear&&trees?'No clear site found. Allow clearing plants and rocks, or mark a larger area.':
    'No site found between the existing exhibits, paths and water. Mark a larger area or try a different orientation.'};
}
