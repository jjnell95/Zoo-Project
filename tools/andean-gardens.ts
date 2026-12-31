// Rebuild the playable Andes & Pacific opening with ordinary game
// commands. Run with node tools/run.mjs tools/andean-gardens.ts.
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import type { PropId, Rot } from '../src/core/types.ts';
import { ANDEAN_ANIMALS } from '../src/content/ids.ts';
import { isGate, newDesign, validGround, type ZooDesign } from '../src/content/zoo-design.ts';
import { openStore } from '../src/saves.ts';
import { createSim, loadSim, saveSim } from '../src/sim/sim.ts';
import { customGame } from '../src/sim/designer.ts';
import { editOpening, playOpening, setOpeningRules } from '../src/sim/opening.ts';
import { plannedArrival } from '../src/sim/community.ts';
import { habitatPrint } from '../src/sim/habitat-print.ts';
import { naturePlan } from '../src/sim/nature-plans.ts';
import { turnPrint } from '../src/sim/blueprint.ts';
import { nearestExhibit } from '../src/sim/feedings.ts';
import { connected, viewSpots } from '../src/sim/paths.ts';
import { suitability } from '../src/sim/suitability.ts';
import { glasshouseBonus } from '../src/sim/garden-visits.ts';
import { frontOpen } from '../src/ui/parts.ts';
import { composeMix } from '../src/ui/planting-layout.ts';
import { parkSite } from './park-site.ts';
import { band, loose } from './starter-kit.ts';

const n=56;
const d:ZooDesign={
  ...newDesign(),name:'Andean Gardens',size:n,seed:'Sun and mist',month:3,climate:'temperate',
  terrain:'plain',region:'andes',path:'flagstones',border:'timber',manualPaths:true,
  hills:10,water:0,trees:34,clearing:6,wishlist:[...ANDEAN_ANIMALS],
  brief:'Look for pink flamingos across the lily ponds. Follow the paw prints up to Antler Ridge, stop for lunch in the market and see what your guests learned at the tide lab.',
};
const sketch=createSim(customGame(d,true));
const sites: [typeof ANDEAN_ANIMALS[number],number,number,Rot][]=[
  ['huemul',5,4,0],['southern_viscacha',23,6,0],['kodkod',36,5,0],
  ['darwins_fox',38,17,1],['chilean_flamingo',36,32,0],['south_american_sea_lion',4,30,0]
];
const yards=sites.map(([id,x,y,rot])=>({
  id,x,y,rot,print:habitatPrint(sketch,naturePlan(sketch,id))!.print,
}));
const courts=[
  ['market_square',24,18],['tide_court',8,19],['glasshouse_walk',24,32]
] as const;

const brook=band([[2,23],[9,26],[19,28],[27,27],[34,28],[44,30],[53,29]],1.85);
const pools=[loose(8,27,6.5,2.2,5),loose(16,18,4.5,1.83,6),
  loose(11,47,6,2.4,8),loose(44,47,7,2.6,2)];
for(let y=2;y<n-1;y++)for(let x=2;x<n-2;x++) {
  const t=x+y*n;
  if(!validGround(n,t)||isGate(n,t))continue;
  const wet=brook(x,y)||pools.some(f=>f(x,y));
  const path=(y===14||y===15)&&x>=5&&x<=46 ||
    (y===21||y===22)&&x>=5&&x<=39 ||
    (y===27||y===28)&&x>=11&&x<=39 ||
    (y===42||y===43)&&x>=5&&x<=48 ||
    y>=14&&y<=21&&[5,6,27,28,38,39].includes(x) ||
    y>=22&&y<=28&&[11,12,38,39].includes(x) ||
    y>=14&&y<=42&&[20,21,34,35].includes(x) ||
    y>=22&&x>=27&&x<=29 ||
    y>=43&&y<=48&&x>=25&&x<=31;
  d.marks[t]=path?(wet?'bridge':'path'):wet?'fresh':'land';
  if(y===2&&[7,8,21,22,26,40,41,45].includes(x))d.marks[t]='summit';
  if(x===51&&y>7&&y<16)d.marks[t]='foothills';
}
for(const {x,y,rot,print} of yards){
  const p=turnPrint(print,rot);
  for(let i=0;i<p.w*p.h;i++)d.marks[x+i%p.w+n*(y+Math.floor(i/p.w))]=p.path[i]?'path':'land';
}
for(const [,x,y] of courts)for(let j=0;j<7;j++)for(let i=0;i<9;i++)d.marks[x+i+n*(y+j)]='land';

