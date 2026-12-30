// node tools/run.mjs tools/park-study.ts PARK REPORT.json [days] [checkpoint]
// Observe a real saved park without edits or forced arrivals. No names, no
// guest histories, and no save data in the report. A checkpoint is optional.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {TICKS_PER_DAY,TICKS_PER_MONTH} from '../src/core/types.ts';
import {loadSim,saveSim} from '../src/sim/sim.ts';
import {openStore} from '../src/saves.ts';
import {gateLimit,inGrounds,people,visitorMood} from '../src/sim/admissions.ts';
import {angry} from '../src/sim/guest-feedback.ts';
import {sightingStats} from '../src/sim/visiting.ts';
import {parkCheck} from '../src/sim/park-office.ts';

const [file,out,length='180',checkpoint]=process.argv.slice(2),days=Number(length);
assert(file&&out&&Number.isSafeInteger(days)&&days>0&&days<=3600);
assert.notEqual(resolve(file),resolve(out),'Choose a different file for the report');
const store=openStore(),s=loadSim(await store.unpack(readFileSync(file,'utf8').trim())),st=s.state;
assert(!st.planning,'Choose an open park');
const initial={tick:st.tick,staff:st.staff.length,animals:st.animals.length,buildings:st.buildings.length,
  exhibits:st.exhibits.length,props:st.props.length,deaths:st.counters.deaths,escapes:st.counters.escapes,
  target:st.growth?.target,maps:st.explorerMaps,posts:!!st.reliefPosts};
const snapshots=[],months=[],gates=[],seen=new Set<number>();
const causes:Record<string,number>=Object.create(null);
s.on('death',({cause})=>{causes[cause]=(causes[cause]??0)+1;});
let births=0,minFed=100,minHealth=100,maxDirt=0;
s.on('birth',()=>births++);
const prev=new Map(st.exhibits.map(e=>[e.id,sightingStats(e.watching).saw]));
const early=st.tick%TICKS_PER_MONTH!==0;
let peak=inGrounds(st),when=0,limit=gateLimit(st);
for(let t=0;t<=days*TICKS_PER_DAY;t++){
  if(t)s.step();
  for(const a of st.animals){
    minFed=Math.min(minFed,a.hunger);
    minHealth=Math.min(minHealth,a.health);
  }
  for(const e of st.exhibits)maxDirt=Math.max(maxDirt,e.dirt);
  if(t&&gateLimit(st)!==limit){
    limit=gateLimit(st);
    gates.push({t,limit,people:inGrounds(st),angry:st.guests.reduce((n,g)=>n+(angry(g)?people(g):0),0)});
  }
  if(t&&st.tick%TICKS_PER_MONTH===0){
    let stops=0,reach=0;
    for(const e of st.exhibits){
      const n=sightingStats(e.watchingLast).saw-(prev.get(e.id)??0);
      if(n>0){seen.add(e.id);reach++;stops+=n;}
    }
    prev.clear();
    const partial=early&&!months.length;
    const votes=st.guestSurvey?.last;
    months.push({t,partial,reach,stops,cumulative:seen.size,work:st.workLog?.last,
      exits:votes?.n,angryExits:votes?.angry,exitMood:votes?.n?+(votes.mood/votes.n).toFixed(2):null});
  }
  const n=inGrounds(st);
  if(n>peak){peak=n;when=t;}
  if(t%TICKS_PER_DAY)continue;
  let upset=0,leaving=0,wait=0,delayed=0;
  for(const g of st.guests){
    const size=people(g),sad=angry(g);
    if(sad){
      upset+=size;
      if(g.state==='leave'||g.visit?.headingOut)leaving+=size;
    }
    if(g.journey?.car===-1){wait+=size;if(sad)delayed+=size;}
  }
  const {litter,full,repairs,failing,broken,starving,sick,waiting,missed,filthy,water}=parkCheck(s);
  snapshots.push({day:t/TICKS_PER_DAY,n,groups:st.guests.length,limit,mood:visitorMood(st.guests),angry:upset,angryLeaving:leaving,
    transit:wait,angryWaiting:delayed,litter,full,repairs,failing,broken,starving,sick,waiting,missed,filthy,water});
}
assert.equal(st.tick,initial.tick+days*TICKS_PER_DAY);
for(const e of st.exhibits)if(sightingStats(e.watching).saw>(prev.get(e.id)??0))seen.add(e.id);
const saved=saveSim(s);
assert.deepEqual(JSON.parse(saveSim(loadSim(saved))),JSON.parse(saved));
if(checkpoint)writeFileSync(checkpoint,await store.pack(saved),{flag:'wx'});
const deaths=st.counters.deaths-initial.deaths;
assert.equal(Object.values(causes).reduce((x,y)=>x+y,0),deaths);
const result={days,peak,atTick:when,reached:seen.size,deaths,causes,births,minFed,minHealth,maxDirt,
  escapes:st.counters.escapes-initial.escapes,people:inGrounds(st),endingMood:visitorMood(st.guests)};
writeFileSync(out,JSON.stringify({initial,result,gates,snapshots,months},null,2),{flag:'wx'});
console.log(initial,result);
