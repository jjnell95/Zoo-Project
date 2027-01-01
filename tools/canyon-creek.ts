// Regenerate with node tools/run.mjs tools/canyon-creek.ts
import { writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import type { PropId } from '../src/core/types.ts';
import { isGate, newDesign, validGround, type ZooDesign } from '../src/content/zoo-design.ts';
import { hash2 } from '../src/core/rng.ts';
import { openStore } from '../src/saves.ts';
import { createSim, saveSim } from '../src/sim/sim.ts';
import { customGame } from '../src/sim/designer.ts';
import { playOpening, setOpeningRules } from '../src/sim/opening.ts';
import { naturePlan } from '../src/sim/nature-plans.ts';
import { habitatPrint } from '../src/sim/habitat-print.ts';
import { plannedArrival } from '../src/sim/community.ts';
import { connected, viewSpots } from '../src/sim/paths.ts';
import { nearestExhibit } from '../src/sim/feedings.ts';
import { suitability } from '../src/sim/suitability.ts';
import { waterAt } from '../src/sim/world.ts';
import { parkSite } from './park-site.ts';
import { band } from './starter-kit.ts';

const n=40,d:ZooDesign={
  ...newDesign(),name:'Canyon Creek',size:n,seed:'Painted Arroyo',month:3,climate:'arid',region:'desert',
  hills:19,terrain:'plain',water:0,trees:12,clearing:5,path:'flagstones',border:'stone',manualPaths:true,
  brief:'Follow the ochre paw prints past the jackrabbits and across the creek. Look for a bobcat kitten, a pair of ringtails and a covey of quail.',
};
const draft=createSim(customGame(d,true));
const plots=([
  ['jackrabbit',5,30],['bobcat',5,14],['ringtail',23,14],['gambels_quail',23,30],
] as const).map(([id,x,last])=>{
  const {print}=habitatPrint(draft,naturePlan(draft,id))!;
  return {id,x,y:last-print.h+1,print};
});

// The two banks meet at the bridges. The plaza at the foot of the
// bridges lets visitors cut across to the other side or return to the gate.
const creek=band([[1,18],[7,17],[13,18.5],[19,17],[24,17.5],[30,18.5],[35,16.5],[39,16]],2.2);
for(let y=2;y<n-1;y++)for(let x=2;x<n-2;x++){
  const t=y*n+x;
  if(!validGround(n,t)||isGate(n,t))continue;
  const wet=creek(x+.5,y+.5);
  const path=x>=5&&x<=32&&[13,14,29,30].includes(y)||
    y>=14&&y<=30&&[17,18,21,22].includes(x)||
    y>=30&&y<=33&&x>=17&&x<=22||
    y>=33&&x>=18&&x<=21;
  if(path)d.marks[t]=wet?'bridge':'path';
  else if(wet)d.marks[t]='fresh';
  else if(y>=4)d.marks[t]='land';
}
for(const {x,y,print:p} of plots)for(let i=0;i<p.w*p.h;i++){
  const t=x+i%p.w+n*(y+Math.floor(i/p.w));
  d.marks[t]=p.path[i]?'path':'land';
}
const s=createSim(customGame(d,true)),st=s.state,w=st.world;
const site=parkSite({sim:s,staff:(role,x,y)=>{site.run({type:'hire',role,x,y});}});
const {run,near,hire,at}=site;
for(const {id,x,y,print} of plots){
  run({type:'stamp',x,y,rot:0,print});
  const e=st.exhibits.at(-1)!;
  const views=viewSpots(s,e.id).filter(t=>connected(s,t));
  assert(views.length,e.name);
  const t=views[views.length>>1];
  hire('keeper',[t%n,Math.floor(t/n)],[e.id]);
  const arrival=plannedArrival(s,e,id);
  assert(arrival.cmd,id+' '+arrival.reason);
  run(arrival.cmd);
  const count=s.d.animalsIn(e.id).length;
  run({type:'standingPlan',herds:[{exhibit:e.id,species:id,plan:{keep:count,extra:'ask'}}]});
  console.log(e.name,count,suitability(s,s.d.animalsIn(e.id)[0]).score);
}
run({type:'trail',plan:{name:'Canyon Tracks',color:'ochre',offer:'featured',markers:'paw',stops:st.exhibits.map(e=>e.id)}});
run({type:'growth',target:170});
for(const [i,x,y] of [[0,9,31],[1,28,15]]){
  const stage=near('encounter',x,y,7,2),id=nearestExhibit(s,stage);
  assert(id);
  hire('educator',site.outside(stage.def,stage.x,stage.y,stage.rot),[id]);
  run({type:'eventDates',dates:[{building:stage.id,next:160+i*230}]});
}
near('info_booth',16,34);
near('gift_shop',22,34);
near('ranger_club',24,31,8,2);
near('trail_lodge',14,31,8,2);
near('keeper_station',13,15,8,2);
near('keeper_station',23,24);
near('vet_hospital',28,31,8,2);
near('mist_arch',19,32);
near('lemonade',10,15,8,2);
near('snack_kiosk',29,31,8,2);
for(const [x,y] of [[17,14],[22,30]]){
  for(const def of ['restroom','refill_station','lamp','picnic_table','bin','bench'] as const)near(def,x,y,12);
  hire('groundskeeper',[x,y]);
}
hire('vet',[18,30]);

// Cactus groups on the dry shelves give way to reeds at the water.
const items:{def:PropId;x:number;y:number;scale:number}[]=[];
for(let y=2;y<n-3;y++)for(let x=2;x<n-2;x++){
  if(!site.free(x,y)||waterAt(w,at(x,y)))continue;
  const roll=(k:number)=>hash2(x,y,st.seed+k);
  const bank=[-1,1,-n,n].some(i=>waterAt(w,at(x,y)+i));
  const edge=[-1,1,-n,n].some(i=>w.path[at(x,y)+i]);
  if(roll(12)>(bank?.8:edge?.47:.53))continue;
  const plants:PropId[]=bank?['sedge','palo_verde','granite_boulder','soft_rush']:
    edge?['blanket_flower','opuntia','yucca','palo_verde','blue_grama']:
    ['sandstone_slab','saguaro','palo_verde','ocotillo','opuntia','yucca','dune_grass'];
  const def=plants[Math.floor(roll(32)*plants.length)];
  const p={def,x:x+.5,y:y+.5,scale:.84+.34*roll(84)};
  if(s.preview({type:'prop',items:[p]}).ok)items.push(p);
}
if(items.length)run({type:'prop',items,garden:true});
setOpeningRules(s,{...d,openingView:{x:17,y:24,span:21,rot:0}});
const code=await openStore().pack(saveSim(playOpening(s)));
writeFileSync('src/content/canyon-creek.zoo.txt',code+'\n');
console.log(st.zooName,st.animals.length,st.props.length,code.length);
