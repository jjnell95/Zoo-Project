// Rebuild the map, portable exhibits and editable park together.
// node tools/run.mjs tools/wildwood.ts
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { BuildingId, Command, PropId, Rot } from '../src/core/types.ts';
import { hash2 } from '../src/core/rng.ts';
import { PROPS } from '../src/content/index.ts';
import { noise, waterAt } from '../src/sim/world.ts';
import { REGIONS, regionAt, type NatureSpecies, type RegionId } from '../src/content/regions.ts';
import { newDesign, validGround, isGate, seedFrom, type ZooDesign } from '../src/content/zoo-design.ts';
import { openStore } from '../src/saves.ts';
import { createSim, loadSim, saveSim } from '../src/sim/sim.ts';
import { customGame } from '../src/sim/designer.ts';
import { naturePlan } from '../src/sim/nature-plans.ts';
import { habitatPrint } from '../src/sim/habitat-print.ts';
import { printCode, readPrintCode } from '../src/sim/blueprint-code.ts';
import { turnPrint } from '../src/sim/blueprint.ts';
import { plannedArrival } from '../src/sim/community.ts';
import { readiness } from '../src/sim/readiness.ts';
import { connected, viewSpots } from '../src/sim/paths.ts';
import { suitability } from '../src/sim/suitability.ts';
import { layout } from '../src/sim/layout.ts';
import { editOpening, playOpening, setOpeningRules } from '../src/sim/opening.ts';
import { frontOpen } from '../src/ui/parts.ts';
import { designFile, readDesignFile } from '../src/ui/design-file.ts';
import { all, any, band, disc, loose, not } from './starter-kit.ts';

const dir=process.argv[2]??'docs';
const pack=join(dir,'wildwood');
const n=72;
const design:ZooDesign={
  ...newDesign(),size:n,name:'Wildwood Reserve',seed:'Willow Burn',terrain:'plain',month:4,
  hills:29,water:0,clearing:5,trees:61,banks:'wooded',path:'gravel',border:'timber',
  wishlist:['moose','crested_porcupine','scottish_wildcat','bairds_tapir'],
  brief:'Follow the river through four landscapes. Plant shady glades for wildcats, shape a pond for moose or build a rocky den for porcupines. Set your own opening goals.',
};
// This original four-district route predates the six-biome map brush.
const wave=(f:number)=>Math.sin(2*Math.PI*f),seed=seedFrom(design.seed);
design.region='taiga';
design.patches={};
for(let y=2;y<n-1;y++)for(let x=2;x<n-2;x++){
  const tile=y*n+x;
  if(!validGround(n,tile)||isGate(n,tile))continue;
  const u=(x+.5)/n,v=(y+.5)/n;
  const west=u<.5+.032*wave(1.47*v)+.11*(noise(9*u,6*v,seed+301)-.5);
  const north=v<(west?.436:.54)+.039*wave(1.92*u)+.095*(noise(6*u,8*v,seed+302)-.5);
  if(west||north)design.patches[tile]=west?(north?'rainforest':'deciduous'):'desert';
}
const sites:[NatureSpecies,number,number,Rot][]=[
  ['moose',38,49,0],
  ['sable',56,58,1],
  ['canada_lynx',56,46,1],
  ['great_grey_owl',39,37,0],
  ['crested_porcupine',56,34,1],
  ['cape_porcupine',56,22,1],
  ['addax',39,22,0],
  ['roadrunner',56,9,1],
  ['sand_cat',40,6,0],
  ['binturong',19,6,0],
  ['brush_tailed_porcupine',6,7,3],
  ['bairds_tapir',5,20,3],
  ['fallow_deer',4,37,3],
  ['european_badger',6,53,3],
  ['scottish_wildcat',21,49,0],
];

// Use the same designer as Build first. A blueprint carries exact groups
// but no residents, so players can change them before adopting.
const canvas=createSim(customGame(design,true));
const drawings=sites.map(([species,x,y,rot])=>{
  const plan=naturePlan(canvas,species),name=plan.name;
  const made=habitatPrint(canvas,plan);
  assert.ok(made,name);
  assert.ok(made.area>=made.need,name);
  const code=printCode(made.print),print=readPrintCode(code);
  if(typeof print==='string')throw Error(name+' '+print);
  return {species,x,y,rot,code,print};
});

// The download remains a fully editable brush drawing, with an open
// island between two meanders. Only the tour has buildings and fences.
const lake=any(loose(25.4,25.7,7.8,.91,61),loose(33.7,20,4.2,.58,1),
  loose(37,9.4,3.7,.61,22),loose(35,53,2.3,.52,19));
