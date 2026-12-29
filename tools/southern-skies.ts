// Build a fresh playable tour with the same commands and planning tools
// as the game. Rebuild with node tools/run.mjs tools/southern-skies.ts.
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import type { PropId, Rot } from '../src/core/types.ts';
import { newDesign, isGate, validGround, type ZooDesign } from '../src/content/zoo-design.ts';
import { openStore } from '../src/saves.ts';
import { createSim, loadSim, saveSim } from '../src/sim/sim.ts';
import { customGame } from '../src/sim/designer.ts';
import { editOpening, playOpening, setOpeningRules } from '../src/sim/opening.ts';
import { plannedArrival } from '../src/sim/community.ts';
import { habitatPrint, newEnclosure } from '../src/sim/habitat-print.ts';
import { naturePlan, type PlanSpecies } from '../src/sim/nature-plans.ts';
import { turnPrint } from '../src/sim/blueprint.ts';
import { nearestExhibit } from '../src/sim/feedings.ts';
import { connected, viewSpots } from '../src/sim/paths.ts';
import { suitability } from '../src/sim/suitability.ts';
import { frontOpen } from '../src/ui/parts.ts';
import { composeMix } from '../src/ui/planting-layout.ts';
import { parkSite } from './park-site.ts';
import { band, loose } from './starter-kit.ts';

const n=56;
const d:ZooDesign={
  ...newDesign(),name:'Southern Skies',size:n,seed:'Three bridges',month:3,climate:'temperate',
  terrain:'plain',region:'patagonia',path:'gravel',border:'timber',manualPaths:true,
  hills:10,water:0,trees:24,clearing:6,wishlist:['guanaco','lesser_rhea','patagonian_mara','southern_pudu','culpeo'],
  brief:'Walk the steppe, cross the river and look for a condor. Try the Junior ranger club quiz or keep a wildlife print. The Park office opens the gate a little at a time.',
};
const canvas=createSim(customGame(d,true));
const locations:[PlanSpecies|'andean_condor',number,number,Rot][]=[
  ['andean_condor',5,8,0],['cougar',20,6,0],['culpeo',35,6,0],
  ['southern_pudu',4,20,3],['black_necked_swan',41,20,1],
  ['lesser_rhea',3,34,0],['patagonian_mara',18,35,0],['guanaco',31,33,0],
];
const sites=locations.map(([id,x,y,rot])=>{
  const p=id==='andean_condor'?{...newEnclosure(canvas,id),name:'Condor Crags'}:naturePlan(canvas,id);
  if(id==='cougar')p.name='Puma Pass';
  if(id==='black_necked_swan')p.name='Mirror Lake';
  return {x,y,rot,id,print:habitatPrint(canvas,p)!.print};
});
const river=band([[2,24],[9,24],[16,23],[23,24],[31,25],[36,23],[44,24],[53,23]],2.63);
const pools=[loose(25,24,5.6,1.64,5),loose(38,24,4.21,1.51,7)];
for(let y=2;y<n-1;y++)for(let x=2;x<n-2;x++){
  const t=x+y*n;
  if(!validGround(n,t)||isGate(n,t))continue;
  const wet=river(x,y)||pools.some(f=>f(x,y));
  const path=(y===15||y===16)&&x>=5&&x<=46 ||
    (y===30||y===31)&&x>=2&&x<=47 ||
    (y===43||y===44)&&x>=2&&x<=47 ||
    y>=15&&y<=30&&[13,14,27,28,41,42].includes(x) ||
    y>=30&&y<=44&&[2,46,47].includes(x) ||
    y>=30&&x>=28&&x<=30 ||
    y>=44&&y<48&&x>=26&&x<=31;
  if(path)d.marks[t]=wet?'bridge':'path';
  else if(wet)d.marks[t]='fresh';
  else if(y>=14&&y<=49)d.marks[t]='land';
  else if(y<=4&&x>4&&x<51&&((x-6)%13===0))d.marks[t]='summit';
}
for(const {x,y,rot,print} of sites){
  const p=turnPrint(print,rot);
  for(let i=0;i<p.w*p.h;i++)d.marks[x+i%p.w+n*(y+Math.floor(i/p.w))]=p.path[i]?'path':'land';
}
const sim=createSim(customGame(d,true)),s=sim.state;
const site=parkSite({sim,staff:(role,x,y)=>{site.run({type:'hire',role,x,y});}});
const {run,near}=site;
for(const {x,y,rot,print,id} of sites){
  run({type:'stamp',x,y,rot,print});
  const e=s.exhibits.at(-1)!;
  const views=viewSpots(sim,e.id).filter(t=>connected(sim,t));
  assert.ok(views.length,e.name);
  const t=views[views.length>>1];
  site.hire('keeper',[t%n,Math.floor(t/n)],[e.id]);
  const arrival=plannedArrival(sim,e,id);
  assert.ok(arrival.cmd,id+' '+arrival.reason);
  run(arrival.cmd);
  // No surprise transfers. The player can raise the size of any herd later.
  const initial=sim.d.animalsIn(e.id).length;
  run({type:'standingPlan',herds:[{exhibit:e.id,species:id,plan:{keep:initial,extra:'ask'}}]});
}
const stops=(...index:number[])=>index.map(i=>s.exhibits[i].id);
run({type:'trail',plan:{name:'Steppe Safari',color:'ochre',offer:'featured',stops:stops(7,6,5),markers:'paw'}});
run({type:'trail',plan:{name:'River to Ridge',color:'fern',offer:'featured',stops:stops(3,0,1,2,4),markers:'leaf'}});
run({type:'growth',target:500});
near('steppe_kitchen',31,27,5);
near('wildlife_studio',25,32,5,2);
near('ranger_club',31,17,3,2);
near('tea_garden',18,28,4);
near('quiet_garden',34,17,4,2);
for(const [x,y,next] of [[11,45,120],[36,45,260],[17,17,420]]){
  const b=near('encounter',x,y,5,2);
  const exhibit=nearestExhibit(sim,b);
  assert.ok(exhibit);
  site.hire('educator',site.outside(b.def,b.x,b.y,b.rot),[exhibit]);
  run({type:'eventDates',dates:[{building:b.id,next}]});
}
for(const [x,y] of [[10,16],[43,15],[19,30],[40,31],[22,43],[43,44]]){
  for(const def of ['bin','lamp','bench','refill_station'] as const)near(def,x,y,6);
  site.hire('groundskeeper',[x,y]);
}
for(const [x,y] of [[15,17],[40,17],[32,45],[25,45]])near('keeper_station',x,y,6);
near('vet_hospital',28,17,5);
near('info_booth',26,49);
near('first_aid',31,48);
for(const [x,y] of [[12,17],[41,17],[22,28],[36,28],[17,45],[39,45]]){
  near('restroom',x,y,8);
  near('bin',x,y,6);
  near('picnic_table',x,y,6);
  if(y!==28)near('orchard_cart',x,y,8);
}
near('flower_arch',28,47);
near('balloon_cart',25,17);
near('gazebo',39,28);
near('gift_shop',9,45);
near('coffee',38,28);
near('mist_arch',28,33);
site.hire('keeper',[28,30]);
site.hire('vet',[28,16]);
site.hire('vet',[28,44]);

