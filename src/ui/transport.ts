import type { App } from './app.ts';
import type { TransitLine, LinePlan, PaintId, TransportKind, Pick, Stop } from '../core/types.ts';
import { TICKS_PER_SEC } from '../core/types.ts';
import { cleanText } from '../core/text.ts';
import { idx, tx, ty } from '../core/grid.ts';
import { checkStop } from '../sim/commands.ts';
import { connected, cutOff, servedExhibits, stepOpen } from '../sim/paths.ts';
import { WALK_TO_STOP } from '../content/zoo-design.ts';
import { SPECIES } from '../content/species.ts';
import { PAINTS, PAINT_IDS } from '../content/paints.ts';
import { TRANSIT, MAX_LINES, MAX_LINE_NAME, MAX_STOPS, lengthOf, lineUpkeep, planOfLine, timetable, nextDeparture, carAt } from '../core/transport.ts';
import { fill, h } from './dom.ts';
import { icon } from './icons.ts';
import { btn, iconBtn } from './parts.ts';
import { letterCode } from './shortcuts.ts';
import { money, num, plural } from './text.ts';
import { stationPath } from './station-path.ts';
import { stationHabitat } from './station-habitat.ts';
import { tripPlanner } from './trip-planner.ts';
import { lineStyle, railCurve, serviceInfo, setVehicle } from './line-style.ts';
import { traceTrack } from '../core/track.ts';
import { RouteMap } from './route-map.ts';

const COLORS:PaintId[]=['teal','poppy','ocean','sunflower','grape','tangerine','pine','rose','navy'];
const series=(p:LinePlan)=>p.kind==='monorail'?'train':'cable';
const generic=(n:number,kind:TransportKind)=>TRANSIT[kind].name+' '+n;
const job=(p:LinePlan)=>JSON.stringify(planOfLine(p));
const share=(s:number)=>s===0?'Free':s<0?'Refund '+money(-s):money(s);

