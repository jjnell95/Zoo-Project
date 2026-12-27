import type { Exhibit, GuestNeed, Sim } from '../core/types.ts';
import { clamp, tx, ty } from '../core/grid.ts';
import { transfer } from '../sim/paths.ts';
import { NEARBY, type VisitorReport } from '../sim/guest-report.ts';
import type { TrailStop, traceTrail } from '../sim/trail-planner.ts';
import type { GuestLayer } from './guest-map.ts';

type Journey=ReturnType<typeof traceTrail>;
/** Keep the number over the enclosure, even in a crescent or on
 * opposite sides of the very same path. */
export function marker(s:Sim,e:Exhibit){
  const w=s.state.world;
  let x=0,y=0;
  for(const i of e.tiles){x+=tx(w,i);y+=ty(w,i);}
  x/=e.tiles.length;y/=e.tiles.length;
  const dist=(t:number)=>(tx(w,t)-x)**2+(ty(w,t)-y)**2;
  return e.tiles.reduce((a,b)=>dist(a)<dist(b)?a:b);
}
export function trailLayer(s:Sim,r:VisitorReport,rows:readonly TrailStop[],trip:Journey,ink:string,
    pick:(tile:number)=>void,title:(tile:number)=>string,need?:GuestNeed):GuestLayer{
  const markers=rows.map(q=>q.e?marker(s,q.e):-1);
  const line=new Set(trip.legs.flatMap(l=>l.points)),distance=need&&r.service[need].distance;
  return {
    label:'Trail map. Click habitats to add or remove stops. Drag or use arrow keys to pan and plus or minus to zoom.',
    plot:{pick,title,hide:new Set(rows.map(q=>q.id))},
    markers:markers.filter(i=>i>=0),
    color:i=>line.has(i)?'#fff8db':'#d9caa8',
    draw(g,px,py,k){
      g.save();
      const dots=clamp(k*.34,4,9),radius=clamp(k*.94,16,28);
      g.lineCap=g.lineJoin='round';
      // The return trip can retrace the same path. Draw the outlines
      // together, then the colored strokes, so joins stay seamless.
      const path=new Path2D(),rides=new Path2D();
      const arrows:[number,number,number][]=[];
      for(const {points} of trip.legs){
        if(!points.length)continue;
        for(let j=1;j<points.length;j++){
          const a=points[j-1],b=points[j],p=transfer(s,a,b)?rides:path;
          p.moveTo(px(a),py(a));p.lineTo(px(b),py(b));
          if(j===Math.ceil(points.length*.48)){
            arrows.push([(px(a)+px(b))*.5,(py(a)+py(b))*.5,Math.atan2(py(b)-py(a),px(b)-px(a))]);
          }
        }
      }
      for(const [i,color] of ['#203b33','#fff6d3',ink].entries()){
        g.strokeStyle=color;g.lineWidth=dots+[8,5,0][i];
        g.stroke(path);g.setLineDash([15,18]);g.stroke(rides);g.setLineDash([]);
      }
      if(!distance&&k>=13)for(const [a,b,angle] of arrows){
        g.save();g.translate(a,b);g.rotate(angle);
        g.beginPath();g.moveTo(-5,-7);g.lineTo(5,0);g.lineTo(-5,7);g.closePath();
        g.strokeStyle='#163731';g.lineWidth=4;g.stroke();g.fillStyle='#ffedb0';g.fill();g.restore();
      }
      if(distance)for(const t of line){
        g.beginPath();g.arc(px(t),py(t),dots*.72,0,Math.PI*2);
        g.fillStyle=distance[t]<=NEARBY?'#80ffe7':'#ff845d';g.fill();
      }
      if(need)for(const d of r.service[need].accessible){
        const i=d.service.door;
        g.beginPath();g.roundRect(px(i)-10,py(i)-10,20,20,5);
        g.strokeStyle='#fff8d5';g.lineWidth=4;g.stroke();g.fillStyle='#14725c';g.fill();
        g.fillStyle='#fff8d5';g.fillRect(px(i)-2,py(i)-6,4,12);g.fillRect(px(i)-6,py(i)-2,12,4);
      }
      rows.forEach((q,i)=>{
        if(q.tile<0||markers[i]<0)return;
        const mx=px(markers[i]),my=py(markers[i]),x=px(q.tile),y=py(q.tile);
        g.beginPath();g.moveTo(mx,my);g.lineTo(x,y);
        g.lineWidth=7;g.strokeStyle='#23342c';g.stroke();g.lineWidth=3;g.strokeStyle='#fff2bb';g.stroke();
        g.beginPath();g.arc(x,y,dots+1,0,Math.PI*2);
        g.lineWidth=4;g.strokeStyle='#23342c';g.stroke();g.fillStyle='#ffde7b';g.fill();
      });
      rows.forEach((q,i)=>{
        const t=markers[i];
        if(t<0)return;
        const x=px(t),y=py(t);
        g.beginPath();g.arc(x,y,radius,0,Math.PI*2);
        g.strokeStyle='#1b3227';g.lineWidth=10;g.stroke();
        g.strokeStyle='#fff4cc';g.lineWidth=6;g.stroke();g.fillStyle=q.issue?'#923826':ink;g.fill();
        g.font='bold '+Math.round(radius*1.34)+'px Signika, sans-serif';g.textAlign='center';g.textBaseline='middle';
        g.fillStyle='#fffaf0';g.fillText(String(i+1),x,y+1);
      });
      g.restore();
    }
  };
}
