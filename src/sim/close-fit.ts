import { shareWalk, type WalkFit } from './shared-walk.ts';
import { edgeTiles, inside, tileEdges } from '../core/grid.ts';
import type { Blueprint } from '../core/blueprint.ts';
import type { BarrierId, HabitatCommand, ShiftCommand, Sim, StampCommand } from '../core/types.ts';
import { edgeOn } from './stamp.ts';
import { boundaries, printFloors, type Boundary, type Population } from './shared-fence.ts';

interface Footprint {
  cells:{x:number;y:number}[];
  residents:(dx:number,dy:number)=>Population;
  path?:(dx:number,dy:number)=>number;
  walls?:boolean;
  panels:(dx:number,dy:number,home:Set<number>)=>Map<number,BarrierId>;
}

/** Magnetism stops after one tile. Compare actual fence contacts on
 * the outline, so a concave layout can nest against another pen. Only
 * accept a move that passes the same preview used for construction. */
function fit(s:Sim,shape:Footprint,valid:(dx:number,dy:number)=>boolean,moving?:Set<number>){
  const w=s.state.world;
  if(!s.state.exhibits.length&&!shape.path)return;
  const choices:{dx:number;dy:number;rank:number;match:Boundary}[]=[];
  for(let dy=-1;dy<=1;dy++)next:for(let dx=-1;dx<=1;dx++){
    const home=new Set<number>();
    let beside=false;
    for(const p of shape.cells){
      const x=p.x+dx,y=p.y+dy,t=y*w.w+x;
      if(!inside(w,x,y))continue next;
      const e=s.d.exhibitAt[t];
      if(e&&!moving?.has(e)||w.path[t]&&!moving)continue next;
      home.add(t);
      if(!beside&&tileEdges(w,x,y).some(edge=>w.barrier[edge]))beside=true;
    }
    const paths=shape.path?.(dx,dy)??0;
    if(!beside&&!paths)continue;
    const panels=shape.panels(dx,dy,home);
    const match=boundaries(s,panels,home,shape.residents(dx,dy),shape.walls!==false,moving);
    if(match.problem)continue;
    const walls=shape.walls===false?0:match.material.size;
    // A path crossing the end of the draft should not tug the whole
    // exhibit sideways. A shared frontage needs two tiles in common.
    if(!walls&&paths<((dx||dy)?2:1))continue;
    const rank=walls+paths*.76-.23*(Math.abs(dx)+Math.abs(dy))-.019*match.change.length;
    choices.push({dx,dy,rank,match});
  }
  choices.sort((a,b)=>b.rank-a.rank);
  for(const choice of choices){
    if(valid(choice.dx,choice.dy))return choice;
  }
}

