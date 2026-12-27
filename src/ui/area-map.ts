import { PRINT_SIDE, type Area } from '../core/blueprint.ts';
import { clamp } from '../core/grid.ts';
import type { Sim } from '../core/types.ts';
import { districtMap } from './district-map.ts';
import { h } from './dom.ts';
import { iconBtn } from './parts.ts';

const W=1160,H=944;
type Point={x:number;y:number};

interface Options{
  label:string;
  paint(g:CanvasRenderingContext2D,box:Area,k:number,dragging:boolean):void;
  choose(a:Area):void;
  // Editing an existing border starts with one cell. Finding a site
  // starts with the full footprint and repositions it on every click.
  cell?:boolean;
  survey?:number; // start from the whole zoo and cap the longest side of a new drawing
  hover?(p:Point):void;
  /** An editor can temporarily claim a tile while keeping the same plot. */
  pick?(p:Point):boolean;
  pickKey?(e:KeyboardEvent):boolean;
}

export function areaMap(s:Sim,start:Area,options:Options){
  const {paint,choose,cell,survey}=options;
  const limit=survey??PRINT_SIDE;
  const w=s.state.world,base=districtMap(s);
  const canvas=h('canvas',{width:W,height:H,tabindex:0,role:'application',
    'aria-label':options.label});
  const g=canvas.getContext('2d')!;
  const size=h('b'),coords=h('small');
  const fit=Math.min(W/w.w,H/w.h);
  const cursor=()=>({x:Math.floor(start.x+start.w/2),y:Math.floor(start.y+start.h/2),w:1,h:1});
  let box=cell?cursor():start,x=start.x+start.w/2,y=start.y+start.h/2,k=fit;
  let pan=false,drag:{origin:Point;mouse:Point;pan:boolean;from:Point;id:number}|undefined;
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
    size.textContent=box.w===1&&box.h===1?'1 tile':box.w+' × '+box.h+' tiles';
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
    paint(g,box,k,!!drag&&!drag.pan);
  }
  function zoom(amount:number,at={x:W/2,y:H/2}){
    const old=k;k=clamp(k*amount,fit,Math.max(94,fit));
    x+=(at.x-W/2)*(1/old-1/k);y+=(at.y-H/2)*(1/old-1/k);draw();
  }
  function focus(){
    const area=cell?start:box;
    x=area.x+area.w/2;y=area.y+area.h/2;
    k=clamp(Math.min(W/(area.w+8),H/(area.h+8)),fit,Math.max(94,fit));draw();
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
    if(!pan&&!e.shiftKey&&e.button===0&&options.pick?.(tile(mouse))){e.preventDefault();return;}
    drag={origin:tile(mouse),mouse,pan:pan||e.button!==0||e.shiftKey,from:{x,y},id:e.pointerId};
    canvas.setPointerCapture(e.pointerId);
  };
  const move=(e:PointerEvent)=>{
    const a=drag;
    if(!a){options.hover?.(tile(point(e)));return;}
    if(a.id!==e.pointerId)return;
    const p=point(e),b=tile(p);
    if(a.pan){x=a.from.x+(a.mouse.x-p.x)/k;y=a.from.y+(a.mouse.y-p.y)/k;}
    else{
      const u=a.origin.x,v=a.origin.y;
      const width=Math.min(limit,1+Math.abs(u-b.x)),height=Math.min(limit,1+Math.abs(v-b.y));
      box=!cell&&!survey&&width===1&&height===1?center(b,initial):
        {x:b.x<u?u-width+1:u,y:b.y<v?v-height+1:v,w:width,h:height};
    }
    draw();
  };
  let initial=box;
  canvas.onpointermove=move;
  canvas.onpointerup=e=>{
    if(!drag||drag.id!==e.pointerId)return;
    move(e);
    const change=!drag.pan;drag=undefined;
    if(change){initial=box;choose(box);}else draw();
  };
  canvas.onlostpointercapture=e=>{if(drag?.id===e.pointerId){drag=undefined;box=initial;draw();}};
  canvas.onkeydown=e=>{
    if(options.pickKey?.(e)){e.preventDefault();e.stopPropagation();return;}
    const d=({ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]} as Record<string,number[]>)[e.key];
    if(d){
      e.preventDefault();
      const [dx,dy]=d;
      box=e.shiftKey?{...box,w:clamp(box.w+dx,1,Math.min(limit,w.w-box.x)),
        h:clamp(box.h+dy,1,Math.min(limit,w.h-box.y))}:
        {...box,x:clamp(box.x+dx,0,w.w-box.w),y:clamp(box.y+dy,0,w.h-box.h)};
      initial=box;
      if(cell){options.hover?.(box);draw();}else choose(box);
    }else if(cell&&(e.key==='Enter'||e.key===' ')){
      e.preventDefault();choose(box);
    }else if(['+','=','-'].includes(e.key)){e.preventDefault();zoom(e.key==='-'?.75:4/3);}
  };
  if(survey)draw();else focus();
  function refocus(area:Area,keepScale=false){
    start=area;box=initial=cell?cursor():start;
    if(keepScale){
      x=area.x+area.w/2;y=area.y+area.h/2;draw();
    }else focus();
  }
  return {canvas,buttons,draw,refocus};
}
