import { isRegion, type RegionId } from '../content/regions.ts';
import type { Mark, ZooDesign } from '../content/zoo-design.ts';
import { isGate, starterLines, validGround } from '../content/zoo-design.ts';
import { TICKS_PER_SEC } from '../core/types.ts';
import { clamp } from '../core/grid.ts';
import { customLand } from '../sim/designer.ts';
import { waterAt } from '../sim/world.ts';
import { h, reducedMotion } from './dom.ts';
import { btn, iconBtn } from './parts.ts';
import { drawModel, loadTrees, modelTraffic } from './relief-map.ts';
import { drawSurvey, PAPER } from './survey.ts';

export type DrawMode=Mark|RegionId|'eraseRegion'|'erase'|'station'|'pan';
interface Actions {
  design():ZooDesign;
  activeLine():number;
  start():void;
  place(tile:number,move?:number):void;
  drawn():void;
  notice(reason:string):void;
}

export class SurveyMap {
  private miniature=h('canvas',{width:1280,height:1040,tabindex:0,role:'img',
    'aria-label':'Model of your park. Use the left and right arrows to turn, plus or minus to zoom.'});
  private fleet=h('canvas',{width:this.miniature.width,height:this.miniature.height,class:'sv-fleet','aria-hidden':true});
  private compass=h('div',{class:'sv-compass','aria-hidden':true},h('i',null,'N'));
  private frame=0;
  private terrain=true;
  private preferModel=true;
  private editing=false;
  private description='';
  private angle=0;
  private magnify=1;
  private dx=0;
  private dy=0;
  private switcher=btn('2D',()=>this.toggle(),{cls:'sv-switch'});
  private art=h('canvas',{width:PAPER,height:PAPER});
  private map=h('canvas',{width:PAPER,height:PAPER,tabindex:0,role:'application',
    'aria-label':'Custom zoo map. Use arrows to move, Enter to paint, plus and minus to zoom.'});
  private cursor=h('div',{class:'sv-brush',hidden:true});
  private reset=btn('1×',()=>this.fit(),{title:'Fit the whole map'});
  private count=h('span');
  private stats=h('div',{class:'sv-stats'},this.count);
  private notice=h('div',{class:'sv-notice',role:'status'});
  private base?:ReturnType<typeof customLand>;
  private zoom=1; private x=0; private y=0;
  private point?:number;
  private moving?:{id:number;pan:boolean;t:number;x:number;y:number;drawn:boolean;station:number;drag:boolean};
  private dirty=false;
  private tool:DrawMode='pan';
  private size=1;
  private hand=false;
  readonly el:HTMLElement;
  constructor(private actions:Actions){
    const c=this.map;
    const mini=h('div',{class:'sv-scale'},iconBtn('minus','Zoom out on map',()=>this.lens(.72)),
      this.reset,iconBtn('plus','Zoom in on map',()=>this.lens(1.5)));
    const model=this.miniature;
    const spin=h('div',{class:'sv-spin'},
      iconBtn('turnLeft','Rotate model left',()=>this.turn(-1)),
      iconBtn('turnRight','Rotate model right',()=>this.turn(1)));
    this.el=h('div',{class:'sv-wrap is-model'},
      h('div',{class:'sv-frame'},h('div',{class:'sv-land'},c,this.cursor,
        h('span',{class:'sv-north','aria-hidden':true},'N'),h('span',{class:'sv-gate'},'Gate')),
        h('div',{class:'sv-model'},model,this.fleet,this.compass,spin)),
      h('div',{class:'sv-bar'},this.stats,this.switcher,mini),this.notice);
    this.caption();
    void loadTrees().then(()=>{if(this.el.isConnected&&this.terrain)this.request();});
    model.addEventListener('wheel',e=>{
      if(e.ctrlKey||e.metaKey)return;
      e.preventDefault();
      const r=model.getBoundingClientRect();
      this.lens(Math.exp(-clamp(e.deltaY,-240,240)*.0019),(e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height);
    },{passive:false});
    let drag:{id:number;x:number;y:number}|undefined;
    model.addEventListener('pointerdown',e=>{
      if(drag)return;
      model.setPointerCapture(e.pointerId);model.focus({preventScroll:true});
      drag={id:e.pointerId,x:e.clientX,y:e.clientY};
    });
    model.addEventListener('pointermove',e=>{
      if(!drag||e.pointerId!==drag.id||this.magnify===1)return;
      this.dx+=(e.clientX-drag.x)/model.clientWidth;
      this.dy+=(e.clientY-drag.y)/model.clientHeight;
      drag.x=e.clientX;drag.y=e.clientY;this.displayModel();
    });
    model.addEventListener('pointerup',e=>{
      if(!drag||e.pointerId!==drag.id)return;
      if(this.magnify===1&&Math.abs(e.clientX-drag.x)>28)this.turn(e.clientX<drag.x?1:-1);
      drag=undefined;
    });
    model.addEventListener('lostpointercapture',()=>{drag=undefined;});
    model.addEventListener('keydown',e=>{
      if(e.metaKey||e.ctrlKey||e.altKey)return;
      if(e.key==='ArrowLeft'||e.key==='ArrowRight')this.turn(e.key==='ArrowLeft'?-1:1);
      else if(e.key==='+'||e.key==='=')this.lens(1.5);
      else if(e.key==='-')this.lens(.72);
      else if(e.key==='0')this.fit();
      else return;
      e.preventDefault();e.stopPropagation();
    });
    c.addEventListener('wheel',e=>{
      if(e.ctrlKey||e.metaKey)return;
      e.preventDefault();
      const r=c.getBoundingClientRect();
      this.lens(Math.exp(-clamp(e.deltaY,-240,240)*.0019),(e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height);
    },{passive:false});
    c.addEventListener('pointerdown',e=>{
      if(this.moving)return;
      e.preventDefault();c.focus({preventScroll:true});c.setPointerCapture(e.pointerId);
      const t=this.pick(e),pan=this.tool==='pan'||this.hand||e.button!==0;
      const d=actions.design(), n=d.size;
      const station=this.tool==='station' ? starterLines(d)[actions.activeLine()]?.stops.findIndex(({tile})=>
        Math.hypot((tile%n)-(t%n),Math.floor(tile/n)-Math.floor(t/n))<Math.max(1.12,n/65/this.zoom))??-1:-1;
      this.moving={id:e.pointerId,pan,t,x:e.clientX,y:e.clientY,drawn:false,station,drag:false};
      if(pan) {c.classList.add('panning');return;}
      this.aim(t);
      if(this.tool!=='station')this.line(t,t);
    });
    c.addEventListener('contextmenu',e=>e.preventDefault());
    c.addEventListener('pointermove',e=>{
      const move=this.moving;
      if(!move){this.aim(this.pick(e));return;}
      if(e.pointerId!==move.id)return;
      if(!move.pan && this.tool==='station' && !move.drag) {
        if(Math.hypot(e.clientX-move.x,e.clientY-move.y)<6) return;
        move.drag=true;
        if(move.station<0){move.pan=true;c.classList.add('panning');this.aim();}
      }
      if(move.pan) {
        const r=c.getBoundingClientRect();
        this.x-=(e.clientX-move.x)/r.width/this.zoom;
        this.y-=(e.clientY-move.y)/r.height/this.zoom;
        this.bounds();this.show();
      }else {
        const t=this.pick(e);this.aim(t);
        if(this.tool!=='station' && t!==move.t) this.line(move.t,t);
        move.t=t;
      }
      move.x=e.clientX;move.y=e.clientY;
    });
    const up=(e:PointerEvent)=>{
      const m=this.moving;
      if(!m||e.pointerId!==m.id)return;
      this.moving=undefined;c.classList.remove('panning');
      if(e.type==='pointerup'&&!m.pan && this.tool==='station')
        actions.place(this.pick(e),m.drag&&m.station>=0?m.station:undefined);
      if(m.drawn)actions.drawn();
      if(e.pointerType==='touch')this.aim();
    };
    c.addEventListener('pointerup',up);c.addEventListener('pointercancel',up);c.addEventListener('lostpointercapture',up);
    c.addEventListener('pointerleave',()=>{if(!this.moving)this.aim();});
    c.addEventListener('keydown',e=>{
      if(e.ctrlKey||e.metaKey||e.altKey)return;
      const dir=({ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]} as Record<string,number[]>)[e.code];
      const n=actions.design().size;
      if(e.code==='Space')this.hand=true;
      else if(dir) {
        const t=this.point??(n*n/2+n/2), step=e.shiftKey?4:1;
        const x=clamp(t%n+dir[0]*step,0,n-1),y=clamp(Math.floor(t/n)+dir[1]*step,0,n-1);
        if(x/n<this.x||x/n>=this.x+1/this.zoom)this.x=(x+.5)/n-.5/this.zoom;
        if(y/n<this.y||y/n>=this.y+1/this.zoom)this.y=(y+.5)/n-.5/this.zoom;
        this.bounds();this.show();this.aim(y*n+x);
      }else if(e.code==='Enter' && this.point!==undefined) {
        if(this.tool==='station')actions.place(this.point);
        else if(this.tool!=='pan'){
          if(this.line(this.point,this.point))actions.drawn();
        }
      }else if(e.code==='Equal')this.lens(1.5);
      else if(e.code==='Minus')this.lens(.72);
      else return;
      e.preventDefault();
    });
    c.addEventListener('keyup',e=>{if(e.code==='Space')this.hand=false;});
    c.addEventListener('blur',()=>{this.hand=false;this.aim();});
  }
  private caption(){
    this.el.classList.toggle('is-model',this.terrain);
    this.notice.textContent=this.terrain&&this.editing?'Switch to the 2D map to keep editing.':this.description;
    this.switcher.title=this.terrain?'Edit on the 2D map':'Preview in 3D';
    this.switcher.setAttribute('aria-label',this.switcher.title);
    this.switcher.querySelector('span')!.textContent=this.terrain?'2D':'3D';
  }
  private turn(amount:number){
    this.angle=(this.angle+amount+4)%4;
    this.dx=this.dy=0;
    if(this.base)this.renderModel();
  }
  private toggle(){
    this.terrain=!this.terrain;
    if(!this.editing)this.preferModel=this.terrain;
    this.caption();this.request();
  }
  private renderModel(){
    cancelAnimationFrame(this.frame);
    const d=this.actions.design();
    if(!this.base||this.base.world.w!==d.size){this.request();return;}
    // The north arrow follows the direction of the far side in projection.
    const a=.61+this.angle*Math.PI/2;
    this.compass.style.setProperty('--north',Math.atan2(Math.sin(a),.64*Math.cos(a))+'rad');
    drawModel(this.miniature,d,this.base,this.angle);
    this.displayModel();
    const cars=modelTraffic(this.fleet,d,this.base.world,this.angle);
    if(!cars)return;
    cars(34);
    if(reducedMotion())return;
    let last=0;
    const run=(time:number)=>{
      if(!this.terrain||this.el.hidden||!this.el.isConnected||this.el.closest('.library')||reducedMotion())return;
      if(time-last>=40){
        cars(34+time*TICKS_PER_SEC/1000);
        last=time;
      }
      this.frame=requestAnimationFrame(run);
    };
    this.frame=requestAnimationFrame(run);
  }
  private displayModel(){
    const b=(this.magnify-1)/2;
    this.dx=clamp(this.dx,-b,b);this.dy=clamp(this.dy,-b,b);
    this.fleet.style.transform=this.miniature.style.transform='translate('+this.dx*100+'%, '+this.dy*100+'%) scale('+this.magnify+')';
    this.reset.querySelector('span')!.textContent=Number(this.magnify.toFixed(1))+'×';
  }
  mode(tool:DrawMode,radius:number,description:string,editing:boolean) {
    // Return to the precision map when a new brush or a stop is chosen.
    if(editing!==this.editing||this.tool!==tool){
      this.editing=editing;
      this.terrain=editing?false:this.preferModel;
      this.request();
    }
    this.description=description;
    this.tool=tool;this.size=tool==='station'||tool==='path'?1:radius;
    this.caption();
    this.map.classList.toggle('painting',tool!=='pan');
    this.cursor.classList.toggle('single',this.size===1);
    this.aim();
  }
  private bounds(){
    this.x=clamp(this.x,0,1-1/this.zoom);this.y=clamp(this.y,0,1-1/this.zoom);
  }
  private lens(f:number,ax=.5,ay=.5) {
    if(this.terrain){
      const was=this.magnify;this.magnify=clamp(was*f,1,4);
      this.dx+=(ax-.5)*(was-this.magnify);
      this.dy+=(ay-.5)*(was-this.magnify);
      this.displayModel();return;
    }
    const was=this.zoom;
    this.zoom=clamp(f*was,1,6);
    this.x+=ax*(1/was-1/this.zoom);this.y+=ay*(1/was-1/this.zoom);
    this.bounds();this.aim();this.show();
  }
  fit(){
    this.zoom=this.magnify=1;this.dx=this.dy=this.x=this.y=0;
    this.aim();
    if(this.terrain)this.displayModel();else this.show();
  }
  private pick(e:PointerEvent) {
    const r=this.map.getBoundingClientRect(),n=this.actions.design().size;
    const tile=(value:number)=>clamp(Math.floor(value*n),0,n-1);
    return tile(this.x+(e.clientX-r.left)/r.width/this.zoom)+n*tile(this.y+(e.clientY-r.top)/r.height/this.zoom);
  }
  private aim(t?:number) {
    this.point=t;
    const n=this.actions.design().size;
    this.cursor.hidden=this.tool==='pan'||t===undefined;
    if(t===undefined||this.tool==='pan')return;
    this.cursor.classList.toggle('no',!validGround(n,t)||isGate(n,t));
    const style=this.cursor.style;
    style.left=100*((t%n+.5)/n-this.x)*this.zoom+'%';
    style.top=100*((Math.floor(t/n)+.5)/n-this.y)*this.zoom+'%';
    style.width=style.height=100*this.size/n*this.zoom+'%';
  }
  private line(a:number,b:number){
    if(this.tool==='pan'||this.tool==='station')return;
    const d=this.actions.design(), n=d.size, r=(this.size-1)/2;
    const mark=this.tool;
    let drawn=this.moving?.drawn??false;
    const put=(x:number,y:number)=>{
      if(x<0||y<0||x>=n||y>=n)return;
      const i=y*n+x;
      if(!validGround(n,i)||isGate(n,i))return;
      const water=this.base && waterAt(this.base.world,i);
      const next=mark==='path'&&water?'bridge':mark;
      if(isRegion(next)){
        if(d.patches?.[i]===next)return;
      }else if(next==='eraseRegion'){
        if(!d.patches?.[i])return;
      }else if(d.marks[i]===next || (next==='erase'&&!d.marks[i]))return;
      if(!drawn) {this.actions.start();drawn=true;}
      if(this.moving)this.moving.drawn=true;
      if(isRegion(next))(d.patches??={})[i]=next;
      else if(next==='eraseRegion')delete d.patches![i];
      else if(next==='erase')delete d.marks[i];
      else d.marks[i]=next;
    };
    const dab=(x:number,y:number)=>{
      for(let v=-r;v<=r;v++)for(let u=-r;u<=r;u++)if(Math.hypot(u,v)<=r+.36)put(x+u,y+v);
    };
    // A paved diagonal always includes an orthogonal step for walkers.
    const dx=b%n-a%n,dy=Math.floor(b/n)-Math.floor(a/n);
    let x=a%n,y=Math.floor(a/n),i=0,j=0;
    dab(x,y);
    while(i<Math.abs(dx)||j<Math.abs(dy)){
      if((1+2*i)*Math.abs(dy)<(1+2*j)*Math.abs(dx)){i++;x+=Math.sign(dx);}
      else {j++;y+=Math.sign(dy);}
      dab(x,y);
    }
    if(drawn)this.request();
    else if(!validGround(n,b)||isGate(n,b))this.actions.notice('Leave the gate and the land outside the fence clear.');
    return drawn;
  }
  request() {
    if(this.dirty)return;
    this.dirty=true;
    requestAnimationFrame(()=>{if(this.dirty && this.el.isConnected)this.draw();else this.dirty=false;});
  }
  draw(){
    this.dirty=false;
    const d=this.actions.design();this.base=customLand(d);
    let dry=0;
    if(this.terrain){
      const w=this.base.world;
      for(let i=0;i<w.w*w.h;i++)if(w.owned[i]&&!waterAt(w,i)&&!w.path[i])dry++;
      this.renderModel();
    }else{
      dry=drawSurvey(this.art,d,this.base,this.tool==='station'?this.actions.activeLine():undefined);
      this.show();
    }
    this.count.textContent=d.size+' × '+d.size+'  ·  '+dry.toLocaleString('en-US')+' dry tiles';
  }
  private show() {
    const g=this.map.getContext('2d')!;
    g.drawImage(this.art,PAPER*this.x,PAPER*this.y,PAPER/this.zoom,PAPER/this.zoom,0,0,PAPER,PAPER);
    // A fine grid appears once the individual squares are big enough
    // to help with brush strokes and precise station placement.
    if(this.editing&&this.zoom>1.55){
      const n=this.actions.design().size,step=PAPER*this.zoom/n;
      g.beginPath();
      for(let i=0;i<=n;i++){
        const x=(i-n*this.x)*step,y=(i-n*this.y)*step;
        g.moveTo(x,0);g.lineTo(x,PAPER);g.moveTo(0,y);g.lineTo(PAPER,y);
      }
      g.strokeStyle='#133a2f45';g.lineWidth=1.2;g.stroke();
    }
    this.reset.querySelector('span')!.textContent=Number(this.zoom.toFixed(1))+'×';
    this.el.classList.toggle('enlarged',this.zoom>1);
  }
}
