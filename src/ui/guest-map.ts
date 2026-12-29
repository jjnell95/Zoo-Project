import type { GuestSite } from '../sim/guest-sites.ts';
import { footprint } from '../core/grid.ts';
import { BUILDINGS } from '../content/index.ts';
import { clamp } from '../core/grid.ts';
import type { GuestNeed, Sim } from '../core/types.ts';
import { NEARBY, type VisitorReport } from '../sim/guest-report.ts';
import { entranceTile, FAR, nearestPath } from '../sim/paths.ts';
import { drawLines } from './minimap.ts';
import { districtMap } from './district-map.ts';
import { h } from './dom.ts';
import { iconBtn } from './parts.ts';

const W=1080,H=818;

export interface GuestLayer {
  label:string;
  cursor?:{tile:number;move:(tile:number)=>void};
  color(tile:number):string;
  markers?:readonly number[];
  badges?:readonly {x:number;y:number;tile:number}[];
  plot?:{pick:(tile:number)=>void;title:(tile:number)=>string;hide:Set<number>};
  draw(g:CanvasRenderingContext2D,px:(tile:number)=>number,py:(tile:number)=>number,k:number):void;
}
export const TINT={short:'#72f2ce',far:'#ffbf65',none:'#ff7664',proposal:'#edf795'};

/** The focus starts on the developed part of the park. Plan and route
 * layers have one transform, including on the largest square maps. */
