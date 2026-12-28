// Rebuild Lantern Bay Zoo with node tools/run.mjs tools/lantern-bay.ts.
// The same plans, reef designer and building tools are available to players.
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import type { PropId, SpeciesId } from '../src/core/types.ts';
import { newDesign, isGate, validGround, type ZooDesign } from '../src/content/zoo-design.ts';
import { openStore } from '../src/saves.ts';
import { createSim, loadSim, saveSim } from '../src/sim/sim.ts';
import { customGame } from '../src/sim/designer.ts';
import { editOpening, playOpening, setOpeningRules } from '../src/sim/opening.ts';
import { plannedArrival } from '../src/sim/community.ts';
import { habitatPrint, newEnclosure } from '../src/sim/habitat-print.ts';
import { naturePlan } from '../src/sim/nature-plans.ts';
import { livingPlan } from '../src/sim/natural-design.ts';
import { arrangeReef } from '../src/sim/arrange-exhibit.ts';
import { turnPrint } from '../src/sim/blueprint.ts';
import { nearestExhibit } from '../src/sim/feedings.ts';
import { connected, viewSpots } from '../src/sim/paths.ts';
import { suitability } from '../src/sim/suitability.ts';
import { frontOpen } from '../src/ui/parts.ts';
import { composeMix } from '../src/ui/planting-layout.ts';
import { parkSite } from './park-site.ts';
import { band, loose } from './starter-kit.ts';

const n=40;
const d:ZooDesign={
  ...newDesign(),name:'Lantern Bay Zoo',size:n,seed:'Paper lanterns',climate:'temperate',
  terrain:'plain',region:'deciduous',patches:{},path:'boardwalk',border:'timber',
  hills:5,water:0,trees:28,clearing:4,wishlist:['emperor_angelfish','firefish','red_panda','river_otter'],
  brief:'Take the glass tunnels through two reefs, then cross the brook to meet red pandas, beavers and giant otters. Build a new stop on either trail.',
};
const canvas=createSim(customGame(d,true));
const woods=([['river_otter',2],['red_panda',16],['beaver',27]] as const).map(([id,x])=>{
  const plan=naturePlan(canvas,id);
  const layout=livingPlan(canvas,plan)?.layout??habitatPrint(canvas,plan)!;
  return {x,y:16-layout.print.h,print:layout.print,ids:[id],rot:0 as const};
});
function reef(x:number,name:string,style:'channel'|'islets',groups:[SpeciesId,number,number][]){
  const ids=groups.map(([id])=>id);
  const q=newEnclosure(canvas,ids[0]);
  q.name=name;q.width=10;q.depth=8;q.shape='soft';q.walk='front';q.wide=true;
  q.surface=d.path;q.edging=d.border;q.lamps=true;q.variation=x===6?4:7;
  q.neighbors=ids.slice(1);
  q.groups=Object.fromEntries(groups.map(([id,females,males])=>[id,{females,males,youngFemales:0,youngMales:0}]));
  const bed=arrangeReef(canvas,q,habitatPrint(canvas,q)!,style);
  if(typeof bed==='string')throw Error(name+' '+bed);
  return {x,y:24,print:bed.layout.print,ids,rot:2 as const};
}
const tanks=[
  reef(6,'Emperor Passage','channel',[['emperor_angelfish',1,0],['powder_blue_tang',0,1],['foxface',1,1]]),
  reef(24,'Firefish Cove','islets',[['firefish',1,1],['sixline_wrasse',0,1],['banggai_cardinal',2,2]]),
];
const brook=band([[2,20],[8,19],[15,20],[20,18],[28,19],[37,17]],2.65);
const pool=loose(9,20,4.6,1.9,6),lagoon=loose(31,20,5,1.6,1);
const boardwalk=band([[5,15],[4,21],[4,29]],2.3);
const bend=band([[35,15],[36,20],[35,24],[35,29]],2.3);
const entry=band([[20,37],[19,31],[20,25]],3);
const bridges=[band([[17,15],[16,20],[16,24]],2.2),band([[23,15],[24,20],[23,24]],2.2)];
for(let y=2;y<n-1;y++)for(let x=2;x<n-2;x++){
  const t=x+y*n;
  if(!validGround(n,t)||isGate(n,t))continue;
  const water=(brook(x,y)||pool(x,y)||lagoon(x,y))&&!(x>=18&&x<22&&y>=20);
  const path=boardwalk(x,y)||bend(x,y)||bridges.some(f=>f(x,y))||entry(x,y)||
    (y===14||y===15||y===24||y===25||y===29)&&x>=4&&x<=35;
  if(path)d.marks[t]=water?'bridge':'path';
  else if(water)d.marks[t]='fresh';
  else if(y>15&&y<35)d.marks[t]='land';
}
for(const {x,y,print,rot} of [...woods,...tanks]){
  const p=turnPrint(print,rot);
  for(let i=0;i<p.w*p.h;i++){
    d.marks[x+i%p.w+n*(y+Math.floor(i/p.w))]=p.path[i]?'path':'land';
  }
}
const sim=createSim(customGame(d,true)),s=sim.state;
const site=parkSite({sim,staff:(role,x,y)=>{site.run({type:'hire',role,x,y});}});
const {run,near}=site;
const forest:number[]=[],coral:number[]=[];
for(const {x,y,print,rot,ids} of [...woods,...tanks]){
  run({type:'stamp',x,y,print,rot});
  const ex=s.exhibits.at(-1)!;
  const spots=viewSpots(sim,ex.id).filter(t=>connected(sim,t));
  assert.ok(spots.length,ex.name);
  const t=spots[spots.length>>1];
  site.hire(ex.tank?'aquarist':'keeper',[t%n,Math.floor(t/n)],[ex.id]);
  for(const id of ids){
    const arrival=plannedArrival(sim,ex,id);
    assert.ok(arrival.cmd,id+' '+arrival.reason);
    run(arrival.cmd);
  }
  if(ex.tank){
    const from=29*n+x;
    run({type:'gallery',exhibit:ex.id,gallery:{from,to:from+9,style:x===6?'brass':'lagoon'}});
    run({type:'viewPlan',exhibit:ex.id,plan:{pace:'regular',inside:true}});
    coral.push(ex.id);
  }else forest.push(ex.id);
}
run({type:'trail',plan:{name:'Lantern Reef',color:'lagoon',offer:'featured',stops:coral,markers:'fin'}});
run({type:'trail',plan:{name:'Little Paws',color:'fern',offer:'featured',stops:forest,markers:'paw'}});
run({type:'guestLimit',limit:280});

