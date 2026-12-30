// node tools/run.mjs tools/lodge-run.ts [output] [saved park]
// Run the actual opening for 30 days, without player intervention.
// A second, separate run raises the manual crowd setting for benchmarking.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import {openStore} from '../src/saves.ts';
import {inGrounds,people} from '../src/sim/admissions.ts';
import {saveSim,loadSim} from '../src/sim/sim.ts';
import {suitability} from '../src/sim/suitability.ts';
import {spawnGroup} from '../src/sim/guests.ts';
import {dinnerViews,seatedAt} from '../src/sim/terrace.ts';
import {fromTable} from '../src/sim/terrace.ts';
import {frontOpen} from '../src/ui/parts.ts';
import {gateTiles,groundRoute} from '../src/sim/staff-nav.ts';
import {viewLine,viewsOf} from '../src/sim/views.ts';
import {TICKS_PER_DAY,DOLLARS} from '../src/core/types.ts';

const dir=process.argv[2]??'.tmp/lodge-verify',file=process.argv[3]??'src/content/coast-redwood.zoo.txt';
const store=openStore(),sim=loadSim(await store.unpack(readFileSync(file,'utf8'))),z=sim.state;
mkdirSync(dir,{recursive:true});
const save=async(name:string,data=saveSim(sim))=>writeFileSync(join(dir,name+'.zoo.txt'),(await store.pack(data))+'\n');
const terrace=z.buildings.find(b=>b.def==='cedar_terrace')!;
const byHabitat=z.exhibits.map(e=>{
  const herd=sim.d.animalsIn(e.id),gate=gateTiles(sim,e),route=groundRoute(sim,gate.in,e.foodAt,false);
  assert.equal(e.feedingSpot,e.foodAt);assert.ok(route);
  const scores=herd.map(a=>suitability(sim,a).score);
  const locations=viewsOf(sim,e.id);
  return {name:e.name,area:e.tiles.length,animals:herd.length,arrivalMin:Math.min(...scores),gate,route,foodAt:e.foodAt,view:viewLine(sim,e.id),
    viewpoints:locations.length,initialFood:e.food,initialDirt:e.dirt,refilled:[] as number[],cleaned:[] as number[],
    actions:new Set<string>(),peakDirt:e.dirt,minFood:e.food,minSatiation:100,minHealth:100,allSightings:0,ate:new Set<number>()};
});
assert(z.buildings.every(b=>frontOpen(sim,b)));
const initialView=dinnerViews(sim,terrace);
const dayZero={name:z.zooName,map:z.world.w,props:z.props.length,buildings:z.buildings.length,staff:z.staff.length,
  district:z.districts?.[0].name,linked:z.districts?.[0].buildings.length,rail:initialView.outlook,open:initialView.door.open};
const diners=new Set<number>(),withSight=new Set<number>(),peopleInSeats=new Map<number,number>();
let best=0,bestPose='',peak=0,peakGroups=0,maxTables=0,maxLine=0,maxLitter=0,ill=0,peakTick=0,full=0,indoor=0;
const start=z.animals.map(a=>a.id);
let lunchTick=0,maxQueuedGroups=0,added=0,swept=0;
let previous=z.world.litter.slice();
for(let tick=1;tick<=30*TICKS_PER_DAY;tick++){
  const last=z.exhibits.map(e=>({food:e.food,dirt:e.dirt}));
  sim.step();
  for(let i=0;i<z.exhibits.length;i++){
    const e=z.exhibits[i],summary=byHabitat[i];
    const herd=sim.d.animalsIn(e.id);
    if(e.food>last[i].food+.001)summary.refilled.push(tick);
    if(last[i].dirt-e.dirt>.1)summary.cleaned.push(tick);
    summary.peakDirt=Math.max(summary.peakDirt,e.dirt);
    summary.minFood=Math.min(summary.minFood,e.food);
    for(const a of herd){
      summary.actions.add(a.act);
      if(a.ateAt)summary.ate.add(a.id);
      summary.minSatiation=Math.min(summary.minSatiation,a.hunger);
      summary.minHealth=Math.min(summary.minHealth,a.health);
      if(a.sick)ill++;
    }
  }
  const heads=inGrounds(z);
  if(heads>peak){peak=heads;peakGroups=z.guests.length;peakTick=tick;}
  let litter=0;
  for(let i=0;i<previous.length;i++){
    const now=z.world.litter[i];
    if(!previous[i]&&now)added++;
    if(previous[i]&&!now)swept++;
    if(now)litter++;
  }
  maxLitter=Math.max(maxLitter,litter);
  previous.set(z.world.litter);
  const seated=z.guests.filter(g=>seatedAt(terrace,g));
  assert.ok(seated.length<=4);
  let observing=0;
  for(const g of seated){
    const slot=g.visit!.slot;diners.add(g.id);peopleInSeats.set(g.id,people(g));
    if(g.visit!.seen.length)withSight.add(g.id);
    if(fromTable(sim,terrace,slot).length)observing++;
  }
  maxTables=Math.max(maxTables,seated.length);
  if(seated.length===4)full++;
  if(seated.length)indoor++;
  const line=z.guests.filter(g=>g.goal.type==='building'&&g.goal.id===terrace.id&&g.state==='use'&&g.visit?.line);
  assert(line.length<=6);
  maxQueuedGroups=Math.max(maxQueuedGroups,line.length);
  maxLine=Math.max(maxLine,line.reduce((n,g)=>n+people(g),0));
  const rank=seated.length*18+observing*6+Math.min(terrace.queue,6)+Math.min(1,heads/300);
  if(seated.length&&rank>best){best=rank;bestPose=saveSim(sim);lunchTick=tick;}
}
const habitats=byHabitat.map(({actions,ate,...q},i)=>{
  const e=z.exhibits[i];return {...q,actions:[...actions],ate:ate.size,remainingFood:e.food,remainingDirt:e.dirt,
    allSightings:e.watchingLast?.saw??0,day30Min:Math.min(...sim.d.animalsIn(e.id).map(a=>suitability(sim,a).score))};
});
const report={dayZero,days:z.tick/TICKS_PER_DAY,ticks:z.tick,peak,peakGroups,peakTick,guests:inGrounds(z),groups:z.guests.length,habitats,
  initialResidents:start.length,residents:z.animals.length,stillHere:start.filter(id=>sim.d.byId.animal(id)).length,
  births:z.counters.births,illAnimalTicks:ill,deaths:z.counters.deaths,escapes:z.counters.escapes,
  litter:{newSites:added,clearedSites:swept,peak:maxLitter,end:z.world.litter.filter(Boolean).length},
  dining:{lunchTick,maxQueuedGroups,groupsSeated:diners.size,peopleSeated:[...peopleInSeats.values()].reduce((a,b)=>a+b,0),groupsSaw:withSight.size,
    occupiedTicks:indoor,fullTicks:full,maxTables,maxLinePeople:maxLine,paidMeals:terrace.used,receipts:terrace.incomeLast*DOLLARS},
  services:z.buildings.filter(b=>b.used||['quiet_garden','cedar_hide','tree_house','coffee'].includes(b.def)).map(b=>({def:b.def,x:b.x,y:b.y,uses:b.used})),
  restored:false,continued:0,followUpMinSatiation:100,followUpMinHealth:100,followUpDeaths:0,followUpEscapes:0,
  firstMealPending:z.animals.filter(a=>!a.ateAt).map(a=>({id:a.id,name:a.name,hunger:a.hunger,activity:a.plan??a.act,ateAt:0}))};
