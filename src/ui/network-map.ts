// The same tile grid as the construction tools, with north at the top.
// A painted base is kept until the terrain, paving or buildings change.
// Line editing, validation and charges stay in the ordinary transport desk.
import type { LinePlan, Pick as Hit, Sim, View } from '../core/types.ts';
import { clamp, edgeInfo, footprint, idx, tx, ty } from '../core/grid.ts';
import { along, sectionOf, traceTrack } from '../core/track.ts';
import { carAt, timetable } from '../core/transport.ts';
import { BUILDINGS, PROPS } from '../content/index.ts';
import { PAINTS } from '../content/paints.ts';
import { h } from './dom.ts';
import { drawGround } from './survey.ts';
import { stepOpen } from '../sim/paths.ts';
import { drawPlan } from './minimap.ts';

export type MapView=Pick<View,'project'|'center'|'pick'|'pan'|'zoomBy'>;
export type MapSpace={x:number;y:number;width:number;height:number};
type Pen=CanvasRenderingContext2D;
function landscape(s:Sim,base:HTMLCanvasElement){
  const {world:w,seed,buildings,props}=s.state;
  // Surveys are square. A rectangular legacy save can use the guide's terrain.
  if(w.w!==w.h){drawPlan(s,base);return;}
  base.width=base.height=Math.min(2048,24*w.w);
  const g=base.getContext('2d')!,unit=base.width/w.w;
  g.scale(unit,unit);
  const plants=props.filter(p=>!['grass','aquatic'].includes(PROPS[p.def].kind)).map(p=>({
    def:PROPS[p.def].kind==='rock'?'boulder' as const:p.def,tile:idx(w,Math.floor(p.x),Math.floor(p.y)),
  }));
  drawGround(g,{world:w,plants},seed);
  for(const b of buildings){
    const def=BUILDINGS[b.def];
    if(def.onPath)continue;
    const [dx,dy]=footprint(def,b.rot),gate=b.def==='entrance';
    g.fillStyle='#12302884';g.fillRect(b.x+.13,b.y+.23,dx-.1,dy-.12);
    g.fillStyle='#653423';g.fillRect(b.x,b.y,dx,dy);
    g.fillStyle=gate?'#fed169':'#ffe1aa';g.fillRect(b.x+.06,b.y+.06,dx-.12,dy-.12);
    g.fillStyle=gate?'#a63718':'#aa5832';g.fillRect(b.x+.12,b.y+.12,dx-.24,dy-.24);
    g.fillStyle=gate?'#e3682c':'#d78554';g.fillRect(b.x+.12,b.y+.12,dx-.24,(dy-.24)*.5);
  }
  const fences=new Path2D();
  w.barrier.forEach((b,i)=>{
    if(!b)return;
    const {horizontal,x,y}=edgeInfo(w,i);
    fences.moveTo(x,y);fences.lineTo(x+(horizontal?1:0),y+(horizontal?0:1));
  });
  g.lineCap='round';g.lineWidth=.21;g.strokeStyle='#583c2b';g.stroke(fences);
  g.lineWidth=.059;g.strokeStyle='#f4d18e';g.stroke(fences);
}