export function guestMap(s:Sim,r:{paths:number[];service?:VisitorReport['service']},choose:(tile:number)=>void){
  const paper=districtMap(s);
  const w=s.state.world,col=(i:number)=>i%w.w+.5,row=(i:number)=>Math.floor(i/w.w)+.5;
  const canvas=h('canvas',{width:W,height:H,tabindex:0,role:'application',
    'aria-label':'Guest service map. Choose a path, drag to pan or use the arrow keys. Use plus or minus to zoom.'});
  const ctx=canvas.getContext('2d')!;
  let x=w.w/2,y=w.h/2,k=1;
  const fit=Math.min(W/w.w,H/w.h);
  let site:GuestSite|undefined,layer:GuestLayer|undefined;
  let group:{sites:GuestSite[];skip:Set<number>;toggle:(i:number)=>void}|undefined;
  let need:GuestNeed='hunger',target=-1,walk:Uint16Array|undefined;
  const left=()=>W/2-x*k,top=()=>H/2-y*k;
  function draw(){
    const g=ctx;
    const px=(i:number)=>left()+col(i)*k,py=(i:number)=>top()+row(i)*k;
    g.fillStyle='#173c37';g.fillRect(0,0,W,H);
    g.drawImage(paper,left(),top(),k*w.w,k*w.h);
    g.fillStyle='rgba(4,32,30,.59)';g.fillRect(left(),top(),k*w.w,k*w.h);
    // Paint exhibit names only when the occupied tiles have room for
    // the lettering. This makes a small map readable in a large zoo.
    g.textBaseline='middle';g.textAlign='center';
    for(const e of s.state.exhibits){
      if(e.tiles.length*k*k<6900||layer?.plot?.hide.has(e.id))continue;
      let a=0,b=0;
      for(const i of e.tiles){a+=px(i);b+=py(i);}
      a/=e.tiles.length;b/=e.tiles.length;
      if(a<0||a>W||b<0||b>H)continue;
      const fs=clamp(k*1.47,17,25),wide=Math.sqrt(e.tiles.length)*k*.89;
      g.font='700 '+fs+'px Signika, sans-serif';
      const words=e.name.split(' ');
      const lines:string[]=[];
      for(const word of words){
        const last=lines.length-1;
        if(last>=0&&g.measureText(lines[last]+' '+word).width<wide)lines[last]+=' '+word;
        else lines.push(word);
      }
      if(b<fs*.62*lines.length||b>H-fs*.62*lines.length)continue;
      if(lines.length>3||lines.some(l=>g.measureText(l).width>wide))continue;
      g.fillStyle=e.tank?'#d4f7fb':'#fff3d0';
      g.strokeStyle='#1d342b';g.lineJoin='round';g.lineWidth=5;
      lines.forEach((l,j)=>{
        const y=b+(j+.5-lines.length*.5)*(fs+2);
        g.strokeText(l,a,y);g.fillText(l,a,y);
      });
    }
    const v=r.service?.[need];
    for(const i of r.paths){
      const now=v?.distance[i] ?? FAR;
      const better=walk&&walk[i]<=NEARBY&&now>NEARBY;
      g.fillStyle=layer?layer.color(i):better?TINT.proposal:now<=NEARBY?TINT.short:now===FAR?TINT.none:TINT.far;
      g.fillRect(Math.floor(px(i)-k/2),Math.floor(py(i)-k/2),Math.ceil(k+.1),Math.ceil(k+.1));
    }
    drawLines(s,g,(u,v)=>[left()+u*k,top()+v*k],clamp(k*.326,2.4,6));
    if(layer)layer.draw(g,px,py,k);
    else if(v){
      // Hungry or tired people remain visible even when far from a
      // doorway. A dark outline keeps the mark legible on pale paths.
      const people=new Map<number,number>();
      for(const q of v.guests)if(q.at>=0&&!q.seeking)people.set(q.at,(people.get(q.at)??0)+q.size);
      for(const [i,n] of people){
        const radius=clamp(Math.sqrt(n)*1.74+4,6,14);
        g.beginPath();g.arc(px(i),py(i),radius,0,Math.PI*2);
        g.fillStyle='#fe9c5c';g.fill();g.lineWidth=3.4;g.strokeStyle='#481f09';g.stroke();
      }
      for(const desk of v.accessible){
        const i=desk.service.door;
        g.fillStyle=desk.busy?'#982914':'#145546';
        g.strokeStyle='#fff9d9';g.lineWidth=3.15;
        g.beginPath();g.roundRect(px(i)-10,py(i)-10,20,20,4);g.fill();g.stroke();
        g.fillStyle='#fffbca';g.fillRect(px(i)-4,py(i)-4,8,8);
      }
    }
    const gate=entranceTile(s);
    const label=(txt:string,x:number,y:number)=>{
      g.font='700 22px Signika, sans-serif';g.textAlign='center';g.textBaseline='middle';
      const width=g.measureText(txt).width+18;
      x=clamp(x,width/2+2,W-width/2-2);
      g.fillStyle='#17322f';g.beginPath();g.roundRect(x-width/2,y-18,width,36,9);g.fill();
      g.fillStyle='#fff4cc';g.fillText(txt,x,y+1);
    };
    if(px(gate)>0&&px(gate)<W&&py(gate)>0&&py(gate)<H)label('Gate',px(gate),clamp(py(gate)+24,21,H-21));
    if(site){
      const b=site.cmd,d=BUILDINGS[b.def],[u,v]=footprint(d,b.rot);
      const x=left()+b.x*k,y=top()+b.y*k;
      g.fillStyle='#ffec84';g.fillRect(x,y,u*k,v*k);
      g.lineWidth=8;g.strokeStyle='#18372d';g.strokeRect(x,y,u*k,v*k);
      g.lineWidth=3;g.strokeStyle='#fff6ac';g.strokeRect(x,y,u*k,v*k);
      g.fillStyle='#ae5820';g.fillRect(x+4,y+4,u*k-8,v*k-8);
      if(!d.onPath){
        g.strokeStyle='#fff9b3';g.lineWidth=5;
        g.beginPath();g.moveTo(x+u*k/2,y+v*k/2);g.lineTo(px(target),py(target));g.stroke();
      }
      const below=py(target)>H*.49;
      label(d.name,x+u*k/2,clamp(below?Math.min(y,py(target))-41:Math.max(y+v*k,py(target))+41,23,H-23));
    }
    if(target>=0){
      const a=px(target),b=py(target);
      g.beginPath();g.arc(a,b,22,0,Math.PI*2);
      g.strokeStyle='#16342a';g.lineWidth=11;g.stroke();
      g.strokeStyle='#ffffad';g.lineWidth=6;g.stroke();
      if(!layer?.markers?.includes(target)){
        g.fillStyle='#17322f';g.beginPath();g.arc(a,b,7,0,2*Math.PI);g.fill();
        g.fillStyle='#fff5a1';g.beginPath();g.arc(a,b,4,0,2*Math.PI);g.fill();
      }
    }
    if(group)for(const [i,{door,cmd:b}] of group.sites.entries()){
      const omit=group.skip.has(i),d=BUILDINGS[b.def],[u,v]=footprint(d,b.rot);
      const a=px(door),c=py(door),r=19;
      if(!omit){
        const x=left()+b.x*k,y=top()+b.y*k;
        g.fillStyle='#fbe683';g.fillRect(x,y,u*k,v*k);
        g.fillStyle='#ae5820';g.fillRect(x+2,y+2,Math.max(1,u*k-4),Math.max(1,v*k-4));
        g.strokeStyle='#fbe683';g.lineWidth=4;
        g.beginPath();g.moveTo(x+u*k/2,y+v*k/2);g.lineTo(a,c);g.stroke();
      }
      g.beginPath();g.arc(a,c,r,0,Math.PI*2);
      g.fillStyle=omit?'#456060':'#fff1bd';g.fill();g.lineWidth=4;
      g.strokeStyle=omit?'#d7dec3':'#623e14';g.stroke();
      g.fillStyle=omit?'#d7dec3':'#472f0e';
      g.font='800 23px Signika,sans-serif';
      g.fillText(String(i+1),a,c+.4);
    }
    label('N ↑',W-46,36);
  }

  function center(nx:number,ny:number,zoom=k){
    k=clamp(zoom,fit,Math.max(85,fit));
    x=clamp(nx,Math.min(w.w/2,W*.432/k),Math.max(w.w/2,w.w-W*.432/k));
    y=clamp(ny,Math.min(w.h/2,H*.432/k),Math.max(w.h/2,w.h-H*.432/k));
    draw();
  }
  function reset(){
    if(!r.paths.length){center(w.w/2,w.h/2,fit);return;}
    let l=w.w,t=w.h,b=0,e=0;
    for(const i of r.paths){
      l=Math.min(l,col(i));e=Math.max(e,col(i));t=Math.min(t,row(i));b=Math.max(b,row(i));
    }
    for(const exhibit of s.state.exhibits)for(const i of exhibit.tiles){
      l=Math.min(l,col(i));e=Math.max(e,col(i));t=Math.min(t,row(i));b=Math.max(b,row(i));
    }
    center((l+e)*.5,(b+t)*.5,Math.min(W/(e-l+11),H/(b-t+11)));
  }
  const zoom=(n:number)=>center(x,y,k*n);
  canvas.onwheel=e=>{
    e.preventDefault();
    const b=canvas.getBoundingClientRect(),dx=(e.clientX-b.left)*W/b.width-W/2,dy=(e.clientY-b.top)*H/b.height-H/2;
    const z=clamp(k*Math.exp(-e.deltaY*.0014),fit,Math.max(85,fit));
    center(x+dx*(1/k-1/z),y+dy*(1/k-1/z),z);
  };
  let drag:{a:number;b:number;x:number;y:number;id:number;moved:boolean}|null=null;
  canvas.onpointerdown=e=>{
    if(e.button!==0)return;
    canvas.setPointerCapture(e.pointerId);
    drag={a:e.clientX,b:e.clientY,x,y,id:e.pointerId,moved:false};
  };
  function mapPoint(e:PointerEvent){
    const b=canvas.getBoundingClientRect();
    return {u:((e.clientX-b.left)*W/b.width-left())/k,v:((e.clientY-b.top)*H/b.height-top())/k};
  }
  const at=(u:number,v:number)=>u>=0&&u<w.w&&v>=0&&v<w.h?Math.floor(u)+Math.floor(v)*w.w:-1;
  const badge=(u:number,v:number)=>{
    if(!layer?.badges)return -1;
    const px=left()+u*k,py=top()+v*k;
    return layer.badges.find(p=>Math.hypot(p.x-px,p.y-py)<=24)?.tile??-1;
  };
  canvas.onpointermove=e=>{
    if(!drag&&layer?.plot){
      const {u,v}=mapPoint(e);
      const marked=badge(u,v);
      canvas.title=layer.plot.title(marked<0?at(u,v):marked);
    }
    if(!drag||drag.id!==e.pointerId)return;
    const b=canvas.getBoundingClientRect();
    const dx=e.clientX-drag.a,dy=e.clientY-drag.b;
    if(Math.hypot(dx,dy)>4)drag.moved=true;
    if(drag.moved)center(drag.x-dx*W/(b.width*k),drag.y-dy*H/(b.height*k));
  };
  canvas.onpointercancel=()=>drag=null;
  canvas.onpointerup=e=>{
    if(!drag||drag.id!==e.pointerId)return;
    const moved=drag.moved;
    drag=null;
    if(moved)return;
    const {u,v}=mapPoint(e);
    if(group){
      let which=-1,d=27;
      for(const [j,{door}] of group.sites.entries()){
        const delta=Math.hypot(col(door)-u,row(door)-v)*k;
        if(delta<d){which=j;d=delta;}
      }
      if(which>=0)group.toggle(which);
    }else{
      const hit=badge(u,v);
      if(hit>=0&&layer?.plot){layer.plot.pick(hit);return;}
      let marker=-1,d=18;
      for(const t of layer?.markers??[]){
        const delta=Math.hypot(col(t)-u,row(t)-v)*k;
        if(delta<d){marker=t;d=delta;}
      }
      if(layer?.plot)layer.plot.pick(marker<0?at(u,v):marker);
      else choose(marker<0?nearestPath(s,u,v,Math.max(2,31/k)):marker);
    }
  };
  canvas.onkeydown=e=>{
    const steps:Record<string,[number,number]>={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};
    const d=steps[e.key];
    if(layer?.cursor&&d){
      const i=layer.cursor.tile;
      const t=at(col(i)+d[0],row(i)+d[1]);
      if(t>=0){
        layer.cursor.move(t);
        if(Math.abs(col(t)-x)*k>W*.46||Math.abs(row(t)-y)*k>H*.46)center(col(t),row(t));
      }
    }else if(layer?.cursor&&layer.plot&&(e.key==='Enter'||e.key===' ')){
      layer.plot.pick(layer.cursor.tile);
    }else if(d){
      const i=target>=0?target:entranceTile(s);
      const next=nearestPath(s,col(i)+d[0],row(i)+d[1],.6);
      if(group||layer?.plot)center(x+4*d[0],y+4*d[1]);
      else if(next>=0)choose(next);
    }else if(e.key==='='||e.key==='+')zoom(1.45);
    else if(e.key==='-')zoom(1/1.45);
    else return;
    e.preventDefault();e.stopPropagation();
  };
  reset();
  const controls=h('div',{class:'gm-zoom'},iconBtn('plus','Zoom in',()=>zoom(1.6)),iconBtn('minus','Zoom out',()=>zoom(1/1.6)),
    iconBtn('expand','Fit the paths',reset));
  return {
    el:h('div',{class:'gm-map'},canvas,controls),
    overlay(view:GuestLayer,tile:number){
      layer=view;target=tile;site=group=undefined;
      canvas.setAttribute('aria-label',layer.label);
      if(tile>=0&&(Math.abs(col(tile)-x)*k>W*.45||Math.abs(row(tile)-y)*k>H*.45))center(col(tile),row(tile));
      else draw();
    },
    batch(n:GuestNeed,sites:GuestSite[],skip:Set<number>,reach:Uint16Array,toggle:(i:number)=>void){
      const first=!group;
      site=undefined;target=-1;need=n;walk=reach;group={sites,skip,toggle};
      if(first)reset();else draw();
    },
    frame(tiles:Iterable<number>){
      let x=w.w,y=w.h,a=-1,b=-1;
      for(const t of tiles){
        x=Math.min(x,col(t));y=Math.min(y,row(t));a=Math.max(a,col(t));b=Math.max(b,row(t));
      }
      if(a<0){reset();return;}
      center((a+x)*.5,(b+y)*.5,Math.min(W/(a-x+6),H/(b-y+6),52));
    },
    focus(door:number){center(col(door),row(door),Math.max(42,k));},
    show(n:GuestNeed,i:number,reach?:Uint16Array,next?:GuestSite){
      group=undefined;
      const entering=!!next&&!site;
      site=next;need=n;target=i;walk=reach;
      if(entering)return center(col(i),row(i),Math.max(44,k));
      if(i>=0&&(Math.abs(col(i)-x)*k>W*.45||Math.abs(row(i)-y)*k>H*.45))center(col(i),row(i));
      else draw();
    }
  };
}
