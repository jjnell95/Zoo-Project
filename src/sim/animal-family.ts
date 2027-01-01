import type { Animal, Sim, SpeciesDef, SpeciesId } from '../core/types.ts';
import { SPECIES } from '../content/index.ts';
import { drawnSize } from '../core/bodies.ts';
import { groundY } from '../core/grid.ts';
import { hash2 } from '../core/rng.ts';
import { free, meet } from './meeting.ts';
import { grown, yearsOld } from './animal-memory.ts';
import { fits, maskFor, standable, straight, tileAt, wetAt } from './animal-nav.ts';
import { bodyFor, HIDE_BELOW, HUNGRY, setOut } from './animal-mind.ts';

/** Shoulder spacing in drawn lengths at birth and maturity. The optional
 * third measure is the extra reach at half height, where a lowering neck
 * can reach further forward than it can at either end of the arc. */
const distances:Partial<Record<SpeciesId,[number,number,number?]>>={
  amur_leopard:[.76,1.069,.047],javan_rhino:[.93,1.23],sumatran_rhino:[.89,1.22],crab_raccoon:[.72,1.1,.033],
  bobcat:[.7,1.05,.031], ringtail:[.67,.96,.022],
  scottish_wildcat:[.74,1.07,.034],sand_cat:[.72,1.07,.034],canada_lynx:[.68,.99,.03],
  fallow_deer:[.65,1,.04],addax:[.67,1,.04],lowland_tapir:[.69,1.16,.03],bairds_tapir:[.71,1.14,.02],
  giraffe:[1.015,.96],zebra:[.93,1.12],grevy:[.93,1.12],wild_ass:[.93,1.12],
  eland:[.74,.96],gazelle:[.97,1.23],waterbuck:[.80,1.06],wildebeest:[.80,1.07],
  elephant:[.72,.98],asian_elephant:[.74,1],lion:[.69,.979,.042],tiger:[.66,.971,.038],
  sumatran_tiger:[.62,.94,.038], fossa:[.73,.93,.026], quokka:[.6,.93,.012],
  amur_tiger:[.64,.968,.038],cheetah:[.72,.891,.054],leopard:[.79,1.09,.048],gray_wolf:[.89,1.15],
  red_fox:[.71,.95,.03],black_bear:[.63,.96,.05],bison:[.68,.99,.02],moose:[.70,1,.036],
  gaur:[.63,1.02,.02],nilgai:[.86,1.05,.067],chital:[.71,.99,.059],blackbuck:[.76,.97,.045],
  sloth_bear:[.68,1.11,.03],fishing_cat:[.68,1.03,.042],
  elk:[.77,1.01,.025],whitetail:[.79,1.04,.05],bighorn:[.72,.99,.03],coyote:[.87,1.22,.067],
  american_badger:[.74,1.09],honey_badger:[.69,1.04],aardwolf:[.81,1.24,.03],
  white_rhino:[.84,1.18],black_rhino:[.89,1.24],indian_rhino:[.89,1.24],
  hippo:[.86,1.2],pygmy_hippo:[.72,1.08],capybara:[.73,1.14,.02],tapir:[.71,1.14,.02],
  warthog:[.83,1.23],red_river_hog:[.69,1.12],pronghorn:[.99,1.16,.07],
  okapi:[1.02,1.19,.077],gemsbok:[.92,1.15,.05],mountain_goat:[.76,.97,.05],
  ibex:[.80,1.06,.038],camel:[1.02,1.23,.054],dromedary:[.96,1.12,.067],
  wild_horse:[.93,1.12],caribou:[.75,.95,.027],musk_ox:[.68,1.06],yak:[.65,1.02],
  markhor:[.72,.92,.017],impala:[.8,1,.064],saiga:[.84,1.05,.063],
  red_deer:[.74,.99,.037],kudu:[.77,1.03,.05],scimitar_oryx:[.82,1.09,.067],
  bongo:[.82,1.09,.067],buffalo:[.63,1.05,.025],sable_antelope:[.81,1.02,.079],
  gerenuk:[.87,.96,.114],red_panda:[.53,.71,.02],giant_panda:[.64,1.04,.078],
  polar_bear:[.64,1.05,.04],brown_bear:[.62,.97,.042],spectacled_bear:[.64,.98,.035],
  sun_bear:[.65,.94,.042],hyena:[.93,1.397,.065],jaguar:[.68,.95,.038],
  snow_leopard:[.7,.96,.04],clouded_leopard:[.45,.67,.022],black_panther:[.81,1.1,.045],
  lynx:[.69,.94,.072],cougar:[.55,.84,.02],caracal:[.75,1.07,.04],serval:[.74,.97,.074],
  ocelot:[.7,1.01,.035],pallas_cat:[.77,1.06,.017],arctic_fox:[.63,.84,.054],
  fennec:[.63,.84,.054],bat_eared_fox:[.57,.81,.046],maned_wolf:[.78,1.1,.07],
  painted_dog:[.8,1.15,.063],dhole:[.59,.84,.044],meerkat:[.79,1.07,.036],
  prairie_dog:[.67,.96,.027],wolverine:[.55,.8,.022],raccoon:[.73,1.1,.035],river_otter:[.58,.84,.02]
};

export const greets=(id:SpeciesId)=>!!distances[id];
export function greetingSpace(id:SpeciesId,age:number){
  const [birth,adult,arc=0]=distances[id]??[1,1];
  return drawnSize(SPECIES[id].size)*(birth+(adult-birth)*age+4*age*(1-age)*arc);
}