console.log(JSON.stringify(report));
if(bestPose)await save('lunch',bestPose);
await save('day30');
const fork=loadSim(await store.unpack(await store.pack(saveSim(sim))));
assert.ok(saveSim(fork)===saveSim(sim),'Exact tick 600 reload');
report.restored=true;
// Keep the day-30 report intact. The second five-day observation checks
// the next feeding cycle for residents still satiated at the checkpoint.
for(const mark of [100,200]){
  while(report.continued<mark){
    sim.step();fork.step();
    report.continued++;
    for(const row of report.firstMealPending){
      const a=sim.d.byId.animal(row.id);
      assert(a,'Resident must still be present');
      if(!row.ateAt){
        assert.ok(a.hunger>=40,'Check the path to the first meal for '+row.name);
        if(a.ateAt)row.ateAt=a.ateAt;
      }
    }
    for(const a of sim.state.animals){
      report.followUpMinSatiation=Math.min(report.followUpMinSatiation,a.hunger);
      report.followUpMinHealth=Math.min(report.followUpMinHealth,a.health);
    }
  }
  assert.ok(saveSim(fork)===saveSim(sim),mark+' more ticks match');
}
report.followUpDeaths=z.counters.deaths-report.deaths;
report.followUpEscapes=z.counters.escapes-report.escapes;
assert.equal(report.followUpDeaths+report.followUpEscapes,0);
assert.equal(report.followUpMinHealth,100,'All original residents should stay healthy after reload');
assert.ok(start.every(id=>sim.d.byId.animal(id)?.ateAt),'Every original resident should have eaten');
writeFileSync(join(dir,'lodge.json'),JSON.stringify(report,null,2));
assert.equal(report.deaths+report.escapes,0);
assert.equal(report.stillHere,start.length);
assert.ok(habitats.every(h=>h.refilled.length&&h.cleaned.length&&h.minSatiation>=40));
assert.ok(report.firstMealPending.every(a=>a.ateAt>report.ticks));
for(const kind of ['quiet_garden','cedar_hide','tree_house','coffee']){
  const sites=report.services.filter(s=>s.def===kind);assert(sites.length&&sites.every(b=>b.uses>0),kind);
}
assert.ok(report.dining.groupsSaw>0&&report.dining.receipts>0);
assert(sim.apply({type:'crowd',size:'packed'}).ok&&sim.apply({type:'guestLimit',limit:1000}).ok);
// Stress only. Two habitats do not draw a thousand people unaided.
// Generate a scheduled rush of genuine parties through the turnstiles.
// No change to their route, prices, actions, capacities or staff response.
for(let t=0;t<850&&inGrounds(z)<998;t++){
  for(let i=0;i<2;i++)spawnGroup(sim);
  sim.step();
}
console.log('Crowd fixture',z.tick,inGrounds(z),z.guests.length,z.animals.length,z.staff.length,z.props.length,z.buildings.length);
assert(inGrounds(z)>=980&&inGrounds(z)<=1000);
await save('lodge-1000');

