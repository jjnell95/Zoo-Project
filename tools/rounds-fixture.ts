// Paused clinic exercise. Only fixture setup changes illness and hunger.
import { writeFileSync,mkdirSync,readFileSync } from 'node:fs';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import { field,pave,yard,build,herd,must } from '../test/fixture-people.ts';
import { problems } from '../src/sim/problems.ts';
import { openStore } from '../src/saves.ts';
import { saveSim,loadSim } from '../src/sim/sim.ts';
import { vEdge } from '../src/core/grid.ts';
import { accounts } from '../src/sim/accounts.ts';

const out=process.argv[2]??'.tmp/rounds';
mkdirSync(out,{recursive:true});
const store=openStore();
const s=field({zooName:'Creekside Clinic',money:80000,seed:24});
const z=s.state,w=z.world,{x,y}=z.entrance;
pave(s,x-1,y-22,3,23);pave(s,x-13,y-7,15,1);
const grass=yard(s,x-13,y-17,10,10,'glass_wall','lawn');
const salt=yard(s,x+4,y-17,10,10,'tank_glass');
grass.name='West Meadow';salt.name='Reef Nursery';
must(s,{type:'moveGate',exhibit:grass.id,edge:vEdge(w,x-3,y-12)});
must(s,{type:'moveGate',exhibit:salt.id,edge:vEdge(w,x+4,y-12)});
const zebras=herd(s,'zebra',x-8,y-13,4),fish=herd(s,'clownfish',x+8,y-11,4);
salt.salinity='salt';
zebras[0].sick='a cold';zebras[0].health=56;zebras[0].name='Clover';
zebras[1].hunger=24;zebras[1].name='Rowan';
grass.food=0;grass.dirt=51;
salt.waterQuality=43;salt.food=7;
build(s,'filtration_plant',x+5,y-19);
const stall=build(s,'snack_kiosk',x+4,y-5,1);
build(s,'restroom',x-2,y-5,3);
build(s,'bin',x,y-5);
z.openingView={x,y:y-11,span:29,rot:0};
const code=await store.pack(saveSim(s)),live=loadSim(await store.unpack(code));
const cases=problems(live);
console.log(cases.map(p=>[p.cause,p.text]),z.entrance,accounts(z.ledger));
assert.deepEqual(cases.slice(0,3).map(q=>q.cause),['sick','hungry','water']);
assert(cases.some(p=>p.cause==='cut'&&p.ref?.id===stall.id));
writeFileSync(join(out,'clinic.zoo.txt'),code+'\n');
const park=loadSim(await store.unpack(readFileSync('src/content/wild-encounters.zoo.txt','utf8')));
// Close a downstream stop after a party takes a trail card. Reopen
// at the month boundary. Browsing last month's cause should find
// the original stop and explain that conditions may now be different.
let closed=0;
for(let t=0;t<1400;t++){
  const st=park.state;
  const trail=st.trails![0];
  if(!closed&&t>625&&t<1170&&st.guests.some(g=>g.trail?.id===trail.id&&g.trail.state==='active'&&g.trail.next===0)){
    closed=trail.stops[1]; console.log('Close at',t,st.guests.filter(g=>g.trail?.id===trail.id).map(g=>g.trail?.next));
    must(park,{type:'viewPlan',exhibit:closed,plan:{pace:'pause'}});
  }
  if(t===1200&&closed)must(park,{type:'viewPlan',exhibit:closed,plan:{pace:'regular'}});
  park.step();
}
assert(closed);
assert((park.state.trails![0].previous?.stops[1].loss?.closed??0)>0);
const st=park.state;
console.log('Last month',st.buildings.filter(b=>b.linesLast&&(b.linesLast.full||b.linesLast.left||b.linesLast.price)).length,'facilities',
 st.trails?.map(t=>t.previous?.stops.map(q=>q.loss)));
writeFileSync(join(out,'reports.zoo.txt'),await store.pack(saveSim(park))+'\n');
