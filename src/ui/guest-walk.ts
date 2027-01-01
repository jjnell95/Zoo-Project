import { SPECIES } from '../content/index.ts';
import { frameTicks } from '../core/game.ts';
import { angDiff, clamp, groundY, lerp } from '../core/grid.ts';
import type { LightId, View } from '../core/types.ts';
import type { GuestWalk } from '../sim/guest-walk.ts';
import { sightings } from '../sim/exposure.ts';
import { NOTICE } from '../sim/paths.ts';
import type { App } from './app.ts';
import { h, reducedMotion } from './dom.ts';
import { btn, iconBtn } from './parts.ts';
import { icon } from './icons.ts';

const lights:LightId[]=['day','golden','evening','misty'];

export function walkTrail(app:App,{sim,stops,length,point,step}:GuestWalk,close:()=>void){
  const still=reducedMotion(),w=sim.state.world;
  let current=0,at=stops[0].at,walking=false,child=false,light=0,free=false;
  let yaw=stops[0].yaw,pitch=-.1,height=.51,fov=72,remainder=0,goalYaw=yaw,goalPitch=pitch;
  let animal:number|undefined,view:View,paused=still;
  const name=h('b'),caption=h('span'),story=h('div',{class:'et-card gw-fact'});
  const pick=h('select',{'aria-label':'Go to a viewing stop'},
    stops[0].at>0&&h('option',{value:-1},'Entrance'),
    stops.map(({e},i)=>h('option',{value:i},(i+1)+' · '+e.name)));
  pick.onchange=()=>visit(+pick.value);
  const walk=btn('Walk',()=>play(!walking),{icon:'path'});
  const prev=iconBtn('left','Previous stop',()=>visit(pick.value===''?current:current-1));
  const next=iconBtn('right','Next stop',()=>visit(current+1));
  const reset=iconBtn('eye','Look ahead or at the animals',()=>{free=false;});
  const lower=btn('Child height',()=>{
    child=!child;lower.setAttribute('aria-pressed',String(child));
  });
  const pause=iconBtn(paused?'play':'pause',paused?'Resume animals':'Pause animals',()=>{
    paused=!paused;
    pause.title=paused?'Resume animals':'Pause animals';
    pause.setAttribute('aria-label',pause.title);
    pause.replaceChildren(icon(paused?'play':'pause'));
  });
  const camera=h('div',{class:'et-card et-camera'},pause,
    iconBtn('light','Change light',()=>view.light(lights[light=(light+1)%lights.length])),
    iconBtn('minus','Zoom out',()=>fov=Math.min(94,fov+8)),iconBtn('plus','Zoom in',()=>fov=Math.max(32,fov-8)),lower);
  const slide=h('input',{type:'range',min:0,max:length,value:at,step:.01,'aria-label':'Position along walk'});
  slide.oninput=()=>seek(+slide.value);
  const controls=h('div',{class:'et-card pg-navigation'},walk,prev,pick,next,reset);
  const viewport=h('section',{class:'et-viewport pg-tour gw-tour',tabindex:-1,'data-first':true,'aria-label':'Guest walkthrough'},
    h('div',{class:'et-top'},h('div',{class:'et-card et-name'},icon('signpost'),h('div',null,name,caption)),
      camera,btn('Back',close,{icon:'left',cls:'et-exit'})),
    h('div',{class:'et-bottom'},story,length>0&&slide,controls));

  function play(on:boolean){
    if(on&&current===stops.length-1)visit(stops[0].at? -1:0);
    walking=on;free=false;
    walk.setAttribute('aria-pressed',String(on));
    walk.querySelector('span')!.textContent=on?'Pause':current===stops.length-1?'Replay':'Walk';
    walk.disabled=!length;
  }
  function visit(i:number){
    current=clamp(i,stops[0].at? -1:0,stops.length-1);
    const stop=stops[current];
    at=stop?.at??0;
    pick.value=String(current);slide.value=String(at);
    prev.disabled=current===(stops[0].at? -1:0);next.disabled=current===stops.length-1;
    play(false);
    animal=undefined;
    name.textContent=stop?.e.name??'Zoo entrance';
    caption.textContent=stop?'Stop '+(current+1)+' of '+stops.length:'Walk to '+stops[0].e.name;
    if(stop){
      const {x,y,e}=stop;
      const seen=sightings(sim,x,y).find(q=>q.animal.exhibit===e.id&&q.clarity>=NOTICE);
      const a=seen?.animal??sim.d.animalsIn(e.id)[0];
      if(a){
        const kind=SPECIES[a.species];
        if(seen)animal=a.id;
        caption.textContent+=' · '+(seen?a.name+' · ':'Look for ')+kind.name;
        story.textContent=kind.fact;
      }else story.textContent='No residents yet. Drag to look around the exhibit.';
    }else story.textContent='Drag to look around. The walk pauses at each exhibit.';
    story.hidden=false;
  }
  function travel(d:number){
    at=clamp(d,0,length);
    if(at>=stops[current+1].at){visit(current+1);return;}
    const target=stops[current+1];
    name.textContent='To '+target.e.name;
    caption.textContent=Math.ceil(target.at-at)+' steps away';
    pick.value='';prev.disabled=current<0;next.disabled=false;story.hidden=true;
    slide.value=String(at);
  }
  function seek(d:number){
    const i=stops.findIndex(q=>q.at>=d);
    if(i<0||d===stops[i].at||d===0){visit(i<0?stops.length-1:d===0&&stops[0].at? -1:i);return;}
    current=i-1;play(false);travel(d);
  }
  const keys=new Set<string>();
  let drag:{id:number;x:number;y:number;yaw:number;pitch:number}|undefined;
  viewport.onpointerdown=ev=>{
    if(ev.target!==viewport||ev.button!==0||drag)return;
    viewport.setPointerCapture(ev.pointerId);viewport.focus({preventScroll:true});
    drag={id:ev.pointerId,x:ev.clientX,y:ev.clientY,yaw,pitch};
  };
  viewport.onpointermove=ev=>{
    if(!drag||drag.id!==ev.pointerId)return;
    free=true;
    const factor=fov*.025/viewport.clientHeight;
    goalYaw=drag.yaw-(ev.clientX-drag.x)*factor;goalPitch=drag.pitch+(ev.clientY-drag.y)*factor;
  };
  viewport.onlostpointercapture=()=>{drag=undefined;};
  viewport.onkeydown=ev=>{
    if(ev.target!==viewport)return;
    if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','KeyW','KeyS'].includes(ev.code))keys.add(ev.code);
    else if(ev.code==='Space'){if(!ev.repeat&&!walk.disabled)play(!walking);}
    else if(ev.code==='Home')free=false;
    else return;
    ev.preventDefault();ev.stopPropagation();
  };
  viewport.onkeyup=ev=>keys.delete(ev.code);
  viewport.onblur=()=>keys.clear();
  const signed=(a:string,b:string)=>+keys.has(a)-+keys.has(b);
  function frame(seconds:number){
    const dt=clamp(seconds,0,.15);
    if(!paused){
      remainder+=frameTicks(seconds,1);
      while(remainder>=1){step();remainder--;}
    }
    const move=signed('KeyW','KeyS');
    if(move)seek(at+move*dt*2);
    else if(walking)travel(at+dt*1.3);
    const p=point(at),stop=stops[current],standing=stop&&stop.at===at;
    const turn=signed('ArrowRight','ArrowLeft'),tilt=signed('ArrowUp','ArrowDown');
    const blend=still||drag?1:1-Math.exp(-dt*7);
    height=lerp(height,child?.34:.51,blend);
    if(turn||tilt)free=true;
    if(free){
      goalYaw+=turn*dt*1.65;goalPitch+=tilt*dt*1.22;
    }else if(standing&&!walking){
      const a=animal&&sim.d.byId.animal(animal);
      if(a){
        const x=lerp(a.px,a.x,remainder),y=lerp(a.py,a.y,remainder);
        goalYaw=Math.atan2(y-p.y,x-p.x);
        const elevation=groundY(w,x,y)-groundY(w,p.x,p.y)+a.z+SPECIES[a.species].size*.35;
        goalPitch=Math.atan2(elevation-height,Math.max(.2,Math.hypot(x-p.x,y-p.y)));
      }else{goalYaw=stop.yaw;goalPitch=-.1;}
    }else{
      const q=point(at+.83);
      goalYaw=Math.atan2(q.y-p.y,q.x-p.x);goalPitch=-.09;
    }
    goalPitch=clamp(goalPitch,-1.15,1.2);
    yaw+=angDiff(yaw,goalYaw)*blend;pitch=lerp(pitch,goalPitch,blend);
    view.passageEye?.({x:p.x,y:p.y,across:true,outdoors:true,height,yaw,pitch,fov});
    return {alpha:remainder,paused:paused&&!move&&!walking};
  }
  visit(0);
  const guest=app.game.visit(sim,{...point(at),span:20},frame);
  view=guest.view;view.light('day',true);frame(0);
  return {el:viewport,leave:guest.close};
}
