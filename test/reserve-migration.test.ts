import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { openStore } from '../src/saves.ts';
import { loadSim,saveSim } from '../src/sim/sim.ts';
import { browseDemo } from './fixture-deck.ts';

test('a real Southern Skies v1 file remains playable, exports as MM1 v2 and continues identically',async()=>{
  const disk=openStore(),input=readFileSync('src/content/southern-skies.zoo.txt','utf8');
  const old=await disk.unpack(input);
  assert.equal(JSON.parse(old).v,1);
  const game=loadSim(old);
  assert.equal(game.state.animals.length,29);
  assert(!game.state.exhibits.some(e=>e.aviary));
  assert(!game.state.buildings.some(b=>b.feeding?.deck));
  for(let t=0;t<37;t++)game.step();
  const saved=saveSim(game),compressed=await disk.pack(saved);
  assert.equal(JSON.parse(saved).v,2);
  assert(compressed.startsWith('MM1.'));
  const fork=loadSim(await disk.unpack(compressed));
  assert.equal(saveSim(fork),saved);
  for(let t=0;t<100;t++){game.step();fork.step();}
  assert.equal(saveSim(fork),saveSim(game));
  assert.throws(()=>loadSim(JSON.stringify({...JSON.parse(saved),v:3})),/newer version/);
});

test('an unattended child cannot offer a branch in a reloaded program',()=>{
  const {s,b,a}=browseDemo();
  for(let t=0;t<117;t++)s.step();
  const f=b.feeding!,d=f.deck!,first=s.d.byId.group(d.queue[0])!;
  for(const guest of first.members)guest.kind='child';
  const fork=loadSim(saveSim(s));
  const copy=fork.d.byId.building(b.id)!.feeding!;
  assert(copy.until>fork.state.tick&&copy.until-fork.state.tick<=100);
  const end=copy.until;
  fork.step();
  assert.equal(copy.deck!.phase,'talk');
  assert(!copy.animal&&copy.guide);
  assert.equal(copy.deck!.total,0);
  while(fork.state.tick<end)fork.step();
  assert.equal(copy.deck!.total,0);
  assert.equal(copy.deck!.last,'withdrawn');
  assert.equal(fork.d.byId.animal(a.id)!.browsedAt,undefined);
  assert(!copy.animal&&!copy.guide&&!copy.deck!.queue.length);
});
