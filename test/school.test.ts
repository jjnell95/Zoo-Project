import assert from 'node:assert/strict';
import test from 'node:test';
import { newEnclosure, habitatPrint } from '../src/sim/habitat-print.ts';
import { tryExhibit } from '../src/sim/exhibit-trial.ts';
import { tileAt } from '../src/sim/animal-nav.ts';
import { loadSim, saveSim } from '../src/sim/sim.ts';
import { moveAnimals } from '../src/sim/animals.ts';
import { field } from './fixture-people.ts';

function river(kind:'cardinal_tetra'|'bannerfish'|'discus'|'banggai_cardinal'){
  const s=field({freeBuild:true});
  const p={...newEnclosure(s,kind),width:13,depth:9};
  const trial=tryExhibit(s,habitatPrint(s,p)!.print);
  assert.ok(typeof trial!=='string',String(trial));
  return trial;
}

test('tetras, discus, bannerfish and Banggai cardinalfish turn together with space between fish, staying inside their home',()=>{
  for(const id of ['cardinal_tetra','discus','bannerfish','banggai_cardinal'] as const){
    const demo=river(id),s=demo.sim,school=s.state.animals,n=school.length;
    assert.equal(demo.perform(school[0].id,'shoal'),'');
    let alignment=0,close=0,turn=0;
    const start=school[0].heading;
    for(let t=0;t<240;t++){
      demo.step();
      for(const a of school){
        a.hunger=99;a.energy=100;
        assert.equal(s.d.exhibitAt[tileAt(s,a.x,a.y)],a.exhibit);
      }
      if(t<70)continue;
      let sx=0,sy=0;
      for(const a of school){
        sx+=Math.cos(a.heading);sy+=Math.sin(a.heading);
        if(school.some(b=>b!==a&&Math.hypot(b.x-a.x,b.y-a.y,b.z-a.z)<.27))close++;
      }
      alignment+=Math.hypot(sx,sy)/n;
      if(Math.cos(school[0].heading-start)<0)turn++;
    }
    assert.ok(turn>12,id+' changed direction');
    assert.ok(alignment/170>.875,id+' alignment '+alignment/170);
    assert.ok(close/n/170<.075,id+' crowding '+close/n/170);
  }
});

test('a school leaves sleepers alone, resumes after loading, and separates for feeding',()=>{
  const demo=river('cardinal_tetra'),s=demo.sim;
  const [a,resting,other]=s.state.animals;
  resting.act='sleep';resting.actUntil=s.state.tick+300;
  const before=saveSim(s),cmd={type:'animalActivity' as const,id:a.id,key:'shoal'};
  assert.ok(s.preview(cmd).ok);
  assert.equal(saveSim(s),before);
  assert.ok(s.apply(cmd).ok);
  assert.equal(resting.act,'sleep');
  assert.equal(other.plan,'shoal');
  for(let i=0;i<58;i++)demo.step();
  const saved=loadSim(saveSim(s));
  for(let i=0;i<32;i++){
    demo.step();saved.state.tick++;moveAnimals(saved);
  }
  const b=saved.d.byId.animal(a.id)!;
  assert.equal(b.plan,'shoal');
  assert.ok(Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)<1e-6);
  assert.equal(demo.feed(),'');
  demo.step();
  assert.notEqual(a.plan,'shoal');
  for(let i=0;i<485&&a.hunger<68;i++)demo.step();
  assert.ok(a.hunger>=68);
});
