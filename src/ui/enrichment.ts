import { current, swimName } from '../core/currents.ts';
import { ridesCurrent } from '../sim/currents.ts';
import { currentPanel } from './swim-route.ts';
import { shelterFor } from '../core/shelter.ts';
import { tileAt } from '../sim/animal-nav.ts';
import { homeSpecies } from '../sim/coastal.ts';
// The same invitation from either end: choose an item in an animal's
// panel, or choose a resident at the enrichment item itself.
import type { Animal, Building } from '../core/types.ts';
import { BUILDINGS, SPECIES } from '../content/index.ts';
import { activityPicker, activityVersion, toysIn } from './activities.ts';
import { distanceLabel } from './lure-course.ts';
import { courseFor } from '../sim/lure-lane.ts';
import { canInvite, enjoys } from '../sim/enrichment.ts';
import { likedToys } from '../sim/suitability.ts';
import { habitWord } from '../sim/animal-habits.ts';
import type { App } from './app.ts';
import { Binds, h } from './dom.ts';
import { sitter } from './animal-study.ts';
import { api } from './simapi.ts';
import { colorIndex } from '../core/animal-colors.ts';
import { btn, section } from './parts.ts';
import { doing, lower } from './text.ts';

function watch(app: App, a: Animal) {
  const ref={type:'animal',id:a.id} as const;
  app.show(ref,Math.min(app.game.view.center().zoom,9.5+SPECIES[a.species].size*2));
  app.follow(ref);
}

function entry(app:App, b:Binds, animal:()=>Animal, item:()=>Building, fromAnimal:boolean) {
  const s=app.sim(), here=()=>{
    const a=animal();
    if(a.plan==='current')return a.current?.at===item().id;
    if(a.plan==='sticks')return a.gather?.lodge===item().id;
    if(a.plan==='shelter')return (a.haven?.site??s.d.buildingAt[tileAt(s,a.tx,a.ty)])===item().id;
    return a.plan==='toy'&&a.invitedTo===item().id;
  };
  const active=()=>here() && (!!animal().gather||!!animal().lure||['enrich','roll','rear','sleep'].includes(animal().act));
  const status=()=>s.state.planning ? 'Open the zoo to start' : !app.game.speed() ? 'Waiting for play' :
    active() ? habitWord(s,animal()) ?? doing(animal()) : 'On the way';
  const photo=fromAnimal ? app.portrait('building',item().def) : app.portrait('species',sitter(animal().species,animal().sex,!api.isAdult(app.sim(),animal()),colorIndex(animal())));
  const name=()=>fromAnimal ? BUILDINGS[item().def].name : animal().name;
  const prompt=()=>here() ? 'Watch '+animal().name : 'Invite '+animal().name+' to the '+lower(BUILDINGS[item().def].name);
  const lodge=item().def==='beaver_lodge';
  const action=(repair=false)=>{
    const a=animal(),toy=item();
    if(here()){watch(app,a);return;}
    if(!app.run({type:'invite',id:a.id,building:toy.id,...(repair?{activity:'sticks' as const}:{})},'click').ok)return;
    watch(app,a);
    const task=lower(BUILDINGS[toy.def].name);
    if(repair){
      const msg=s.state.planning?'Open the zoo':!app.game.speed()?'Press play':'Follow '+a.name;
      app.toast(msg+' to watch the lodge repairs.','good',()=>s.state.planning?app.opening():app.game.setSpeed(1));
      return;
    }
    if(s.state.planning)app.toast(`${a.name} will visit the ${task} when you open the zoo.`,'info',()=>app.opening());
    else if(!app.game.speed())app.toast(`Press play to see ${a.name} visit the ${task}.`,'good',()=>app.game.setSpeed(1));
    else app.toast(`${a.name} is heading to the ${task}.`,'good');
  };
  const button=btn(b.text(h('b'),()=>here()?'Watch':lodge?'Rest':'Invite'),()=>action(),{kind:'main'});
  const fetch=lodge?b.show(btn('Gather',()=>action(true),{title:'Gather a branch for this lodge'}),()=>!here()):null;
  b.attr(button,'aria-label',prompt);
  b.attr(button,'title',prompt);
  const row=h('div',{class:'animal-invite'},photo,
    h('div',null,b.text(h('b'),name),
      b.show(b.text(h('small'),()=>{
        const d=item().def;
        return here()?status():current(d)?swimName(d,animal().species):SPECIES[animal().species].name;
      }),()=>!fromAnimal||here())),
    lodge?h('div',{class:'lodge-actions'},fetch,button):button);
  b.cls(row,'invited',here);
  return row;
}