const burn=band([[38,4],[35,18],[29,30],[34,38],[35,46],[35,53]],3.8);
const island=loose(26.8,39.9,7,1.38,31);
const wet=any(lake,burn,all(loose(26.7,39.6,9.6,1.21,3),not(island)));
const western=band([[15,7],[15,15],[16.4,18],[15,22],[15,31],[14.3,35],[15,39],[15,49],[14.7,54],[15,64]],2.26);
const eastern=band([[57,9],[57,16],[55.7,20],[57,24],[57,32],[57,42],[56.7,47],[57,55],[57,67]],2.27);
const canopy=band([[15,15],[20,16],[29,16],[34.5,14.7],[41,16],[51,16],[57,15]],2.44);
const crossing=band([[15,30],[19,32],[24,35.2],[30,36],[36,34],[41,33],[51,33],[57,31]],2.29);
const inlet=band([[15,42],[19,44],[23,45.6],[30,44.2],[35,44.6],[40,46],[49,46],[57,44]],2.42);
const south=band([[15,61],[18,60],[22,59],[30,59],[34,60.6],[40,60],[52,60],[57,61]],2.65);
const walk=any(western,eastern,canopy,crossing,inlet,south,band([[36.5,70],[36.5,65.5],[35,60]],3.15),
  disc(36.5,63.6,5.1,1.57),disc(26,38,3.3,1.74));
const hills=any(loose(10,5,7,2,1),loose(62,6,6,1.83,7),loose(7,35,3.5,2.3,4),loose(49,64,5,2.3,7));
const groves=any(band([[6,44],[6,22],[9,7],[24,4],[31,7]],3.8),
  loose(45,47.5,7.8,3.4,1),loose(35,48,2.75,.62,1),loose(26,64,5.2,2.35,4),
  loose(51,65,6.7,1.94,1),loose(49,62,4,1.89,2),loose(60,54,3.4,.35,21),
  loose(17.3,27.4,1.7,.25,3),loose(20,50,3,.5,9),loose(33.6,42.4,1.8,.62,17));
for(let y=2;y<n-1;y++)for(let x=2;x<n-2;x++){
  const i=y*n+x,u=x+.5,v=y+.5;
  if(!validGround(n,i)||isGate(n,i))continue;
  if(walk(u,v))design.marks[i]=wet(u,v)?'bridge':'path';
  else if(wet(u,v))design.marks[i]='fresh';
  else if(hills(u,v))design.marks[i]='rise';
  else if(groves(u,v))design.marks[i]='forest';
}
for(const {print,rot,x,y} of drawings){
  const p=turnPrint(print,rot);
  for(let i=0;i<p.w*p.h;i++){
    const t=(y+Math.floor(i/p.w))*n+x+i%p.w;
    if(p.soil[i])delete design.marks[t];
    if(p.path[i])design.marks[t]='path';
  }
}
const map=designFile(design),imported=readDesignFile(map);
assert.deepEqual(imported,design);
const plan=createSim(customGame(imported,true));
const {state}=plan;
const run=(cmd:Command)=>{
  const r=plan.apply(cmd);
  const which=cmd.type==='stamp'?cmd.print.name:cmd.type==='prop'?cmd.type:JSON.stringify(cmd);
  assert.ok(r.ok,which+' '+r.reason);
};

for(const {print,x,y,rot,species} of drawings){
  run({type:'stamp',x,y,print,rot});
  const ex=state.exhibits.at(-1)!;
  const spots=viewSpots(plan,ex.id);
  assert.ok(spots.length,ex.name+' has no viewing path');
  const spot=spots[Math.floor(spots.length/2)];
  run({type:'hire',role:'keeper',x:spot%n,y:Math.floor(spot/n)});
  run({type:'assign',staff:state.staff.at(-1)!.id,exhibits:[ex.id]});
  const arrival=plannedArrival(plan,ex,species);
  assert.ok(arrival.cmd,ex.name+' '+arrival.reason);
  run(arrival.cmd);
}
// A small arrival square, a café on the island and picnic stops on
// the far side leave the rest of the riverbank open for new exhibits.
const services:[BuildingId,number,number,Rot?][]=[
  ['welcome_arch',36,68],['gift_shop',30,64,3],['snack_kiosk',31,62,3],
  ['lemonade',41,62,1],['sponsor',44,61,2],['restroom',28,60,2],
  ['bin',34,63],['bench',33,64,1],['bench',39,64,3],
  ['rainforest_cafe',24,40,2],['smoothie',29,37,1],['picnic_table',28,39,2],
  ['bin',25,38],['bench',23,37,1],['restroom',26,42],
  ['lemonade',17,20,1],['ice_cream_cart',55,35,3],
  ['taco_truck',47,17,2],['soda_fountain',52,17,2],['restroom',53,17,2],
  ['picnic_table',45,17,2],['picnic_table',46,17,2],
];
for(const [def,x,y,rot=0] of services)run({type:'building',def,x,y,rot});
for(const [x,y] of [[35,67],[37,67],[32,63],[40,63],[25,36],[27,39],[17,15],[19,33],[34,15],[34,44],[55,31],[55,60]])
  run({type:'building',def:'lamp',x,y,rot:0});
