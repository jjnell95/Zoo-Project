// Regenerate with node tools/run.mjs tools/aurora-sound.ts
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

import { galleryLines } from '../src/sim/gallery.ts';

const n=56,d:ZooDesign={
  ...newDesign(),name:'Aurora Sound',size:n,seed:'Northern Lights',month:4,climate:'continental',region:'taiga',
  hills:17,terrain:'plain',water:0,trees:14,clearing:5,path:'boardwalk',border:null,manualPaths:true,
  brief:'Follow the blue fins between the antlers of Crown Meadow and the giants of Amber Steppe. Cross the sound under a bowhead and her calf.',
};
const draft=createSim(customGame(d,true));
const plots=([
  ['irish_elk',7,29],['bowhead_whale',14,4],['elasmotherium',33,29],
] as const).map(([id,x,y])=>{
  const {print}=habitatPrint(draft,naturePlan(draft,id))!;
  console.log(id,x,y,print.w,print.h);
  return {id,x,y,print};
});

// Two curving channels surround the glacier and meet beneath the bridges.
const sound=band([[0,21],[10,23],[18,26],[27,23],[37,26],[46,25],[56,20]],6);
const inlet=band([[26,25],[28,33],[26,41],[28,48]],3.2);
for(let y=2;y<n-1;y++)for(let x=2;x<n-2;x++){
  const t=y*n+x;
  if(!validGround(n,t)||isGate(n,t))continue;
  const wet=sound(x+.5,y+.5)||inlet(x+.5,y+.5);
  const path=y>=25&&y<=41&&[5,6,22,23,31,32,48,49].includes(x)||
    y>=23&&y<=25&&[18,19,35,36].includes(x)||
    y>=25&&y<=26&&x>=5&&x<=49||
    y>=40&&y<=41&&x>=5&&x<=49||
    y>=40&&y<=46&&x>=24&&x<=30||
    y>=46&&x>=26&&x<=29;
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
  if(e.tank){
    const routes=galleryLines(s,e,'aurora');
    const through=routes.filter(q=>q.axis==='across'&&q.linked&&q.open===2&&!q.obstacle)
      .sort((a,b)=>Math.abs(Math.floor(a.gallery.from/n)-14)-Math.abs(Math.floor(b.gallery.from/n)-14))[0];
    assert(through,'Whale gallery needs two connected entrances');
    run({type:'gallery',exhibit:e.id,gallery:through.gallery,clear:true});
    run({type:'viewPlan',exhibit:e.id,plan:{pace:'regular',inside:true}});
  }
  const views=viewSpots(s,e.id).filter(t=>connected(s,t));
  assert(views.length,e.name);
  const t=views[views.length>>1];
  hire(e.tank?'aquarist':'keeper',[t%n,Math.floor(t/n)],[e.id]);
  const arrival=plannedArrival(s,e,id);
  assert(arrival.cmd,id+' '+arrival.reason);
  run(arrival.cmd);
  // Start the pair in a shallow arc over the centre of the tunnel.
  if(e.tank)for(const [i,a] of s.d.animalsIn(e.id).entries()){
    a.z=a.pz=a.tz=i?2.37:2.64;
    a.heading=i?.82:.59;
  }
  const count=s.d.animalsIn(e.id).length;
  run({type:'standingPlan',herds:[{exhibit:e.id,species:id,plan:{keep:count,extra:'ask'}}]});
  console.log(e.name,count,suitability(s,s.d.animalsIn(e.id)[0]).score);
}
run({type:'trail',plan:{name:'Under the Ice',color:'lagoon',offer:'featured',markers:'fin',stops:st.exhibits.map(e=>e.id)}});
run({type:'growth',target:170});
for(const [i,x,y] of [[0,12,42],[1,42,42]]){
  const stage=near('encounter',x,y,6,2),id=nearestExhibit(s,stage);
  assert(id);
  hire('educator',site.outside(stage.def,stage.x,stage.y,stage.rot),[id]);
  run({type:'eventDates',dates:[{building:stage.id,next:160+i*230}]});
}
near('info_booth',25,48);
near('gift_shop',30,48);
near('trail_lodge',19,42,8,2);
near('keeper_station',4,33);
near('keeper_station',50,33);
near('vet_hospital',36,42,8,2);
near('snack_kiosk',45,42,8,2);
for(const [x,y] of [[14,19],[40,19],[18,41],[36,41]]){
  for(const def of ['restroom','refill_station','lamp','picnic_table','bin','bench'] as const)near(def,x,y,15);
  hire('groundskeeper',[x,y]);
}
hire('vet',[23,41]);

// Fireweed on the banks, evergreen stands on the slopes.
const items:{def:PropId;x:number;y:number;scale:number}[]=[];
for(let y=2;y<n-3;y++)for(let x=2;x<n-2;x++){
  if(!site.free(x,y)||waterAt(w,at(x,y)))continue;
  const roll=(k:number)=>hash2(x,y,st.seed+k);
  const bank=[-1,1,-n,n].some(i=>waterAt(w,at(x,y)+i));
  const edge=[-1,1,-n,n].some(i=>w.path[at(x,y)+i]);
  if(roll(12)>(bank?.8:edge?.47:.53))continue;
  const plants:PropId[]=bank?['sedge','dwarf_willow','granite_boulder','soft_rush']:
    edge?['fireweed','glacier_lily','juniper','bear_grass','granite_boulder']:
    ['spruce','granite_stack','mountain_hemlock','blue_spruce','larch','fireweed','dwarf_willow'];
  const def=plants[Math.floor(roll(32)*plants.length)];
  const p={def,x:x+.5,y:y+.5,scale:.84+.34*roll(84)};
  if(s.preview({type:'prop',items:[p]}).ok)items.push(p);
}
if(items.length)run({type:'prop',items,garden:true});
setOpeningRules(s,{...d,openingView:{x:28,y:23,span:33,rot:0}});
const code=await openStore().pack(saveSim(playOpening(s)));
writeFileSync('src/content/aurora-sound.zoo.txt',code+'\n');
console.log(st.zooName,st.animals.length,st.props.length,code.length);
