import { BUILDINGS, PATH_IDS } from '../content/index.ts';
import type { Blueprint, PrintStand } from '../core/blueprint.ts';
import { DIRS, idx, inside, tx, ty } from '../core/grid.ts';
import { platformAt } from '../core/transport.ts';
import type { Sim } from '../core/types.ts';
import { standTiles } from './blueprint.ts';

export interface WalkFit {
  print:Blueprint;
  paths:number;
  moved:number;
  reused:number;
  blocked?:boolean;
}

/** Match existing paving and trim. A second frontage often puts two signs
 * on one tile. Find a position nearby along the incoming path, preserving
 * the older furniture, names and finishes exactly where they stand. */
export function shareWalk(s:Sim,p:Blueprint,x:number,y:number):WalkFit{
  const w=s.state.world;
  const on=(i:number)=>idx(w,x+tx(p,i),y+ty(p,i));
  const used=new Set<number>();
  let paths=0,moved=0,reused=0,copy:Blueprint|undefined;
  for(let i=0;i<p.path.length;i++)if(p.path[i]&&inside(w,x+tx(p,i),y+ty(p,i))){
    const t=on(i);
    if(!w.path[t])continue;
    paths++;
    if(!copy)copy={...p,path:p.path.slice(),edging:p.edging?.slice()};
    copy.path[i]=PATH_IDS[w.path[t]-1];
    if(copy.edging)copy.edging[i]=null;
    if(s.d.buildingAt[t]||platformAt(s.state,t))used.add(i);
  }
  if(!copy||!used.size)return {print:copy??p,paths,moved,reused};
  const fit=copy,queue:PrintStand[]=[];
  fit.stands=p.stands.filter(b=>{
    if(!BUILDINGS[b.def].onPath)return true;
    const i=idx(p,b.x,b.y);
    if(used.has(i)&&['lamp','bench','bin','exhibit_sign'].includes(b.def)){
      // An existing bench, lamp or bin can serve visitors on either side.
      // Keep custom pieces and named signs separate.
      const old=s.d.byId.building(s.d.buildingAt[on(i)]);
      if(old?.def===b.def&&b.def!=='exhibit_sign'&&!b.paint&&!b.words&&!b.facade)reused++;
      else queue.push(b);
      return false;
    }
    for(const t of standTiles(p,b))used.add(t);
    return true;
  });
  const nextTo=(b:PrintStand)=>{
    const start=idx(p,b.x,b.y),seen=new Set([start]),work=[start];
    for(let step=0;step<3;step++){
      const end=work.length;
      for(let k=0;k<end;k++)for(const [dx,dy] of DIRS){
        const x=tx(p,work[k])+dx,y=ty(p,work[k])+dy,t=idx(p,x,y);
        if(!inside(p,x,y)||!p.path[t]||seen.has(t))continue;
        if(!used.has(t))return t;
        seen.add(t);work.push(t);
      }
      work.splice(0,end);
    }
    return -1;
  };
  let blocked=false;
  for(const b of queue){
    const t=nextTo(b);
    if(t<0){blocked=true;fit.stands.push(b);continue;}
    used.add(t);moved++;fit.stands.push({...b,x:tx(p,t),y:ty(p,t)});
  }
  return {print:fit,paths,moved,reused,blocked};
}
