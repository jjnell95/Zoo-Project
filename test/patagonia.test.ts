import test from 'node:test';
import assert from 'node:assert/strict';
import { PATAGONIA_ANIMALS } from '../src/content/ids.ts';
import { SPECIES } from '../src/content/index.ts';
import { animalGroups } from '../src/core/wildlife.ts';
import { isCommunity } from '../src/sim/community.ts';
import { newEnclosure, habitatPrint, habitatSize } from '../src/sim/habitat-print.ts';
import { naturePlan, plansForRegion } from '../src/sim/nature-plans.ts';
import { tryExhibit } from '../src/sim/exhibit-trial.ts';
import { saveSim, loadSim } from '../src/sim/sim.ts';
import { printCode, readPrintCode } from '../src/sim/blueprint-code.ts';
import { field } from './fixture-people.ts';

test('Each family has an editable Patagonia plan, a high-quality home and its own activity',()=>{
  const s=field({freeBuild:true});
  const actions=new Set<string>();
  for(const id of PATAGONIA_ANIMALS){
    assert.ok(animalGroups(SPECIES[id]).includes('Patagonia'));
    assert.ok(plansForRegion('patagonia').includes(id));
    const p=habitatPrint(s,naturePlan(s,id));
    assert.ok(p&&p.area>=p.need,id);
    const print=readPrintCode(printCode(p.print));
    if(typeof print==='string')assert.fail(print);
    const t=tryExhibit(s,print);
    if(typeof t==='string')assert.fail(t);
    const family=t.sim.state.animals;
    assert.ok(family.some(a=>a.adoptedYoung),id);
    for(const a of family){
      assert.equal(a.species,id);
      assert.ok(a.suitability>=95,id+' scores '+a.suitability);
    }
    const a=family[0];
    const action=t.activities(a.id).find(e=>e.key==='observe');
    assert.ok(action,id);
    actions.add(action.label);
    assert.equal(t.perform(a.id,'observe'),'',id);
    for(let k=0;k<25;k++)t.step();
    assert.equal(a.plan,'observe',id);
    const loaded=loadSim(saveSim(t.sim));
    assert.equal(loaded.d.byId.animal(a.id)?.plan,'observe',id);
  }
  assert.equal(actions.size,PATAGONIA_ANIMALS.length);
});

test('Guanacos, rheas and maras can share a steppe enclosure, while culpeos need a separate den',()=>{
  assert.ok(isCommunity(['guanaco','lesser_rhea','patagonian_mara']));
  assert.equal(isCommunity(['culpeo','patagonian_mara']),false);
  assert.equal(isCommunity(['culpeo','southern_pudu']),false);
  const s=field({freeBuild:true}),home=newEnclosure(s,'guanaco');
  home.neighbors=['lesser_rhea','patagonian_mara'];
  Object.assign(home,habitatSize(home.species,home.shape,true,home.neighbors));
  const p=habitatPrint(s,home);
  assert.ok(p&&p.area>=p.need);
  const t=tryExhibit(s,p.print);
  if(typeof t==='string')assert.fail(t);
  const herd=t.sim.state.animals;
  assert.deepEqual(new Set(herd.map(a=>a.species)),new Set([home.species,...home.neighbors]));
  for(const a of herd)assert.ok(a.suitability>=95,a.species+' scores '+a.suitability);
});