export class TransportDesk {
  private side=h('div',{class:'tr-brief'});
  private heading=h('h2',null,'Transport');
  private body=h('div',{class:'tr-body'});
  private foot=h('div',{class:'tr-foot'});
  private hints=h('div',{class:'tr-hint',role:'status'});
  private bar=h('div',{class:'tr-controls'});
  private fare=h('span');
  private bill=h('div',{class:'tr-bill'});
  private build=btn('Build line',()=>this.buildLine(),{kind:'main',icon:'check'});
  private play=iconBtn('pause','Pause',()=>this.pause());
  private details=iconBtn('sliders','Show or hide details',()=>this.fold());
  private gate=iconBtn('gate','Go to entrance',()=>this.locateGate());
  private maps=iconBtn('map','Network map (M)',()=>this.toggleMap());
  private all=iconBtn('yard','Show entire zoo',()=>this.drawing.network.fit([]));
  private get flat(){return this.drawing.network;}
  private drawing:RouteMap;
  private panel:HTMLElement;
  private riding=h('div',{class:'tr-riding',hidden:true});
  private draft?:LinePlan;
  private index=-1;
  private moving=false;
  private keep:LinePlan[]=[];
  private redo:LinePlan[]=[];
  private id?:number;
  private live:(()=>void)[]=[];
  private msg=''; private hintTime=0;
  private savedSpeed=-1;
  private viewBack?:{x:number;y:number;zoom:number};
  private car=-1;
  private previewTick=0;
  private testPaused=false;
  private station=h('small',{class:'tr-approach'});
  private grid=true;
  private lastLayout?:TransitLine[];
  private visible=false;
  private linking:false|'path'|'habitat'|'trip'=false;
  private trip?:ReturnType<typeof tripPlanner>;
  get active(){return this.visible;}
  get mapVisible(){return this.visible && this.flat.visible;}
  private get view(){return this.app.game.view;}
  private get s(){return this.app.sim();}
  private get w(){return this.s.state.world;}
  private get lines(){return this.s.state.transport??[];}
  private get current(){return this.lines.find(l=>l.id===this.id);}
  constructor(private app:App,private restore:()=>void,private focus:(x:number,y:number,px:number,py:number,zoom?:number)=>void) {
    this.drawing=new RouteMap(app,{
      locate:tile=>this.locate(tile),
      tap:hit=>this.tap(hit),back:()=>this.backPoint(),check:t=>this.check(t),
      pan:()=>{if(this.car>=0) this.leaveRide();},keyboard:()=>this.middle(),
    });
    const v=this.view;
    this.side.append(
      h('header',null,icon('train'),this.heading,this.details,
        iconBtn('close','Back to zoo (Esc)',()=>this.leave())),
      this.body,this.foot
    );
    this.bar.append(this.play,
      iconBtn('minus','Zoom out',()=>this.drawing.view.zoomBy(.8)),iconBtn('plus','Zoom in',()=>this.drawing.view.zoomBy(1.25)),
      iconBtn('turnLeft','Rotate left (Q)',()=>v.rotate(-1),'tr-turn'),iconBtn('turnRight','Rotate right (E)',()=>v.rotate(1),'tr-turn'),
      this.gate,iconBtn('grid','Toggle grid',()=>{v.showGrid(this.grid=!this.grid);this.layers();}),this.all,this.maps);
    this.all.hidden=true;
    this.maps.setAttribute('aria-pressed','false');
    this.panel=h('section',{class:'transport',hidden:true,role:'region','aria-label':'Zoo transport'},
      this.drawing.pad,this.side,this.hints,this.bar,this.riding);
    app.root.append(this.panel);
    const size=new ResizeObserver(()=>{
      this.drawing.invalidate();
      if(this.flat.visible)this.flat.update(this.space());
    });
    for(const el of [this.panel,this.side,this.hints,this.bar])size.observe(el);
  }
  open(id?:number) {
    this.visible=true; this.panel.hidden=false; this.app.root.classList.add('routing');
    this.app.sfx('open'); this.app.follow(null); this.app.tools.set(null);
    this.app.select(null); this.app.list(null); this.app.book(null); this.app.dock(null);
    this.view.cutaway(false); this.view.setOverlay('none'); this.view.showGrid(this.grid=true);
    this.side.classList.remove('folded');
    this.id=id??this.lines[0]?.id; this.clearError();
    if(this.current) {this.overview(this.current.id); this.fit(this.current);}
    else {
      this.edit();
      const gate=this.s.state.entrance, pt=this.view.project(gate.x+.5,gate.y-.5);
      if(innerWidth<601 || pt.x<365 || pt.x>innerWidth-56 || pt.y<100 || pt.y>innerHeight-88) this.locateGate();
    }
    this.drawing.pad.focus({preventScroll:true}); this.update();
  }
  leave(silent=false) {
    if(!this.visible) return;
    if(this.car>=0) this.leaveRide(true);
    this.setMap(false);
    this.clearPath();
    this.view.previewLine(null); this.view.rideLine(null); this.drawing.show();
    this.draft=undefined;this.id=undefined;this.live=[];this.keep=[];this.redo=[];
    this.visible=false; this.panel.hidden=true; this.app.root.classList.remove('routing');
    this.restore(); if(!silent)this.app.sfx('close');
  }
  private fold(){ this.side.classList.toggle('folded'); }
  private middle(){
    const {x,y}=this.space();
    return {x,y};
  }
  private space(){
    const r=this.side.getBoundingClientRect(), below=r.top>innerHeight*.28;
    const bar=this.bar.getBoundingClientRect(), hint=this.hints.getBoundingClientRect();
    const left=below?0:r.right, top=below?Math.max(hint.bottom,bar.bottom):hint.bottom;
    const bottom=below?r.top:bar.top;
    return {x:(left+innerWidth)*.5,y:(top+bottom)*.5,width:innerWidth-left,height:Math.max(55,bottom-top)};
  }
  private layers(){
    this.flat.layers(this.draft,this.draft?this.id:undefined,this.linking==='trip',this.grid);
  }
  private setMap(on:boolean){
    if(on===this.flat.visible)return;
    this.panel.classList.toggle('tr-flat',on);
    this.maps.title=on?'Back to 3D (M)':'Network map (M)';
    this.maps.setAttribute('aria-label',this.maps.title);
    this.maps.setAttribute('aria-pressed',String(on));
    this.all.hidden=!on;
    fill(this.maps,on?'3D':icon('map'));
    if(on){
      this.flat.show(this.s,this.space(),this.grid);this.layers();
    }else this.flat.hide();
  }
  private toggleMap(){
    if(this.maps.hidden || this.car>=0)return;
    const map=this.flat;
    if(map.visible){
      const {x,y}=this.space(),{fx,fy}=map.pick(x,y);
      const zoom=Math.min(70,map.center().zoom);
      this.setMap(false);this.look(fx,fy,zoom);
    }else this.setMap(true);
    this.instruct();
    this.drawing.pad.focus({preventScroll:true});
  }
  private look(x:number,y:number,zoom?:number,up=0) {
    const mid=this.middle(), a=this.view.project(x,y), b=this.view.project(x,y,up), ratio=this.view.center().zoom/(zoom??this.view.center().zoom);
    this.focus(x,y,innerWidth/2-mid.x,innerHeight/2-mid.y+(b.y-a.y)*ratio,zoom);
  }
  private locateGate() {
    if(this.car>=0) this.leaveRide();
    const {x,y}=this.s.state.entrance;
    if(this.flat.visible){this.flat.fit([idx(this.w,x,y)]);return;}
    this.look(x+.5,y-3,Math.min(19,Math.max(10,innerWidth/58)));
  }
  private locate(t:number) {
    if(this.flat.visible){this.flat.fit([t]);return;}
    this.look(tx(this.w,t)+.5,ty(this.w,t)+.5,Math.min(13,Math.max(7,innerWidth/94)),1);
  }
  private fit(p:LinePlan,whole=false) {
    if(!p.stops.some(q=>q.bend))return this.fitTiles(p.stops,whole);
    const points:{tile:number}[]=[];
    traceTrack(this.w,p,(x,y)=>points.push({tile:idx(this.w,Math.floor(x),Math.floor(y))}));
    this.fitTiles(points,whole);
  }
  private fitTiles(stops:{tile:number}[],whole=false) {
    const w=this.w,v=this.view;
    if(this.flat.visible){this.flat.fit(stops.map(q=>q.tile));return;}
    if(!stops.length) {this.locateGate();return;}
    if(stops.length===1) {this.locate(stops[0].tile);return;}
    const x=stops.reduce((n,q)=>n+tx(w,q.tile)+.5,0)/stops.length;
    const y=stops.reduce((n,q)=>n+ty(w,q.tile)+.5,0)/stops.length;
    // Centre the projected bounds, including bends and walking steps. The
    // middle stop is rarely halfway across a journey with long express legs.
    const m=this.space(),mid=v.project(x,y),scale=v.center().zoom;
    let left=Infinity,right=-Infinity,top=Infinity,bottom=-Infinity;
    for(const {tile} of stops){
      const at=v.project(tx(w,tile)+.5,ty(w,tile)+.5,this.linking==='trip'?.12:1);
      left=Math.min(left,at.x);right=Math.max(right,at.x);
      top=Math.min(top,at.y);bottom=Math.max(bottom,at.y);
    }
    const margin=this.linking==='trip'?54:84;
    const span=scale*Math.max((right-left)/Math.max(50,m.width-margin),(bottom-top)/Math.max(50,m.height-margin));
    if(whole && span>70){
      this.setMap(true);this.flat.fit(stops.map(q=>q.tile));return;
    }
    const zoom=Math.max(10,Math.min(70,span+2)),k=scale/zoom;
    this.focus(x,y,innerWidth/2-m.x+((left+right)*.5-mid.x)*k,innerHeight/2-m.y+((top+bottom)*.5-mid.y)*k,zoom);
  }
  private clearError(){this.msg='';this.hintTime=0;}
  private warn(msg:string){
    this.msg=msg; this.hintTime=3.9; this.app.sfx('deny'); this.instruct();
  }
  private instruct() {
    const p=this.draft, n=p?.stops.length??0;
    const text=this.msg || (this.linking==='trip'?'Tap a place to set the destination.':
      this.linking==='habitat'?'Compare the sites before building.':this.linking?'Choose paving and check the highlighted route.':
      !p?(this.flat.visible&&this.s.state.planning?'Choose a station to see its line.':'Select a station or vehicle to see its line.'):this.moving?'Choose a new location for stop '+(this.index+1)+'.':
      this.index>=0?'Place a stop after '+p.stops[this.index-1].name+'.':
      n===0?'Tap a path or clear ground for your first stop.':
      n===1?'Add a second stop at least 4 tiles away.':
      n>=MAX_STOPS?'This line has all 10 stops.':'Add another stop or '+(this.id?'save your changes.':'build the line.'));
    this.hints.classList.toggle('error',!!this.msg);
    this.hints.textContent=text;
    this.hints.hidden=this.car>=0;
    this.maps.hidden=!!this.linking&&this.linking!=='trip';this.layers();
  }
  private edit(l?:TransitLine) {
    this.id=l?.id; this.keep=[];this.redo=[]; this.moving=false; this.index=-1;
    const n=this.lines.length+1;
    const used=new Set(this.lines.map(l=>l.color));
    const color=[...COLORS,...PAINT_IDS].find(c=>!used.has(c))??'teal';
    this.draft=l?planOfLine(l):{name:generic(n,'monorail'),kind:'monorail',color,open:true,stops:[]};
    this.side.classList.remove('folded');this.clearError();this.editor();
  }
  private paint() {
    const p=this.draft!, color=PAINTS[p.color];
    this.side.style.setProperty('--line',color.hex);
    this.drawing.show(p,true,this.index,this.moving);
    this.view.previewLine(p,this.id);
    this.instruct();
    this.price();
  }
  private price(){
    const p=this.draft!; if(!p)return;
    const s=this.s, count=p.stops.length, cost=s.preview({type:'transport',id:this.id,plan:p});
    const same=this.current && job(this.current)===job(p);
    const why=same?'Change the route, style or service to save.':count<2?'Choose at least two stops.':cost.reason;
    this.build.disabled=!cost.ok;
    const funds=s.state.freeBuild?'Unlimited funds':money(s.state.money)+' available';
    const rate=p.open?money(lineUpkeep(this.w,p))+' / month':'No service';
    const facts=[count+' / '+MAX_STOPS+' stops',Math.round(lengthOf(this.w,p))+' tiles',rate];
    const charge=count>1&&!same?share(cost.cost):'—';
    const total=facts.join(' • ')+'|'+why+'|'+charge+'|'+funds;
    if(this.bill.dataset.price!==total){
      this.bill.dataset.price=total;
      fill(this.bill,h('div',{class:'tr-stats'},facts.join(' · ')),h('div',{class:'tr-funds'},funds,this.fare),
        why && count>=2 && !same && h('div',{class:'tr-invalid'},why));
      this.fare.textContent=charge;
    }
  }
  private updateName(value:string,target:Stop|LinePlan,input:HTMLInputElement){
    const text=cleanText(value,MAX_LINE_NAME);
    if(text) target.name=text;
    input.value=target.name;
    this.price();
  }
  private editor(scrollLast=false) {
    const p=this.draft!, n=p.stops.length, s=this.s, active=p.kind, prior=this.body.scrollTop;
    this.heading.textContent=this.id?'Edit line':'New line';
    this.live=[()=>this.price()]; this.lastLayout=s.state.transport;
    const title=h('input',{type:'text',value:p.name,maxlength:MAX_LINE_NAME,'aria-label':'Line name',
      onchange:()=>this.updateName(title.value,p,title)});
    const media=(kind:TransportKind)=>{
      const k=TRANSIT[kind], paint=active===kind?p.color:kind==='gondola'?'poppy':'teal';
      const choice=h('button',{class:'tr-choice','aria-pressed':String(kind===active),'aria-label':k.name,
        title:money(k.station)+' per stop, '+money(k.track)+' per tile, '+k.seats+' seats',
        onclick:()=>{
          if(active===kind)return;
          this.remember();
          if(p.name===generic(this.lines.length+1,active)) p.name=generic(this.lines.length+1,kind);
          setVehicle(p,kind); this.editor();
        }},
        h('img',{src:this.view.vehicle(kind,paint),alt:''}),h('span',null,h('b',null,k.name),h('small',null,k.seats+' seats'),h('small',null,money(k.station)+' / stop')));
      return choice;
    };
    const colors=PAINT_IDS.map(color=>h('button',{class:'tr-color',title:PAINTS[color].name,'aria-label':PAINTS[color].name,
      style:'background-color:'+PAINTS[color].hex,'aria-pressed':String(color===p.color),
      onclick:()=>{if(p.color!==color){this.remember();p.color=color;this.editor();}}},color===p.color&&icon('check')));
    const choices=h('div',{class:'tr-options'},h('div',{class:'tr-types'},media('monorail'),media('gondola')),
      h('div',{class:'tr-name'},title),
      h('div',{class:'tr-colors','aria-label':'Line color'},colors));
    const loop=h('input',{type:'checkbox','aria-label':'Loop route',disabled:n<3});
    loop.checked=!!p.loop;
    loop.onchange=()=>{this.remember();p.loop=loop.checked;this.editor();};
    const circuit=h('label',{class:'tr-loop'},loop,'Loop route',
      h('small',null,n<3?'Needs 3 stops':p.loop?'Two directions':'Join the ends'));
    const stops=h('div',{class:'tr-stops'});
    const undo=iconBtn('undo','Undo route edit',()=>this.undo(false)), redo=iconBtn('redo','Redo route edit',()=>this.undo(true));
    undo.disabled=!this.keep.length;redo.disabled=!this.redo.length;
    for(const [i,q] of p.stops.entries()){
      const name=h('input',{type:'text',value:q.name,maxlength:MAX_LINE_NAME,'aria-label':'Stop '+(i+1)+' name',
        onchange:()=>this.updateName(name.value,q,name)});
      const target=btn(String(i+1),()=>this.locate(q.tile),{title:'Find '+q.name,cls:'tr-number'});
      const move=iconBtn('move','Move stop '+(i+1),()=>this.select(i,true));
      const add=iconBtn('plus','Insert after stop '+(i+1),()=>this.select(i+1,false));
      const drop=iconBtn('close','Remove stop '+(i+1),()=>this.drop(i));
      add.disabled=n>=MAX_STOPS;
      const row=h('div',{class:'tr-stop'+(this.moving && this.index===i?' changing':'')},target,name,move,add,drop);
      stops.append(row);
      const curve=railCurve(p,i,fn=>{this.remember();fn();this.editor();});
      if(curve)stops.append(curve);
      if(!this.moving&&this.index===i+1)stops.append(h('div',{class:'tr-insert'},'New stop here'));
    }
    const cut=cutOff(s,p.stops.map(q=>q.tile));
    const warned=n>=1 && cut.length===n;
    const activeMove=this.index>=0;
    fill(this.body,choices,
      lineStyle(this.app,p.kind,p.color,p,change=>{this.remember();change();this.editor();}),
      circuit,
      n>=2&&h('small',{class:'tr-interval'},serviceInfo(this.w,p)),
      this.current && this.current.frequency!==p.frequency && h('p',{class:'tr-help'},'Changing service returns riders to their platforms for the new timetable.'),
      h('div',{class:'tr-sub'},'Stops',h('small',null, n+' / '+MAX_STOPS),undo,redo),
      n?stops:h('p',{class:'tr-help'},'Start near the entrance. Each stop adds a path tile if needed. Tracks can cross water and habitats.'),
      activeMove&&btn('Cancel '+(this.moving?'move':'insertion'),()=>this.select(-1,false),{icon:'close'}),
      warned&&h('p',{class:'tr-alert'},icon('alert'),'Connect any stop to the entrance by path so guests can ride.'),
      n>0 && !warned && h('p',{class:'tr-help'},'Service runs both ways. Use + to insert a stop. Drag the map to pan.'));
    this.build.querySelector('span')!.textContent=this.id?'Save changes':'Build line';
    fill(this.foot,this.bill,h('div',{class:'tr-actions'},btn('Cancel',()=>this.cancel()),this.build));
    this.body.scrollTop=scrollLast?this.body.scrollHeight:prior;
    this.paint();
  }
  private remember(){
    if(!this.draft) return;
    this.keep.push(planOfLine(this.draft));
    if(this.keep.length>50) this.keep.shift();
    this.redo=[]; this.clearError();
  }
  private undo(forward:boolean) {
    if(!this.draft) {
      if(forward?this.app.tools.redo():this.app.tools.undo()) {
        if(this.lines.length) this.overview(this.current?.id??this.lines.at(-1)!.id);
        else this.empty();
      }
      return;
    }
    const old=(forward?this.redo:this.keep).pop();
    if(!old) return;
    (forward?this.keep:this.redo).push(planOfLine(this.draft));
    this.draft=old;this.index=-1;this.moving=false;this.clearError();this.editor();
  }
  private select(i:number,moving:boolean){
    this.index=i; this.moving=moving; this.clearError(); this.editor();
  }
  private drop(i:number){
    const p=this.draft;
    if(!p || !p.stops[i]) return;
    this.remember();p.stops.splice(i,1);if(p.stops.length<3)delete p.loop;this.select(-1,false);
  }
  private backPoint() {
    if(this.car>=0) this.leaveRide();
    else if(this.index>=0) this.select(-1,false);
    else if(this.draft?.stops.length) this.drop(this.draft.stops.length-1);
    else this.cancel();
  }
  private trial(t:number) {
    const p=planOfLine(this.draft!);
    if(this.moving)p.stops[this.index].tile=t;
    else p.stops.splice(this.index<0?p.stops.length:this.index,0,{tile:t,name:'Stop '+(p.stops.length+1)});
    return p;
  }
  private check(t:number) {
    if(!this.draft) return '';
    return checkStop(this.s,this.trial(t),this.id)??'';
  }
  private name(t:number) {
    const {x,y}=this.s.state.entrance, a=tx(this.w,t),b=ty(this.w,t);
    const existing=this.draft!.stops.map(p=>p.name);
    const gate=Math.hypot(x-a,y-b)<6?'Main gate':'';
    const yard=this.s.state.exhibits.find(e=>e.tiles.some(tile=>Math.hypot(a-tx(this.w,tile),b-ty(this.w,tile))<3.8));
    const local=cleanText(gate||yard?.name||'',MAX_LINE_NAME);
    if(local&&!existing.includes(local)) return local;
    let n=existing.length+1;while(existing.includes('Stop '+n)) n++;
    return 'Stop '+n;
  }
  private tap(hit:Pick) {
    if(this.trip){this.clearError();this.instruct();this.trip.tap(hit);return;}
    if(this.linking)return;
    if(this.car>=0) {this.leaveRide();return;}
    if(!this.draft) {
      if(hit.line) this.overview(hit.line);
      return;
    }
    const t=hit.tile && idx(this.w,hit.tile.x,hit.tile.y);
    if(t===null){this.warn('Choose a tile inside your zoo.'); return;}
    const why=this.check(t);
    if(why) {this.warn(why);return;}
    const plan=this.trial(t), end=this.index<0;
    if(!this.moving) plan.stops[end?plan.stops.length-1:this.index].name=this.name(t);
    this.remember();this.draft=plan;this.moving=false;this.index=-1;
    this.app.sfx('path');this.editor(end);
    this.drawing.pad.focus({preventScroll:true});
  }
  private buildLine() {
    const p=this.draft;if(!p)return;
    const o=this.app.run({type:'transport',plan:planOfLine(p),id:this.id},'place');
    if(!o.ok){this.warn(o.reason??'Check the route.');return;}
    const id=this.id??o.created![0];
    this.overview(id);
    const l=this.current!;
    this.fit(l);
    this.msg=l.open && l.stops.some(q=>connected(this.s,q.tile))?
      'Now serving '+l.stops.length+' stops. Guests can ride both ways.':l.open?'Connect a path from any stop to the main gate.':'Service is paused.';
    this.hintTime=5; this.instruct(); this.hints.classList.remove('error');
  }
  private cancel() {
    if(this.linking && this.current) this.overview(this.current.id);
    else if(this.car>=0) this.leaveRide();
    else if(this.draft && this.lines.length) this.overview(this.current?.id??this.lines[0].id);
    else this.leave();
  }
  private history() {
    const a=iconBtn('undo','Undo '+(this.app.tools.undoing()||'construction'),()=>this.undo(false));
    const b=iconBtn('redo','Redo '+(this.app.tools.redoing()||'construction'),()=>this.undo(true));
    a.disabled=!this.s.canUndo(); b.disabled=!this.app.tools.canRedo();
    return [a,b];
  }
  private connect(line:TransitLine) {
    this.setMap(false);this.linking='path';this.clearError();this.instruct();
    this.heading.textContent='Connect station';
    this.drawing.show();
    const fit=(tiles:number[])=>this.fitTiles(tiles.map(tile=>({tile})));
    this.live=[stationPath(this.app,line,this.body,this.foot,fit,()=>this.overview(line.id))];
  }
  private habitat(stop:Stop){
    this.setMap(false);
    this.app.habitat(undefined,{name:stop.name,preview:(draft,adopt)=>{
      const line=this.current;
      if(!this.active || !line)return;
      this.linking='habitat';this.clearError();this.instruct();
      this.heading.textContent='Habitat sites';
      this.drawing.show();
      this.live=[stationHabitat(this.app,stop,draft,adopt,this.body,this.foot,{
        fit:tiles=>this.fitTiles(tiles.map(tile=>({tile}))),
        edit:()=>this.habitat(stop),
        back:()=>this.overview(line.id),
        leave:()=>this.leave(true),
      })];
    }});
  }
  private planTrip(line:TransitLine){
    this.linking='trip';this.live=[];this.clearError();this.instruct();
    this.drawing.show();this.heading.textContent='Trip planner';
    this.trip=tripPlanner(this.app,line,this.drawing.pad,this.body,this.foot,{
      camera:()=>this.drawing.view,
      fit:tiles=>this.fitTiles(tiles.map(tile=>({tile})),true),
      back:()=>{this.overview(line.id);this.fit(line);},
      draw:()=>{this.clearPath();this.edit();},
      warn:text=>this.warn(text),
    });
  }
  private clearPath() {
    this.trip?.dispose();this.trip=undefined;
    if(this.linking){this.linking=false;this.view.setGhost(null);}
  }
  private empty() {
    this.clearPath();
    this.draft=undefined;this.live=[];this.id=undefined;this.lastLayout=this.s.state.transport;
    this.view.previewLine(null); this.drawing.show(); this.heading.textContent='Transport';
    this.clearError();this.hints.hidden=true;this.maps.hidden=false;this.layers();
    fill(this.body,h('p',{class:'tr-help'},'Connect paths across your zoo. Guests ride to exhibits and shops, then take the line home.'));
    fill(this.foot,h('div',{class:'tr-actions'},...this.history(),btn('New line',()=>this.edit(),{kind:'main',icon:'plus'})));
  }
  private overview(id:number) {
    this.clearPath();
    const s=this.s;
    this.draft=undefined; this.index=-1;this.id=id; this.live=[];this.lastLayout=s.state.transport;this.clearError();
    this.view.previewLine(null);
    const l=this.current;
    if(!l){this.empty();return;}
    this.side.style.setProperty('--line',PAINTS[l.color].hex);
    this.drawing.show(l); this.heading.textContent='Transport';
    const rows=this.lines.map(line=>{
      const on=line===l, use=h('small');
      const choose=h('button',{class:'tr-row',style:'--swatch:'+PAINTS[line.color].hex,'aria-pressed':String(on),onclick:()=>{
        this.overview(line.id); this.fit(line);
      }},icon(series(line)),h('span',null,h('b',null,line.name),use),icon('right'));
      this.live.push(()=>{ use.textContent=(line.open?'Open':'Closed')+' · '+line.stops.length+' stops · '+num(line.riders)+' rides'; });
      return choose;
    });
    const places=l.stops.map(({tile,name},i)=>{
      const wait=h('small');
      this.live.push(()=>{
        const time=nextDeparture(this.w,l,i,s.state.tick)/TICKS_PER_SEC;
        wait.textContent=l.open?'Next '+time.toFixed(1)+' s':'Closed';
      });
      const transfers=this.lines.flatMap(other=>{
        if(other===l)return [];
        const next=other.stops.find(q=>stepOpen(s,tile,q.tile));
        if(!next)return [];
        return [h('button',{class:'tr-change',style:'--swatch:'+PAINTS[other.color].hex,
          title:'See '+other.name+' at '+next.name,
          onclick:()=>{this.overview(other.id);this.locate(next.tile);}},
          icon(series(other)),h('span',null,'Change to '+other.name),!other.open && h('small',null,'Closed'),icon('right'))];
      });
      return h('div',{class:'tr-stop-site','data-stop':i,
        onpointerenter:()=>this.drawing.highlight(i),onpointerleave:()=>this.drawing.highlight(-1),
        onfocusin:()=>this.drawing.highlight(i),onfocusout:()=>this.drawing.highlight(-1)},
        h('button',{class:'tr-place',onclick:()=>this.locate(tile),title:'Go to '+name},
          h('span',{class:'tr-index'},i+1),h('b',null,name),wait,icon('crosshair')),
        iconBtn('paw','Build habitat near '+name,()=>this.habitat(l.stops[i]),'sm'),
        iconBtn('grid','Build plaza at '+name,()=>{this.setMap(false);this.locate(tile);this.leave();this.app.plaza(tile);},'sm'),transfers);
    });
    const walks=h('div',{class:'tr-walks'});
    const explore=h('details',{class:'tr-nearby'},h('summary',null,icon('paw'),'Exhibits near stops'),walks);
    const updateWalks=()=>{
      const walk=l.stops.map(q=>{
        const views=servedExhibits(s,[q.tile],WALK_TO_STOP);
        return h('div',null,h('b',null,q.name),
          views.length?views.map(({exhibit,steps,tile})=>{
            const first=s.d.animalsIn(exhibit.id)[0], species=SPECIES[first.species].name;
            return h('button',{onclick:()=>this.locate(tile),title:'Find the viewing path for '+exhibit.name},
              h('span',null,species),h('small',null,steps?plural(steps,'tile'):'At stop'),icon('crosshair'));
          }):h('small',null,'No occupied exhibits nearby'));
      });
      fill(walks,h('p',null,'Follow a path up to '+WALK_TO_STOP+' tiles from a stop to a viewpoint. Choose an animal to find its viewing path.'),walk);
    };
    explore.ontoggle=()=>{if(explore.open)updateWalks();};
    const rides=h('b'),waiting=h('b'),riders=h('b');
    this.live.push(()=>{
      let aboard=0, queue=0;
      for(const g of s.state.guests){
        if(g.journey?.line!==l.id) continue;
        const size=g.members.length*(g.visit?.parties??1);
        if(g.journey.car>=0) aboard+=size;else queue+=size;
      }
      rides.textContent=num(l.riders); waiting.textContent=num(queue); riders.textContent=num(aboard);
    });
    const service=btn(l.open?'Close line':'Open line',()=>{
      const o=this.app.run({type:'transport',id,plan:{...planOfLine(l),open:!l.open}},'click');
      if(o.ok)this.overview(id);else this.warn(o.reason??'Check the line.');
    },{icon:l.open?'pause':'play'});
    const remove=iconBtn('trash','Remove line',async()=>{
      const command={type:'removeLine' as const,id}, refund=-s.preview(command).cost;
      if(!await this.app.ask({title:'Remove '+l.name+'?',body:'All stations and track will be removed. Paths will stay. Riders return to their departure stops.'+
        (refund>0 && !s.state.freeBuild?' You get '+money(refund)+' back.':''),yes:'Remove line',no:'Keep line',danger:true}))return;
      const o=this.app.run(command,'demolish');
      if(!o.ok){this.warn(o.reason??'Check the line.');return;}
      if(this.lines.length)this.overview(this.lines[0].id);else this.empty();
    });
    const reachable=l.stops.some(q=>connected(s,q.tile));
    const ride=btn(s.state.planning?'Test ride':'Ride along',()=>this.ride(0),{icon:series(l)});
    ride.disabled=!l.open;
    if(s.state.planning)ride.title='Try the route without starting the clock.';
    const add=btn('New line',()=>this.edit(),{icon:'plus',kind:'main'});
    add.disabled=this.lines.length>=MAX_LINES;
    fill(this.body,h('div',{class:'tr-routes'},rows),
      h('div',{class:'tr-service'},h('img',{src:this.view.vehicle(l.kind,l.color),alt:''}),
        h('div',null,h('b',null,TRANSIT[l.kind].name+(l.loop?' loop':' shuttle')),h('small',null,serviceInfo(this.w,l)),
        h('small',null,Math.round(lengthOf(this.w,l))+' tiles · '+money(lineUpkeep(this.w,l))+' / month'))),
      h('div',{class:'tr-load'},h('span',null,rides,'Total rides'),h('span',null,riders,'Aboard'),h('span',null,waiting,'Waiting')),
      !reachable && h('div',{class:'tr-alert'},'Guests need a path from the entrance to one of these stops.',
        h('div',{class:'tr-actions'},btn('Connect station',()=>this.connect(l),{kind:'main',icon:'path'}),
          btn('Draw path',()=>{this.leave(); this.app.dock('paths');}))),
      h('div',{class:'tr-sub'},'Stations',btn('Plan trip',()=>this.planTrip(l),{icon:'map',cls:'tr-launch-trip'}),
        iconBtn('map','Show whole line',()=>this.fit(l,true))),
      h('div',{class:'tr-stations'},places),
      h('p',{class:'tr-help'},'Use the paw to fit a habitat near a stop, or the grid to build a plaza. Put stops side by side for transfers.'),
      h('div',{class:'tr-actions'},service,ride,remove),explore);
    fill(this.foot,h('div',{class:'tr-actions'},...this.history(),btn('Edit line',()=>this.edit(l),{icon:'pencil'}),add));
    this.body.scrollTop=0; this.instruct();this.update();
  }
  private ride(car:number) {
    const l=this.current;
    if(!l?.open) return;
    const n=timetable(this.w,l).cars;
    if(this.car<0){
      this.setMap(false);
      this.viewBack=this.view.center();
      this.savedSpeed=this.app.game.speed();
      this.previewTick=0;this.testPaused=false;
      if(!this.s.state.planning)this.app.game.setSpeed(1);
      this.view.zoomBy(this.viewBack.zoom/Math.min(10,Math.max(5.3,innerWidth/137)));
    }
    this.car=(car+n)%n;
    this.view.showGrid(false);
    this.view.rideLine(l.id,this.car,this.s.state.planning?this.previewTick:undefined); this.drawing.show();
    this.side.hidden=this.hints.hidden=true; this.riding.hidden=false;
    this.panel.classList.add('is-riding');
    const cabin=(l.kind==='gondola'?'Cabin ':'Train ')+(this.car+1)+' / '+n;
    fill(this.riding,n>1 && iconBtn('left','Previous vehicle',()=>this.ride(this.car-1)),
      h('div',null,h('b',null,l.name),h('small',null,cabin),this.station),
      n>1 && iconBtn('right','Next vehicle',()=>this.ride(this.car+1)),
      btn('End ride',()=>this.leaveRide(),{icon:'close'}));
    this.update();
  }
  private leaveRide(silent=false) {
    this.view.rideLine(null);
    if(this.savedSpeed>=0)this.app.game.setSpeed(this.savedSpeed as ReturnType<typeof this.app.game.speed>);
    const back=this.viewBack;
    if(!silent && back) this.view.focus(back.x,back.y,back.zoom);
    this.viewBack=undefined;this.car=-1;this.savedSpeed=-1;
    this.side.hidden=false; this.riding.hidden=true; this.panel.classList.remove('is-riding');
    this.view.showGrid(this.grid);
    if(!silent && this.id)this.overview(this.id);
  }
  private pause(){
    if(this.s.state.planning)this.testPaused=!this.testPaused;
    else this.app.game.togglePause();
    this.update();
  }
  update() {
    if(!this.active)return;
    const testing=!!this.s.state.planning;
    this.play.hidden=testing && this.car<0;
    if(this.current && this.car>=0){
      const now=testing?this.previewTick:this.s.state.tick;
      const car=carAt(this.w,this.current,this.car,now);
      this.station.textContent=car.waiting?'At '+this.current.stops[car.from].name:'Next · '+this.current.stops[car.to].name;
    }
    const play=(testing?!this.testPaused:this.app.game.speed())?'Pause':'Play';
    if(this.play.title!==play || !this.play.dataset.set) {
      this.play.dataset.set='1';this.play.title=play;this.play.setAttribute('aria-label',play);
      fill(this.play,icon(play==='Pause'?'pause':'play'));
    }
    if(this.lastLayout!==this.s.state.transport && !this.draft) {
      if(this.car>=0)this.leaveRide(true);
      if(this.lines.length)this.overview(this.current?.id??this.lines[0].id);else this.empty();
      return;
    }
    for(const fn of this.live)fn();
  }
  frame(dt:number) {
    if(this.car>=0 && this.s.state.planning && this.current && !this.testPaused){
      this.previewTick+=dt*TICKS_PER_SEC;
      this.view.rideLine(this.current.id,this.car,this.previewTick);
    }
    if(this.hintTime>0 && (this.hintTime-=dt)<=0){this.clearError();this.instruct();}
    this.drawing.frame();
    this.trip?.frame();
  }
  key(e:KeyboardEvent) {
    const {code}=e, target=e.target;
    if(target instanceof HTMLSelectElement){
      if(code==='Escape'){e.preventDefault();target.blur();this.drawing.pad.focus({preventScroll:true});}
      return;
    }
    if(target instanceof HTMLInputElement){
      if(code==='Escape'||code==='Enter'){e.preventDefault();target.blur();this.drawing.pad.focus({preventScroll:true});}
      return;
    }
    const letter=letterCode(e);
    if((e.ctrlKey||e.metaKey)&&(letter==='KeyZ'||letter==='KeyY')){
      e.preventDefault();if(this.car<0)this.undo(e.shiftKey||letter==='KeyY');return;
    }
    if(e.ctrlKey||e.metaKey||e.altKey)return;
    if(code==='Escape'){this.cancel();e.preventDefault();return;}
    if((code==='Space'||code==='Enter')&&target instanceof HTMLButtonElement)return;
    const dir=({ArrowLeft:[1,0],ArrowRight:[-1,0],ArrowUp:[0,1],ArrowDown:[0,-1],
      KeyA:[1,0],KeyD:[-1,0],KeyW:[0,1],KeyS:[0,-1]} as Record<string,number[]>)[code];
    if(dir){
      if(this.car>=0) { if(!e.repeat) this.ride(this.car-dir[0]-dir[1]); }
      else {this.drawing.view.pan(dir[0]*44,dir[1]*44);this.drawing.keyboard(false);}
    }
    else if(code==='Backspace')this.backPoint();
    else if(code==='Enter'&&this.car<0)this.drawing.keyboard(true);
    else if(code==='Space'&&!e.repeat)this.pause();
    else if(code==='KeyM'&&!e.repeat)this.toggleMap();
    else if(!this.flat.visible && (code==='KeyQ'||code==='KeyE'))this.view.rotate(code==='KeyQ'?-1:1);
    else if(code==='KeyR') { const route=this.draft??this.current; if(this.trip)this.trip.fit();else if(route)this.fit(route,true);else this.locateGate(); }
    else if(code==='Equal'||code==='Minus')this.drawing.view.zoomBy(code==='Equal'?1.25:.8);
    else return;
    e.preventDefault();
  }
}
