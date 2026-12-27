// Rebuild the two opening plans with the same commands as Build first.
// node tools/run.mjs tools/redwood-bay.ts
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import type { BuildingId,Rot,SpeciesId,StaffRole } from '../src/core/types.ts';
import { newDesign,validGround,isGate,type ZooDesign } from '../src/content/zoo-design.ts';
import { createSim,loadSim,saveSim } from '../src/sim/sim.ts';
import { openStore } from '../src/saves.ts';
import { customGame } from '../src/sim/designer.ts';
import { newEnclosure,habitatPrint } from '../src/sim/habitat-print.ts';
import { arrangeReef } from '../src/sim/arrange-exhibit.ts';
import { turnPrint } from '../src/sim/blueprint.ts';
import { plannedArrival } from '../src/sim/community.ts';
import { connected,viewSpots } from '../src/sim/paths.ts';
import { suitability } from '../src/sim/suitability.ts';
import { layout } from '../src/sim/layout.ts';
import { editOpening,playOpening,setOpeningRules } from '../src/sim/opening.ts';
import { frontOpen } from '../src/ui/parts.ts';
import { parkSite } from './park-site.ts';
import { band,loose } from './starter-kit.ts';

const bay:SpeciesId[][]=[
  ['kestrel','andean_condor','california_condor','amur_leopard','american_kestrel'],
  ['jacksons_chameleon','ground_pangolin','mole_rat','thorny_devil','echidna'],
  ['sumatran_rhino','emerald_boa','mata_mata','tuatara','raccoon'],
  ['javan_rhino','gaboon_viper','crab_raccoon','kiwi','box_turtle'],
  ['saltwater_crocodile','frogfish','walrus','brown_pelican','triceratops'],
  ['spectacled_caiman','clownfish','anglerfish','axolotl','australian_pelican'],
];
const legends:SpeciesId[][]=[['sasquatch','yeti'],['jackalope','nessie']];