function gap(s:Sim,c:Animal){
  return greetingSpace(c.species,Math.min(1,yearsOld(s,c)/SPECIES[c.species].maturity));
}

function calm(s:Sim,a:Animal,canCross=false) {
  return !a.sick&&!a.escaped&&!a.invitedTo&&!a.aloft&&a.sedated<=s.state.tick&&
    a.energy>22&&a.hunger>=HUNGRY&&a.composure>=HIDE_BELOW&&a.z<.04&&(canCross||!wetAt(s,tileAt(s,a.x,a.y)));
}

/** Both may have to leave cover or climb the bank first. The two go
 * to opposite sides of one clearing, then wait for each other. */
export function familyMeeting(s:Sim,child:Animal,peers:readonly Animal[]){
  if(!child.dam||!greets(child.species)||grown(s,child)||!free(child)||!calm(s,child,true))return false;
  const dam=peers.find(b=>b.id===child.dam);
  if(!dam||dam.species!==child.species||dam.exhibit!==child.exhibit||!free(dam)||!calm(s,dam,true)||
    Math.hypot(child.x-dam.x,child.y-dam.y)>10)return false;
  return meet(s,child,dam,peers,gap(s,child),'family');
}

/** The calf approaches a quiet mother on a clear stretch of level
 * ground. Both turn in place. Other animals still see two solid bodies. */
export function approachMother(s:Sim,child:Animal,sp:SpeciesDef,peers:readonly Animal[]){
  if(!child.dam||!distances[child.species]||grown(s,child)||
    s.state.tick-(child.greetedAt??-1000)<360||!calm(s,child))return false;
  const dam=peers.find(p=>p.id===child.dam);
  if(!dam||dam.species!==child.species||dam.exhibit!==child.exhibit||!calm(s,dam)||dam.familyWith||dam.groomWith||
    !(dam.act==='idle'||dam.act==='groom'||(dam.act==='sit'&&!dam.plan)))return false;
  const w=s.state.world,d=Math.hypot(child.x-dam.x,child.y-dam.y),space=gap(s,child);
  if(d<space-.09||d>space+4)return false;
  const angle=Math.atan2(child.y-dam.y,child.x-dam.x);
  const x=dam.x+Math.cos(angle)*space,y=dam.y+Math.sin(angle)*space;
  const tile=tileAt(s,x,y),mask=maskFor(sp,false);
  if(s.d.exhibitAt[tile]!==dam.exhibit||!standable(s,tile,mask)||wetAt(s,tile)||
    Math.abs(groundY(w,x,y)-groundY(w,dam.x,dam.y))>.075||
    !fits(s,x,y,angle+Math.PI,bodyFor(s,child))||!fits(s,dam.x,dam.y,angle,bodyFor(s,dam))||
    !straight(s,child.x,child.y,x,y,mask,tile)||!straight(s,dam.x,dam.y,x,y,mask,tile))return false;
  for(let n=.15;n<d;n+=.24){
    const t=tileAt(s,dam.x+Math.cos(angle)*n,dam.y+Math.sin(angle)*n);
    if(s.d.exhibitAt[t]!==dam.exhibit||wetAt(s,t))return false;
  }
  if(!setOut(s,child,sp,'family',x,y))return false;
  child.familyWith=dam.id;dam.familyWith=child.id;
  dam.act='social';dam.plan='family';dam.actUntil=child.actUntil+1;dam.tx=x;dam.ty=y;
  return true;
}

export function endGreeting(s:Sim,a:Animal){
  a.familyWith = undefined;
  if(a.plan==='family'){
    a.act='idle';a.plan=null;a.actUntil=s.state.tick+12;a.tx=a.x;a.ty=a.y;
  }
}

/** Cancel the meeting immediately when one of them is moved, an
 * invitation takes priority, or a pool is dug beneath them. */
export function keepGreeting(s:Sim,a:Animal){
  const b=a.familyWith?s.d.byId.animal(a.familyWith):null;
  if(a.plan!=='family'||!b||b.plan!=='family'||b.familyWith!==a.id||
    b.exhibit!==a.exhibit||a.species!==b.species||(b.dam!==a.id&&a.dam!==b.id)||
    !calm(s,a,a.act==='walk'||a.act==='swim')||!calm(s,b,b.act==='walk'||b.act==='swim')||
    a.actUntil<=s.state.tick){
    endGreeting(s,a);
    if(b?.familyWith===a.id)endGreeting(s,b);
    return;
  }
  if(a.act==='social'&&b.act==='social'){
    a.tx=b.x;a.ty=b.y;
    a.social=Math.min(100,a.social+.16);
  }
}

export function greet(s:Sim,a:Animal){
  const b=a.familyWith?s.d.byId.animal(a.familyWith):undefined;
  if(!b||b.familyWith!==a.id||b.plan!=='family'||(b.dam!==a.id&&a.dam!==b.id)){
    endGreeting(s,a);return;
  }
  a.act='social';a.tx=b.x;a.ty=b.y;
  if(b.act!=='social')return;
  const child=a.dam===b.id?a:b,dam=child===a?b:a;
  if(Math.abs(Math.hypot(child.x-dam.x,child.y-dam.y)-gap(s,child))>.16){
    endGreeting(s,child);endGreeting(s,dam);return;
  }
  const tick=s.state.tick;
  child.greetedAt=tick;
  b.tx=a.x;b.ty=a.y;
  dam.actUntil=child.actUntil=tick+76+Math.floor(32*hash2(dam.id,child.id,tick));
}
