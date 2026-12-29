// Prepare real mid-action saves for tools/reserve-frames.mjs.
// node tools/run.mjs tools/reserve-actions.ts .tmp/actions
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import type { Animal, PropId, Sim, SpeciesId } from '../src/core/types.ts';
import { openStore } from '../src/saves.ts';
import { saveSim, loadSim } from '../src/sim/sim.ts';
import { spawnAnimal } from '../src/sim/animals.ts';
import { diveAt } from '../src/core/dive.ts';
import { activeToy } from '../src/core/enrichment.ts';
import { box, build, field, must, yard } from '../test/fixture-people.ts';

const store=openStore(),out=process.argv[2]||'.tmp/actions';
mkdirSync(out,{recursive:true});
const list:{name:string;id:number;species:SpeciesId;act:string;tick:number;orbit:number[];zoom:number}[]=[];
const saves:Promise<void>[]=[];
function scene(species:SpeciesId,sloped=false){
  const s=field({freeBuild:true}),tank=species==='atlantic_horseshoe_crab',coast=species==='humboldt_penguin',sky=species==='quetzalcoatlus';
  yard(s,8,9,18,15,tank?'tank_glass':'rampart',tank||coast?'sand':sky?'lawn':'jungle');
  if(sloped)must(s,{type:'sculpt',op:'raise',tiles:box(s,9,10,7,6)});
  if(coast||species==='lowland_tapir'){
    must(s,{type:'terrain',terrain:coast?'salt':'fresh',tiles:box(s,16,12,8,7)});
  }
  const ids:PropId[]=tank?['seagrass','sponge','kelp','sea_fan']:coast?['boulder','bluestem','sandstone_slab','juniper']:
    sky?['ginkgo','cycad','horsetail','giant_fern']:['strangler_fig','monstera','birds_nest_fern','giant_fern'];
  let i=0;
  for(const [x,y] of [[11,11],[12,11],[10,13],[13,11],[10,17],[11,16],[14,10],[10,20],[12,20],[17,10],[19,11],[23,10],[23,20],[21,20]]){
    const q=s.apply({type:'prop',items:[{def:ids[i++%ids.length],x:x+.5,y:y+.5,rot:i*.95%6.28}]});
    if(!q.ok&&!s.state.props.length)throw new Error(ids[0]+' '+q.reason);
  }
  const a=spawnAnimal(s,species,'m',sky?17:13.5,sky?16:14.5,{ageYears:8});
  const step=(n:number)=>{for(let i=0;i<n;i++)s.step();};
  const request=(key:string)=>must(s,{type:'animalActivity',id:a.id,key});
  const wait=(ready:(a:Animal)=>boolean,n=520)=>{
    for(let i=0;i<n&&!ready(a);i++)s.step();
    assert(ready(a),species+' '+a.act+' '+a.plan+' at '+s.state.tick);
  };
  const snap=(name:string,orbit=[0,0],zoom=1)=>record(s,a,name,orbit,zoom);
  return {s,a,step,request,wait,snap};
}
function record(s:Sim,a:Animal,name:string,orbit:number[],zoom:number){
  const raw=saveSim(s),copy=loadSim(raw);
  assert.equal(copy.d.byId.animal(a.id)!.act,a.act);
  list.push({name,id:a.id,species:a.species,act:a.act,tick:s.state.tick,orbit,zoom});
  saves.push(store.pack(raw).then(code=>{writeFileSync(join(out,name+'.zoo.txt'),code);}));
}
{
  const {a,step,request,wait,snap}=scene('humboldt_penguin');
  request('dive');wait(a=>!!diveAt(a,a.actUntil-50));
  step(13);snap('01-below-surface',[-61,19],.86);
  step(12);snap('02-porpoising',[5,-52],.632);
}
{
  const {request,wait,snap}=scene('lowland_tapir',true);
  snap('03-bank',[-41,31],.91);
  request('dip');wait(a=>a.act==='swim');
  snap('04-pool',[74,18],.772);
}
{
  const {s,a,wait,snap,step}=scene('tufted_capuchin',true);
  const toy=build(s,'puzzle_feeder',18,14);
  must(s,{type:'invite',id:a.id,building:toy.id});
  wait(a=>!!activeToy(s,a));
  step(7);snap('05-barrel',[0,27],.752);
  step(27);snap('06-kernel',[92,11],1.204);
  step(18);snap('06-taste',[-52,18],1.306);
}
{
  const {s,a,request,wait,snap,step}=scene('black_howler');
  build(s,'climbing_pole',15,14);build(s,'climbing_pole',19,14);
  request('call');step(20);snap('07-call',[-64,38],1.04);
  wait(a=>a.act!=='roar');
  if(!a.aloft&&s.preview({type:'animalActivity',id:a.id,key:'climb'}).ok)request('climb');
  wait(a=>a.aloft?.way==='rope',3200);
  step(17);snap('08-canopy',[-19,31],.53);
}
{
  const {request,snap,step}=scene('atlantic_horseshoe_crab');
  request('walkBed');step(18);snap('09-shield',[-51,-40],1.06);
  step(24);snap('10-bottom',[31,37],.74);
}
{
  const {s,a,request,snap,step}=scene('quetzalcoatlus');
  snap('11-folded',[-29,44],.978);
  request('flight');
  const start=s.state.tick,n=a.actUntil-start;
  const to=(p:number)=>step(Math.round(n*p)+start-s.state.tick);
  to(.17);snap('12-launch',[-36,27],.96);
  to(.47);snap('13-crossing',[-96,-106],1.12);
  to(.89);snap('14-flare',[59,12],.965);
}
await Promise.all(saves);
writeFileSync(join(out,'index.json'),JSON.stringify(list,null,2));
console.log(list.map(item=>item.name+' '+item.act+' t'+item.tick).join('\n'));

