import type { ModelLight, LightId } from '../core/types.ts';
import { frameTicks } from '../core/game.ts';
import { BUILDINGS, SPECIES } from '../content/index.ts';
import { colorIndex } from '../core/animal-colors.ts';
import { sitter } from './animal-study.ts';
import { youngWord } from '../sim/animal-names.ts';
import { grown } from '../sim/animal-memory.ts';
import { drinks } from '../sim/waterhole.ts';
import { enjoys } from '../sim/enrichment.ts';
import type { ExhibitTrial } from '../sim/exhibit-trial.ts';
import { habitWord } from '../sim/animal-habits.ts';
import type { App } from './app.ts';
import { h, fill } from './dom.ts';
import { btn, iconBtn } from './parts.ts';
import { doing, plural } from './text.ts';
import { icon } from './icons.ts';
import { trialCamera } from './trial-camera.ts';

const times:LightId[]=['day','golden','evening','misty'];

export function watchExhibit(app:App,trial:ExhibitTrial,light:ModelLight,close:()=>void,pin:(tile:number)=>void){
  const {sim,center}=trial,{animals,exhibits,world}=sim.state;
  const room=exhibits[0];
  let diver=false;
  let paused=false,rate:1|3=1,remainder=0,who=0,following=false,lighting:LightId=light;
  const animal=()=>animals[who];
  const span=()=>center.side*Math.max(1.12,.75*innerWidth/innerHeight);
  const name=h('select',{'aria-label':'Choose animal'},animals.map((a,i)=>{
    const sex=a.sex==='m'?'Male':'Female';
    const who=!grown(sim,a)?sex+' '+youngWord(a.species):animals.some(b=>b.dam===a.id)?'Mother':
      animals.some(b=>b.sire===a.id)?'Father':sex;
    return h('option',{value:i},a.name+' · '+who+' · '+SPECIES[a.species].name);
  }));
  const portrait=h('div',{class:'et-portrait'});
  const state=h('b',{class:'et-action'});
  const hint=h('div',{class:'et-tip',role:'status'});
  let showFor=0;
  function tip(message:string,seconds=4){
    hint.textContent=message;
    hint.hidden=false;
    showFor=seconds;
  }
  function caption(){
    const a=animal(),word=habitWord(sim,a)??doing(a);
    if(state.textContent!==word)state.textContent=word;
  }
  const visit=app.game.visit(sim,{...center,span:span()},dt=>{
    if(!paused){
      remainder+=frameTicks(dt,rate);
      while(remainder>=1){trial.step();remainder--;}
      if(diver&&sim.state.staff[0]?.state==='idle'&&!sim.state.staff[0]?.diveFor)look(false);
      caption();
    }
    if(showFor>0&&(showFor-=Math.min(dt,.25))<=0)hint.hidden=true;
    return {alpha:remainder,paused};
  });
  const {view}=visit;
  view.light(light,true);
  const pause=iconBtn('pause','Pause test',()=>{
    paused=!paused;
    pause.title=paused?'Resume test':'Pause test';
    pause.setAttribute('aria-label',pause.title);
    fill(pause,icon(paused?'play':'pause'));
  });
  const speed=btn('1×',()=>{
    rate=rate===1?3:1;
    fill(speed,rate+'×');
    if(paused)pause.click();
  },{title:'Change speed',cls:'et-rate'});
  speed.setAttribute('aria-label','Change test speed');
  const toggle=btn('Follow',()=>look(!following),{kind:'main'});
  function look(track:boolean){
    diver=false;following=track;
    view.follow(track?{type:'animal',id:animal().id}:null,track);
    fill(toggle,icon(track?'yard':'eye'),track?'Exhibit':'Follow');
    if(!track)view.focus(center.x,center.y,span());
    else tip('Drag to turn and tilt the view.',2.5);
  }
  const menu=h('select',{'aria-label':'Invite to activity'});
  const offer=btn('Invite',()=>{
    const a=animal(),building=Number(menu.value);
    if(!building){
      const key=menu.value;
      const reason=key==='0'?trial.drink(a.id):trial.perform(a.id,key);
      if(reason){tip(reason);app.sfx('deny');return;}
      if(paused)pause.click();
      if(key==='diver'){
        diver=true;following=true;
        view.follow({type:'staff',id:sim.state.staff[0].id},true);
        fill(toggle,icon('yard'),'Exhibit');
        tip('Following the marine biologist. Drag to orbit the diver.');return;
      }
      if(!following||diver)look(true);
      caption();
      if(key==='call'){hint.hidden=true;return;}
      tip(key==='0'?a.name+' is visiting the waterhole.':a.name+' · '+state.textContent,2.5);
      app.sfx('good');return;
    }
    const result=sim.apply({type:'invite',id:a.id,building});
    if(!result.ok){tip(result.reason??'Try again in a moment.');app.sfx('deny');return;}
    if(paused)pause.click();
    if(!following)look(true);
    tip(a.name+' is heading to the '+BUILDINGS[sim.d.byId.building(building)!.def].name.toLowerCase()+'.');
    app.sfx('good');
  },{icon:'ball',title:'Try this activity with the selected animal'});
  const toys=h('div',{class:'et-toys'},menu,offer);
  function choose(i:number,track=true){
    who=(i+animals.length)%animals.length;
    const a=animal();
    name.value=String(who);
    name.title=name.selectedOptions[0]?.textContent??'';
    fill(portrait,app.portrait('species',sitter(a.species,a.sex,!grown(sim,a),colorIndex(a))));
    const toysHere=sim.state.buildings.filter(b=>enjoys(a,b));
    const pool=trial.pool()&&drinks(SPECIES[a.species]);
    const choices=trial.activities(a.id);
    toys.hidden=!toysHere.length&&!pool&&!choices.length;
    const option=(c:typeof choices[number])=>h('option',{value:c.key},c.label);
    fill(menu,choices.filter(c=>c.key==='family').map(option),pool&&h('option',{value:0},'Waterhole'),
      choices.filter(c=>c.key!=='family').map(option),
      toysHere.map(b=>h('option',{value:b.id},BUILDINGS[b.def].name)));
    caption();look(track);
  }
  name.onchange=()=>choose(Number(name.value));
  let serving=false;
  const keep=btn('Use this spot',()=>{
    const chosen=trial.mealSite();
    if(chosen.tile===undefined){tip(chosen.reason||'Try another place.');return;}
    close();pin(chosen.tile);
  },{icon:'check',kind:'main',title:'Save this feeding spot with the habitat design'});
  const serveTip=()=>{
    const site=trial.mealSite();
    tip(site.reason||'Tap clear ground to move the food.',12);
    if(site.tile!==undefined)hint.append(keep);
  };
  const feed=btn('Feed group',()=>{
    if(following)look(false);
    const why=trial.feed();
    if(why){tip(why);return;}
    if(paused)pause.click();
    serving=true;
    serveTip();
    app.sfx('good');
  },{icon:'food'});
  const summary=h('div',{class:'et-card et-name'},icon('paw'),h('div',null,
    h('b',null,room.name),h('span',null,'Habitat test · '+plural(animals.length,'animal'))));
  const leave=btn('Back to design',close,{icon:'left',title:'Return to the designer (Esc)',cls:'et-exit'});
  const switcher=h('div',{class:'et-card et-resident'},
    iconBtn('left','Previous animal',()=>choose(who-1)),portrait,h('div',null,name,state),
    iconBtn('right','Next animal',()=>choose(who+1)),toggle);
  const time=h('div',{class:'et-card et-clock'},pause,speed,
    iconBtn('light','Change light',()=>view.light(lighting=times[(times.indexOf(lighting)+1)%times.length])));
  const camera=h('div',{class:'et-card et-camera'},
    iconBtn('turnLeft','Turn left',()=>view.rotate(-1)),iconBtn('turnRight','Turn right',()=>view.rotate(1)),
    iconBtn('minus','Zoom out',()=>view.zoomBy(.8)),iconBtn('plus','Zoom in',()=>view.zoomBy(1.25)),
    iconBtn('crosshair','Show whole exhibit',()=>look(false)));
  const activities=h('div',{class:'et-card et-activities'},feed,toys);
  const el=h('section',{class:'et-viewport',tabindex:'-1','data-first':true,'aria-label':'Live habitat test'},
    h('div',{class:'et-top'},summary,time,camera,leave),hint,h('div',{class:'et-bottom'},switcher,activities));
  trialCamera(el,view,()=>following,hit=>{
    if(hit.ref?.type==='animal'){
      const i=animals.findIndex(a=>a.id===hit.ref?.id);
      if(i!==-1)choose(i);
    }else if(serving&&!following&&hit.tile){
      const message=trial.feed(hit.tile.x+hit.tile.y*world.w);
      if(message)tip(message);else serveTip();
    }else if(following)look(false);
    else tip('Tap an animal or choose Follow to see it up close.');
  });
  el.onkeydown=e=>{
    if(e.metaKey||e.altKey||e.ctrlKey||e.target instanceof HTMLSelectElement)return;
    switch(e.code){
      case 'KeyQ':view.rotate(-1);break;
      case 'KeyE':view.rotate(1);break;
      case 'KeyR':look(false);break;
      case 'ArrowRight':choose(who+1);break;
      case 'ArrowLeft':choose(who-1);break;
      case 'Equal':case 'NumpadAdd':view.zoomBy(1.25);break;
      case 'Minus':case 'NumpadSubtract':view.zoomBy(.8);break;
      case 'Space':if(e.target!==el)return;pause.click();break;
      default:return;
    }
    e.preventDefault();e.stopPropagation();
  };
  choose(0,false);
  app.sfx('animal',{species:animal().species,sex:animal().sex,young:!grown(sim,animal())});
  tip('Tap an animal to follow it. Your zoo stays paused.',4);
  return {el,leave:visit.close};
}
