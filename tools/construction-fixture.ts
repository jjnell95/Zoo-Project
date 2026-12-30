// node tools/run.mjs tools/construction-fixture.ts .tmp/construction
import {build,field,must} from '../test/fixture-people.ts';
import {idx} from '../src/core/grid.ts';
import {saveSim} from '../src/sim/sim.ts';
import {openStore} from '../src/saves.ts';
import {join} from 'node:path';
import {mkdirSync,writeFileSync} from 'node:fs';
const dir=process.argv[2]||'.tmp/construction',s=field({zooName:'Gatehouse meadow',money:75000,freeBuild:false});
const w=s.state.world,{x,y}=s.state.entrance;
build(s,'snack_kiosk',x-1,y-7);
must(s,{type:'terrain',terrain:'fresh',tiles:[idx(w,x+1,y-7)]});
mkdirSync(dir,{recursive:true});
console.log(s.state.entrance,s.state.money);
writeFileSync(join(dir,'meadow.zoo.txt'),await openStore().pack(saveSim(s)));
