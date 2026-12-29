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