for(const [x,y] of [[35,65],[26,38],[15,21],[52,16],[56,39]])
  run({type:'hire',role:'groundskeeper',x,y});
for(const [x,y] of [[35,60],[24,36],[57,28],[43,16]]){
  run({type:'hire',role:'vet',x,y});
  run({type:'hire',role:'educator',x,y});
}
// Drifts of the same species run along the walks. Leave a low shoulder
// beside the boardwalks and a gap in front of the animal windows.
const flowers:Partial<Record<RegionId,PropId[]>>={
  taiga:['bilberry','twinflower','reindeer_lichen','heather','fireweed','dwarf_willow'],
  rainforest:['birds_nest_fern','bromeliad','red_ginger','jewel_orchid','philodendron'],
  deciduous:['bluebell','maidenhair','foxglove','hazel','snowdrop','wild_rose'],
  desert:['dune_grass','welwitschia','sandstone_slab','thorn_scrub','torch_aloe','desert_rose'],
};
const items:Extract<Command,{type:'prop'}>['items']=[];
for(let y=3;y<n-3;y++)for(let x=3;x<n-3;x++){
  const t=y*n+x,w=state.world;
  if(w.path[t]||waterAt(w,t)||plan.d.propsAt.has(t)||plan.d.exhibitAt[t]||plan.d.buildingAt[t])continue;
  const id=regionAt(design,t)!,dry=id==='desert',r=(k:number)=>hash2(x,y,739+k);
  const edge=[t-1,t+1,t-n,t+n].some(i=>w.path[i]);
  const fence=[t-1,t+1,t-n,t+n].some(i=>plan.d.exhibitAt[i]);
  const lush=noise(x/3.6,y/3.6,31);
  const scatter=(edge||fence?.26:.025)+(lush-.35)*.75;
  if(r(9)>scatter*(dry?.61:1.18))continue;
  const tree=!edge&&r(11)<(dry?.12:.31)+(fence?.12:0);
  const set=tree?REGIONS[id].canopy:flowers[id]!;
  const pick=Math.min(.999,.78*noise(x/3,y/3,83)+.22*r(1));
  const def=set[Math.floor(pick*set.length)],big=PROPS[def].size===2;
  const count=big||PROPS[def].kind==='rock'?1:1+Math.floor(r(14)*2.5);
  const q=Math.floor(4*r(8));
  for(let k=0;k<count;k++){
    const corner=(q+k)%4;
    items.push({def,x:x+(big?.5:.25+.5*(corner&1)),y:y+(big?.5:.25+.5*(corner>>1))});
  }
}
run({type:'prop',items});
setOpeningRules(plan,{...design,openingView:{x:44.5,y:55,span:20,rot:0}});
const store=openStore(),code=await store.pack(saveSim(playOpening(plan)));
const live=loadSim(await store.unpack(code));
assert.equal(saveSim(editOpening(live))===saveSim(plan),true);
state.world.path.forEach((p,i)=>{if(p)assert.ok(connected(live,i),'Path at '+i%n+','+Math.floor(i/n));});
for(const b of live.state.buildings)assert.ok(frontOpen(live,b),b.def+' '+b.x+','+b.y);
for(const ex of live.state.exhibits){
  const reports=readiness(live,ex.id)!.rows.filter(row=>!row.done);
  const issues=layout(live,ex.id).filter(f=>f.key==='spring'||f.key==='door');
  const fit=Math.min(...live.d.animalsIn(ex.id).map(a=>suitability(live,a).score));
  assert.deepEqual(reports,[],ex.name);
  assert.deepEqual(issues,[],ex.name);
  assert.ok(fit>=98,ex.name+' '+fit);
  assert.ok(viewSpots(live,ex.id).some(i=>connected(live,i)),ex.name);
  console.log(ex.name,fit);
}
mkdirSync(pack,{recursive:true});
for(const {species,code} of drawings)writeFileSync(join(pack,species.replaceAll('_','-')+'.blueprint.txt'),code+'\n');
writeFileSync(join(dir,'Wildwood-Reserve.zoodesign.json'),map+'\n');
writeFileSync(join(dir,'Wildwood-Reserve.zoo.txt'),code+'\n');
if(!process.argv[2])writeFileSync('src/content/wildwood.zoo.txt',code+'\n');
console.log(state.animals.length,'residents,',state.props.length,'plants and rocks,',code.length,'bytes.');
