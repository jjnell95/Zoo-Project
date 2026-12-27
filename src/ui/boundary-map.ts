import type { Area } from '../core/blueprint.ts';
import { edgeInfo, edgeMid, idx, tx, ty } from '../core/grid.ts';
import type { Exhibit, Sim, World } from '../core/types.ts';
import type { BoundaryPlan, Trade } from '../sim/boundary-plan.ts';
import { rimEdges } from '../sim/exhibits.ts';

export function frameRooms(w:World,rooms:Exhibit[]){
  const tiles=rooms.flatMap(r=>r.tiles),xs=tiles.map(t=>tx(w,t)),ys=tiles.map(t=>ty(w,t));
  const x=Math.min(...xs),y=Math.min(...ys);
  return {x,y,w:Math.max(...xs)+1-x,h:Math.max(...ys)+1-y};
}

export function cells(w:World,a:Area){
  const out:number[]=[];
  for(let y=a.y;y<a.y+a.h;y++)for(let x=a.x;x<a.x+a.w;x++)out.push(idx(w,x,y));
  return out;
}

const green='#74ffe0',amber='#ffcd67',ink='#15382e';

export type BoundarySketch=Pick<BoundaryPlan,'home'|'other'|'paint'|'block'|'locks'|'tiles'>&{
  dividing?:boolean;
};

export function showBoundary(s:Sim,g:CanvasRenderingContext2D,k:number,plan:BoundarySketch,
  trade:Trade,views:readonly number[],select:Area|undefined,to:number|null,hover?:number){
  const w=s.state.world,at=s.d.exhibitAt;
  const brush=select?cells(w,select):[];
  const view=select?plan.paint(trade,brush,to):trade;
  const owner=(t:number)=>view.get(t)??at[t];
  const rooms=plan.other?[plan.home,plan.other]:[plan.home];
  const path=(tiles:number[])=>{
    const shape=new Path2D();
    for(const t of tiles)shape.rect(tx(w,t),ty(w,t),1,1);
    return shape;
  };
  g.save();
  const areas=rooms.map(e=>plan.tiles(e,view));
  const shade=path(areas.flat());
  shade.rect(0,0,w.w,w.h);g.fillStyle='#0a232e65';g.fill(shade,'evenodd');
  const line=(edges:number[])=>{
    const rim=new Path2D();
    for(const edge of edges){
      const {x,y,horizontal}=edgeInfo(w,edge);
      rim.moveTo(x,y);rim.lineTo(x+Number(horizontal),y+Number(!horizontal));
    }
    return rim;
  };
  const stroke=(shape:Path2D,color:string,n:number)=>{
    g.strokeStyle=color;g.lineWidth=n/k;g.stroke(shape);
  };
  g.lineJoin='round';g.lineCap='round';
  const shared:number[]=[];
  for(const [i,e] of rooms.entries()){
    const shape=path(areas[i]);
    g.fillStyle=i?'#ffb23a36':'#42efbd38';g.fill(shape);
    const edges=rimEdges(w,areas[i],t=>owner(t)===e.id);
    if(!i)for(const edge of edges){
      const {x,y,horizontal}=edgeInfo(w,edge);
      const t=y*w.w+x,u=t-(horizontal?w.w:1);
      if(plan.dividing?view.has(t)||view.has(u):owner(t)&&owner(u))shared.push(edge);
    }
    const rim=line(edges);
    stroke(rim,ink,9);stroke(rim,i?amber:green,4.5);
  }
  const common=line(shared);
  stroke(common,ink,10);stroke(common,'#ffffff',5);
  const cut=line(rooms.flatMap(e=>rimEdges(w,e.tiles,t=>at[t]===e.id)).filter(edge=>{
    const {x,y,horizontal}=edgeInfo(w,edge);
    const t=y*w.w+x;
    return owner(t)===owner(t-(horizontal?w.w:1));
  }));
  g.setLineDash([11/k,8/k]);stroke(cut,'#803b2d',7);stroke(cut,'#ffb6a2',3);g.setLineDash([]);

  if(!plan.dividing)for(const [t,id] of view){
    const x=tx(w,t),y=ty(w,t),plus=id===plan.home.id;
    g.fillStyle=plus?'#30ffca99':'#ffc540ba';
    g.fillRect(x+.06,y+.06,.88,.88);
    if(k<14)continue;
    const mark=new Path2D();
    mark.moveTo(x+.31,y+.5);mark.lineTo(x+.69,y+.5);
    if(plus){mark.moveTo(x+.5,y+.31);mark.lineTo(x+.5,y+.69);}
    stroke(mark,ink,Math.min(.096*k,4));
  }
  const point=(x:number,y:number,r:number,color:string)=>{
    g.beginPath();g.arc(x,y,r,0,Math.PI*2);
    g.fillStyle=color;g.fill();g.strokeStyle=ink;g.lineWidth=2.5/k;g.stroke();
  };
  const r=Math.min(.28,10/k);
  for(const t of plan.locks.keys())if(rooms.some(e=>at[t]===e.id)){
    const x=tx(w,t),y=ty(w,t);
    g.fillStyle='#2a232945';g.fillRect(x+.04,y+.04,.92,.92);
    point(x+.5,y+.5,r*.55,'#ffa39a');
  }
  for(const e of rooms){
    if(e.gate>=0){
      const p=edgeMid(w,e.gate);
      point(p.x,p.y,r*1.21,'#ffec9f');
    }
    for(const a of s.d.animalsIn(e.id))point(a.x,a.y,r*1.13,'#fffdf1');
  }
  for(const t of views)point(tx(w,t)+.5,ty(w,t)+.5,r,'#75eaff');
  if(select||hover!==undefined){
    const mask=path(select?brush:[hover!]);
    stroke(mask,'#192920',5);
    stroke(mask,!select&&plan.block(hover!)?'#ff9a81':'#fff',2.6);
  }
  g.restore();
}
