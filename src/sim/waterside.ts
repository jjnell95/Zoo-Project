import type { Blueprint,PrintStand } from '../core/blueprint.ts';
import type { BuildingId,PropId,Rot } from '../core/types.ts';
import { canDesign } from '../content/architecture.ts';
import { paintable,tidyCoat } from '../content/paints.ts';
import { PROPS } from '../content/props.ts';
import { BUILDINGS } from '../content/buildings.ts';
import { footprint } from '../core/grid.ts';
import { turnPrint } from './blueprint.ts';
import type { PlazaPlan } from './plaza.ts';

/** One uninterrupted wildlife edge along the north. The long arrival
 * walk slips past the off-center terrace, then turns into a short pier.
 * The open fern pocket between the two buildings is deliberately low.
 * All planks and walls are on dry land, including by the creek. */
export function waterside(p:PlazaPlan):Blueprint{
  const w=11,h=7;
  const blank=()=>Array(w*h).fill(null);
  const print:Blueprint={name:p.name.trim()||'Waterside terrace',w,h,path:blank(),soil:blank(),rooms:[],plants:[],stands:[],fence:[]};
  const at=(x:number,y:number)=>y*w+x;
  const walk=(x:number,y:number,wood=false)=>{
    print.path[at(x,y)]=wood&&p.inlay?p.inlay:p.base;
  };
  const put=(def:BuildingId,x:number,y:number,rot:Rot=0,letter=0)=>{
    const b:PrintStand={def,x,y,rot};
    if(p.style&&canDesign(def))b.facade={...p.style.facade,sign:p.signs[letter]??''};
    const paint=p.style&&tidyCoat(p.style.paint);
    if(paint&&paintable(def))b.paint=paint;
    const d=BUILDINGS[def],[u,v]=footprint(d,rot);
    if(!d.onPath)for(let j=y;j<y+v;j++)for(let i=x;i<x+u;i++)print.path[at(i,j)]=null;
    print.stands.push(b);
  };
  const plants=(id:PropId,x:number,y:number,scale=1)=>{
    print.soil[at(x,y)]='woodland';
    const full=PROPS[id].size===2;
    print.plants.push({def:id,x:x+(full?.5:x%2?.75:.25),y:y+(full?.5:y%2?.25:.75),scale,rot:(at(x,y)*37%624)/100});
  };
  for(let x=0;x<w;x++){
    walk(x,3,x<5||x>6);
    walk(x,4);
  }
  for(let y=5;y<h;y++){walk(5,y);walk(6,y,true);}
  for(let x=7;x<=9;x++){walk(x,1,true);walk(x,2,true);}
  walk(6,2,true);
  put('cedar_terrace',1,0);
  put('cedar_hide',7,0);
  put('coffee',1,5,2,0);
  put('restroom',2,5,2,1);
  put('quiet_garden',7,5,2);
  if(p.bench){
    put('bench',7,2,3);put('bench',10,4,2);
  }
  if(p.lamps){
    put('lamp',0,3);put('lamp',9,1,2);put('lamp',6,5,1);
  }
  if(p.bin){put('bin',1,4,2);put('bin',7,3,1);}
  if(p.drink)put('drinking_fountain',4,4,2);
  put('trail_sign',5,5,3);
  plants('redwood',0,1,.92);plants('sword_fern',0,2);
  plants('sword_fern',5,1,.96);plants('sword_fern',6,0,1.08);
  plants('vine_maple',6,1,.93);
  plants('sword_fern',10,0);plants('redwood',10,2);
  plants('vine_maple',0,5);plants('sword_fern',1,6,1.11);plants('sword_fern',3,6);
  plants('dogwood',4,6,.93);plants('sword_fern',4,5,.88);
  plants('sword_fern',10,5,1.07);plants('vine_maple',10,6,1.12);
  const result=turnPrint(print,p.turn,p.flip);
  result.plants.sort((a,b)=>Math.floor(a.y*2)-Math.floor(b.y*2)||a.x-b.x);
  return result;
}
