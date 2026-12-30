import test from 'node:test';
import assert from 'node:assert/strict';
import { idx, hEdge } from '../src/core/grid.ts';
import { MAX_GUEST_LIMIT, TICKS_PER_DAY, type Sim } from '../src/core/types.ts';
import { available, gateLimit, inGrounds, mostParties } from '../src/sim/admissions.ts';
import { AWARDS } from '../src/content/awards.ts';
import type { SimCore } from '../src/sim/sim-core.ts';
import { hasAward, tickAwards } from '../src/sim/awards.ts';
import { spawnGroup } from '../src/sim/guests.ts';
import { parkCheck, STEADY_DAYS, tickGrowth } from '../src/sim/park-office.ts';
import { loadSim, saveSim } from '../src/sim/sim.ts';
import { field, herd, hire, must, pave, yard } from './fixture-people.ts';

function day(s: Sim, count = 1) {
  for (let i = 0; i < count; i++) { s.state.tick += TICKS_PER_DAY; tickGrowth(s); }
}

function open() {
  const s = field(), st = s.state;
  pave(s, 10, 10, 10, 1);
  while (inGrounds(st) < 100) {
    const g = spawnGroup(s)!;
    g.state = 'wander';
    g.mood = 90;
  }
  must(s, {type:'growth',target:500});
  return s;
}

test('gradual growth only adds capacity after five good days and demand for it', () => {
  const s = open(), st = s.state;
  const initial = inGrounds(st), before = saveSim(s);
  assert.equal(gateLimit(st), initial);
  assert.equal(available(st), 0);
  assert.equal(spawnGroup(s), null);
  assert.deepEqual(parkCheck(s).holds, []);
  assert.ok(before === saveSim(s));
  day(s, STEADY_DAYS - 1);
  assert.equal(gateLimit(st), initial);
  const other = loadSim(saveSim(s));
  day(s);
  day(other);
  assert.deepEqual(other.state.growth, st.growth);
  assert.equal(gateLimit(st), initial + 25);
  assert.equal(available(st), 25);
  day(s, 2 * STEADY_DAYS);
  assert.equal(gateLimit(st), initial + 25);
  assert.equal(inGrounds(st), initial);
  st.guests.forEach(g => g.mood = 65);
  day(s);
  assert.equal(st.growth?.steady, 0);
  assert.equal(parkCheck(s).holds[0].area, 'services');
});

test('an angry minority can hold gradual admission despite a high average, then clear after five steady days',()=>{
  const s=open(),st=s.state;
  // One simulated group represents 20 of 400 guests. Everyone else is happy.
  const group=st.guests[0];
  group.members=[group.members[0]];
  st.guests=Array.from({length:20},(_,i)=>({...group,id:group.id+i,visit:{...group.visit!,parties:20}}));
  st.growth={target:1000,limit:400,steady:4};
  st.guests[0].state='leave';st.guests[0].mood=28;
  const report=parkCheck(s);
  assert.ok(report.mood!>85);
  assert.equal(report.upset,20);
  assert.match(report.holds[0].reason,/5%.*angry/);
  day(s);
  assert.deepEqual(st.growth,{limit:400,target:1000,steady:0});
  st.guests[0].visit!.parties=19;st.guests[1].visit!.parties=21;
  assert.equal(parkCheck(s).holds.length,0);
  day(s,STEADY_DAYS);
  assert.equal(gateLimit(st),500);
  assert.equal(inGrounds(st),400);
});

test('a litter backlog pauses growth, resets the count and clears without sending anyone home', () => {
  const s = open(), st = s.state, w = st.world, first = idx(w,10,10);
  const before = inGrounds(st);
  day(s, STEADY_DAYS - 1);
  w.litter.fill(60,first,first+5);
  day(s, STEADY_DAYS);
  assert.equal(parkCheck(s).holds[0].area, 'clean');
  assert.equal(gateLimit(st), before);
  assert.equal(st.growth?.steady, 0);
  w.litter.fill(0);
  day(s, STEADY_DAYS);
  assert.equal(gateLimit(st), before + 25);
  assert.equal(inGrounds(st), before);
});

