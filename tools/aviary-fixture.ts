// node tools/run.mjs tools/aviary-fixture.ts .tmp/aviary
import { flightGarden } from '../test/fixture-aviary.ts';
import { hire, must, rim } from '../test/fixture-people.ts';
import { openStore } from '../src/saves.ts';
import { saveSim } from '../src/sim/sim.ts';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
const {s,x,y}=flightGarden(false);
const dir=process.argv[2]||'.tmp/aviary';
mkdirSync(dir,{recursive:true});
hire(s,'keeper');
s.state.zooName='The flight garden';
const store=openStore();
async function pack(name:string){
  writeFileSync(join(dir,name+'.zoo.txt'),await store.pack(saveSim(s)));
}
await pack('habitat');
const edges=rim(s,x-5,y-17,10,10);
must(s,{type:'barrier',edges,barrier:null});
await pack('clearing');

