import { startGrowth } from './park-office.ts';
import { copyTrail } from '../core/trails.ts';
import { placeOnReef } from './reef-contact.ts';
// Start a separate custom scenario from the layout of a running park.
// Reuse the ground, construction and selected residents. A new simulation
// supplies the calendar, accounts, mail, counters, research and goals.
import type { Animal, Building, Exhibit, GameState, Sim, Staff } from '../core/types.ts';
import type { CopyOptions } from '../core/game.ts';
import { MAX_SAVE_CHARS } from '../core/game.ts';
import { cleanText } from '../core/text.ts';
import { MAP_SIZES, newDesign } from '../content/zoo-design.ts';
import { customGame } from './designer.ts';
import { calendar, openingRating } from './economy.ts';
import { newDeck } from '../core/browse-deck.ts';
import { LEAD } from './feedings.ts';
import { suitability } from './suitability.ts';
import { askingFor, sizesOf } from './population.ts';
import { judge } from './exhibits.ts';
import { createSim, loadSim, saveSim } from './sim.ts';
import type { SimCore } from './sim-core.ts';

export function canMakePlan(s:GameState) {
  return !s.planning && (s.scenario==='sandbox' || !!s.design)
    && s.world.w===s.world.h && MAP_SIZES.includes(s.world.w);
}

function facility(b:Building):Building {
  const {id,def,x,y,rot,price,open,paint,words,facade,feeding,course}=b;
  return {id,def,x,y,rot,price,open,condition:100,queue:0,used:0,income:0,incomeLast:0,litterLoad:0,
    ...(paint?{paint:[...paint]}:{}),...(words?{words}:{}),...(facade?{facade:{...facade}}:{}),
    ...(b.program?{program:structuredClone(b.program)}:{}),
    ...(b.eventDelay?{eventDelay:b.eventDelay}:{}),
    ...(b.inGuide?{inGuide:true}:{}),
    ...(b.eventDelay&&def==='show_stadium'?{show:{next:b.eventDelay,tank:0,until:0,performers:[],
      ...(b.program?{gap:b.program.days}:{})}}:{}),
    ...(course?{course:[...course]}:{}),
    ...(feeding?{feeding:{...(feeding.deck?{deck:newDeck()}:{}),days:feeding.days,next:b.eventDelay??LEAD,until:0,exhibit:0,tile:-1,animal:0,guide:0,sessions:0,last:0,watched:0}}:{})};
}
function home(e:Exhibit,intended=e.intended):Exhibit {
  const {id,name,tiles,gate,gateManual,tank,salinity,foodAt,stain}=e;
  return {id,name,tiles:tiles.slice(),gate,gateManual,tank,salinity,foodAt,waterQuality:100,food:0,dirt:0,
    donations:0,donationsLast:0,viewers:0,viewersLast:0,quality:0,stars:0,built:0,spent:0,spentLast:0,
    ...(e.gallery?{gallery:{...e.gallery}}:{}),
    ...(e.aviary?{aviary:{...e.aviary}}:{}),
    ...(e.viewPlan?{viewPlan:{...e.viewPlan}}:{}),
    ...(e.tankDepth!==undefined?{tankDepth:e.tankDepth}:{}),...(e.tankLight?{tankLight:e.tankLight}:{}),
    ...(intended?{intended}:{}),...(e.groups?{groups:structuredClone(e.groups)}:{}),...(e.standing?{standing:askingFor(sizesOf(e))}:{}),...(e.family?{family:true}:{}),...(e.feedingSpot!==undefined?{feedingSpot:e.feedingSpot}:{}),...(e.community?{community:[...e.community]}:{}),...(stain?{stain}:{})};
}

