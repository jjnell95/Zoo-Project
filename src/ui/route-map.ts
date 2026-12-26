import type { App } from './app.ts';
import type { LinePlan, Pick } from '../core/types.ts';
import { tx, ty, idx } from '../core/grid.ts';
import { traceTrack } from '../core/track.ts';
import { PAINTS } from '../content/paints.ts';
import { h } from './dom.ts';
import { NetworkMap, type MapView } from './network-map.ts';
import { boxOf, grow } from './boxes.ts';
import { stopLabels } from './stop-labels.ts';

type Finger={x:number;y:number;startX:number;startY:number;button:number;drag:boolean;stop?:number};
interface Controls {
  locate(tile:number):void; tap(hit:Pick):void; back():void; check(tile:number):string;
  pan():void; keyboard():{x:number;y:number};
}
const svg=<K extends keyof SVGElementTagNameMap>(tag:K,kind:string)=>{
  const e=document.createElementNS('http://www.w3.org/2000/svg',tag);
  e.setAttribute('class',kind); return e;
};

/** Map gestures are local to the drawing tool. Its rings and rubber band
 * are projected on the walking surface, underneath the raised 3D preview. */
export class RouteMap {
  readonly pad=h('div',{class:'tr-pad',tabindex:0,role:'application','aria-label':'Route map. Drag to pan, tap to place a stop. Arrow keys to pan and Enter to place.'});
  readonly network=new NetworkMap();
  get view():MapView{return this.network.visible?this.network:this.app.game.view;}
  private svg=svg('svg','tr-drawing');
  private edge=svg('polyline','tr-casing');
  private trace=svg('polyline','tr-trace');
  private rubber=svg('polyline','tr-rubber');
  private square=svg('polygon','tr-tile');
  private marks=h('div',{class:'tr-marks'});
  private pointers=new Map<number,Finger>();
  private hover?:{x:number;y:number};
  private pinch?:{x:number;y:number;d:number};
  private plan?:(LinePlan & {id?:number});
  private labelStamp='';
  private dimensions:{width:number;height:number}[]=[];
  private radius=14;
  private offset=-1;
  private moving=false;
  private editing=false;
  private key=false;
  private stamp='';
  private last=-1;
  private problem=h('span',{class:'tr-problem',hidden:true});
  private cursor=h('span',{class:'tr-cursor',hidden:true},'+');
  constructor(private app:App,private actions:Controls) {
    const {pad}=this;
    this.svg.append(this.edge,this.trace,this.rubber,this.square);
    pad.append(this.network.canvas,this.network.traffic,this.svg,this.marks,this.cursor,this.problem);
    pad.addEventListener('contextmenu',e=>e.preventDefault());
    pad.addEventListener('wheel',e=>{
      if(e.ctrlKey||e.metaKey) return;
      e.preventDefault();
      this.view.zoomBy(Math.exp(-Math.max(-200,Math.min(200,e.deltaY))*.0019),e.clientX,e.clientY);
    },{passive:false});
    pad.addEventListener('pointerdown',e=>{
      e.preventDefault(); pad.focus({preventScroll:true});
      this.key=false; this.hover=undefined;
      const pin=e.target instanceof Element?e.target.closest<HTMLElement>('button.tr-pin'):null;
      const stop=pin?Number(pin.dataset.stop):undefined;
      this.pointers.set(e.pointerId,{x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY,button:e.button,drag:false,stop});
      pad.setPointerCapture(e.pointerId);
      if(this.pointers.size>=2) this.zoom();
    });
    pad.addEventListener('pointermove',e=>{
      const f=this.pointers.get(e.pointerId);
      if(!f){
        if(e.pointerType!=='touch') {this.key=false; this.hover={x:e.clientX,y:e.clientY};}
        return;
      }
      const dx=e.clientX-f.x,dy=e.clientY-f.y;
      f.x=e.clientX; f.y=e.clientY;
      if(this.pointers.size>1){this.zoom();return;}
      if(!f.drag && Math.hypot(f.x-f.startX,f.y-f.startY)>(e.pointerType==='touch'?9:4)) {
        f.drag=true; this.actions.pan(); pad.classList.add('is-drag');
      }
      if(f.drag) this.view.pan(dx,dy);
    });
    const end=(e:PointerEvent)=>{
      if(!this.pointers.delete(e.pointerId)) return;
      this.pinch=undefined;
      if(!this.pointers.size) pad.classList.remove('is-drag');
    };
    pad.addEventListener('pointerleave',()=>{this.hover=undefined;});
    pad.addEventListener('lostpointercapture',end);
    pad.addEventListener('pointercancel',end);
    pad.addEventListener('pointerup',e=>{
      const f=this.pointers.get(e.pointerId); end(e);
      if(!f||f.drag) return;
      if(f.button===2) actions.back();
      else if(f.button===0){
        const stop=f.stop===undefined?undefined:this.plan?.stops[f.stop];
        if(stop&&!this.editing)actions.locate(stop.tile);
        else actions.tap(this.view.pick(e.clientX,e.clientY));
      }
    });
  }
  private zoom() {
    const [a,b]=this.pointers.values(), v=this.view;
    a.drag=b.drag=true;
    const d=Math.max(8,Math.hypot(b.x-a.x,b.y-a.y)), x=(a.x+b.x)*.5, y=(a.y+b.y)*.5;
    if(this.pinch) {
      this.actions.pan();
      v.pan(x-this.pinch.x,y-this.pinch.y); v.zoomBy(d/this.pinch.d,x,y);
    }
    this.pinch={x,y,d};
  }
  keyboard(place:boolean) {
    this.key=true; this.hover=undefined; this.pad.focus({preventScroll:true});
    if(place){
      const {x,y}=this.actions.keyboard();
      this.actions.tap(this.view.pick(x,y));
    }
  }
  invalidate(){this.stamp=this.labelStamp='';}
  highlight(i:number){
    for(const el of this.pad.parentElement?.querySelectorAll<HTMLElement>('[data-stop]')??[]){
      el.classList.toggle('tr-matching',Number(el.dataset.stop)===i);
    }
  }
  show(p?:(LinePlan & {id?:number}), editing=false,offset=-1,moving=false) {
    this.plan=p; this.offset=offset; this.moving=moving; this.editing=editing;
    this.last=-1; this.stamp=this.labelStamp=''; this.hover=undefined;
    this.trace.removeAttribute('points');this.edge.removeAttribute('points');
    this.pad.classList.toggle('placing',editing);
    this.marks.replaceChildren();
    if(p) {
      this.pad.style.setProperty('--line',PAINTS[p.color].hex);
      for(const [i,s] of p.stops.entries()) {
        if(editing)this.marks.append(h('span',{class:'tr-pin'+(moving && offset===i?' changing':'')},h('b',null,i+1)));
        else this.marks.append(h('button',{class:'tr-pin','aria-label':'Zoom to '+s.name,'data-stop':i,
          onpointerenter:()=>this.highlight(i),onpointerleave:()=>this.highlight(-1),
          onfocus:()=>this.highlight(i),onblur:()=>this.highlight(-1),
          // Pointer gestures are handled on the pad, including drags that
          // start on a marker. Keyboard and assistive clicks arrive here.
          onclick:(e:MouseEvent)=>{if(!e.detail)this.actions.locate(s.tile);}},
          h('b',null,i+1),h('span',null,s.name)));
      }
    }
    if(!p) {
      this.key=false; this.pointers.clear(); this.pinch=undefined;
      this.pad.classList.remove('is-drag');
    }
    this.edge.style.display=this.trace.style.display=this.marks.style.display=p?'':'none';
    this.empty();
  }
  private position(at:{x:number;y:number}[],raised:boolean){
    const pins=Array.from(this.marks.children) as HTMLElement[];
    const dimensions=[innerWidth,innerHeight,document.documentElement.className].join('/');
    if(!this.editing&&dimensions!==this.labelStamp&&pins.length){
      this.radius=pins[0].offsetWidth/2;
      this.dimensions=pins.map(el=>{
        const label=el.lastElementChild as HTMLElement;
        return {width:label.offsetWidth,height:label.offsetHeight};
      });
      this.labelStamp=dimensions;
    }
    const blockers=this.editing?[]:[...this.pad.parentElement!.querySelectorAll('.tr-brief,.tr-controls,.tr-hint,.tr-riding')]
      .map(el=>el.getBoundingClientRect()).filter(r=>r.width>0).map(r=>grow(boxOf(r),4));
    const points=at.map(({x,y},i)=>({...this.dimensions[i],x:Math.round(x),y:Math.round(y-(raised?this.radius+10:0))}));
    const page=grow({l:0,t:0,r:innerWidth,b:innerHeight},-4);
    const sides=this.editing?[]:stopLabels(points,this.radius,page,blockers,raised);
    this.marks.classList.toggle('raised',raised);
    points.forEach(({x,y},i)=>{
      const pin=pins[i];
      pin.style.transform='translate('+x+'px,'+y+'px)';
      if(!this.editing){
        pin.dataset.side=sides[i];
        // Invisible map pins must not become offscreen keyboard targets.
        pin.tabIndex=x<0||y<0||x>innerWidth||y>innerHeight||blockers.some(a=>x>a.l&&x<a.r&&y>a.t&&y<a.b)?-1:0;
      }
    });
  }
  private empty() {
    this.rubber.style.display=this.square.style.display='none';
    this.cursor.hidden=this.problem.hidden=true;
  }
  frame() {
    this.network.frame();
    const plan=this.plan; if(!plan) return;
    const v=this.view, w=this.app.sim().state.world;
    const pos=(x:number,y:number)=>v.project(x,y,.04);
    const point=(x:number,y:number)=>{const q=pos(x,y);return Math.round(q.x)+','+Math.round(q.y);};
    const at=plan.stops.map(({tile})=>pos(tx(w,tile)+.5,ty(w,tile)+.5));
    const pts=at.map(p=>Math.round(p.x)+','+Math.round(p.y));
    if(plan.loop && at.length>=3) pts.push(pts[0]);
    const route:string[]=[];
    if(plan.stops.some(q=>q.bend))traceTrack(w,plan,(x,y)=>route.push(point(x,y)));
    const path=(route.length?route:pts).join(' ');
    const raised=!this.editing&&!this.network.visible&&plan.id!==undefined;
    const stamp=[path,raised,innerWidth,innerHeight,document.documentElement.className].join('/');
    if(stamp!==this.stamp){
      this.stamp=stamp;
      this.trace.setAttribute('points',path);this.edge.setAttribute('points',path);
      this.svg.classList.toggle('tr-close',raised&&v.center().zoom<19);
      const anchors=raised?at.map((p,i)=>this.app.game.view.stationPoint?.(plan.id!,i)??p):at;
      this.position(anchors,raised);
    }
    const over=this.key?this.actions.keyboard():this.hover;
    if(!this.editing || !over || this.pointers.size) {this.empty();return;}
    const pick=v.pick(over.x,over.y);
    if(!pick.tile){this.empty();return;}
    const {x,y}=pick.tile, tile=idx(w,x,y);
    if(tile!==this.last) {
      this.last=tile;
      const error=this.actions.check(tile);
      this.pad.classList.toggle('blocked',!!error);
      this.problem.textContent=error;
    }
    this.problem.hidden=!this.problem.textContent;
    this.cursor.hidden=!this.key;
    this.cursor.style.left=over.x+'px';this.cursor.style.top=over.y+'px';
    this.problem.style.left=Math.min(innerWidth-123,Math.max(124,over.x))+'px';
    this.problem.style.top=(over.y>110?over.y-32:over.y+75)+'px';
    this.square.style.display=this.rubber.style.display='';
    this.square.setAttribute('points',[point(x,y),point(x+1,y),point(x+1,y+1),point(x,y+1)].join(' '));
    const index=this.offset<0?pts.length:this.offset;
    this.rubber.setAttribute('points',[pts[index-1],point(x+.5,y+.5),pts[index+(this.moving?1:0)]].filter(Boolean).join(' '));
  }
}