run({type:'building',def:'balloon_safari',x:18,y:20,rot:0});
near('track_lab',25,16,5,2);
near('panda_buns',18,16,4,2);
near('firefly_glade',10,16,5,2);
for(const [x,y,next] of [[6,16,160],[32,16,360]]){
  const b=near('encounter',x,y,4,2);
  const exhibit=nearestExhibit(sim,b);
  assert.ok(exhibit);
  site.hire('educator',site.outside(b.def,b.x,b.y,b.rot),[exhibit]);
  run({type:'eventDates',dates:[{building:b.id,next}]});
}
for(const [x,y] of [[5,24],[34,24],[20,15],[20,30]]){
  for(const id of ['refill_station','restroom','bin','lamp','picnic_table'] as const)near(id,x,y,10);
  site.hire('groundskeeper',[x,y]);
}
for(const [id,x,y] of [['lemonade',16,33],['coral_nursery',22,31],['orchard_cart',33,23],['photo_booth',13,23]] as const)near(id,x,y);
site.hire('vet',[20,24]);
site.hire('vet',[20,15]);
function garden(where:(x:number,y:number)=>boolean,mix:PropId[],margin=false){
  const tiles:number[]=[];
  for(let y=3;y<n-3;y++)for(let x=3;x<n-3;x++){
    if(where(x+.5,y+.5)&&site.free(x,y))tiles.push(y*n+x);
  }
  const items=composeMix(sim,tiles,mix,margin?'margin':'layered','lush')
    .filter(p=>sim.preview({type:'prop',items:[p]}).ok);
  if(items.length)run({type:'prop',items});
}
garden((_x,y)=>y>16&&y<24,['willow','iris','sedge','soft_rush','water_lily','marsh_marigold','frogbit'],true);
garden((_x,y)=>y>=24,['fan_palm','tree_fern','bromeliad','maidenhair','hibiscus','monstera']);
garden((_x,y)=>y<24,['birch','royal_fern','cardinal_flower','red_clover','sedge']);
const openingView={x:20,y:23,span:23,rot:0};
setOpeningRules(sim,{...d,openingView});
const store=openStore(),code=await store.pack(saveSim(playOpening(sim)));
const live=loadSim(await store.unpack(code));
assert.equal(saveSim(editOpening(live)),saveSim(sim));
for(const b of live.state.buildings)assert.ok(frontOpen(live,b),b.def);
for(const e of live.state.exhibits){
  const animals=live.d.animalsIn(e.id);
  const care=Math.min(...animals.map(a=>suitability(live,a).score));
  console.log(e.name,animals.length,care);
  assert.ok(care>=90,e.name);
}
writeFileSync('src/content/lantern-bay.zoo.txt',code+'\n');
console.log(d.name,s.animals.length,s.exhibits.length,s.props.length,code.length);
