// node tools/run.mjs tools/deck-fixture.ts .tmp/deck
import { browseDemo } from '../test/fixture-deck.ts';
import { openStore } from '../src/saves.ts';
import { saveSim } from '../src/sim/sim.ts';
import { mkdirSync,writeFileSync } from 'node:fs';
import { join } from 'node:path';
const out=process.argv[2]||'.tmp/deck';
mkdirSync(out,{recursive:true});
const store=openStore();
for(const start of ['talk','browse','unavailable','female','ration','absent']){
  const {s,b,a,mate,e}=browseDemo(start!=='absent',start!=='talk');
  if(start==='ration')e.food=.02;
  if(start==='unavailable')a.sick=mate.sick='Illness';
  if(start==='female'){
    a.sex='f';mate.sex='m';
  }
  writeFileSync(join(out,start+'.zoo.txt'),await store.pack(saveSim(s)));
  if(start==='talk')continue;
  for(let t=0;t<180;t++){
    s.step();
    if([89,126,139].includes(s.state.tick)){
      writeFileSync(join(out,start+s.state.tick+'.zoo.txt'),await store.pack(saveSim(s)));
      console.log(start,s.state.tick,b.feeding!.deck!.phase,b.feeding!.deck!.last);
    }
  }
}
