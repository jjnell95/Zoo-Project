import test from 'node:test';
import assert from 'node:assert/strict';
import { Scene, Vector3, Matrix4, InstancedMesh } from 'three';
import { PROP_IDS } from '../src/content/ids.ts';
import { hidingEdge } from '../src/sim/bottom-hunt.ts';
import { propModel } from '../src/render/models.ts';
import { Mouthfuls } from '../src/render/animals-meal.ts';
import { ambushAt, huntingText, preyFor } from '../src/core/bottom-hunt.ts';
import { dietFor, foragesOn } from '../src/core/reef-life.ts';
import { arrangeReef } from '../src/sim/arrange-exhibit.ts';
import { newEnclosure, habitatPrint } from '../src/sim/habitat-print.ts';
import { tryExhibit } from '../src/sim/exhibit-trial.ts';
import { loadSim, saveSim } from '../src/sim/sim.ts';
import { moveAnimals } from '../src/sim/animals.ts';
import { reefMenu, reefFood } from '../src/sim/reef-life.ts';
import { tileAt } from '../src/sim/animal-nav.ts';
import { field } from './fixture-people.ts';
import { ok } from './core-util.ts';

const hunters=['axolotl','octopus','blue_ring'] as const;
const gardens=['base','cove','islets','ridges','forest','channel','lagoon'] as const;
function setup(id:typeof hunters[number],style:typeof gardens[number],variation=0){
  const s=field({freeBuild:true});
  const p={...newEnclosure(s,id),variation};
  const base=habitatPrint(s,p)!;
  const change=style==='base'?{layout:base}:arrangeReef(s,p,base,style);
  assert.ok(typeof change!=='string');
  const demo=tryExhibit(s,change.layout.print);
  assert.ok(typeof demo!=='string');
  return demo;
}

test('both kinds of bottom hunt can be invited across the reef layouts',()=>{
  for(const id of hunters)for(const style of gardens){
    const demo=setup(id,style,2);
    const s=demo.sim,a=s.state.animals[0],menu=dietFor(a)!;
    assert.equal(reefMenu(s,a),menu.action,id+' '+style);
    assert.equal(demo.perform(a.id,'forage'),'');
    const food=reefFood(s,a)!;
    assert.ok(food&&foragesOn(menu,food.def));
    for(let i=0;i<480&&a.act!=='enrich';i++){
      assert.equal(a.plan,'forage');
      assert.equal(reefFood(s,a),food);
      assert.equal(s.d.exhibitAt[tileAt(s,a.x,a.y)],a.exhibit);
      demo.step();
    }
    const m=ambushAt(a,s.state.tick);
    assert.equal(m?.kind,preyFor(id));
    assert.equal(m?.t,0);
    assert.ok(a.z<.042);
    const n=s.state.animals.length;
    const captions=new Set<string>();
    let visible=false,taken=false;
    for(let i=0;i<menu.ticks;i++){
      const q=ambushAt(a,s.state.tick)!;
      captions.add(huntingText(a,s.state.tick));
      if(q.visible>.9)visible=true;
      if(q.take>.98&&q.visible<.03)taken=true;
      assert.equal(q.t,i);
      assert.ok(q.sideways>=-1&&q.sideways<=1);
      demo.step();
    }
    assert.ok(visible&&taken);
    assert.ok(captions.size>=3);
    assert.notEqual(a.plan,'forage');
    assert.equal(a.biteHeading,undefined);
    assert.equal(s.state.animals.length,n);
    assert.equal(s.state.props.find(p=>p.id===food.id),food);
  }
});

test('a hunt resumes from the same stance after saving and ends when its feeding site is removed',()=>{
  for(const id of hunters){
    const demo=setup(id,'base',1),s=demo.sim,a=s.state.animals[0];
    assert.equal(demo.perform(a.id,'forage'),'');
    for(let i=0;i<480&&a.act!=='enrich';i++)demo.step();
    for(let i=0;i<23;i++)demo.step();
    const saved=loadSim(saveSim(s)),b=saved.d.byId.animal(a.id)!;
    assert.equal(b.biteHeading,a.biteHeading);
    for(let i=0;i<16;i++){
      demo.step();saved.state.tick++;moveAnimals(saved);
      assert.deepEqual(ambushAt(b,saved.state.tick),ambushAt(a,s.state.tick));
      assert.ok(Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)<1e-6);
    }
    assert.ok(reefFood(saved,b));
    ok(saved,{type:'bulldoze',what:'props',tiles:[tileAt(saved,b.tx,b.ty)]});
    saved.state.tick++;moveAnimals(saved);
    assert.notEqual(b.plan,'forage');
    assert.equal(b.biteHeading,undefined);
    assert.equal(ambushAt(b,saved.state.tick),undefined);
  }
});

test('visible crabs and shrimp clear the skirts of all feeding plants and reach the mouth',()=>{
  for(const species of hunters){
    const demo=setup(species,'base'),a=demo.sim.state.animals[0],v=dietFor(a)!;
    const scene=new Scene(),bites=new Mouthfuls(scene),matrix=new Matrix4(),centre=new Vector3();
    const mouth=new Vector3(5,.1,6);
    a.plan='forage';a.act='enrich';a.actUntil=v.ticks;
    for(const def of PROP_IDS){
      if(!foragesOn(v,def))continue;
      const food={def,x:5,y:7,rot:0,scale:1,id:9};
      for(let variant=0;variant<3;variant++){
        const p=propModel(def,variant,'summer').attributes.position;
        let r=0;
        for(let i=0;i<p.count;i++)if(p.getY(i)<.1)r=Math.max(r,Math.hypot(p.getX(i),p.getZ(i)));
        assert.ok(hidingEdge(food)>r+.068,def+' '+variant);
        const crab=species!=='axolotl';
        const position=(t:number)=>{
          bites.begin();
          bites.prey(mouth,0,Math.PI/2,1,ambushAt(a,t)!,food);
          bites.flush();
          const m=scene.children[0];
          assert.ok(m instanceof InstancedMesh&&m.visible&&m.count===1);
          m.getMatrixAt(0,matrix);
          return centre.setFromMatrixPosition(matrix);
        };
        const exposed=position(crab?37:29);
        assert.ok(exposed.y>0&&food.y-exposed.z>r+.068,def);
        assert.ok(position(crab?63:36).distanceTo(mouth)<1e-5);
      }
    }
    bites.dispose();
    assert.equal(scene.children.length,0);
  }
});

test('a giant octopus can turn parallel to the glass for prey among sea stars',()=>{
  const demo=setup('octopus','islets',7),s=demo.sim,a=s.state.animals[0];
  assert.equal(demo.perform(a.id,'forage'),'');
  for(let i=0;i<330&&a.act==='walk';i++)demo.step();
  assert.equal(a.act,'enrich');
  assert.equal(ambushAt(a,s.state.tick)?.kind,'crab');
});
