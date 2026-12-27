import { PROPS, TERRAIN, TERRAIN_IDS } from '../content/index.ts';
import { edgeInfo, tileEdges, tx, ty } from '../core/grid.ts';
import type { Sim } from '../core/types.ts';
import type { Neighbor } from '../sim/neighbor-sites.ts';
import type { parkGrid } from '../sim/park-footprint.ts';
import { inspectDrawing } from '../sim/footprint.ts';
import { coverOf } from '../sim/blueprint.ts';

type Grid=ReturnType<typeof parkGrid>;

/** Existing scenery stays underneath the drawing. The proposed site
 * highlights shared fence sections in the same colors as the park ghost. */
export function showPark(canvas:HTMLCanvasElement,s:Sim,grid:Grid,clear:boolean,near:number|undefined,
  tip:number,radius:number,erase:boolean,site?:Neighbor){
  const c=canvas.getContext('2d')!,w=s.state.world,{d,x,y,at}=grid;
  const unit=canvas.width/d.w,free=grid.usable(clear);
  c.setTransform(unit,0,0,unit,0,0);
  c.fillStyle='#847053';c.fillRect(0,0,d.w,d.h);
  const rect=(x:number,y:number,b:number,h:number,color:string)=>{
    c.fillStyle=color;c.fillRect(x,y,b,h);
  };
  const dot=(x:number,y:number,r:number,color:string)=>{
    c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=color;c.fill();
  };
  const invalid=inspectDrawing(d);
  const bad=new Set(invalid.loose.concat(invalid.gaps));
  const barriers=new Set<number>(),outline=new Set<number>();
  for(let i=0;i<d.tiles.length;i++){
    const u=tx(d,i),v=ty(d,i),t=at(i);
    const e=s.d.byId.exhibit(s.d.exhibitAt[t]);
    const soil=TERRAIN[TERRAIN_IDS[w.terrain[t]]];
    rect(u,v,1,1,w.owned[t]?soil.colorB:'#97876c');
    if(e){
      rect(u,v,1,1,e.tank?'#598892':e.id===near?'#7e854e':'#787254');
    }else if(w.path[t]){
      rect(u,v,1,1,'#f5d69a');rect(u+.14,v+.14,.72,.72,'#edd29a');
    }else if(!free[i])rect(u,v,1,1,'#382d3155');
    for(const p of s.d.propsAt.get(t)??[]){
      const def=PROPS[p.def];
      const r=def.size===2?.343:.21;
      dot(p.x-x,p.y-y+.06,r,'#344528');
      dot(p.x-x,p.y-y,r*.89,def.kind==='rock'?'#9e9986':'#517437');
      dot(p.x-x-.057,p.y-y-.071,r*.51,def.kind==='rock'?'#dbd1b8':'#80a746');
    }
    if(w.path[t]&&s.d.buildingAt[t])dot(u+.5,v+.5,.24,'#935731');
    else if(s.d.buildingAt[t]){
      rect(u,v,1,1,'#603c26');rect(u+.08,v+.08,.84,.84,'#bf7640');
    }
    if(d.tiles[i])rect(u,v,1,1,free[i]?'#acea78ed':'#f5a07a');
    if(bad.has(i))rect(u,v,1,1,'#ec8a51');
    c.lineWidth=.031;c.strokeStyle='#452e193c';c.strokeRect(u,v,1,1);
    for(const edge of tileEdges(w,x+u,y+v)){
      if(w.barrier[edge])barriers.add(edge);
      if(d.tiles[i]){
        if(outline.has(edge))outline.delete(edge);
        else outline.add(edge);
      }
    }
  }
  if(site){
    const {print,x:left,y:top}=site.cmd;
    coverOf(print).forEach((v,i)=>{
      const u=left+tx(print,i)-x,r=top+ty(print,i)-y;
      if(v&&!print.soil[i])rect(u+.03,r+.03,.94,.94,v===2?'#ffefad':'#9e4938');
    });
  }
  for(const a of s.state.animals)if(a.x>=x&&a.x<x+d.w&&a.y>=y&&a.y<y+d.h)dot(a.x-x,a.y-y,.19,'#fff9d8');
  function fence(edge:number,color:string,width:number){
    const b=edgeInfo(w,edge),u=b.x-x,v=b.y-y;
    c.lineWidth=width;c.strokeStyle=color;c.beginPath();c.moveTo(u,v);
    c.lineTo(u+(b.horizontal?1:0),v+(b.horizontal?0:1));c.stroke();
  }
  c.lineCap='round';
  for(const edge of barriers)fence(edge,'#453225',.141);
  for(const e of s.state.exhibits)if(e.gate>=0&&barriers.has(e.gate)){
    fence(e.gate,'#fff5cb',.23);fence(e.gate,e.gateManual?'#a33828':'#97692f',.114);
  }
  const reuse=site?new Set(site.reuse):barriers,change=new Set(site?.change);
  for(const edge of outline)fence(edge,'#12402e',.268);
  for(const edge of outline)fence(edge,change.has(edge)?'#ffb442':reuse.has(edge)?'#3df1c4':'#ffffc2',reuse.has(edge)||change.has(edge)?.24:.143);
  if(tip>=0){
    c.lineWidth=.145;c.strokeStyle=erase?'#762914':'#174532';
    c.strokeRect(tx(d,tip)-radius+.02,ty(d,tip)-radius+.02,2*radius+.96,2*radius+.96);
  }
}
