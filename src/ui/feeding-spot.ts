import { TICKS_PER_DAY, type Command } from '../core/types.ts';
import { SPECIES } from '../content/index.ts';
import { clamp } from '../core/grid.ts';
import { exhibitGround } from '../sim/exhibit-terrain.ts';
import { feedingSite, openForMeals, privacyAt } from '../sim/feeding-spot.ts';
import { automaticFood } from '../sim/exhibits.ts';
import { gateTiles } from '../sim/staff-nav.ts';
import { isShy } from '../sim/exposure.ts';
import type { App } from './app.ts';
import { h, fill } from './dom.ts';
import { btn } from './parts.ts';
import { terrainBoard } from './terrain-board.ts';
import { RATIONS, rationFor } from '../content/rations.ts';
import { DIET, money, plural } from './text.ts';

export function feedingSpot(app:App,id:number,close:()=>void){
  const sim=app.sim(),e=sim.d.byId.exhibit(id);
  if(!e||!e.tiles.length)return h('p',null,'This exhibit is no longer here.');
  const {d,base,herd,species,x,y,w,h:depth,index,at}=exhibitGround(sim,e);
  const objects={plants:sim.state.props,stands:sim.state.buildings};
  const pixels=Math.min(76,Math.floor(1800/Math.max(w,depth)));
  const canvas=h('canvas',{width:w*pixels,height:depth*pixels,tabindex:0,'aria-label':'Feeding spot map',
    'aria-description':'Choose a clear tile. Use arrow keys to move, then Enter to select.'});
  const gate=gateTiles(sim,e).in,open=base.map((v,i)=>v&&openForMeals(sim,e,at(i))?1:0);
  const sheltered=species.filter(isShy);
  const keeper=e.tank?'marine biologist':'zookeeper';
  const who=sim.state.staff.find(p=>p.task.type==='feed'&&p.task.id===id);
  let chosen=e.feedingSpot??null,tip=-1;
  const task=():Command=>({type:'feedingSpot',exhibit:id,tile:chosen});
  const save=btn('Save spot',()=>{
    if(!app.run(task(),'place').ok)return;
    close();
    app.toast(chosen===null?'Staff will choose where to leave food.':'Feeding spot saved for '+e.name+'.','good');
  },{kind:'main',icon:'check'});
  const automatic=btn('Automatic',()=>{chosen=null;tip=-1;show();});
  const status=h('b'),hint=h('span'),reason=h('p',{role:'status'}),route=h('div',{class:'meal-route'});
  const bill=herd.reduce((sum,a)=>sum+SPECIES[a.species].foodCost,0);
  const meals=e.fedAt===undefined?'Awaiting first delivery':
    'Last delivery '+(sim.state.tick-e.fedAt<TICKS_PER_DAY?'today':plural(Math.floor((sim.state.tick-e.fedAt)/TICKS_PER_DAY),'day')+' ago');
  const masked=(i:number)=>!open[i];
  const tile=()=>chosen??automaticFood(sim,e!);
  let trail:number[]=[];
  function draw(){
    terrainBoard(canvas,d,base,objects,{x,y},tip,0,{
      animals:herd,protected:masked,gate:gate>=0?index(gate):undefined,route:trail,food:index(tile())
    });
  }
  function show(){
    const t=tile(),auto=chosen===null,site=feedingSite(sim,e!,t);
    trail=site.path.map(index);
    const privacy=privacyAt(sim,t);
    const covered=!auto&&!!site.reason;
    const steps=Math.max(0,trail.length-1);
    const current=chosen===(e!.feedingSpot??null);
    const short=privacy<3&&sheltered.length;
    automatic.setAttribute('aria-pressed',String(auto));
    save.disabled=current||covered;
    status.textContent=auto?'Automatic spot':covered?'Blocked spot':current?'Current feeding spot':'New feeding spot';
    hint.textContent=covered&&current?'Staff are using another spot.':!current&&!covered?'No charge':'';
    reason.textContent=covered?site.reason:auto?(e!.tank?'Staff choose a spot near the rim.':'Staff look for quiet ground near the gate.'):
      short?SPECIES[sheltered[0]].plural+' are shy. Try a quieter spot away from guests.':
      e!.tank?'The marine biologist dives to deliver food when there is a safe route, or feeds from the rim.':
      steps>9?'This is a long walk from the gate. A closer spot shortens feeding rounds.':
      'The green line shows the zookeeper’s route from the gate.';
    reason.classList.toggle('warn',covered||!!short&&!auto);
    fill(route,h('div',null,h('span',null,'From the gate'),h('b',null,covered?'Blocked':e!.tank?'Tank rim':plural(steps,'step'))),
      h('div',null,h('span',null,'Nearest path'),h('b',null,!Number.isFinite(privacy)?'Over 6 tiles':plural(Math.round(privacy),'tile'))));
    draw();
  }
  const cell=(e:PointerEvent)=>{
    const r=canvas.getBoundingClientRect();
    return clamp(Math.floor((e.clientX-r.left)*w/r.width),0,w-1)+clamp(Math.floor((e.clientY-r.top)*depth/r.height),0,depth-1)*w;
  };
  function pick(i:number){
    if(!base[i])return;
    chosen=at(i);tip=-1;show();
  }
  canvas.onpointermove=e=>{const next=cell(e);if(tip!==next){tip=next;draw();}};
  canvas.onpointerleave=()=>{tip=-1;draw();};
  canvas.onpointerdown=e=>{if(e.button===0){canvas.focus({preventScroll:true});pick(cell(e));}};
  canvas.onkeydown=e=>{
    const t=tip<0?index(tile()):tip,u=t%w,v=Math.floor(t/w);
    switch(e.key){
      case 'ArrowLeft':tip=t-Number(u>0);break;
      case 'ArrowRight':tip=t+Number(u<w-1);break;
      case 'ArrowUp':tip=t-w*Number(v>0);break;
      case 'ArrowDown':tip=t+w*Number(v<depth-1);break;
      case ' ':case 'Enter':pick(t);break;
      default:return;
    }
    e.preventDefault();e.stopPropagation();draw();
  };
  const menu=species.map(id=>h('div',{class:'eg-change'},
    app.portrait('species',id),h('b',null,SPECIES[id].name),
    h('span',null,e.tank?DIET[SPECIES[id].diet]:RATIONS[rationFor(id)][0])));
  const stock=h('div',{class:'meal-stock'},h('b',null,e.food.toFixed(1)+(e.food.toFixed(1)==='1.0'?' meal left':' meals left')),
    h('span',null,who?who.name+' is bringing food.':meals),
    !sim.state.freeBuild&&bill>0&&h('span',null,'Feed budget · '+money(bill)+' per month'));
  const view=h('div',{class:'pz-view'},h('div',{class:'sk-board'},canvas),
    h('small',null,'Choose a clear tile for the food. Paws mark residents and stripes mark blocked tiles.'));
  const detail=h('div',{class:'pz-right'},h('div',{class:'hp-brush-top'},h('b',null,e.name),automatic),
    h('div',{class:'meal-advice'},route,reason),herd.length>0&&stock,
    menu.length>0&&[h('b',null,herd.length?'Resident diets':'Planned diets'),h('div',{class:'eg-changes'},menu)],
    !who&&!sim.state.staff.some(p=>p.role===(e.tank?'aquarist':'keeper'))&&h('small',null,'Hire a '+keeper+' to deliver food.'));
  show();
  return [h('div',{class:'pz-body sk-body meal-body'},view,detail),
    h('div',{class:'pz-footer sk-footer'},h('div',null,status,hint),btn('Cancel',close),save)];
}