const sim=createSim(customGame(d,true)),s=sim.state;
const site=parkSite({sim,staff:(role,x,y)=>{site.run({type:'hire',role,x,y});}});
const {run,near}=site;
for(const [place,x,y] of courts)run({type:'place',place,x,y,rot:0});
for(const {x,y,rot,print,id} of yards){
  run({type:'stamp',x,y,rot,print});
  const e=s.exhibits.at(-1)!;
  const views=viewSpots(sim,e.id).filter(t=>connected(sim,t));
  assert.ok(views.length,e.name);
  const t=views[views.length>>1];
  site.hire('keeper',[t%n,Math.floor(t/n)],[e.id]);
  const arrival=plannedArrival(sim,e,id);
  assert.ok(arrival.cmd,id+' '+arrival.reason);
  run(arrival.cmd);
  const keep=sim.d.animalsIn(e.id).length;
  run({type:'standingPlan',herds:[{exhibit:e.id,species:id,plan:{keep,extra:'ask'}}]});
}
const trail=(...indices:number[])=>indices.map(i=>s.exhibits[i].id);
run({type:'trail',plan:{name:'Andean Heights',color:'ochre',offer:'featured',stops:trail(0,1,2),markers:'paw'}});
run({type:'trail',plan:{name:'Pacific Gardens',color:'fern',offer:'featured',stops:trail(5,4,3),markers:'leaf'}});
run({type:'growth',target:500});
near('info_booth',25,47);
near('flower_arch',28,44);
near('wildlife_studio',37,44,6,2);
near('ranger_club',19,44,6,2);
near('steppe_kitchen',16,15,13,2);
near('tea_garden',23,39,4);
near('spring_washrooms',32,45);
near('spring_washrooms',6,16);
for(const [x,y,next] of [[16,44,120],[42,44,260],[24,16,420]]){
  const b=near('encounter',x,y,6,2);
  const exhibit=nearestExhibit(sim,b);
  assert.ok(exhibit);
  site.hire('educator',site.outside(b.def,b.x,b.y,b.rot),[exhibit]);
  run({type:'eventDates',dates:[{building:b.id,next}]});
}
for(const [x,y] of [[9,14],[42,15],[20,22],[38,27],[12,43],[43,43]]){
  for(const def of ['bin','lamp','bench','refill_station'] as const)near(def,x,y,6);
  site.hire('groundskeeper',[x,y]);
}
for(const [x,y] of [[19,15],[39,16],[21,43],[35,43]])near('keeper_station',x,y,7);
near('vet_hospital',32,15,6);
near('first_aid',30,48);
near('tide_lab',34,38,6);
near('orchid_court',36,16,5);
for(const [x,y] of [[12,16],[42,15],[22,26],[36,29],[17,44],[39,44]]){
  near('bin',x,y,6);
  near('picnic_table',x,y,6);
  if(y>40)near('orchard_cart',x,y,8);
}
near('gift_shop',23,46);
near('coffee',39,15);
near('mist_arch',28,31);
site.hire('keeper',[27,28]);
site.hire('vet',[20,15]);
site.hire('vet',[29,42]);

function plant(low:number,high:number,mix:PropId[],shore=false) {
  const tiles:number[]=[];
  for(let y=low;y<=high;y++)for(let x=3;x<n-3;x++)if(site.free(x,y))tiles.push(y*n+x);
  const items=composeMix(sim,tiles,mix,shore?'margin':'layered',shore?'lush':'light')
    .filter(p=>sim.preview({type:'prop',items:[p]}).ok);
  if(items.length)run({type:'prop',items});
}
plant(16,49,['sedge','iris','water_lily','soft_rush','firebush','copihue','lenga'],true);
plant(3,19,['lenga','calafate','mountain_puya','granite_boulder','coiron','inca_lily']);
plant(20,50,['lenga','firebush','inca_lily','copihue','mountain_puya','lupine','granite_boulder']);
setOpeningRules(sim,{...d,openingView:{x:31,y:36,span:24,rot:0}});
const store=openStore(),code=await store.pack(saveSim(playOpening(sim)));
const live=loadSim(await store.unpack(code));
assert.equal(saveSim(editOpening(live)),saveSim(sim));
for(const b of live.state.buildings){
  assert.ok(frontOpen(live,b),b.def+' '+b.x+' '+b.y);
  if(b.def==='cloud_glasshouse')assert.equal(glasshouseBonus(live,b),6);
}
for(const e of live.state.exhibits) {
  const animals=live.d.animalsIn(e.id);
  const care=Math.min(...animals.map(a=>suitability(live,a).score));
  console.log(e.name,animals.length,care.toFixed(1));
  assert.ok(care>=90,e.name);
}
live.state.world.path.forEach((v,i)=>{if(v)assert.ok(connected(live,i),'path '+[i%n,Math.floor(i/n)]);});
writeFileSync('src/content/andean-gardens.zoo.txt',code+'\n');
console.log(d.name,s.animals.length,s.exhibits.length,s.props.length,code.length);
