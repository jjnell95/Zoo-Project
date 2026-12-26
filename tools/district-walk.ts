// Regenerate the editable park with node tools/run.mjs tools/district-walk.ts
// The three drawings come from the actual library. A plan, staff and
// opening camera are added in exactly the same way as Make a scenario.
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import type { Command, SetupKit } from '../src/core/types.ts';
import { SANDBOX } from '../src/content/index.ts';
import { blankPlot } from '../src/content/creative.ts';
import { openStore } from '../src/saves.ts';
import { createSim, loadSim, saveSim } from '../src/sim/sim.ts';
import { setupIssues } from '../src/sim/setup.ts';
import { plannedSpecies } from '../src/sim/adoption.ts';
import { plannedArrival } from '../src/sim/community.ts';
import { readiness } from '../src/sim/readiness.ts';
import { makePlan } from '../src/sim/remix.ts';
import { editOpening, playOpening, setOpeningRules } from '../src/sim/opening.ts';
import { frontOpen } from '../src/ui/parts.ts';
import { starters } from '../src/ui/blueprints.ts';
import { woodedValley } from './wooded-valley.ts';
import { all, any, band, disc, loose, not, rect, type Shape } from './starter-kit.ts';

const ground = blankPlot(SANDBOX);
function walk(z: SetupKit) {
  ground.setup!(z);
  const sim=z.sim, {state}=sim;
  const run=(cmd:Command)=>{
    const r=sim.apply(cmd);
    assert.ok(r.ok,cmd.type+' '+r.reason);
  };
  const south=z.entrance.y, y=south-28, path=y+14;
  const tiles=(shape:Shape)=>{
    const out:number[]=[];
    for(let j=1;j<south;j++)for(let i=2;i<94;i++)if(shape(i+.5,j+.5))out.push(i+j*z.w);
    return out;
  };
  const plant=(x:number,y:number)=>{
    const t=y*z.w+x;
    return !state.world.path[t]&&!sim.d.buildingAt[t]&&!sim.d.exhibitAt[t]&&!sim.d.propsAt.get(t)?.length;
  };
  // Leave the north of the plot open for a fourth district.
  z.paint(4,y,88,19,(x,j)=>x<34?'woodland':x>60?'prairie':j<path?'marsh':'meadow');
  const districts=starters().filter(d=>d.id.startsWith('district'));
  for(const [i,{print}] of districts.entries())run({type:'stamp',print,x:12+24*i,y,rot:0});
  // Return paths curve back to the gate around the two gardens.
  const fountain=rect(47,south-5,2,2);
  const plaza=all(any(disc(48,south-4,6.4,1.78),rect(46,south-5,4,5)),not(fountain));
  const branch=(side:number)=>band([[48,south-4],[48+side*4.7,south-7],[48+side*6,south-10],[48+side*6,path+1]],2.5);
  const loop=(side:number)=>band([[48+side*6,south-5],[48+side*17,south-6.5],
    [48+side*34,south-5],[48+side*40,south-8],[48+side*40,path+3],[48+side*36,path+1]],2.25);
  const ponds=all(rect(11,south-10,73,8),any(loose(21,south-6,7.8,2.05,3),
    loose(27,south-7,6,1.8,2),loose(71,south-6.5,8.5,2.1,6)));
  run({type:'terrain',terrain:'fresh',tiles:tiles(ponds)});
  const bridges=any(rect(12,south-13,22,13),rect(61,south-13,21,13));
  run({type:'path',path:'gravel',tiles:tiles(all(loop(-1),not(bridges))),edging:'timber'});
  run({type:'path',path:'brick',tiles:tiles(all(loop(1),not(bridges))),edging:'stone'});
  run({type:'path',path:'boardwalk',tiles:tiles(all(bridges,any(loop(-1),loop(1)))),edging:'rope'});
  run({type:'path',path:'boardwalk',tiles:tiles(all(not(fountain),any(branch(1),branch(-1)))),edging:'rope'});
  run({type:'path',path:'flagstones',tiles:tiles(plaza),edging:'stone'});
  z.building('fountain',47,south-5);
  z.building('welcome_arch',48,south-2);
  for(const side of [-1,1]){
    for(const d of [10,19,29,38]){
      const x=48+side*d;
      const lamp=tiles(loop(side)).find(t=>t%z.w===x);
      if(lamp!==undefined)z.building('lamp',x,Math.floor(lamp/z.w));
    }
  }
  for(const side of [-1,1]){
    z.building('lamp',48+side*3,south-3);
    z.building('lamp',48+side*6,south-9);
    z.building('bench',48+side*4,south-5,2);
  }
  z.building('bin',46,south-5);
  z.building('restroom',54,south-7);
  z.building('lemonade',39,south-8);
  z.building('snack_kiosk',40,south-7);
  woodedValley(z,y);
  z.scatter(7,path+2,31,7,['bamboo','giant_fern','banana','bromeliad','philodendron'],.3,plant);
  z.scatter(57,path+2,31,7,['elephant_grass','feather_grass','acacia','coneflower','poppy'],.26,plant);
  const afloat=(x:number,j:number)=>plant(x,j)&&ponds(x+.5,j+.5);
  z.scatter(12,south-10,72,8,['water_lily','reeds','lotus'],.24,afloat);
  z.scatter(8,south-7,80,6,['cinnamon_fern','iris','royal_fern','soft_rush'],1.3,
    (x,j)=>plant(x,j)&&!ponds(x+.5,j+.5)&&Math.abs(x-48)>10);
  z.scatter(9,south-6,78,5,['willow','magnolia','ginkgo','cherry'],.18,
    (x,j)=>plant(x,j)&&!ponds(x+.5,j+.5)&&Math.abs(x-48)>10);
  z.scatter(6,y,6,14,['tree_fern','banyan','banana','kapok','bamboo'],.41,plant);
  z.scatter(84,y,6,14,['sausage_tree','acacia','baobab','elephant_grass'],.28,plant);
  z.scatter(36,path+2,24,11,['iris','lavender','azalea','wild_calla','hydrangea'],.67,plant);
  for(const [i,e] of state.exhibits.entries()){
    z.staff('keeper',24+24*i,path);
    run({type:'assign',staff:state.staff.at(-1)!.id,exhibits:[e.id]});
    for(const id of plannedSpecies(e)){
      const {cmd,reason}=plannedArrival(sim,e,id);
      assert.ok(cmd,reason);
      run(cmd);
    }
  }
  z.staff('vet',47,path);
  z.staff('groundskeeper',46,south-4);
  z.staff('groundskeeper',70,path);
  z.staff('educator',45,path);
}