function plant(low:number,high:number,mix:PropId[],shore=false) {
  const tiles:number[]=[];
  for(let y=low;y<=high;y++)for(let x=3;x<n-3;x++)if(site.free(x,y))tiles.push(y*n+x);
  const items=composeMix(sim,tiles,mix,shore?'margin':'layered',shore?'lush':'light')
    .filter(p=>sim.preview({type:'prop',items:[p]}).ok);
  if(items.length)run({type:'prop',items});
}
plant(20,28,['lenga','sedge','iris','soft_rush','calafate','water_lily','bracken'],true);
plant(3,19,['lenga','calafate','granite_boulder','boulder','lupine','coiron']);
plant(29,51,['lenga','pampas','calafate','coiron','lupine','granite_boulder']);
setOpeningRules(sim,{...d,openingView:{x:29,y:32,span:25,rot:0}});
const store=openStore(),code=await store.pack(saveSim(playOpening(sim)));
const live=loadSim(await store.unpack(code));
assert.equal(saveSim(editOpening(live)),saveSim(sim));
for(const b of live.state.buildings)assert.ok(frontOpen(live,b),b.def+' '+b.x+' '+b.y);
for(const e of live.state.exhibits){
  const animals=live.d.animalsIn(e.id);
  const care=Math.min(...animals.map(a=>suitability(live,a).score));
  console.log(e.name,animals.length,care.toFixed(1));
  assert.ok(care>=90,e.name);
}
writeFileSync('src/content/southern-skies.zoo.txt',code+'\n');
console.log(d.name,s.animals.length,s.exhibits.length,s.props.length,code.length);
