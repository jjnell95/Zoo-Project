import type { Area } from '../core/blueprint.ts';
import { areaMap } from './area-map.ts';
import { clamp, edgeInfo, idx, tx, ty } from '../core/grid.ts';
import type { Sim } from '../core/types.ts';
import { coverOf, roomTiles } from '../sim/blueprint.ts';
import { entranceTile } from '../sim/paths.ts';
import { printZoo } from '../sim/print-zoo.ts';
import type { Neighbor } from '../sim/neighbor-sites.ts';
import { districtMap } from './district-map.ts';
type Point={x:number;y:number};
interface Pins {
  locations:Map<number,number>;
  select:(t?:number)=>void;
}
export function walkMap(s:Sim,start:Area,choose:(a:Area)=>void,pins?:Pins){
  const w=s.state.world,gate=entranceTile(s);
  let site:Neighbor|undefined,model:HTMLCanvasElement|undefined,approach:number[]=[];
  let labels:Point[]=[];
  let center=start,target=-1,cursor:Point|undefined;
  let clip:Path2D|undefined,rim:Path2D|undefined;
  const {canvas,buttons,draw,refocus}=areaMap(s,start,{choose:q=>{center=q;choose(q);},paint,
    pick(t){
      if(!pins||target<0)return false;
      pins.select(idx(w,t.x,t.y));
      return true;
    },
    pickKey(e){
      if(!pins||!cursor)return false;
      if(e.key==='Escape')pins.select();
      else if(e.key==='Enter'||e.key===' ')pins.select(idx(w,cursor.x,cursor.y));
      else{
        const d=({ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]} as Record<string,number[]>)[e.key];
        if(!d)return false;
        cursor={x:clamp(cursor.x+d[0],0,w.w-1),y:clamp(cursor.y+d[1],0,w.h-1)};
        draw();
      }
      return true;
    },
    label:'Walk site map. Drag to mark land. Arrow keys move the area. Shift and arrows resize. Use plus and minus to zoom.'});
  function paint(g:CanvasRenderingContext2D,box:Area,k:number,dragging:boolean){
    const edge=new Path2D();edge.rect(box.x,box.y,box.w,box.h);
    const shade=new Path2D(edge);shade.rect(0,0,w.w,w.h);
    g.fillStyle='#07272482';g.fill(shade,'evenodd');
    g.strokeStyle='#133c32';g.lineWidth=7/k;g.stroke(edge);
    g.strokeStyle='#ffe58c';g.lineWidth=4/k;g.setLineDash([15/k,6/k]);g.stroke(edge);g.setLineDash([]);
    if(site&&model&&clip&&rim&&!dragging){
      const {x:u,y:v,print:p}=site.cmd;
      g.save();g.translate(u,v);g.clip(clip);g.drawImage(model,0,0,p.w,p.h);g.restore();
      g.lineJoin='round';g.lineCap='round';
      g.strokeStyle='#0a3230';g.lineWidth=9/k;g.stroke(rim);
      g.strokeStyle='#edffe2';g.lineWidth=4/k;g.stroke(rim);
      const panels=(edges:number[],color:string)=>{
        g.beginPath();
        for(const e of edges){
          const {x,y,horizontal}=edgeInfo(w,e);
          g.moveTo(x,y);g.lineTo(x+Number(horizontal),y+Number(!horizontal));
        }
        g.lineWidth=10/k;g.strokeStyle='#113930';g.stroke();
        g.lineWidth=6/k;g.strokeStyle=color;g.stroke();
      };
      panels(site.reuse,'#24ffe0');panels(site.change,'#ff9b30');
      const radius=clamp(k*.85,17,24)/k;
      g.font='bold '+radius*1.31+'px sans-serif';g.textAlign='center';g.textBaseline='middle';
      for(const [i,point] of labels.entries()){
        g.beginPath();g.arc(point.x,point.y,radius,0,Math.PI*2);
        g.fillStyle=site.frontage[i]?'#163e33':'#803718';g.fill();
        g.strokeStyle='#ffecb6';g.lineWidth=3/k;g.stroke();
        g.fillStyle='#fff4cc';g.fillText(String(i+1),point.x,point.y+.06*radius);
      }
      g.beginPath();
      for(const [j,t] of approach.entries()){
        const a=tx(w,t)+.5,b=ty(w,t)+.5;
        const prev=approach[j-1];
        if(!j||Math.abs(tx(w,prev)-tx(w,t))+Math.abs(ty(w,prev)-ty(w,t))!==1)g.moveTo(a,b);
        else g.lineTo(a,b);
      }
      g.lineWidth=9/k;g.strokeStyle='#124444';g.stroke();
      g.lineWidth=4/k;g.strokeStyle='#6ef5e6';g.stroke();
    }
    if(pins&&!dragging){
      for(const [i,t] of pins.locations){
        const x=tx(w,t)+.5,y=ty(w,t)+.5;
        const r=clamp(k*.61,13,19)/k;
        g.beginPath();g.moveTo(x,y);
        g.bezierCurveTo(x-2.35*r,y-3.38*r,x+2.35*r,y-3.38*r,x,y);
        g.fillStyle='#ffd256';g.fill();g.strokeStyle='#56340c';g.lineWidth=2/k;g.stroke();
        g.fillStyle='#44280c';g.textAlign='center';g.textBaseline='middle';
        g.font='bold '+r*1.17+'px sans-serif';g.fillText(String(i+1),x,y-1.59*r);
      }
      if(cursor){
        g.fillStyle='#ffe99396';g.fillRect(cursor.x,cursor.y,1,1);
        g.strokeStyle='#193020';g.lineWidth=7/k;g.strokeRect(cursor.x,cursor.y,1,1);
        g.strokeStyle='#ffd644';g.lineWidth=3/k;g.strokeRect(cursor.x,cursor.y,1,1);
      }
    }
    const dot=(a:number,b:number,r:number,c:string)=>{
      g.beginPath();g.arc(a,b,r/k,0,Math.PI*2);g.fillStyle=c;g.fill();
      g.strokeStyle='#173e32';g.lineWidth=3/k;g.stroke();
    };
    dot(tx(w,gate)+.5,ty(w,gate)+.5,12,'#fff2a8');
    for(const a of [box.x,box.x+box.w])for(const b of [box.y,box.y+box.h])dot(a,b,7,'#ffdc81');
  }
  function show(q?:Neighbor){
    site=q;
    if(q){
      approach=q.approach;
      const {print:p,x,y}=q.cmd;
      const rooms=p.rooms.map(r=>({tiles:roomTiles(p,r),tank:!!r.salinity,salinity:r.salinity}));
      model=districtMap(printZoo(p),rooms);
      labels=rooms.map(({tiles})=>{
        const u=tiles.reduce((n,t)=>n+tx(p,t),0)/tiles.length,v=tiles.reduce((n,t)=>n+ty(p,t),0)/tiles.length;
        const dist=(t:number)=>(tx(p,t)-u)**2+(ty(p,t)-v)**2;
        const t=tiles.reduce((a,b)=>dist(a)<=dist(b)?a:b);
        return {x:x+tx(p,t)+.5,y:y+ty(p,t)+.5};
      });
      clip=new Path2D();rim=new Path2D();
      const cover=coverOf(p);
      for(let i=0;i<cover.length;i++)if(cover[i]){
        const a=tx(p,i),b=ty(p,i);
        clip.rect(a,b,1,1);
        const u=x+a,v=y+b;
        if(!a||!cover[i-1]){rim.moveTo(u,v);rim.lineTo(u,v+1);}
        if(a===p.w-1||!cover[i+1]){rim.moveTo(u+1,v);rim.lineTo(u+1,v+1);}
        if(!cover[i-p.w]){rim.moveTo(u,v);rim.lineTo(u+1,v);}
        if(!cover[i+p.w]){rim.moveTo(u,v+1);rim.lineTo(u+1,v+1);}
      }
    }
    draw();
  }
  function aim(i:number){
    target=i;
    const t=pins?.locations.get(i);
    const at=labels[i]??{x:center.x+center.w/2,y:center.y+center.h/2};
    cursor=i<0?undefined:t!==undefined?{x:tx(w,t),y:ty(w,t)}:{x:Math.floor(at.x),y:Math.floor(at.y)};
    if(cursor)canvas.focus({preventScroll:true});
    draw();
  }
  return {canvas,buttons,show,aim,refocus:(q:Area)=>{center=q;refocus(q);}};
}