export class NetworkMap implements MapView {
  readonly canvas=h('canvas',{class:'tr-network',hidden:true,'aria-hidden':true});
  readonly traffic=h('canvas',{class:'tr-traffic',hidden:true,'aria-hidden':true});
  private vehicles:{x:number;y:number;line:number}[]=[];
  private tick=-1;
  private base=h('canvas');
  private baseKey='';
  private s?:Sim;
  private dirty=true;
  private x=0;private y=0;private unit=1;
  private space:MapSpace={x:0,y:0,width:1,height:1};
  private fitTo?:number[];
  private draft?:LinePlan;
  private replaced?:number;
  private trip=false;
  grid=true;
  get visible(){return !this.canvas.hidden;}
  show(s:Sim,space:MapSpace,grid:boolean) {
    this.s=s;this.space=space;this.grid=grid;
    this.canvas.hidden=false;this.fit([]);
  }
  hide(){
    this.canvas.hidden=this.traffic.hidden=true;
    this.vehicles=[];this.traffic.width=this.traffic.height=1;
    this.s=undefined;this.baseKey='';
    // Release big graphics buffers when going back to the park.
    this.canvas.width=this.canvas.height=this.base.width=this.base.height=1;
  }
  update(space:MapSpace){
    this.space=space;
    if(this.fitTo)this.fit(this.fitTo);
    else this.change(this.x,this.y,this.unit);
  }
  layers(draft:LinePlan|undefined,replaced:number|undefined,trip:boolean,grid:boolean){
    this.draft=draft;this.replaced=replaced;this.trip=trip;this.grid=grid;this.dirty=true;
  }
  private minUnit(){
    const w=this.s!.state.world,{width,height}=this.space;
    return Math.max(.2,Math.min((width-34)/w.w,(height-34)/w.h));
  }
  private change(x:number,y:number,u:number){
    const w=this.s!.state.world;
    this.x=clamp(x,0,w.w);this.y=clamp(y,0,w.h);
    this.unit=clamp(u,this.minUnit(),Math.max(65,this.minUnit()*1.75));
    this.dirty=true;
  }
  fit(tiles:number[]){
    const w=this.s!.state.world,{width,height}=this.space;
    this.fitTo=tiles;
    if(!tiles.length){this.change(w.w/2,w.h/2,this.minUnit());return;}
    let left=w.w,top=w.h,right=0,bottom=0;
    for(const tile of tiles){
      const x=tx(w,tile)+.5,y=ty(w,tile)+.5;
      left=Math.min(left,x);top=Math.min(top,y);right=Math.max(right,x);bottom=Math.max(bottom,y);
    }
    this.change((left+right)*.5,(top+bottom)*.5,
      Math.min((width-48)/Math.max(10,right-left+2),(height-48)/Math.max(9,bottom-top+2)));
  }
  pan(dx:number,dy:number){
    this.fitTo=undefined;this.change(this.x-dx/this.unit,this.y-dy/this.unit,this.unit);
  }
  zoomBy(factor:number,x=this.space.x,y=this.space.y){
    this.fitTo=undefined;
    const before=this.unit;
    this.change(this.x,this.y,before*factor);
    const d=1/before-1/this.unit;
    this.change(this.x+(x-this.space.x)*d,this.y+(y-this.space.y)*d,this.unit);
  }
  center(){
    // Return the centre of the screen, including the space behind the desk.
    return {x:this.x+(innerWidth/2-this.space.x)/this.unit,y:this.y+(innerHeight/2-this.space.y)/this.unit,
      zoom:innerWidth/this.unit,rot:-1};
  }
  project(x:number,y:number){
    return {x:this.space.x+(x-this.x)*this.unit,y:this.space.y+(y-this.y)*this.unit};
  }
  pick(x:number,y:number):Hit {
    const {world:w,transport,entrance}=this.s!.state;
    const fx=this.x+(x-this.space.x)/this.unit,fy=this.y+(y-this.space.y)/this.unit;
    let tile=fx>=0&&fy>=0&&fx<w.w&&fy<w.h?{x:Math.floor(fx),y:Math.floor(fy)}:null;
    let line:number|undefined;
    // A station marker stays tappable even at the scale of a whole park.
    if(!this.draft){
      let best=Math.max(.69,11/this.unit);
      for(const l of transport??[])for(const q of l.stops){
        const sx=tx(w,q.tile),sy=ty(w,q.tile),d=Math.hypot(sx+.5-fx,sy+.5-fy);
        if(d<best){best=d;line=l.id;tile={x:sx,y:sy};}
      }
      if(!line && !this.trip && !this.traffic.hidden){
        let distance=9;
        for(const car of this.vehicles){
          const d=Math.hypot(x-car.x,y-car.y);
          if(d<distance){distance=d;line=car.line;}
        }
      }
      if(this.trip && !line && Math.hypot(entrance.x+.5-fx,entrance.y+.5-fy)<best)tile=entrance;
    }
    return {line,tile,fx,fy,edge:-1,ref:null};
  }
  frame(){
    if(!this.visible)return;
    const s=this.s!,{world:w,seed,transport,entrance}=s.state;
    const v=s.d.versions,key=[seed,v.terrain,v.paths,v.props,v.buildings,v.barriers].join('/');
    if(key!==this.baseKey){
      this.baseKey=key;landscape(s,this.base);this.dirty=true;
    }
    // Redraw the vehicles on their own transparent layer. A new service
    // tick does not invalidate the full terrain or track illustration.
    if(this.dirty || this.tick!==s.state.tick)this.trafficFrame(s);
    if(!this.dirty)return;
    this.dirty=false;
    const dpr=Math.min(2,devicePixelRatio||1),c=this.canvas,g=c.getContext('2d')!;
    const sw=Math.round(innerWidth*dpr),sh=Math.round(innerHeight*dpr);
    if(c.width!==sw||c.height!==sh){c.width=sw;c.height=sh;}
    g.setTransform(dpr,0,0,dpr,0,0);g.clearRect(0,0,innerWidth,innerHeight);
    const {x,y}=this.project(0,0),u=this.unit,width=w.w*u,height=w.h*u;
    g.fillStyle='#d8af64';g.strokeStyle='#091d17';g.lineWidth=2;
    g.fillRect(x-5,y-5,width+10,height+10);g.strokeRect(x-5,y-5,width+10,height+10);
    g.strokeStyle='#fff6c9';g.strokeRect(x-3,y-3,width+6,height+6);
    g.drawImage(this.base,x,y,width,height);
    if(this.grid && u>=8 && !this.trip){
      g.beginPath();
      for(let i=0;i<=w.w;i++){g.moveTo(x+i*u,y);g.lineTo(x+i*u,y+height);}
      for(let i=0;i<=w.h;i++){g.moveTo(x,y+i*u);g.lineTo(x+width,y+i*u);}
      g.lineWidth=1;g.strokeStyle='#102d2338';g.stroke();
    }
    if(!this.trip){
      const at=this.project(entrance.x+.5,entrance.y+1.4);
      this.label(g,'Gate',at.x,at.y+6);
    }
    if(u>=6){
      g.font='bold 13px system-ui';
      for(const e of s.state.exhibits){
        if(!e.tiles.length)continue;
        const mid=e.tiles.reduce((p,t)=>({x:p.x+tx(w,t)+.5,y:p.y+ty(w,t)+.5}),{x:0,y:0});
        const pos=this.project(mid.x/e.tiles.length,mid.y/e.tiles.length);
        if(g.measureText(e.name).width<u*Math.sqrt(e.tiles.length)*1.3)this.label(g,e.name,pos.x,pos.y);
      }
    }
    g.globalAlpha=this.trip ? .48 : 1;
    const lines=transport?.filter(l=>l.id!==this.replaced)??[];
    for(const l of lines)this.track(g,l,false);
    if(lines.length>1)this.interchanges(g,lines);
    if(this.draft)this.track(g,this.draft,true);
    g.globalAlpha=1;
  }
  private trafficFrame(s:Sim){
    const {world:w,transport,tick,planning}=s.state,c=this.traffic;
    this.vehicles=[];this.tick=tick;
    c.hidden=!!(planning||this.draft||this.trip||!transport?.length);
    if(c.hidden)return;
    const dpr=Math.min(2,devicePixelRatio||1),sw=Math.round(innerWidth*dpr),sh=Math.round(innerHeight*dpr);
    if(c.width!==sw||c.height!==sh){c.width=sw;c.height=sh;}
    const g=c.getContext('2d')!,size=clamp(this.unit/15,.42,1.5);
    g.setTransform(dpr,0,0,dpr,0,0);g.clearRect(0,0,innerWidth,innerHeight);
    for(const line of transport??[])if(line.open){
      const t=timetable(w,line),train=line.kind==='monorail';
      for(let i=0;i<t.cars;i++){
        const car=carAt(w,line,i,tick);
        if(!car.progress)continue;
        const {x,y}=this.project(car.x,car.y);
        if(x<-20||y<-20||x>innerWidth+20||y>innerHeight+20)continue;
        this.vehicles.push({x,y,line:line.id});
        const j=sectionOf(line,car.from,car.to),forward=j===car.from;
        const angle=along(t.tracks[j],forward?car.progress:1-car.progress).angle+(forward?0:Math.PI);
        g.save();g.translate(x,y);g.rotate(angle);g.scale(size,size);
        const half=train?11:5;
        g.beginPath();g.roundRect(-half,-5,2*half,10,train?5:3);
        g.fillStyle='#fff9d8';g.fill();g.lineWidth=2.3;g.strokeStyle='#142e2d';g.stroke();
        g.fillStyle=PAINTS[line.color].hex;g.fillRect(-half+2,-3,2*half-5,6);
        if(train){g.fillStyle='#103038';g.fillRect(4,-3,3,6);g.fillRect(-5,-3,2,6);}
        g.restore();
      }
    }
  }
  /** An interchange has a shared white surround and the colors of
   * both lines. Two ordinary dots can cover each other at park scale. */
  private interchanges(g:Pen,lines:LinePlan[]){
    const s=this.s!,w=s.state.world,at=new Map<number,LinePlan>();
    for(const l of lines)if(l.open)for(const q of l.stops)at.set(q.tile,l);
    for(const [tile,a] of at)for(const other of [tile+1,tile+w.w]){
      const b=at.get(other);
      if(!b || b===a || !stepOpen(s,tile,other))continue;
      const p=this.project(tx(w,tile)+.5,ty(w,tile)+.5),q=this.project(tx(w,other)+.5,ty(w,other)+.5);
      const span=Math.max(7.5,this.unit)*.5,r=clamp(this.unit*.42,2.95,6.2);
      g.save();g.translate((p.x+q.x)*.5,(p.y+q.y)*.5);
      if(q.y!==p.y)g.rotate(Math.PI/2);
      g.lineCap='round';g.beginPath();g.moveTo(-span,0);g.lineTo(span,0);
      g.strokeStyle='#102a24';g.lineWidth=2*r+6;g.stroke();
      g.strokeStyle='#ffffe9';g.lineWidth=2*r+3;g.stroke();
      for(const [i,l] of [a,b].entries()){
        g.beginPath();g.arc(i?span:-span,0,r,0,Math.PI*2);
        g.fillStyle=PAINTS[l.color].hex;g.fill();
        g.strokeStyle='#1d2d22';g.lineWidth=.9;g.stroke();
      }
      g.restore();
    }
  }
  private label(g:Pen,text:string,x:number,y:number){
    g.font='bold 13px system-ui';g.textAlign='center';g.textBaseline='middle';
    const w=g.measureText(text).width+12;
    g.fillStyle='#0c322ccc';g.beginPath();g.roundRect(x-w/2,y-9,w,18,4);g.fill();
    g.fillStyle='#fffae7';g.fillText(text,x,y);
  }
  private track(g:Pen,l:LinePlan,draft:boolean){
    const w=this.s!.state.world,path=new Path2D(),color=PAINTS[l.color].hex;
    traceTrack(w,l,(x,y)=>{const p=this.project(x,y);path.lineTo(p.x,p.y);});
    g.lineJoin=g.lineCap='round';
    const px=clamp(this.unit/10,.65,1.4);
    if(!l.open || draft)g.setLineDash([8*px,5*px]);
    g.lineWidth=7*px;g.strokeStyle='#10291fcc';g.stroke(path);
    g.lineWidth=5.4*px;g.strokeStyle='#faefc9';g.stroke(path);
    g.lineWidth=3.8*px;g.strokeStyle=l.open?color:'#a08262';g.stroke(path);
    g.setLineDash([]);
    if(draft)return;
    for(const q of l.stops){
      const p=this.project(tx(w,q.tile)+.5,ty(w,q.tile)+.5);
      g.beginPath();g.arc(p.x,p.y,5.2*px,0,Math.PI*2);
      g.fillStyle=l.open?color:'#958978';g.fill();
      g.strokeStyle='#12271e';g.lineWidth=3*px;g.stroke();
      g.strokeStyle='#fff5cc';g.lineWidth=1.5*px;g.stroke();
    }
  }
}
