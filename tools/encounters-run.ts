// Two full months on opening rules, then a save-and-replay and a packed copy.
import { readFileSync,writeFileSync,mkdirSync } from 'node:fs';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import { openStore } from '../src/saves.ts';
import { inGrounds } from '../src/sim/admissions.ts';
import { birdNumbers } from '../src/sim/aviary.ts';
import { saveSim,loadSim } from '../src/sim/sim.ts';

const store=openStore(),dir=process.argv[2]||'.tmp/encounters';
mkdirSync(dir,{recursive:true});
const sim=loadSim(await store.unpack(readFileSync('src/content/wild-encounters.zoo.txt','utf8')));
const s=sim.state,walk=s.exhibits.find(e=>e.aviary)!,station=s.buildings.find(b=>b.feeding?.deck)!;
const episodes=new Map<string,Set<string>>(),eaten=new Set<number>(),initial=s.animals.map(a=>a.id),history=[];
let visitors=0,groups=0,full=0,maxInside=0,photo=0,entered=0,crossed=0;
const exportAs=async(name:string)=>writeFileSync(join(dir,name+'.zoo.txt'),(await store.pack(saveSim(sim)))+'\n');
for(let tick=1;tick<=1200;tick++){
  sim.step();
  for(const a of s.animals){
    if(!episodes.has(a.species))episodes.set(a.species,new Set());
    episodes.get(a.species)!.add(a.act);
    if(a.ateAt)eaten.add(a.id);
  }
  const {here,capacity}=birdNumbers(sim,walk);
  assert.ok(here<=capacity);
  maxInside=Math.max(here,maxInside);
  const count=inGrounds(s);
  if(count>visitors){visitors=count;groups=s.guests.length;}
  if(station.feeding!.deck!.queue.length===2)full++;
  if(!photo&&tick>160&&station.feeding!.deck!.phase==='eating'){
    await exportAs('acacia');photo=tick;
  }
  if(tick===304)await exportAs('afternoon');
  if(tick%600===0){
    const record=walk.watchingLast?.gallery;
    entered+=record?.entered??0;crossed+=record?.crossed??0;
    const row={tick,visitors:count,groups:s.guests.length,residents:s.animals.length,neverAte:initial.filter(id=>!eaten.has(id)),
      lowestHappiness:Math.min(...s.animals.map(a=>a.happiness)),ill:s.animals.filter(a=>a.sick).length,
      deaths:s.counters.deaths,escapes:s.counters.escapes,walk:record,handovers:station.feeding!.deck!.total,
      seen:s.exhibits.map(e=>[e.name,e.watchingLast?.saw??0])};
    console.log(row);history.push(row);
  }
}
const copy=loadSim(await store.unpack(await store.pack(saveSim(sim))));
assert.ok(saveSim(sim)===saveSim(copy),'Reopened state');
for(let i=0;i<100;i++){sim.step();copy.step();}
assert.ok(saveSim(sim)===saveSim(copy),'Continuation');
const report={history,peak:{visitors,groups},full,maxInside,photo,entered,crossed,episodes:Object.fromEntries([...episodes].map(([k,v])=>[k,[...v]]))};
console.log(JSON.stringify(report));
writeFileSync(join(dir,'encounters.json'),JSON.stringify(report,null,2));
assert.ok(history.every(row=>row.deaths+row.escapes===0));
assert.ok(history.at(-1)!.neverAte.length===0);
assert.ok(crossed>0&&station.feeding!.deck!.total>0);
assert.ok(sim.apply({type:'crowd',size:'packed'}).ok&&sim.apply({type:'guestLimit',limit:1000}).ok);
for(let i=0;i<3600&&inGrounds(s)<998;i++)sim.step();
console.log('At capacity',inGrounds(s),s.guests.length,s.animals.length,s.staff.length,s.props.length,s.buildings.length);
assert.ok(inGrounds(s)>950);
await exportAs('encounters-1000');
