// Build at leisure, then start a fresh game from the completed park.
// The frozen park travels with the played game, including in a download.
import type { OpeningView, Exhibit, Sim } from '../core/types.ts';
import { MAX_SAVE_CHARS } from '../core/game.ts';
import { RESEARCH } from '../content/research.ts';
import { readDesign, type ZooDesign } from '../content/zoo-design.ts';
import { designScenario } from './designer.ts';
import { loadSim, saveSim } from './sim.ts';
import { openingRating } from './economy.ts';
import { freshBooks, type SimCore } from './sim-core.ts';

export type OpeningRules=Pick<ZooDesign,'budget'|'months'|'tasks'|'research'|'name'|'brief'> & Partial<Pick<ZooDesign,'admission'|'month'|'staged'>> & {openingView?:OpeningView|null};

/** Frame the animals and give the gate and viewing path a little space. */
export function exhibitView(s:Sim,e:Exhibit,rot=0):OpeningView{
  const w=s.state.world.w;
  let left=w,right=0,top=s.state.world.h,bottom=0;
  for(const t of e.tiles){
    const x=t%w,y=Math.floor(t/w);
    left=Math.min(left,x);right=Math.max(right,x+1);
    top=Math.min(top,y);bottom=Math.max(bottom,y+1);
  }
  const span=Math.max(9,Math.min(70,(right-left+bottom-top)*.88+3));
  return {x:(left+right)/2,y:(top+bottom)/2,span,rot};
}

export function setOpeningRules(sim:Sim,rules:OpeningRules) {
  const s=sim.state;
  if(!s.planning || s.tick || !s.design) throw Error('Open a building plan first.');
  const {budget,months,tasks,research,name}=rules;
  const brief='brief' in rules ? rules.brief : s.design.brief;
  const admission=rules.admission??s.admission, month=rules.month??s.startMonth;
  const staged='staged' in rules?rules.staged:s.design.staged;
  const d=readDesign({...s.design,budget,months,tasks,research,name,brief,admission,month,staged});
  if(!d)throw Error('Check the zoo name, funds and goals.');
  const view=rules.openingView===undefined?s.openingView:rules.openingView;
  if(view&&(!(view.x>=0 && view.x<=s.world.w && view.y>=0 && view.y<=s.world.h && view.span>=3.2 && view.span<=70)||
    ![view.x,view.y,view.span].every(Number.isFinite)||!Number.isInteger(view.rot)||view.rot<0||view.rot>3)){
    throw Error('Choose an opening view inside the park.');
  }
  if(JSON.stringify(s.design)===JSON.stringify(d) && s.zooName===name && s.admission===admission && s.startMonth===month &&
    JSON.stringify(view??null)===JSON.stringify(s.openingView??null)) return;
  if(view)s.openingView={x:view.x,y:view.y,span:view.span,rot:view.rot};
  else delete s.openingView;
  s.design=d;
  s.zooName=d.name;s.admission=d.admission;s.startMonth=d.month;
  sim.scenario=designScenario(d);
  s.sandbox=!tasks.length;
  s.goalsDone=tasks.map(()=>false);
  if(tasks.length)s.terms={months:sim.scenario.deadlineMonths,targets:tasks.map(t=>t.target)};
  else delete s.terms;
  (sim as SimCore).edits++;
}

export function playOpening(sim:Sim):Sim {
  if(!sim.state.planning || !sim.state.design || sim.state.tick) throw Error('Choose a building plan to open.');
  const text=saveSim(sim);
  const start=loadSim(text), s=start.state, d=s.design!;
  delete s.planning;
  s.openingPlan=text;
  // Planning purchases and demolition credits belong to the builder.
  // On opening day the owner receives the stated budget and research.
  s.freeBuild=!d.budget;
  s.money=d.budget||start.scenario.money;
  s.loan=start.scenario.loan;
  s.loanLimit=Math.max(10000,Math.round(s.loan*.00125)*1000,Math.round(s.money*.0003)*1000);
  s.ledger={};s.books=freshBooks();
  s.research={done:d.research?RESEARCH.map(r=>r.id):[...start.scenario.research],active:null,progress:0,budget:0,queue:[]};
  s.expeditions=[];
  if(!d.research) s.fossils={};
  s.sandbox=!d.tasks.length;s.goalsDone=d.tasks.map(()=>false);
  s.outcome='playing';delete s.held;
  s.messages=[];s.history=[];
  delete s.counters.rides;
  delete s.counters.rangerPins;
  delete s.counters.trailPassports;
  delete s.counters.raisedCrossings;
  delete s.counters.glassCrossings;
  delete s.counters.whaleSightings;
  delete s.counters.predatorSightings;
  delete s.counters.gliderRides;
  delete s.counters.birthsBySpecies;
  delete s.sent;s.counters.transfers=0;s.conservation=0;
  for(const e of s.exhibits){e.spent=0;e.spentLast=0;}
  for(const line of s.transport??[]) {line.started=0;line.riders=0;}
  openingRating(start as SimCore);
  if(saveSim(start).length>MAX_SAVE_CHARS) throw Error('This park is too large to fit a replay in a zoo file.');
  return start;
}

export function editOpening(sim:Sim):Sim {
  const text=sim.state.openingPlan;
  if(!text)throw Error('There is no opening plan in this game.');
  const plan=loadSim(text);
  if(!plan.state.planning||!plan.state.design) throw Error('The opening plan could not be read.');
  return plan;
}
