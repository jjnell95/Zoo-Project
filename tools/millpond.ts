// Three compact exhibit walks linked by a stream and boardwalk. Rebuild
// with node tools/run.mjs tools/millpond.ts
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import type { BuildingId, PropId, Rot } from '../src/core/types.ts';
import { WATERFOWL_IDS } from '../src/content/ids.ts';
import { newDesign, isGate, validGround, type ZooDesign } from '../src/content/zoo-design.ts';
import { createSim, loadSim, saveSim } from '../src/sim/sim.ts';
import { customGame } from '../src/sim/designer.ts';
import { openStore } from '../src/saves.ts';
import { plannedArrival } from '../src/sim/community.ts';
import { connected, viewSpots } from '../src/sim/paths.ts';
import { suitability } from '../src/sim/suitability.ts';
import { editOpening, playOpening, setOpeningRules } from '../src/sim/opening.ts';
import { frontOpen } from '../src/ui/parts.ts';
import { composeMix } from '../src/ui/planting-layout.ts';
import { parkSite } from './park-site.ts';
import { band, loose } from './starter-kit.ts';
import { nearestExhibit, program, stations } from '../src/sim/feedings.ts';
import type { NatureSpecies } from '../src/content/regions.ts';
import { layoutRow, type ExhibitRow } from '../src/sim/exhibit-row.ts';
import { naturePlan } from '../src/sim/nature-plans.ts';
import { livingPlan } from '../src/sim/natural-design.ts';

const n=56;
const d:ZooDesign={
  ...newDesign(),name:'Millpond Gardens',size:n,seed:'Kingcup',climate:'temperate',
  terrain:'plain',region:'floodplain',patches:{},path:'boardwalk',border:'rope',
  hills:7,water:0,trees:34,clearing:4,wishlist:['mallard','black_necked_swan','hooded_merganser','brown_pelican'],
  brief:'Fit a wetland zoo on a small plot. Share the side fences and build both sides of a boardwalk. Keep the water clear for the ducklings and their parents.',
};
const canvas=createSim(customGame(d,true));
function walk(name:string,x:number,y:number,width:number,wide:boolean,birds:NatureSpecies[]){
  const row:ExhibitRow={name,wide,corners:wide?'marsh':'wood',straight:false,align:1,surface:d.path,edging:d.border,plots:[]};
  for(const [i,id] of birds.entries()){
    const p=naturePlan(canvas,id);
    const side=i<birds.length/2?0:1;
    p.shape='soft';p.width=width;
    p.depth=i%2&&width<10?7:8;
    p.walk='front';p.wide=false;p.edging=d.border;p.lamps=i%2===0;
    if(id!=='nene'&&!id.includes('pelican')){
      p.canopy=i%3===2?'water_tupelo':i%3===1?'bald_cypress':'willow';
    }
    const design=livingPlan(canvas,p)?.design??p;
    row.plots.push({design,side,mirror:i%3===0});
  }
  const r=layoutRow(canvas,row);
  if(typeof r==='string')throw Error(name+' '+r);
  assert.ok(r.panels.length);
  console.log(name,r.print.w,r.print.h,r.panels.length,'panels shared');
  return {name,x,y,print:r.print};
}
const beds=[
  walk('The Reach',8,4,10,true,['canada_goose','trumpeter_swan','black_swan','black_necked_swan',
    'pelican','australian_pelican','brown_pelican','nene']),
  walk('Lily Walk',6,27,9,false,['wood_duck','hooded_merganser','mandarin_duck','mallard']),
  walk('Reed Walk',31,27,9,false,['bar_headed_goose','pintail','shoveler','ruddy_duck']),
];
const west=band([[10,12],[5,12],[4,21],[5,26],[4,31],[4,35],[7,35]],2.3);
const east=band([[46,13],[50,13],[52,19],[51,25],[51,34],[48,35]],2.36);
const stem=band([[28,53],[27,46],[28,40],[27,36],[28,32],[27,25]],2.6);
const bridge=band([[4,24],[15,24],[21,25],[30,24],[44,23],[52,24]],1.82);
const river=band([[1,19],[9,24],[18,24],[27,26],[35,25],[46,23],[55,27]],3.6);
const yard=loose(37,48,9,2,4),pools=loose(16,49,10,2,7);
const landing=band([[18,47],[23,48],[27,46],[32,47],[38,47]],2.14);
for(let y=2;y<n-1;y++)for(let x=2;x<n-2;x++){
  const t=x+n*y;
  if(!validGround(n,t)||isGate(n,t))continue;
  if(y<23&&y>12)d.patches![t]='headland';
  const water=river(x,y)||pools(x,y)||yard(x,y);
  const path=west(x,y)||east(x,y)||bridge(x,y)||stem(x,y)||landing(x,y)||y===35&&x>=22&&x<=31;
  if(path)d.marks[t]=water?'bridge':'path';
  else if(water)d.marks[t]='fresh';
  else if(y>43&&Math.abs(x-28)<12)d.marks[t]='land';
}
for(const {x,y,print:p} of beds)for(let i=0;i<p.w*p.h;i++){
  const t=x+i%p.w+n*(y+Math.floor(i/p.w));
  d.marks[t]=p.path[i]?'path':'land';
}
const sim=createSim(customGame(d,true)),s=sim.state;
const site=parkSite({sim,staff:(role,x,y)=>{site.run({type:'hire',role,x,y});}});
const {run,near}=site;
for(const {print,x,y,name} of beds){
  const start=s.exhibits.length;
  run({type:'stamp',x,y,rot:0,print});
  assert.equal(s.exhibits.length-start,print.rooms.length,name);
  for(const ex of s.exhibits.slice(start)){
    const spots=viewSpots(sim,ex.id).filter(t=>connected(sim,t));
    assert.ok(spots.length,ex.name+' has no path');
    const t=spots[spots.length>>1];
    site.hire('keeper',[t%n,Math.floor(t/n)],[ex.id]);
    const id=ex.intended!,arrival=plannedArrival(sim,ex,id);
    assert.ok(arrival.cmd,id+' '+arrival.reason);
    run(arrival.cmd);
    const care=sim.d.animalsIn(ex.id).map(a=>suitability(sim,a));
    const fit=Math.min(...care.map(q=>q.score));
    console.log(id,ex.name,Math.round(fit*10)/10,care[0].parts.filter(q=>q.score<90).map(q=>q.label+' '+Math.round(q.score)).join(' '));
  }
}

