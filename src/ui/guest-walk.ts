import { canopySubject, railView } from '../sim/canopy-view.ts';
import { birdWalkAt, canopyHeight } from '../core/aviary.ts';
import { galleryAt, galleryStride } from '../core/gallery.ts';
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
import { tourProgress } from './tour-progress.ts';
import './guest-highlights.css';

const lights:LightId[]=['day','golden','evening','misty'];

export function walkTrail(app:App,{sim,stops,length,point,step}:GuestWalk,close:()=>void,
  onStop?:(id:number)=>boolean|void,startIndex=0){
  const still=reducedMotion(),w=sim.state.world;
  let current=0,at=stops[0].at,walking=false,child=false,light=0,free=false;
  let yaw=stops[0].yaw,pitch=-.1,height=.51,fov=72,remainder=0,goalYaw=yaw,goalPitch=pitch;
  let animal:number|undefined,view:View,paused=still,snap=true;
  const tour=tourProgress(stops.map(q=>q.e.id),onStop);
  const name=h('b'),caption=h('span'),fact=h('div'),upNext=h('span'),time=h('b');
  const ahead=h('div',{class:'gw-ahead',hidden:true},upNext,time);
  const story=h('div',{class:'et-card gw-fact'},fact,ahead);
  const stamp=h('small',{class:'gw-stamp',hidden:true,role:'status'},icon('paw'),'Stamped');
  const marks=stops.map(q=>h('i',{title:q.e.name}));
  const progress=h('div',{class:'gw-stops',role:'img'},marks);
  const heading=h('div',null,h('div',{class:'gw-heading'},name,stamp),caption,stops.length>1&&progress);
  const pick=h('select',{'aria-label':'Go to a viewing stop'},
    stops[0].at>0&&h('option',{value:-1},'Entrance'),
    stops.map(({e},i)=>h('option',{value:i},(i+1)+' · '+e.name)));
  pick.onchange=()=>visit(+pick.value);
  const walk=btn('Walk',()=>play(!walking),{icon:'path'});
  const guide=btn('Highlights',()=>{
    if(tour.playing){stopGuide();return;}
    const i=tour.startAt(current,current>=0&&at===stops[current].at);
    visit(i,'guide');
  },{cls:'gw-guide'});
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
  const controls=h('div',{class:'et-card pg-navigation'},walk,stops.length>1&&guide,prev,pick,next,reset);
  const viewport=h('section',{class:'et-viewport pg-tour gw-tour',tabindex:-1,'data-first':true,'aria-label':'Guest walkthrough'},
    h('div',{class:'et-top'},h('div',{class:'et-card et-name'},icon('signpost'),heading),
      camera,btn('Back',close,{icon:'left',cls:'et-exit'})),
    h('div',{class:'et-bottom'},story,length>0&&slide,controls));

  function showGuide(){
    const active=tour.playing;
    guide.setAttribute('aria-pressed',String(active));
    guide.replaceChildren(icon(active?'pause':'play'),h('span',null,active?'Pause tour':'Highlights'));
    guide.title=active?'Pause highlights':'Watch each stop in turn. Tap the view to pause.';
    ahead.hidden=!active;
    if(active){
      upNext.textContent='Next · '+stops[current+1].e.name;
      time.textContent=tour.seconds+' s';
    }
  }
  function stopGuide(){
    if(tour.playing){tour.stop();showGuide();}
  }
  function observe(i:number){
    const stamped=tour.observe(i);
    if(stamped===undefined)return;
    stamp.hidden=!stamped;
    marks.forEach((m,j)=>{
      m.classList.toggle('seen',tour.seen.has(j));
      if(i===j)m.setAttribute('aria-current','step');
      else m.removeAttribute('aria-current');
    });
    progress.setAttribute('aria-label',tour.seen.size+' of '+stops.length+' stops visited');
  }
  function play(on:boolean){
    stopGuide();
    if(on&&current===stops.length-1)visit(stops[0].at? -1:0);
    walking=on;free=false;
    walk.setAttribute('aria-pressed',String(on));
    walk.querySelector('span')!.textContent=on?'Pause':current===stops.length-1?'Replay':'Walk';
    walk.disabled=!length;
  }
  function visit(i:number,mode:'jump'|'guide'|'walk'='jump'){
    current=clamp(i,stops[0].at? -1:0,stops.length-1);
    const stop=stops[current];
    at=stop?.at??0;
    pick.value=String(current);slide.value=String(at);
    prev.disabled=current===(stops[0].at? -1:0);next.disabled=current===stops.length-1;
    play(false);
    animal=undefined;snap=mode!=='walk';
    name.textContent=stop?.e.name??'Zoo entrance';
    caption.textContent=stop?'Stop '+(current+1)+' of '+stops.length:'Walk to '+stops[0].e.name;
    if(stop){
      const {x,y,e}=stop;
      const seen=canopySubject(sim,e,x,y)??sightings(sim,x,y).find(q=>q.animal.exhibit===e.id&&q.clarity>=NOTICE);
      const a=seen?.animal??sim.d.animalsIn(e.id)[0];
      if(a){
        const kind=SPECIES[a.species];
        if(seen||e.aviary?.raised)animal=a.id;
        caption.textContent+=' · '+(seen?a.name+' · ':'Look for ')+kind.name;
        fact.textContent=kind.fact;
      }else fact.textContent='No residents yet. Drag to look around the exhibit.';
    }else fact.textContent='Drag to look around. The walk pauses at each exhibit.';
    story.hidden=false;
    if(mode==='guide')tour.hold(current,fact.textContent??'');
    showGuide();
  }
  function travel(d:number){
    at=clamp(d,0,length);
    if(at>=stops[current+1].at){visit(current+1,'walk');return;}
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
  // Also stop when opening the native picker, before any choice is made.
  viewport.addEventListener('pointerdown',ev=>{
    if(!guide.contains(ev.target as Node))stopGuide();
  },true);
  viewport.addEventListener('keydown',ev=>{
    if(ev.target!==viewport&&!guide.contains(ev.target as Node))stopGuide();
  },true);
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
    if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','KeyW','KeyS'].includes(ev.code)){stopGuide();keys.add(ev.code);}
    else if(ev.code==='Space'){
      if(!ev.repeat){
        if(tour.playing)stopGuide();
        else if(!walk.disabled)play(!walking);
      }
    }
    else if(ev.code==='Home'){stopGuide();free=false;}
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
    else if(tour.playing&&!document.hidden){
      const last=tour.seconds;
      if(tour.advance(seconds))visit(current+1,'guide');
      else if(last!==tour.seconds)time.textContent=tour.seconds+' s';
    }
    const p=point(at),stop=stops[current],standing=stop&&stop.at===at;
    observe(standing&&!walking&&!move?current:-1);
    const tile=Math.floor(p.y)*w.w+Math.floor(p.x);
    const gallery=galleryAt(sim,tile),r=birdWalkAt(sim,tile),rise=r?canopyHeight(w.w,r,p.x,p.y):0;
    const subject=standing&&!walking&&animal?sim.d.byId.animal(animal):undefined;
    if(standing&&gallery){
      // The ribs are at the middle of a bay.
      if(galleryStride(w.w,gallery)===1)p.x-=.27;else p.y-=.27;
    }else if(r?.raised&&subject){
      const across=galleryStride(w.w,r)===1;
      Object.assign(p,railView(p.x,p.y,across,across?subject.y-p.y:subject.x-p.x,child));
    }
    const turn=signed('ArrowRight','ArrowLeft'),tilt=signed('ArrowUp','ArrowDown');
    const blend=still||drag||snap?1:1-Math.exp(-dt*7);
    snap=false;
    height=lerp(height,child?.37:r?.raised?.62:.51,blend);
    if(turn||tilt)free=true;
    if(free){
      goalYaw+=turn*dt*1.65;goalPitch+=tilt*dt*1.22;
    }else if(standing&&!walking){
      const a=subject;
      if(a){
        const x=lerp(a.px,a.x,remainder),y=lerp(a.py,a.y,remainder);
        goalYaw=Math.atan2(y-p.y,x-p.x);
        const elevation=groundY(w,x,y)-groundY(w,p.x,p.y)+a.z+(gallery?0:SPECIES[a.species].size*.35);
        goalPitch=Math.atan2(elevation-height-rise,Math.max(.2,Math.hypot(x-p.x,y-p.y)));
      }else{goalYaw=stop.yaw;goalPitch=-.1;}
    }else{
      const q=point(at+.83);
      goalYaw=Math.atan2(q.y-p.y,q.x-p.x);goalPitch=gallery?.24:-.09;
    }
    goalPitch=clamp(goalPitch,-1.15,gallery?1.53:1.2);
    yaw+=angDiff(yaw,goalYaw)*blend;pitch=lerp(pitch,goalPitch,blend);
    view.passageEye?.({x:p.x,y:p.y,across:!gallery||galleryStride(w.w,gallery)===1,outdoors:!gallery,height:height+rise,yaw,pitch,fov});
    return {alpha:remainder,paused:paused&&!move&&!walking};
  }
  visit(clamp(startIndex,0,stops.length-1));
  const guest=app.game.visit(sim,{...point(at),span:20},frame);
  view=guest.view;view.light('day',true);frame(0);
  return {el:viewport,leave:guest.close};
}
