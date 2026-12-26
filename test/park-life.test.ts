import test from 'node:test';
import assert from 'node:assert/strict';
import { build, field, herd, pave, yard } from './fixture-people.ts';
import { decide, spawnGroup, warnOfShortage } from '../src/sim/guests.ts';
import { SPECIES_IDS } from '../src/content/index.ts';
import { MAX_TOLD, remark } from '../src/sim/guest-memory.ts';
import { live } from '../src/sim/animal-mind.ts';
import { loadSim, saveSim } from '../src/sim/sim.ts';
import { TICKS_PER_DAY, TICKS_PER_MONTH } from '../src/core/types.ts';

const street = () => {
  const sim = field(), { x, y } = sim.state.entrance;
  pave(sim, x - 1, y - 17, 3, 18);
  return { sim, x, y };
};

test('guests carry a paid meal to a nearby open table and only pay once', () => {
  const { sim, x, y } = street();
  const shop = build(sim, 'snack_kiosk', x + 2, y - 4, 1);
  const closed = build(sim, 'picnic_table', x - 2, y - 4, 3); closed.open = false;
  const table = build(sim, 'picnic_table', x - 2, y - 6, 3);
  const g = spawnGroup(sim)!;
  Object.assign(g, { state: 'use', x: x + 1.5, y: y - 3.5, until: 0, goal: { type: 'building', id: shop.id, tile: (y - 4) * sim.state.world.w + x + 1 }, path: [],
    hunger: 12, thirst: 84, energy: 81, bladder: 80, money: 14, spent: 0.35 });
  g.visit!.at = g.goal.tile;
  sim.step();
  assert.equal(g.goal.id, table.id);
  assert.equal(g.carry, 'food');
  assert.equal(g.visit!.meal, true);
  const loaded = loadSim(saveSim(sim));
  const same = loaded.state.guests.find(k => k.id === g.id)!;
  assert.equal(same.visit?.meal, true);
  for (let i = 0; i < 35 && same.state !== 'rest'; i++) loaded.step();
  assert.equal(same.state, 'rest');
  assert.equal(same.goal.id, table.id);
  assert.equal(same.spent, 0.35);
  assert.equal(same.visit!.meal, false);
  assert.equal(same.thoughtTone, 1);
  assert.equal(loaded.d.byId.building(closed.id)!.used, 0);
});

test('a remote or disconnected table does not cause a detour or a queue', () => {
  const { sim, x, y } = street();
  build(sim, 'picnic_table', x - 2, y - 16, 3);
  pave(sim, x + 5, y - 4, 1, 2);
  build(sim, 'picnic_table', x + 6, y - 4, 1);
  const party = spawnGroup(sim)!, v = party.visit!;
  v.meal = true; v.snack = 60;
  const mood = party.mood;
  decide(sim, party, v);
  assert.equal(v.meal, false);
  assert.ok(party.mood < mood);
  assert.ok(v.told.includes('standing'));
  assert.equal(v.line, 0);
  assert.equal(party.spent, 0);
});

test('the same thought links a party, an individual animal and its exhibit across a save', () => {
  const { sim, x, y } = street(), e = yard(sim, x - 11, y - 11, 9, 8, 'moat', 'savanna');
  const [a, other] = herd(sim, 'zebra', x - 6, y - 7, 2);
  const party = spawnGroup(sim)!;
  const about = { animal: a.id, species: a.species, exhibit: e.id };
  remark(sim, party, party.visit!, 'saw', about, 0, true);
  assert.equal(a.comments?.[0].text, party.thought);
  assert.equal(a.comments?.[0].guest, party.id);
  assert.equal(other.comments, undefined);
  assert.deepEqual(e.comments, a.comments);
  assert.deepEqual(e.comments, party.comments);
  a.act = 'eat'; live(sim, a, false);
  const first = a.ateAt;
  sim.state.tick += 17;
  a.act = 'sleep'; live(sim, a, true);
  assert.equal(a.sleptAt, sim.state.tick);
  assert.equal(a.ateAt, first);
  const reloaded = loadSim(saveSim(sim));
  assert.deepEqual(reloaded.d.byId.animal(a.id)?.comments, a.comments);
  assert.deepEqual(reloaded.d.byId.exhibit(e.id)?.comments, e.comments);
  assert.equal(reloaded.d.byId.animal(a.id)?.sleptAt, a.sleptAt);
  for (let i = 0; i < 20; i++) {
    const g = spawnGroup(sim)!;
    remark(sim, g, g.visit!, 'many', { n: i + 10, exhibit: e.id }, 0, true);
  }
  assert.equal(e.comments?.length, 8);
});

test('only a sustained group shortage appears in the news and its guest filter survives saving', () => {
  const { sim } = street(), st = sim.state;
  for (let i = 0; i < 8; i++) {
    const g = spawnGroup(sim)!;
    g.state = 'walk'; g.thirst = 10;
    if (i < 3) g.visit!.missed = { need: 'thirst', tick: 0 };
  }
  warnOfShortage(sim);
  assert.ok(!st.messages.some(m => m.need));
  st.guests[3].visit!.missed = { need: 'thirst', tick: 0 };
  warnOfShortage(sim);
  assert.equal(st.messages.at(-1)?.need, 'thirst');
  assert.equal(st.messages.at(-1)?.tone, 'bad');
  warnOfShortage(sim);
  assert.equal(st.messages.filter(m => m.need).length, 1);
  const again = loadSim(saveSim(sim));
  assert.equal(again.state.messages.at(-1)?.need, 'thirst');
  st.tick = TICKS_PER_MONTH + TICKS_PER_DAY;
  warnOfShortage(sim);
  assert.equal(st.messages.filter(m => m.need).length, 1);
});

test('a long visit counts the 49th subject once, including after a save and at the memory limit',()=>{
  const {sim}=street(),g=spawnGroup(sim)!,v=g.visit!;
  v.parties=3;
  for(const species of SPECIES_IDS.slice(0,49))remark(sim,g,v,'saw',{species});
  const species=SPECIES_IDS[48],key='saw:'+species;
  assert.ok(v.told.includes(key));
  const next=loadSim(saveSim(sim)),party=next.state.guests.find(p=>p.id===g.id)!;
  for(let i=0;i<3;i++)remark(next,party,party.visit!,'saw',{species},0,true);
  assert.equal(next.state.opinions![key].n[0][1],3);
  assert.ok(party.thought);
  const other=spawnGroup(next)!;
  remark(next,other,other.visit!,'saw',{species});
  assert.equal(next.state.opinions![key].n[0][1],3+other.visit!.parties);
  const full=party.visit!;
  while(full.told.length<MAX_TOLD)full.told.push('extra'+full.told.length);
  const before=structuredClone(next.state.opinions);
  for(let i=0;i<3;i++)remark(next,party,full,'saw',{species:SPECIES_IDS[49]},0,true);
  assert.deepEqual(next.state.opinions,before);
  assert.equal(loadSim(saveSim(next)).state.guests.find(p=>p.id===g.id)!.visit!.told.length,MAX_TOLD);
});
