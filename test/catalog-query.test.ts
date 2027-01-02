import test from 'node:test';
import assert from 'node:assert/strict';
import { SPECIES, BARRIERS } from '../src/content/index.ts';
import { starterArea } from '../src/sim/community.ts';
import { fenceExclusion, suitableFences } from '../src/sim/habitats.ts';
import { saveSim } from '../src/sim/sim.ts';
import { allItems, lockReason, tabName } from '../src/ui/catalogue.ts';
import { communityMatch, queryItems, type CatalogQuery } from '../src/ui/catalog-query.ts';
import { commandHelp, editCommand, deskActions, shifted } from '../src/ui/shortcuts.ts';
import { field, yard, herd } from './fixture-people.ts';

const query = (over: Partial<CatalogQuery> = {}): CatalogQuery =>
  ({scope:'all',text:'',department:'',sort:'',facets:{},...over});

test('text, habitat, research, cost, room and pins intersect before sorting', () => {
  const s = field({ allResearch:false,freeBuild:false });
  const list = allItems(), run = (q: CatalogQuery) => queryItems(list,s,q,k=>k==='a:zebra');
  const q = query({scope:'wildlife',text:'a',department:'Savanna',sort:'abc',facets:{collection:'land',unlocked:true}});
  const hits=run(q);
  assert(hits.length>1);
  assert(hits.every(i=>i.species && SPECIES[i.species].biome==='savanna' && !lockReason(s,i)));
  const names=hits.map(i=>i.name);
  assert.deepEqual(names,names.slice().sort((a,b)=>a.localeCompare(b,'en')));
  q.sort='price';
  const priced=run(q);
  assert.deepEqual(priced.map(i=>i.price),hits.map(i=>i.price).sort((a,b)=>a-b));
  q.text='equus quag';q.facets.pinned=true;q.facets.affordable=true;q.facets.room=starterArea(['zebra']);
  s.state.money=SPECIES.zebra.cost;
  assert.deepEqual(run(q).map(i=>i.species),['zebra']);
  s.state.money-=1;
  assert.deepEqual(run(q),[]);
  s.state.freeBuild=true;
  assert.equal(run(q).length,1);
  q.facets.room--;
  assert.deepEqual(run(q),[]);
  const southern=run(query({scope:'wildlife',text:'steppe',facets:{region:'patagonia'}}));
  assert(southern.some(i=>i.species==='guanaco'));
  s.scenario={...s.scenario,only:['lion']};
  assert.deepEqual(run(query({text:'zebra',scope:'wildlife'})),[]);
});

test('habitat matching reports social and barrier advice without spending or consuming randomness',()=>{
  const sim=field(),ex=yard(sim,10,10,9,8);
  herd(sim,'zebra',12,12,3);
  const before=saveSim(sim);
  assert(communityMatch(sim,ex.id,'zebra'));
  assert(!communityMatch(sim,ex.id,'lion'));
  assert(!communityMatch(sim,ex.id,'dolphin'));
  assert(!communityMatch(sim,-1,'zebra'));
  const matches=queryItems(allItems(),sim,query({facets:{exhibit:ex.id}}),()=>false);
  assert(matches.length>0 && matches.every(i=>i.species));
  assert.equal(before,saveSim(sim));
});

test('the moat has finite holding power, and reasons follow planner constraints',()=>{
  const sim=field();
  for(const id of ['guanaco','elephant','triceratops','brachiosaurus'] as const){
    const available=id==='elephant'||id==='guanaco';
    assert.equal(suitableFences(sim,SPECIES[id]).some(b=>b===BARRIERS.moat),available);
    assert.equal(!fenceExclusion(sim,SPECIES[id],'moat'),available);
  }
  assert.match(fenceExclusion(sim,SPECIES.dolphin,'moat'),/tank/);
  sim.scenario={...sim.scenario,noBarriers:['moat']};
  assert.match(fenceExclusion(sim,SPECIES.elephant,'moat'),/scenario/);
});

test('every desk shortcut has exactly one help entry and both editing modifiers work',()=>{
  assert.equal(shifted.size,Object.keys(deskActions).length);
  const rows=commandHelp(tabName);
  assert.equal(new Set(rows.map(([keys])=>keys)).size,rows.length);
  for(const metaKey of [true,false]){
    const e={code:'KeyZ',shiftKey:false,metaKey,ctrlKey:!metaKey,altKey:false};
    assert.equal(editCommand(e),'undo');assert.equal(editCommand({...e,shiftKey:true}),'redo');
    assert.equal(editCommand({...e,code:'KeyS'}),'save');
    assert.equal(editCommand({...e,altKey:true}),undefined);
  }
});

test('editing shortcuts follow the printed letter, and the key position where there is no Latin one',()=>{
  const press=(key:string,code:string,shiftKey=false)=>({key,code,shiftKey,ctrlKey:true,metaKey:false,altKey:false});
  assert.equal(editCommand(press('z','KeyY')),'undo','QWERTZ');
  assert.equal(editCommand(press('y','KeyZ')),'redo');
  assert.equal(editCommand(press('Z','KeyY',true)),'redo');
  assert.equal(editCommand(press('z','KeyW')),'undo','AZERTY');
  assert.equal(editCommand(press('я','KeyZ')),'undo','Cyrillic');
  assert.equal(editCommand(press('Dead','KeyZ')),'undo');
});

import { compareProfile } from '../src/ui/species-compare.ts';
import { monthlyBills } from '../src/sim/economy.ts';

test('comparison quotes match a live group purchase and the monthly feed budget',()=>{
  const s=field({freeBuild:false});
  yard(s,10,10,9,8,'moat','savanna');
  const before=saveSim(s), p=compareProfile(s,'zebra');
  assert(p.unlocked && p.size>1);
  assert.equal(p.area,starterArea(['zebra']));
  const command={type:'buyAnimal',species:'zebra',group:true,sex:'m',x:12,y:12} as const;
  assert.equal(s.preview(command).cost,p.cost);
  assert.equal(saveSim(s),before);
  const bought=s.apply(command);
  assert(bought.ok,bought.reason);
  assert.equal(bought.created?.length,p.size);
  assert.equal(bought.cost,p.cost);
  assert.equal(monthlyBills(s).feed,p.feed);
});