export function animalPlay(app:App,b:Binds,A:()=>Animal) {
  const s=app.sim(),sp=homeSpecies(A().species,!!s.d.byId.exhibit(A().exhibit)?.tank);
  if(sp.water==='aquatic')return b.swap(h('div',{class:'play-with'}),()=>activityVersion(s,A()),()=>activityPicker(app,A()));
  return b.swap(h('div',{class:'play-with'}),()=>activityVersion(s,A()),bb=>{
    const a=A();
    if(a.escaped || !a.exhibit)return null;
    const toys=toysIn(s,a),activities=activityPicker(app,a);
    if(!likedToys(sp.id).some(canInvite)&&!activities)return null;
    const get=(id:number)=>()=>s.d.byId.building(id)!;
    const shop=likedToys(sp.id).some(canInvite)?btn(toys.length?'Add more':'Add enrichment',()=>app.dock('toys',undefined,true),{icon:'plus',cls:'play-shop'}):null;
    if(!toys.length&&!activities)return shop;
    return h('section',{class:'play-menu'},h('div',{class:'play-header'},h('h3',null,activities?'Activities':'Enrichment'),shop),
      activities,
      toys.map(t=>entry(app,bb,A,get(t.id),true)));
  });
}

export function itemPlay(app:App,b:Binds,B:()=>Building) {
  const s=app.sim();
  const def=BUILDINGS[B().def];
  if(!def.shelter&&!current(def.id)&&!canInvite(B().def))return null;
  const residents=()=>{
    const id=s.d.exhibitAt[B().y*s.state.world.w+B().x];
    const tank=!!s.d.byId.exhibit(id)?.tank;
    return id?s.d.animalsIn(id).filter(a=>def.shelter?
      shelterFor(homeSpecies(a.species,tank),def):tank?ridesCurrent(a,B()):enjoys(a,B())):[];
  };
  const course=B().def==='lure_reel'?h('div',{class:'lc-action'},
    btn('Set chase course',()=>app.editCourse(B().id),{icon:'ball'}),
    b.text(h('small'),()=>{const d=courseFor(s,B());return d?distanceLabel(d)+(B().course?'':' · Auto'):'Course blocked';})):null;
  const occupancy=def.shelter?b.text(h('p',{class:'note'}),()=>{
    const group=residents(),asleep=group.filter(a=>a.act==='sleep'&&a.plan==='shelter'&&
      s.d.buildingAt[tileAt(s,a.x,a.y)]===B().id).length;
    if(def.id==='beaver_lodge'){
      const n=B().sticks??0;
      return n+' '+(n===1?'branch':'branches')+' woven into the roof · '+asleep+' resting here';
    }
    return asleep+' resting here · '+group.length+' can use this shelter';
  }):null;
  const invite=(animal:()=>Animal,bb:Binds)=>entry(app,bb,animal,B,false);
  const menu=current(def.id)?currentPanel(app,b,B,residents,invite):b.list(h('div',{class:'play-menu'}),residents,a=>a.id,
    invite,'No animals here use this item.');
  return section('Invite an animal',occupancy,course,menu,
    b.show(h('p',{class:'note'},'Animals need a clear approach. Let them eat and rest first.'),()=>residents().length>0));
}
