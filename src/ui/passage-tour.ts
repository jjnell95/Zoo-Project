import { canopySubject, railView } from '../sim/canopy-view.ts';
import { canopyHeight } from '../core/aviary.ts';
import { DEPTH_NAME, tankDepth } from '../core/tank-depth.ts';
import { SPECIES } from '../content/index.ts';
import { frameTicks } from '../core/game.ts';
import { angDiff, clamp, groundY, lerp } from '../core/grid.ts';
import type { LightId, View } from '../core/types.ts';
import type { PassageTour } from '../sim/gallery-tour.ts';
import type { App } from './app.ts';
import { h, reducedMotion } from './dom.ts';
import { btn, iconBtn } from './parts.ts';
import { icon } from './icons.ts';

const lights:LightId[]=['day','golden','evening','misty'];
export function walkPassage(app:App,{sim,route,step}:PassageTour,close:()=>void,direct=false){
  const {stops,length,first,across}=route,still=reducedMotion(),{animals}=sim.state;
  const deck=stops[0].e.aviary,world=sim.state.world;
  const raise=(p:{x:number;y:number})=>deck?canopyHeight(world.w,deck,p.x,p.y):0;
  const gaze=deck?-.14:.136;
  function aim(p:ReturnType<typeof route.point>,x:number,y:number,z:number,size:number){
    const dy=deck?groundY(world,x,y)-p.base+size*.36-raise(p):0;
    return Math.atan2(z+dy-height,Math.max(.064,Math.hypot(x-p.x,y-p.y)));
  }
  let at=first,light=0,direction=route.reverse?-1:1,walking=!still,child=false,paused=false;
  const axis=across?0:Math.PI/2;
  const forward=()=>axis+(direction<0?Math.PI:0);
  let remainder=0,yaw=forward(),pitch=gaze,fov=72,height=.604;
  let goalYaw=yaw,goalPitch=pitch,goalFov=fov;
  const keys=new Set<string>();
  const name=h('b'),caption=h('span');
  // Match a swimmer from below, travelling along the glass at walking pace.
  // This moves only the spectator. The animal is still on its normal course.
  let alongside=false,offset=0;
  // Keep some of the animal in front of the viewer. A fixed side for
  // each follow avoids a jump whenever the swimmer changes its heading.
  function glideStart(){
    const p=route.point(at);
    const mid=route.point(length*.5);
    const a=sim.d.byId.animal(+follow.value)??canopySubject(sim,p.room.e,mid.x,mid.y)?.animal??sim.d.animalsIn(p.room.e.id).slice()
      .sort((a,b)=>SPECIES[b.species].size-SPECIES[a.species].size||a.id-b.id)[0];
    if(!a)return;
    watch(a.id);
    const pos=route.point(at),room=stops.find(q=>q.e.id===a.exhibit)!;
    const delta=across?a.x-pos.x:a.y-pos.y;
    offset=(deck?2.45:clamp(SPECIES[a.species].size*.46,.43,1.65))*((across?Math.cos(a.heading):Math.sin(a.heading))<0?-1:1);
    at=clamp(at+delta+offset,room.start+(deck?1.1:.22),room.end-(deck?1.1:.22));
    const eye=route.point(at),dx=a.x-eye.x,dy=a.y-eye.y;
    yaw=goalYaw=Math.atan2(dy,dx);
    pitch=goalPitch=aim(eye,a.x,a.y,a.z,SPECIES[a.species].size);
    fov=goalFov=deck?61:82;
    alongside=true;
    glide.setAttribute('aria-pressed','true');
  }
  const glide=btn(deck?'Track animal':'Swim along',()=>{
    if(alongside){free();return;}
    glideStart();
  },{title:deck?'Follow a resident from the boardwalk':'Walk beneath the selected swimmer, or follow the largest animal in this tank'});
  const follow=h('select',{'aria-label':deck?'Follow an animal':'Follow a swimming animal'},h('option',{value:0},'Free look'),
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
    if(on&&alongside)free();
    if(on&&(direction===1&&at>=length-.18||direction===-1&&at<=.18)){
      direction*=-1;
      lookAhead();
    }
    walking=on;
    walk.setAttribute('aria-pressed',String(walking));
    walk.querySelector('span')!.textContent=on?'Stop walking':'Walk';
  }
  setWalk(walking);
  function stopGlide(){
    if(alongside){alongside=false;goalFov=72;glide.setAttribute('aria-pressed','false');}
  }
  function free(){stopGlide();follow.value='0';}
  function lookAhead(){
    free();goalYaw=forward();goalPitch=gaze;goalFov=72;
  }
  function go(d:number){
    stopGlide();
    setWalk(false);
    at=clamp(d,.174,length-.174);
  }
  slide.oninput=()=>go(+slide.value);
  function watch(id:number){
    stopGlide();
    const a=sim.d.byId.animal(id);
    if(!a){free();return;}
    const stop=stops.find(q=>q.e.id===a.exhibit);
    if(!stop)return;
    const p=route.point(at);
    const along=across?a.x-p.x:a.y-p.y;
    const side=across?a.y-p.y:a.x-p.x;
    const distance=Math.hypot(along,side);
    if(deck||distance>4||p.room!==stop){
      const center=at+along;
      const gap=deck?2.6:1.12;
      const u=center<stop.start+gap?center+gap:center-gap;
      go(clamp(u,stop.start+(deck?1.1:.22),stop.end-(deck?1.1:.22)));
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
  const viewport=h('section',{class:'et-viewport pg-tour',tabindex:-1,'data-first':true,'aria-label':deck?'Boardwalk tour':'Aquarium walkthrough'},
    h('div',{class:'et-top'},h('div',{class:'et-card et-name'},icon(deck?'tree':'wave'),h('div',null,name,caption)),
      animals.length>0&&h('div',{class:'et-card pg-tracker'},follow,glide),camera,btn(direct?'Back to zoo':deck?'Back to walk':'Back to passage',close,{icon:'left',cls:'et-exit'})),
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
    const swimmer=alongside&&sim.d.byId.animal(+follow.value);
    if(swimmer&&!move){
      const p=route.point(at);
      const delta=across?swimmer.x-p.x:swimmer.y-p.y;
      const room=stops.find(q=>q.e.id===swimmer.exhibit);
      if(room){
        const aim=clamp(at+delta+offset,room.start+(deck?1.1:.22),room.end-(deck?1.1:.22));
        at+=clamp((aim-at)*(1-Math.exp(-dt*2.7)),-dt*1.6,dt*1.6);
      }
    }
    if(move){
      stopGlide();
      at=clamp(at+dt*move*direction,.174,length-.174);
      if(walking&&(at===.174||at===length-.174))setWalk(false);
    }
    const p=route.point(at);
    if(move||!slide.matches(':active'))slide.value=String(at);
    if(p.room.start!==where){
      where=p.room.start;name.textContent=p.room.e.name;
      const index=stops.indexOf(p.room);
      caption.textContent=deck?(deck.raised?'Canopy walk':'Bird walk')+' · '+length+' tiles':DEPTH_NAME[tankDepth(p.room.e)]+' · '+tankDepth(p.room.e)+' tiles deep'+(stops.length>1?' · Tank '+(index+1)+' of '+stops.length:'');
      for(const [i,b] of Array.from(stopsBar.children).entries())b.setAttribute('aria-current',String(i===index));
    }
    const target=+follow.value?sim.d.byId.animal(+follow.value):undefined;
    if(target&&deck?.raised&&at>1&&at<length-1){
      Object.assign(p,railView(p.x,p.y,across,across?target.y-p.y:target.x-p.x,child));
    }
    const blend=still?1:1-Math.exp(-dt*9);
    height=lerp(height,child?.397:.604,blend);
    if(target){
      const dx=lerp(target.px,target.x,remainder)-p.x,dy=lerp(target.py,target.y,remainder)-p.y;
      if(Math.hypot(dx,dy)>.125)goalYaw=Math.atan2(dy,dx);
      goalPitch=aim(p,p.x+dx,p.y+dy,lerp(target.pz,target.z,remainder),SPECIES[target.species].size);
    }else{
      goalYaw+=dt*(signed('ArrowRight','ArrowLeft')+signed('KeyD','KeyA'))*1.61;
      goalPitch+=dt*signed('ArrowUp','ArrowDown')*1.29;
    }
    goalPitch=clamp(goalPitch,-.99,1.538);
    const turn=pointer?.drag?1:blend;
    yaw+=angDiff(yaw,goalYaw)*turn;
    pitch=lerp(pitch,goalPitch,turn);fov=lerp(fov,goalFov,blend);
    view.passageEye?.({x:p.x,y:p.y,across,outdoors:!!deck,height:height+raise(p),yaw,pitch,fov});
    return {alpha:remainder,paused:paused&&!move};
  }
  if(direct&&animals.length)glideStart();
  const start=route.point(at);
  const guest=app.game.visit(sim,{x:start.x,y:start.y,span:20},frame);
  view=guest.view;
  view.light('day',true);
  frame(0);
  return {el:viewport,leave:guest.close};
}
