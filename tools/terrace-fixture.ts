// A lunch rush, started from real admission groups arriving hungry
// together. No sessions, cash, sightings or seats assigned by this tool.
import {writeFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {field,build,herd,hire,pave,yard} from '../test/fixture-people.ts';
import {spawnGroup} from '../src/sim/guests.ts';
import {desks} from '../src/sim/guest-report.ts';
import {openStore} from '../src/saves.ts';
import {saveSim} from '../src/sim/sim.ts';
import {dinnerViews} from '../src/sim/terrace.ts';
import {TABLE_X} from '../src/core/terrace.ts';
import {inGrounds} from '../src/sim/admissions.ts';
const out=process.argv[2]??'.tmp/lunch';
mkdirSync(out,{recursive:true});
const store=openStore();
const s=field({seed:54,zooName:'Lunch at the overlook'}),z=s.state;
pave(s,27,46,3,8);pave(s,21,46,15,1);
const e=yard(s,20,33,16,10,'glass_wall','woodland');
e.name='Elk Meadow';
herd(s,'elk',26,41,6);
const b=build(s,'cedar_terrace',26,43);
hire(s,'keeper',24.5,44.5);
hire(s,'groundskeeper',28.5,48.5);
for(let i=0;i<30;i++){const g=spawnGroup(s);if(g){g.hunger=24;g.money=55;g.thirst=80;}}
z.openingView={x:28,y:44.4,span:11,rot:2};
const save=async name=>writeFileSync(join(out,name+'.zoo.txt'),await store.pack(saveSim(s))+'\n');
await save('rush');
let best=0,pose='',q=0;
for(let i=0;i<400;i++){
  s.step();
  const info=dinnerViews(s,b),desk=desks(s).get(b.id)!;
  const n=info.seated.length,seen=info.seatedWithSight.length;
  q=Math.max(q,desk.queue);
  const vote=10*n+3*seen+desk.queue+info.present;
  if(vote>best){
    best=vote;pose=saveSim(s);
    console.log(z.tick,n+'/'+TABLE_X.length,'seated,',desk.queue,'queued,',seen,'spotted a resident,',info.present,'visible');
  }
}
console.log('Guests',inGrounds(z),'queue high',q,'used',b.used,'income',b.income);
writeFileSync(join(out,'lunch.zoo.txt'),await store.pack(pose)+'\n');

// Room for a waterside plaza at X=23,Y=42 before mirroring or rotation.
// The path reaches the southern walk. The staff gate is off to the west.
import { hEdge } from '../src/core/grid.ts';
import { must } from '../test/fixture-people.ts';
const open=field({seed:79,zooName:'Room by the water',money:75000});
pave(open,27,49,3,5);
pave(open,19,45,4,2);
pave(open,21,42,1,3);
const yardOne=yard(open,19,31,18,11,'glass_wall','woodland');
yardOne.name='Alder Glade';
must(open,{type:'moveGate',exhibit:yardOne.id,edge:hEdge(open.state.world,21,42)});
herd(open,'elk',27,39,6);
hire(open,'keeper',21.5,44.5);hire(open,'groundskeeper',27.5,49.5);
open.state.openingView={x:28,y:44.5,span:22,rot:0};
writeFileSync(join(out,'court.zoo.txt'),await store.pack(saveSim(open))+'\n');