// A mouse can move many times inside the same tile. Reuse a match only
// until the next game step or edit. The preview still validates on click.
function key(s:Sim,cmd:ShiftCommand|StampCommand|HabitatCommand){
  const v=s.d.versions;
  return [cmd.x,cmd.y,cmd.rot,cmd.type,s.edits,s.state.tick,s.state.money,s.state.research.done.length,
    v.terrain,v.props,v.buildings,v.exhibits,v.barriers].join();
}
const fitted=new WeakMap<Sim,{key:string;print:Blueprint;out:ReturnType<typeof matchPrint>}>();
export function fitPrint(s:Sim,cmd:ShiftCommand|StampCommand,print:Blueprint,walk=false){
  const share=walk&&cmd.type==='stamp'&&print.path.some(Boolean);
  if(!print.rooms.length||!share&&(!cmd.join||!s.state.exhibits.length))return;
  const code=key(s,cmd)+','+cmd.join+','+share+','+cmd.flip+(cmd.type==='shift'?JSON.stringify([cmd.from,cmd.part]):'');
  const last=fitted.get(s);
  if(last?.key===code&&last.print===print)return last.out;
  const out=matchPrint(s,cmd,print,share);
  if(out&&!out.walk?.paths&&last?.print===print&&last.out&&!last.out.walk?.paths&&last.out.print.fence.every(([,v],i)=>v===out.print.fence[i][1]))out.print=last.out.print;
  fitted.set(s,{key:code,print,out});
  return out;
}
function matchPrint(s:Sim,cmd:ShiftCommand|StampCommand,print:Blueprint,share:boolean){
  const w=s.state.world,plan=printFloors(print);
  const moving=cmd.type==='shift'?new Set<number>():undefined;
  if(cmd.type==='shift'&&moving){
    const {from}=cmd;
    if(from.exhibit)moving.add(from.exhibit);
    else for(const e of s.state.exhibits)if(e.tiles.every(t=>{
      const x=t%w.w-from.x,y=Math.floor(t/w.w)-from.y;
      return x>=0&&y>=0&&x<from.w&&y<from.h;
    }))moving.add(e.id);
  }
  const path=share?print.path.flatMap((v,i)=>v?[{x:i%print.w+cmd.x,y:Math.floor(i/print.w)+cmd.y}]:[]):[];
  let walk:WalkFit|undefined;
  const order=(x:number,y:number):StampCommand|ShiftCommand=>
    walk?.paths&&cmd.type==='stamp'?{...cmd,print:walk.print,rot:0,flip:false,x,y}:{...cmd,x,y};
  const spot=fit(s,{
    walls:!!cmd.join,
    path:share?(dx,dy)=>{
      let n=0;
      for(const p of path){
        const x=p.x+dx,y=p.y+dy;
        if(inside(w,x,y)&&w.path[y*w.w+x])n++;
      }
      return n;
    }:undefined,
    cells:plan.tiles.map(t=>({x:t%print.w+cmd.x,y:Math.floor(t/print.w)+cmd.y})),
    residents:(dx,dy)=>plan.at(t=>t%print.w+cmd.x+dx+(Math.floor(t/print.w)+cmd.y+dy)*w.w,
      e=>edgeOn(w,print,e,cmd.x+dx,cmd.y+dy)),
    panels:(dx,dy)=>new Map(print.fence.map(([e,key])=>[edgeOn(w,print,e,cmd.x+dx,cmd.y+dy),key]))
  },(dx,dy)=>{
    const x=cmd.x+dx,y=cmd.y+dy;
    if(share)walk=shareWalk(s,print,x,y);
    return !walk?.blocked&&s.preview(order(x,y)).ok;
  },moving);
  if(!spot)return;
  const x=cmd.x+spot.dx,y=cmd.y+spot.dy;
  const {reuse,change,material}=spot.match;
  const fence:Blueprint['fence']=print.fence.map(([e,id])=>[e,material.get(edgeOn(w,print,e,x,y))??id]);
  return {cmd:order(x,y),print:{...(walk?.print??print),fence},reuse,change,walk};
}

const quick=new WeakMap<Sim,{key:string;out:ReturnType<typeof matchHabitat>}>();
export function fitHabitat(s:Sim,cmd:HabitatCommand,cells:{x:number;y:number}[],base:BarrierId){
  if(!cmd.join||!s.state.exhibits.length)return;
  const code=[key(s,cmd),cmd.species,cmd.style,cmd.variation,cmd.boxWidth,cmd.filter,base].join();
  const last=quick.get(s);
  if(last?.key===code)return last.out;
  const out=matchHabitat(s,cmd,cells,base);
  quick.set(s,{key:code,out});
  return out;
}
function matchHabitat(s:Sim,cmd:HabitatCommand,cells:{x:number;y:number}[],base:BarrierId){
  const w=s.state.world;
  const spot=fit(s,{
    cells,residents:()=>[cmd.species],
    panels:(_x,_y,home)=>{
      const out=new Map<number,BarrierId>();
      for(const t of home)for(const edge of tileEdges(w,t%w.w,Math.floor(t/w.w))){
        if(edgeTiles(w,edge).some(i=>!home.has(i)))out.set(edge,base);
      }
      return out;
    }
  },(dx,dy)=>s.preview({...cmd,x:cmd.x+dx,y:cmd.y+dy}).ok);
  if(spot)return {cmd:{...cmd,x:cmd.x+spot.dx,y:cmd.y+spot.dy},reuse:spot.match.reuse,change:spot.match.change};
}
