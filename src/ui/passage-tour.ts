import { SPECIES } from '../content/index.ts';
import { frameTicks } from '../core/game.ts';
import { angDiff, clamp, lerp } from '../core/grid.ts';
import type { LightId, View } from '../core/types.ts';
import type { PassageTour } from '../sim/gallery-tour.ts';
import type { App } from './app.ts';
import { h, reducedMotion } from './dom.ts';
import { btn, iconBtn } from './parts.ts';
import { icon } from './icons.ts';

const lights:LightId[]=['day','golden','evening','misty'];
export function walkPassage(app:App,{sim,route,step}:PassageTour,close:()=>void){
  const {stops,length,first,across}=route,still=reducedMotion(),{animals}=sim.state;
  let at=first,light=0,direction=route.reverse?-1:1,walking=!still,child=false,paused=false;
  const axis=across?0:Math.PI/2;
  const forward=()=>axis+(direction<0?Math.PI:0);
  let remainder=0,yaw=forward(),pitch=.136,fov=72,height=.604;
  let goalYaw=yaw,goalPitch=pitch,goalFov=fov;
  const keys=new Set<string>();
  const name=h('b'),caption=h('span');
  const follow=h('select',{'aria-label':'Follow a swimming animal'},h('option',{value:0},'Free look'),
    stops.flatMap(({e})=>sim.d.animalsIn(e.id).map(a=>h('option',{value:a.id},
      a.name+' · '+SPECIES[a.species].name))));
  follow.hidden=!animals.length;
  const walk=btn('Walk',()=>setWalk(!walking),{icon:'path'});
  const turn=iconBtn('turnRight','Turn around',()=>{direction*=-1;lookAhead();});
  const look=iconBtn('eye','Look ahead',()=>lookAhead());
  const lower=btn('Child height',()=>{
    child=!child;
    lower.setAttribute('aria-pressed',String(child));
  });
  const pause=iconBtn('pause','Pause animals',()=>{
    paused=!paused;
    pause.title=paused?'Resume animals':'Pause animals';pause.setAttribute('aria-label',pause.title);
    pause.replaceChildren(icon(paused?'play':'pause'));
  });
  const slide=h('input',{type:'range',min:0,max:length,value:at,step:.01,'aria-label':'Position in passage'});
  function setWalk(on:boolean){
    if(on&&(direction===1&&at>=length-.18||direction===-1&&at<=.18)){
      direction*=-1;
      lookAhead();
    }
    walking=on;
    walk.setAttribute('aria-pressed',String(walking));
    walk.querySelector('span')!.textContent=on?'Stop walking':'Walk';
  }
  setWalk(walking);
  function free(){follow.value='0';}
  function lookAhead(){
    free();goalYaw=forward();goalPitch=.136;goalFov=72;
  }
  function go(d:number){
    setWalk(false);
    at=clamp(d,.174,length-.174);
  }
  slide.oninput=()=>go(+slide.value);
  function watch(id:number){
    const a=sim.d.byId.animal(id);
    if(!a){free();return;}
    const stop=stops.find(q=>q.e.id===a.exhibit);
    if(!stop)return;
    const p=route.point(at);
    const along=across?a.x-p.x:a.y-p.y;
    const side=across?a.y-p.y:a.x-p.x;
    const distance=Math.hypot(along,side);
    if(distance>4||p.room!==stop){
      const center=at+along;
      const u=center<stop.start+1?center+1.12:center-1.12;
      go(clamp(u,stop.start+.22,stop.end-.22));
    }else setWalk(false);
    follow.value=String(a.id);
  }
  follow.onchange=()=>watch(+follow.value);
  const stopsBar=h('div',{class:'pg-stops'},stops.map(q=>{
    const b=h('button',{title:'Go to '+q.e.name,onclick:()=>{go(direction>0?q.start+.38:q.end-.38);lookAhead();}},q.e.name);
    b.style.flex=String(q.end-q.start);
    return b;
  }));
  const interval=h('div',{class:'pg-progress'},slide,stops.length>1&&stopsBar);
  const controls=h('div',{class:'et-card pg-navigation'},walk,
    iconBtn('left','Step back',()=>go(at-direction*.62)),interval,
    iconBtn('right','Step forward',()=>go(at+direction*.62)),turn,look);
  const zoom=(up:number)=>goalFov=clamp(goalFov+up,32,91);
  const camera=h('div',{class:'et-card et-camera'},pause,
    iconBtn('light','Change light',()=>view.light(lights[light=(light+1)%lights.length])),
    iconBtn('minus','Zoom out',()=>zoom(8)),iconBtn('plus','Zoom in',()=>zoom(-8)),lower);
  const tip=h('div',{class:'et-tip'},'Drag to look around · W / S to walk · Click an animal to follow');
  const viewport=h('section',{class:'et-viewport pg-tour',tabindex:-1,'data-first':true,'aria-label':'Aquarium walkthrough'},
    h('div',{class:'et-top'},h('div',{class:'et-card et-name'},icon('wave'),h('div',null,name,caption)),
      animals.length>0&&h('div',{class:'et-card pg-tracker'},follow),camera,btn('Back to passage',close,{icon:'left',cls:'et-exit'})),
    h('div',{class:'et-bottom'},tip,controls));

  let pointer:{id:number;x:number;y:number;yaw:number;pitch:number;drag:boolean}|undefined;
  viewport.onpointerdown=ev=>{
    if(ev.target!==viewport||ev.button!==0||pointer)return;
    viewport.setPointerCapture(ev.pointerId);viewport.focus({preventScroll:true});
    pointer={id:ev.pointerId,x:ev.clientX,y:ev.clientY,yaw,pitch,drag:false};
  };
  viewport.onpointermove=ev=>{
    if(!pointer||pointer.id!==ev.pointerId)return;
    const dx=ev.clientX-pointer.x,dy=ev.clientY-pointer.y;
    if(!pointer.drag&&Math.hypot(dx,dy)<4)return;
    pointer.drag=true;free();
    const rad=goalFov*.025/viewport.clientHeight;
    goalYaw=pointer.yaw-dx*rad;goalPitch=pointer.pitch+dy*rad;
  };
  viewport.onpointerup=ev=>{
    if(pointer?.id!==ev.pointerId)return;
    if(!pointer.drag)watch(view.passageAnimal?.(ev.clientX,ev.clientY)??0);
    pointer=undefined;
  };
  viewport.onlostpointercapture=()=>{pointer=undefined;};
  viewport.onwheel=ev=>{
    if(ev.target!==viewport)return;
    ev.preventDefault();zoom(Math.sign(ev.deltaY)*4);
  };
  viewport.onkeydown=ev=>{
    if(ev.target!==viewport)return;
    if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','KeyW','KeyA','KeyS','KeyD'].includes(ev.code)){
      if(ev.code==='KeyW'||ev.code==='KeyS')setWalk(false);
      else free();
      keys.add(ev.code);
    }else if(ev.code==='Space'){if(!ev.repeat)setWalk(!walking);}
    else if(ev.code==='Home')lookAhead();
    else return;
    ev.preventDefault();ev.stopPropagation();
  };
  viewport.onkeyup=ev=>keys.delete(ev.code);
  viewport.onblur=()=>keys.clear();
  let view:View,where=-1;
  const signed=(a:string,b:string)=>+keys.has(a)-+keys.has(b);
  function frame(seconds:number){
    const dt=Math.min(.125,Math.max(seconds,0));
    if(!paused){
      remainder+=frameTicks(seconds,1);
      while(remainder>=1){step();remainder--;}
    }
    const move=walking?.57:1.47*signed('KeyW','KeyS');
    if(move){
      at=clamp(at+dt*move*direction,.174,length-.174);
      if(walking&&(at===.174||at===length-.174))setWalk(false);
    }
    const p=route.point(at);
    if(move||!slide.matches(':active'))slide.value=String(at);
    if(p.room.start!==where){
      where=p.room.start;name.textContent=p.room.e.name;
      const index=stops.indexOf(p.room);
      caption.textContent='Private tour'+(stops.length>1?' · Tank '+(index+1)+' of '+stops.length:'');
      for(const [i,b] of Array.from(stopsBar.children).entries())b.setAttribute('aria-current',String(i===index));
    }
    const target=+follow.value?sim.d.byId.animal(+follow.value):undefined;
    const blend=still?1:1-Math.exp(-dt*9);
    height=lerp(height,child?.397:.604,blend);
    if(target){
      const dx=lerp(target.px,target.x,remainder)-p.x,dy=lerp(target.py,target.y,remainder)-p.y;
      if(Math.hypot(dx,dy)>.125)goalYaw=Math.atan2(dy,dx);
      goalPitch=Math.atan2(lerp(target.pz,target.z,remainder)-height,Math.max(.064,Math.hypot(dx,dy)));
    }else{
      goalYaw+=dt*(signed('ArrowRight','ArrowLeft')+signed('KeyD','KeyA'))*1.61;
      goalPitch+=dt*signed('ArrowUp','ArrowDown')*1.29;
    }
    goalPitch=clamp(goalPitch,-.99,1.538);
    const turn=pointer?.drag?1:blend;
    yaw+=angDiff(yaw,goalYaw)*turn;
    pitch=lerp(pitch,goalPitch,turn);fov=lerp(fov,goalFov,blend);
    view.passageEye?.({x:p.x,y:p.y,across,height,yaw,pitch,fov});
    return {alpha:remainder,paused:paused&&!move};
  }
  const start=route.point(at);
  const guest=app.game.visit(sim,{x:start.x,y:start.y,span:20},frame);
  view=guest.view;
  view.light('day',true);
  frame(0);
  return {el:viewport,leave:guest.close};
}
