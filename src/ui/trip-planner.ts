import type { Pick, TransitLine } from '../core/types.ts';
import { TICKS_PER_SEC } from '../core/types.ts';
import { MAX_LINES } from '../core/transport.ts';
import { idx, tx, ty } from '../core/grid.ts';
import { PAINTS } from '../content/paints.ts';
import { entranceTile, viewSpotInfo, walkable, worth } from '../sim/paths.ts';
import { services } from '../sim/guest-services.ts';
import { guestTrip, type TripLeg } from '../sim/trip.ts';
import type { App } from './app.ts';
import { h, fill } from './dom.ts';
import { icon } from './icons.ts';
import { btn } from './parts.ts';
import { plural } from './text.ts';
import { TripMap } from './trip-map.ts';
import type { MapView } from './network-map.ts';

interface Place {
  key:string; label:string; group:string; position:number;
  paths():number[];
}
interface Controls {
  camera():MapView;
  fit(tiles:number[]):void;
  back():void;
  draw():void;
  warn(text:string):void;
}
const duration=(ticks:number)=>Math.max(1,Math.round(ticks/TICKS_PER_SEC))+' s';

/** Try a trip in either direction while the zoo is still on the drawing board. */
export function tripPlanner(app:App,line:TransitLine,pad:HTMLElement,body:HTMLElement,foot:HTMLElement,controls:Controls){
  const sim=app.sim(),s=sim.state,w=s.world;
  const overlay=new TripMap(controls.camera,w);
  pad.append(overlay.el);
  const places=new Map<string,Place>();
  const put=(p:Place)=>places.set(p.key,p);
  const spot=(tile:number,label:string,group:string)=>
    put({key:'tile'+tile,label,group,position:tile,paths:()=>[tile]});
  const gate=entranceTile(sim);
  spot(gate,'Entrance','Zoo');
  for(const service of s.transport??[])for(const stop of service.stops){
    spot(stop.tile,stop.name+' · '+service.name,'Stations');
  }
  for(const e of s.exhibits)put({key:'e'+e.id,label:e.name,group:'Habitats',position:e.tiles[0],
    paths:()=>viewSpotInfo(sim,e.id).filter(p=>worth(sim,p)>.04).map(p=>p.tile)});
  for(const {b,def,door} of services(sim).list){
    if(def.onPath || !b.open)continue;
    put({key:'b'+b.id,label:b.facade?.sign||def.name+' · '+(b.x+1)+', '+(b.y+1),group:'Guest facilities',
      position:idx(w,b.x,b.y),paths:()=>door>=0?[door]:[]});
  }
  const from=h('select',{'aria-label':'Trip from'}),to=h('select',{'aria-label':'Trip to'});
  const report=h('div',{class:'tr-report'}),legs=h('div',{class:'tr-legs'});
  const selected=h('p',{class:'tr-help',role:'status'});
  const reverse=btn('Reverse',()=>{const prior=from.value;from.value=to.value;to.value=prior;plan();},{icon:'flip'});
  let width=0,height=0,chosen=-1;
  function options(origin:string,destination:string){
    const groups=new Map<string,HTMLOptGroupElement>();
    for(const {key,group,label} of places.values()){
      if(!groups.has(group))groups.set(group,h('optgroup',{label:group}));
      groups.get(group)!.append(h('option',{value:key},label));
    }
    fill(from,...groups.values());
    fill(to,...Array.from(groups.values(),g=>g.cloneNode(true)));
    from.value=origin;to.value=destination;
  }
  function focus(i=-1){
    chosen=i;
    width=innerWidth;height=innerHeight;
    for(const [k,b] of Array.from(legs.children).entries())b.setAttribute('aria-pressed',String(i===k));
    controls.fit(overlay.focus(i));
  }
  function legRow(leg:TripLeg,i:number,list:TripLeg[]){
    const color=leg.kind==='ride'?PAINTS[leg.line.color].hex:'#75532c';
    const image=leg.kind==='walk'?'path':leg.line.kind==='monorail'?'train':'cable';
    const main=leg.kind==='ride'?leg.line.name:'Walk '+plural(leg.tiles.length-1,'tile');
    const next=list[i+1];
    const sub=leg.kind==='ride'?leg.line.stops[leg.stops[0]].name+' → '+leg.line.stops[leg.stops.at(-1)!].name:
      next?.kind==='ride'?(i?'Change to ':'Board ')+next.line.name:'To '+places.get(to.value)!.label;
    return h('button',{class:'tr-leg',style:'--tint:'+color,onclick:()=>focus(chosen===i?-1:i)},
      icon(image),h('span',null,h('b',null,main),h('small',null,sub)),h('small',null,duration(leg.ticks)));
  }
  function plan(){
    const a=places.get(from.value)!,b=places.get(to.value)!;
    const starts=a.paths(),ends=b.paths(),trip=guestTrip(sim,starts,ends);
    overlay.show(trip?.from??a.position,trip?.to??b.position,trip?.legs??[]);
    fill(legs,trip?.legs.map(legRow));
    if(!trip){
      const blocked=!starts.length?a:!ends.length?b:null;
      fill(report,h('b',null,'No guest route'));
      selected.textContent=blocked?blocked.label+(blocked.group==='Habitats'?' needs a path with a view.':' needs a path at the door.'):
        'Join the paths, open a closed line or add a transfer between neighboring stops.';
    }else if(!trip.legs.length){
      fill(report,h('b',null,'Same location'));
      selected.textContent='These places share a path tile. Choose another destination.';
    }else{
      fill(report,h('b',null,'About '+duration(trip.ticks)),h('small',null,
        plural(trip.walking,'tile')+' on foot · '+plural(trip.rides,'ride')));
      const longest=Math.max(0,...trip.legs.map(l=>l.kind==='walk'?l.tiles.length-1:0));
      selected.textContent=(longest>30?'Long walk. Try a stop closer to the destination or a shortcut. ':'')+
        'At normal speed, including typical waits. Select a step to see it on the map.';
    }
    focus();
    body.scrollTop=0;
  }
  function tap(hit:Pick){
    const ref=hit.ref;
    let t=hit.tile?idx(w,hit.tile.x,hit.tile.y):-1;
    if(hit.line && !places.has('tile'+t)){
      const route=s.transport?.find(l=>l.id===hit.line);
      const distance=(tile:number)=>Math.hypot(tx(w,tile)+.5-hit.fx,ty(w,tile)+.5-hit.fy);
      if(route)t=route.stops.reduce((a,b)=>distance(a.tile)<distance(b.tile)?a:b).tile;
    }
    const exhibit=ref?.type==='animal'?sim.d.byId.animal(ref.id)?.exhibit:ref?.type==='exhibit'?ref.id:sim.d.exhibitAt[t];
    const building=ref?.type==='building'?ref.id:sim.d.buildingAt[t];
    const destination=sim.d.byId.building(building)?.def==='entrance'?'tile'+gate:
      ['tile'+t,'e'+exhibit,'b'+building].find(key=>places.has(key));
    if(destination)to.value=destination;
    else if(walkable(sim,t)){
      for(const [key,p] of places)if(p.group==='Paths' && from.value!==key)places.delete(key);
      spot(t,'Path '+(tx(w,t)+1)+', '+(ty(w,t)+1),'Paths');
      options(from.value,'tile'+t);
    }else{controls.warn('Choose a path, station, habitat or guest facility.');return;}
    plan();
  }
  from.onchange=to.onchange=plan;
  const field=(label:string,select:HTMLSelectElement)=>h('label',{class:'tr-field'},label,select);
  fill(body,field('A · From',from),field('B · To',to),h('div',{class:'tr-sub'},report,reverse),legs,selected);
  fill(foot,h('div',{class:'tr-actions'},btn('Back to lines',controls.back),
    btn('Show trip',()=>focus(),{icon:'map',kind:'main'}),(s.transport?.length??0)<MAX_LINES&&btn('New line',controls.draw,{icon:'plus'})));
  options('tile'+gate,'tile'+line.stops.at(-1)!.tile);
  plan();
  return {tap,fit:()=>focus(),dispose:()=>overlay.el.remove(),frame:()=>{
    if(width!==innerWidth||height!==innerHeight)focus(chosen);
    overlay.frame();
  }};
}