test('sick animals, missed meals, excessive dirt, weak panels and a closed gate all hold growth', () => {
  const s = open(), st = s.state, w = st.world;
  const e = yard(s, 15, 15, 8, 8, 'stone_wall');
  const [a] = herd(s,'zebra',17,17,2);
  e.food = 10;
  a.sick = 'a cough';
  assert.equal(parkCheck(s).waiting,1);
  const p = hire(s,'vet',16,14);
  p.task = {type:'heal',id:a.id,tile:idx(w,17,17)};
  assert.deepEqual(parkCheck(s).holds,[]);
  a.health = 25;
  assert.equal(parkCheck(s).holds[0].area, 'care');
  a.health = 95; a.sick = null;
  a.hunger = 6;
  assert.equal(parkCheck(s).starving, 1);
  a.hunger = 30; e.food = 0;
  assert.equal(parkCheck(s).missed, 1);
  a.hunger = 60; e.dirt = 80;
  assert.equal(parkCheck(s).holds[0].area, 'care');
  e.dirt = 0;
  w.barrierCond[hEdge(w,17,15)] = 2; st.tick++;
  assert.equal(parkCheck(s).holds[0].area, 'safety');
  st.buildings.find(b => b.def === 'entrance')!.open = false;
  assert.equal(parkCheck(s).holds[0].area, 'gate');
  day(s, STEADY_DAYS + 1);
  assert.equal(gateLimit(st), inGrounds(st));
});

test('manual settings survive growth, a manual change ends it, and bad plans are rejected', () => {
  const s = field(), st = s.state;
  must(s, {type:'guestLimit',limit:50});
  must(s, {type:'crowd',size:'busy'});
  const snap = saveSim(s);
  for (const target of [-3, 2.5, NaN, Infinity, MAX_GUEST_LIMIT + 1])
    assert.equal(s.apply({type:'growth',target}).ok,false);
  assert.ok(s.preview({type:'growth',target:12500}).ok);
  assert.ok(snap === saveSim(s));
  must(s, {type:'growth',target:12500});
  assert.equal(gateLimit(st),50);
  assert.equal(mostParties(st),400);
  st.growth!.limit = 12500;
  assert.equal(mostParties(st),800);
  const bad = saveSim(s).replace('"limit":12500','"limit":12501');
  assert.equal(loadSim(bad).state.growth, undefined);
  must(s,{type:'growth',target:0});
  assert.equal(mostParties(st),400);
  assert.equal(gateLimit(st),50);
  must(s, {type:'growth',target:10000});
  must(s, {type:'guestLimit',limit:MAX_GUEST_LIMIT});
  assert.equal(st.growth,undefined);
  assert.equal(gateLimit(st),20000);
  must(s, {type:'growth',target:10000});
  must(s, {type:'crowd',size:'usual'});
  assert.equal(st.growth,undefined);
  assert.equal(mostParties(st),170);
});

test('High Season needs 10,000 guests together and a happy visit, not just a ticket target', () => {
  const s = field(), st = s.state;
  st.awards = AWARDS.filter(a => a.id !== 'high_season').map(a => ({id:a.id,tick:0}));
  st.counters.guestsTotal = 20000;
  must(s,{type:'growth',target:10000});
  st.tick = TICKS_PER_DAY * 10 + 11;
  tickAwards(s as SimCore);
  assert.equal(hasAward(st,'high_season'), false);
  const guest = spawnGroup(s)!;
  guest.state = 'view'; guest.mood = 79;
  guest.members = [guest.members[0]];
  guest.visit!.parties = 20;
  st.guests = Array.from({length:500}, (_,i) => ({...guest, id:guest.id+i}));
  assert.equal(inGrounds(st), 10000);
  tickAwards(s as SimCore);
  assert.equal(hasAward(st,'high_season'), false);
  for (const g of st.guests) g.mood = 80;
  tickAwards(s as SimCore);
  assert.ok(hasAward(st,'high_season'));
});

test('a lower target lets the park empty naturally without losing income or splitting groups', () => {
  const s = open(), st = s.state, before = inGrounds(st), money = st.money;
  must(s, {type:'growth',target:before - 5});
  assert.equal(available(st),0);
  assert.equal(st.money,money);
  assert.equal(inGrounds(st),before);
  assert.equal(st.staff.length,0);
  day(s,10);
  assert.equal(gateLimit(st), before-5);
  assert.equal(spawnGroup(s),null);
});
