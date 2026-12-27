import { PRINT_SIDE, type Area } from '../core/blueprint.ts';
import { clamp, edgeInfo, tx, ty } from '../core/grid.ts';
import type { Sim } from '../core/types.ts';
import { coverOf, roomTiles } from '../sim/blueprint.ts';
import { entranceTile } from '../sim/paths.ts';
import { printZoo } from '../sim/print-zoo.ts';
import type { WalkSite } from '../sim/walk-sites.ts';
import { districtMap } from './district-map.ts';
import { h } from './dom.ts';
import { iconBtn } from './parts.ts';

const W=1160,H=944;
type Point={x:number;y:number};

export function walkMap(s:Sim,start:Area,choose:(a:Area)=>void){
  const w=s.state.world,base=districtMap(s),gate=entranceTile(s);
  const canvas=h('canvas',{width:W,height:H,tabindex:0,role:'application',
    'aria-label':'Walk site map. Drag to mark land. Arrow keys move the area. Shift and arrows resize. Use plus and minus to zoom.'});
  const g=canvas.getContext('2d')!;
  const size=h('b'),coords=h('small');
  const fit=Math.min(W/w.w,H/w.h);
  let box=start,x=start.x+start.w/2,y=start.y+start.h/2,k=fit;
  let pan=false,drag:{origin:Point;mouse:Point;pan:boolean;from:Point;id:number}|undefined;
  let site:WalkSite|undefined,model:HTMLCanvasElement|undefined,approach:number[]=[];
  let labels:Point[]=[];
  let clip:Path2D|undefined,rim:Path2D|undefined;
  const left=()=>W/2-x*k,top=()=>H/2-y*k;
  function point(e:MouseEvent){
    const b=canvas.getBoundingClientRect();
    return {x:(e.clientX-b.left)*W/b.width,y:(e.clientY-b.top)*H/b.height};
  }
  function tile(q:Point){
    return {x:clamp(Math.floor((q.x-left())/k),0,w.w-1),y:clamp(Math.floor((q.y-top())/k),0,w.h-1)};
  }
  const center=(q:Point,a=box)=>({w:a.w,h:a.h,x:clamp(Math.floor(q.x-a.w/2+.5),0,w.w-a.w),
    y:clamp(Math.floor(q.y-a.h/2+.5),0,w.h-a.h)});
  function draw(){
    x=clamp(x,Math.min(w.w/2,W/(2*k)),Math.max(w.w/2,w.w-W/(2*k)));
    y=clamp(y,Math.min(w.h/2,H/(2*k)),Math.max(w.h/2,w.h-H/(2*k)));
    size.textContent=box.w+' × '+box.h+' tiles';
    coords.textContent='X '+(box.x+1)+' · Y '+(box.y+1);
    g.setTransform(1,0,0,1,0,0);
    g.fillStyle='#153830';g.fillRect(0,0,W,H);
    g.setTransform(k,0,0,k,left(),top());
    g.drawImage(base,0,0,w.w,w.h);
    g.fillStyle='#04273436';g.fillRect(0,0,w.w,w.h);
    if(k>15){
      const lines=new Path2D();
      for(let j=0;j<=w.w;j++){lines.moveTo(j,0);lines.lineTo(j,w.h);}
      for(let j=0;j<=w.h;j++){lines.moveTo(0,j);lines.lineTo(w.w,j);}
      g.strokeStyle='#311a1133';g.lineWidth=1/k;g.stroke(lines);
    }
    const edge=new Path2D();edge.rect(box.x,box.y,box.w,box.h);
    const shade=new Path2D(edge);shade.rect(0,0,w.w,w.h);
    g.fillStyle='#07272482';g.fill(shade,'evenodd');
    g.strokeStyle='#133c32';g.lineWidth=7/k;g.stroke(edge);
    g.strokeStyle='#ffe58c';g.lineWidth=4/k;g.setLineDash([15/k,6/k]);g.stroke(edge);g.setLineDash([]);
    if(site&&model&&clip&&rim&&(!drag||drag.pan)){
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
    const dot=(a:number,b:number,r:number,c:string)=>{
      g.beginPath();g.arc(a,b,r/k,0,Math.PI*2);g.fillStyle=c;g.fill();
      g.strokeStyle='#173e32';g.lineWidth=3/k;g.stroke();
    };
    dot(tx(w,gate)+.5,ty(w,gate)+.5,12,'#fff2a8');
    for(const a of [box.x,box.x+box.w])for(const b of [box.y,box.y+box.h])dot(a,b,7,'#ffdc81');
  }
  function show(q?:WalkSite){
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
  function zoom(amount:number,at={x:W/2,y:H/2}){
    const old=k;k=clamp(k*amount,fit,Math.max(94,fit));
    x+=(at.x-W/2)*(1/old-1/k);y+=(at.y-H/2)*(1/old-1/k);draw();
  }
  function focus(){
    x=box.x+box.w/2;y=box.y+box.h/2;
    k=clamp(Math.min(W/(box.w+8),H/(box.h+8)),fit,Math.max(94,fit));draw();
  }
  const hand=iconBtn('hand','Pan map',()=>{
    pan=!pan;hand.setAttribute('aria-pressed',String(pan));canvas.classList.toggle('ws-pan',pan);
  });
  const buttons=h('div',{class:'ws-tools'},hand,
    iconBtn('minus','Zoom out',()=>zoom(.75)),iconBtn('plus','Zoom in',()=>zoom(4/3)),
    iconBtn('crosshair','Center on area',focus),iconBtn('expand','Whole zoo',()=>zoom(0)),
    h('div',null,size,coords));
  canvas.oncontextmenu=e=>e.preventDefault();
  canvas.onwheel=e=>{e.preventDefault();zoom(Math.exp(-.002*clamp(e.deltaY,-220,220)),point(e));};
  canvas.onpointerdown=e=>{
    if(!e.isPrimary||drag)return;
    const mouse=point(e);
    drag={origin:tile(mouse),mouse,pan:pan||e.button!==0||e.shiftKey,from:{x,y},id:e.pointerId};
    canvas.setPointerCapture(e.pointerId);
  };
  const move=(e:PointerEvent)=>{
    const a=drag;if(!a||a.id!==e.pointerId)return;
    const p=point(e),b=tile(p);
    if(a.pan){x=a.from.x+(a.mouse.x-p.x)/k;y=a.from.y+(a.mouse.y-p.y)/k;}
    else{
      const u=a.origin.x,v=a.origin.y;
      const width=Math.min(PRINT_SIDE,1+Math.abs(u-b.x)),height=Math.min(PRINT_SIDE,1+Math.abs(v-b.y));
      box=width===1&&height===1?center(b,initial):
        {x:b.x<u?u-width+1:u,y:b.y<v?v-height+1:v,w:width,h:height};
    }
    draw();
  };
  let initial=start;
  canvas.onpointermove=move;
  canvas.onpointerup=e=>{
    if(!drag||drag.id!==e.pointerId)return;
    move(e);
    const change=!drag.pan;drag=undefined;
    if(change){initial=box;choose(box);}else draw();
  };
  canvas.onlostpointercapture=e=>{if(drag?.id===e.pointerId){drag=undefined;box=initial;draw();}};
  canvas.onkeydown=e=>{
    const d=({ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]} as Record<string,number[]>)[e.key];
    if(d){
      e.preventDefault();
      const [dx,dy]=d;
      box=e.shiftKey?{...box,w:clamp(box.w+dx,1,Math.min(PRINT_SIDE,w.w-box.x)),
        h:clamp(box.h+dy,1,Math.min(PRINT_SIDE,w.h-box.y))}:
        {...box,x:clamp(box.x+dx,0,w.w-box.w),y:clamp(box.y+dy,0,w.h-box.h)};
      initial=box;choose(box);
    }else if(['+','=','-'].includes(e.key)){e.preventDefault();zoom(e.key==='-'?.75:4/3);}
  };
  focus();
  return {canvas,buttons,show};
}