run({type:'guestLimit',limit:650});
for(const [x,y] of [[6,12],[49,12],[25,34],[30,34]]){
  const b=near('encounter',x,y,5);
  const id=nearestExhibit(sim,b);
  assert.ok(id);
  site.hire('educator',site.outside(b.def,b.x,b.y,b.rot),[id]);
  // Stagger four talks across a fortnight, with a guide for each site.
  run({type:'eventDates',dates:[{building:b.id,next:program(sim,b).next+(stations(sim).length-1)*70}]});
  console.log('Talk',sim.d.byId.exhibit(id)!.name);
}
assert.equal(new Set(stations(sim).map(b=>nearestExhibit(sim,b))).size,4);
for(const [x,y] of [[5,12],[50,13],[4,35],[51,35],[28,47]]){
  const amenities:BuildingId[]=['refill_station','bin','lamp','restroom','picnic_table',x<20?'snack_kiosk':'orchard_cart'];
  for(const id of amenities)near(id,x,y,11);
  const t=s.world.path.findIndex((p,t)=>p&&Math.hypot(x-t%n,y-Math.floor(t/n))<3);
  assert.ok(t>=0);
  site.hire('groundskeeper',[t%n,Math.floor(t/n)]);
  if(x>=28)site.hire('vet',[t%n,Math.floor(t/n)]);
}
for(const id of ['trail_lodge','forest_table','lemonade','quiet_garden'] as const)near(id,26,47);
function garden(where:(x:number,y:number)=>boolean,mix:PropId[],margin=false){
  const tiles:number[]=[];
  for(let y=3;y<n-4;y++)for(let x=3;x<n-3;x++){
    if(where(x+.5,y+.5)&&site.free(x,y))tiles.push(y*n+x);
  }
  const items=composeMix(sim,tiles,mix,margin?'margin':'layered','lush')
    .filter(p=>sim.preview({type:'prop',items:[p]}).ok);
  if(items.length)run({type:'prop',items});
}
garden((_x,y)=>y>21&&y<28||y>44,['willow','water_tupelo','royal_fern','sedge','soft_rush','iris','frogbit','water_lily','water_hawthorn'],true);
garden((x,y)=>y>=23&&y<45&&x>20&&x<34||y>44,
  ['birch','willow','royal_fern','cardinal_flower','sedge','marsh_marigold','red_clover']);
garden((x,y)=>y<24&&(x<9||x>47),['juniper','stone_pine','dune_grass','sea_oats','sea_lavender','glasswort']);
const openingView={x:41,y:12,span:17,rot:0 as Rot};
setOpeningRules(sim,{...d,openingView});
const store=openStore(),code=await store.pack(saveSim(playOpening(sim)));
const live=loadSim(await store.unpack(code));
assert.equal(saveSim(editOpening(live)),saveSim(sim));
for(const b of s.buildings)assert.ok(frontOpen(live,b),b.def);
for(const ex of s.exhibits){
  const fit=Math.min(...live.d.animalsIn(ex.id).map(a=>suitability(live,a).score));
  assert.ok(fit>=95,ex.name+' '+fit);
}
for(const id of WATERFOWL_IDS)assert.ok(s.animals.some(a=>a.species===id));
writeFileSync('src/content/millpond.zoo.txt',code+'\n');
console.log(d.name,s.animals.length,s.exhibits.length,s.props.length,code.length);