async function build(rows:SpeciesId[][],myth=false){
  const n=myth?40:96,centre=n/2,ys=myth?[18]:[17,45,73];
  const d:ZooDesign={
    ...newDesign(),name:myth?'The Hidden Glen':'Redwood Bay',size:n,seed:myth?'Four stories':'The headwaters',
    terrain:'plain',region:'redwoods',patches:{},path:'gravel',border:'timber',hills:16,water:0,trees:32,clearing:4,
    wishlist:myth?['sasquatch','yeti','jackalope','nessie']:['walrus','california_condor','amur_leopard','axolotl'],
    brief:myth?'Four creatures from folklore share a hidden valley. Change the stories, the habitats or the land itself.':
      'Start at the walrus cove. Follow the boardwalk past the reef, then head inland to a pair of rhino glades and the condors above the redwoods.',
  };
  const canvas=createSim(customGame(d,true));
  const trail=(x:number,y:number)=>y+Math.round(1.3*Math.sin((x-centre)/11+y/9));
  // Each pair of banks faces onto one continuous walk. Leave enough
  // space between them for a creek, for planting and for later changes.
  const drawings=rows.flatMap((row,i)=>row.map((id,j)=>{
    const draft=newEnclosure(canvas,id);
    draft.surface=d.path;
    draft.edging=d.border;
    if(id==='walrus')draft.name='Tusk Cove';
    if(id==='california_condor')draft.name='Condor Rim';
    if(id==='clownfish')draft.name='Anemone Channel';
    if(id==='amur_leopard')draft.name='Birch Bluff';
    if(id==='nessie')draft.name='Loch Ness';
    if(['axolotl','frogfish','clownfish','nessie'].includes(id)){
      draft.width+=2;draft.depth++;
    }
    const start=habitatPrint(canvas,draft)!;
    assert.ok(start,id);
    let print=start.print;
    if(['clownfish','frogfish','axolotl','nessie'].includes(id)){
      const bed=arrangeReef(canvas,draft,start,id==='frogfish'?'islets':id==='axolotl'?'lagoon':'channel');
      if(typeof bed==='string')throw Error(id+' '+bed);
      print=bed.layout.print;
    }
    const rot:Rot=i%2?2:0,p=turnPrint(print,rot);
    const cx=myth?10+j*19:12+j*18,cy=trail(cx,ys[Math.floor(i/2)]);
    const x=cx-Math.floor(p.w/2),y=i%2?cy+2:cy-p.h;
    return {print,p,x,y,rot,id,cx,cy};
  }));
  const shore=loose(19,60,10,.4,42),lake=loose(77,32,12,.37,51);
  const delta=band([[19,60],[27,59],[40,60],[54,58],[72,60],[94,58]],2.6);
  const link=band([[centre,n-2],[centre,n-6],[centre-9,n-11],[centre-9,ys.at(-1)!]],2.6);
  for(let y=2;y<n-1;y++)for(let x=2;x<n-2;x++){
    const i=y*n+x;
    if(!validGround(n,i)||isGate(n,i))continue;
    const biome=myth?(y<17?(x<20?'redwoods':'sierra'):x<20?'desert':'taiga'):
      y<14?'sierra':x<40&&y>31&&y<58?'rainforest':y>19&&y<30&&x>42?'desert':'redwoods';
    if(biome!==d.region)d.patches![i]=biome;
    const water=!myth&&(delta(x,y)||shore(x,y)||lake(x,y));
    const cross=ys.some(v=>Math.abs(y-trail(x,v))<=1&&x>=4&&x<n-4);
    const north=!myth&&y>=16&&y<=74&&(x===4||x===n-5||Math.abs(x-39)<1.4||Math.abs(x-57)<1.4);
    if(cross||north||(myth?x===20&&y>=17:link(x,y)))d.marks[i]=water?'bridge':'path';
    else if(water)d.marks[i]='fresh';
    else if(y===3&&x>n*.25&&x<n*.82)d.marks[i]='summit';
  }
  for(const {p,x,y} of drawings)for(let i=0;i<p.h*p.w;i++){
    const t=x+i%p.w+(y+Math.floor(i/p.w))*n;
    d.marks[t]=p.path[i]?'path':'land';
  }
  const sim=createSim(customGame(d,true)),s=sim.state;
  const site=parkSite({sim,staff:(role,x,y)=>{site.run({type:'hire',role,x,y});}});
  const {run,near}=site;
  for(const {print,x,y,rot,id} of drawings){
    try{run({type:'stamp',x,y,rot,print});}catch(e){throw Error(id+' '+x+','+y+' '+e);}
    const ex=s.exhibits.at(-1)!;
    const spots=viewSpots(sim,ex.id).filter(t=>connected(sim,t));
    assert.ok(spots.length,id+' has no connected view');
    const t=spots[Math.floor(spots.length/2)];
    site.hire(ex.tank?'aquarist':'keeper',[t%n,Math.floor(t/n)],[ex.id]);
    const arrival=plannedArrival(sim,ex,id);
    assert.ok(arrival.cmd,id+' '+arrival.reason);
    run(arrival.cmd);
    if(id==='triceratops')site.hire('paleontologist',[t%n,Math.floor(t/n)],[ex.id]);
  }
  const shops:[BuildingId,number,number][]=[
    ['trail_lodge',centre+2,n-6],['orchard_cart',centre-3,n-5],['refill_station',centre,n-4],
    ['forest_table',centre+3,n-6],['bin',centre-1,n-4],
  ];
  if(!myth)shops.push(['coral_nursery',36,74],['fossil_gallery',75,75],['paleo_lab',78,76],['mist_arch',42,72]);
  for(const [id,x,y] of shops)near(id,x,y);
  for(const y of ys){
    const x=myth?20:39;
    for(const id of ['quiet_garden','forest_table','lemonade','refill_station','orchard_cart','bin','lamp'] as const)
      near(id,x,y);
    for(const role of ['vet','educator','groundskeeper'] as StaffRole[])site.hire(role,[x,trail(x,y)]);
    if(!myth){
      for(const id of ['trail_lodge','forest_table','snack_kiosk','lemonade','bin','lamp'] as const)near(id,60,y);
      site.hire('groundskeeper',[57,trail(57,y)]);
    }
  }
  const openingView={x:myth?21:47,y:myth?17:70,span:myth?27:22,rot:0 as Rot};
  setOpeningRules(sim,{...d,openingView});
  const store=openStore(),code=await store.pack(saveSim(playOpening(sim)));
  const live=loadSim(await store.unpack(code));
  assert.ok(saveSim(editOpening(live))===saveSim(sim));
  s.world.path.forEach((p,t)=>{if(p)assert.ok(connected(live,t),'path '+t%n+','+Math.floor(t/n));});
  for(const b of s.buildings)assert.ok(frontOpen(live,b),b.def);
  for(const ex of s.exhibits){
    const fit=Math.min(...live.d.animalsIn(ex.id).map(a=>suitability(live,a).score));
    assert.ok(fit>=94,ex.name+' '+fit);
    assert.deepEqual(layout(live,ex.id).filter(f=>f.key==='door'||f.key==='spring'),[],ex.name);
  }
  writeFileSync('src/content/'+(myth?'glen':'redwood-bay')+'.zoo.txt',code+'\n');
  console.log(d.name,s.animals.length,s.exhibits.length,s.props.length,code.length);
}
await build(bay);
await build(legends,true);