function resident(a:Animal,tick:number,tank:boolean):Animal {
  // Keep inherited traits and breeding instructions, including pause (0).
  // loadSim pauses a pair if its other member could not move in. A current
  // pregnancy, activity or invitation belongs to the old simulation.
  const {id,species,name,sex,sire,dam,inbreeding,bold,habit,exhibit,x,y,heading}=a;
  const z=tank?.8:0;
  return {id,species,name,sex,...(a.named?{named:true}:{}),...(a.adoptedYoung?{adoptedYoung:true}:{}),born:a.born-tick,sire,dam,inbreeding,bold,habit,
    ...(a.colors?{colors:[...a.colors]}:{}),...(a.breedWith!==undefined?{breedWith:a.breedWith}:{}),
    exhibit,x,y,z,px:x,py:y,pz:z,tx:x,ty:y,tz:z,heading,act:'idle',actUntil:1+id%31,
    hunger:90,energy:90,composure:80,social:60,stimulation:66,health:100*(1-inbreeding),
    happiness:65,suitability:50,exposure:0,sick:null,pregnant:0,sireOfYoung:0,
    escaped:false,sedated:0,welfareLog:[],plan:null};
}

function employee(p:Staff):Staff {
  const {id,role,name,wage,skill,x,y,heading,assigned}=p;
  return {id,role,name,wage,skill,x,y,heading,assigned:assigned.slice(),px:x,py:y,hired:0,
    ...(p.patrol?{patrol:{stops:p.patrol.stops.slice(),reach:p.patrol.reach,next:0}}:{}),
    task:{type:'none',id:0,tile:-1},state:'idle',until:0,path:[],done:0};
}

export function makePlan(source:Sim,options:CopyOptions):Sim {
  const from=source.state;
  if(!canMakePlan(from))throw Error('Open a custom or Freeform zoo first.');
  const name=cleanText(options.name,32);
  if(!name)throw Error('Enter a scenario name.');
  const d=from.design?structuredClone(from.design):newDesign();
  d.name=name;
  d.size=from.world.w;
  d.month=calendar(source).month;
  d.climate=from.climate;
  d.admission=Math.round(from.admission*100)/100;
  if(!from.design){
    d.seed=String(from.seed);
    d.budget=from.freeBuild?0:Math.max(2500,Math.min(1e6,Math.round(from.money)));
  }
  const fresh=createSim(customGame(d,true)), s=fresh.state;
  s.world=structuredClone(from.world);
  s.world.litter.fill(0);
  s.world.barrierCond.forEach((_,i,a)=>{if(s.world.barrier[i])a[i]=100;});
  s.entrance={...from.entrance};
  s.seed=from.seed;
  if(from.explorerMaps)s.explorerMaps=from.explorerMaps;
  if(from.guestLimit)s.guestLimit=from.guestLimit;
  if(from.crowd)s.crowd=from.crowd;
  if(from.reliefPosts)s.reliefPosts=true;
  if(from.growth)s.growth=startGrowth(s,from.growth.target);
  if(from.trails?.length)s.trails=from.trails.map(copyTrail);
  s.props=structuredClone(from.props);
  s.wild=from.wild;
  s.nextId=from.nextId;
  if(from.districts)s.districts=structuredClone(from.districts);else delete s.districts;
  if(from.colors)s.colors=structuredClone(from.colors);else delete s.colors;
  s.buildings=from.buildings.map(facility);
  s.exhibits=from.exhibits.map(e=>home(e,e.intended??source.d.animalsIn(e.id)[0]?.species));
  s.staff=options.staff?from.staff.map(employee):[];
  if(options.animals){
    for(const a of from.animals){
      const e=a.exhibit&&source.d.byId.exhibit(a.exhibit);
      if(e && !a.escaped)s.animals.push(resident(a,from.tick,e.tank));
    }
    if(from.pedigree)s.pedigree=structuredClone(from.pedigree);
  }
  const cast=new Set(s.animals.map(a=>a.id));
  for(const b of s.buildings)if(b.program)b.program.cast=b.program.cast.filter(id=>cast.has(id));
  if(from.transport?.length)s.transport=structuredClone(from.transport).map(l=>({...l,riders:0,started:0}));
  else delete s.transport;
  // Rebuild the spatial indexes on the copied park before using them.
  const text=saveSim(fresh);
  if(text.length>MAX_SAVE_CHARS) throw Error('This park is too large for a scenario file.');
  const plan=loadSim(text) as SimCore;
  for(const a of plan.state.animals){
    placeOnReef(plan,a);
    const fit=suitability(plan,a);
    if(fit.parts.length)a.suitability=fit.score;
  }
  for(const e of plan.state.exhibits)judge(plan,e);
  openingRating(plan);
  return plan;
}