const name='Three Gardens';
const zoo=createSim({scenario:{...ground,size:[96,96],setup:walk,startMonth:4},zooName:name,
  climate:'temperate',seed:4201,freeBuild:true,allResearch:true});
assert.deepEqual(setupIssues(zoo),[]);
const plan=makePlan(zoo,{name,animals:true,staff:true});
setOpeningRules(plan,{...plan.state.design!,brief:'Follow the walk from Tiger Hollow through Iris Bend to Sunbird Square. Try a new exhibit on the open land to the north. Adjust the opening rules or keep building for free.',
  openingView:{x:47.5,y:plan.state.entrance.y-18.5,span:24,rot:0}});
// A normal Load should walk straight into the running park. My designs
// uses the embedded opening plan, including the hand-built riverbank.
const store=openStore(),code=await store.pack(saveSim(playOpening(plan)));
const live=loadSim(await store.unpack(code));
assert.ok(!live.state.planning);
const restored=editOpening(live);
assert.equal(restored.state.planning,true);
assert.equal(saveSim(restored)===saveSim(plan),true,'The layout changed on export');
assert.equal(live.state.animals.length,16);
assert.equal(live.state.exhibits.length,3);
for(const e of live.state.exhibits){
  const report=readiness(live,e.id)!;
  assert.deepEqual(report.rows.filter(r=>!r.done),[],e.name);
}
for(const b of live.state.buildings)assert.ok(frontOpen(live,b),b.def+' '+b.x+','+b.y);
const file=process.argv[2]||'docs/Three-Gardens.zoo.txt';
writeFileSync(file,code+'\n');
console.log(file,live.state.animals.length,'animals,',live.state.props.length,'plants and rocks');
