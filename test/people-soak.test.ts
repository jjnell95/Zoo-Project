import test from 'node:test'; import assert from 'node:assert/strict';
import { spawnGroup, tickGuests } from '../src/sim/guests.ts';
import { tickStaff } from '../src/sim/staff.ts';
import { TICKS_PER_MONTH } from '../src/core/types.ts';
import { SCENARIOS } from '../src/content/index.ts';
import { createSim } from '../src/sim/sim.ts';
import { randInt } from '../src/core/rng.ts';
import type { BuildingId, Command, Sim } from '../src/core/types.ts';
import { box, rim, smallZoo } from './fixture-people.ts';

test('170 groups tick in well under 1.5 ms', () => {
  // More than the walks would normally be given, to time the worst case.
  const s = smallZoo(); s.state.rating = 90; for (let i = 0; i < 1800; i++) { s.step(); s.state.rating = 90; if (i >= 1400 && i % 2) spawnGroup(s); }
  assert.ok(s.state.guests.length >= 160, `${s.state.guests.length} groups on site`);
  // Processor time, not the clock on the wall: tests often share a machine with a build.
  const cost = (f: (x: typeof s) => void) => { const t = process.cpuUsage(); for (let i = 0; i < 1500; i++) { s.state.tick++; if (i % 2) spawnGroup(s); f(s); } const u = process.cpuUsage(t); return (u.user + u.system) / 1500 / 1000; };
  cost(tickGuests); const groups = s.state.guests.length, guests = cost(tickGuests), staff = cost(tickStaff);
  console.log(`  ${groups} groups: ${guests.toFixed(3)} ms a tick, ${s.state.staff.length} staff: ${staff.toFixed(3)} ms`);
  assert.ok(groups >= 160 && guests < 1.5, `${groups} groups, ${guests.toFixed(3)} ms`);
});
test('20,000 ticks with nobody lost, stuck or out of bounds', () => {
  const s = smallZoo(), w = s.state.world; let longest = 0; s.state.rating = 60;
  for (let i = 0; i < 20000; i++) {
    s.step();
    if (i % 10) continue;
    for (const g of s.state.guests) {
      longest = Math.max(longest, s.state.tick - g.arrived);
      assert.ok(Number.isFinite(g.x + g.y + g.heading + g.mood + g.hunger + g.thirst + g.bladder + g.energy + g.money + g.learning), g.name);
      assert.ok(g.x >= 0 && g.y >= 0 && g.x < w.w && g.y < w.h); assert.ok(g.mood >= 0 && g.mood <= 100);
    }
    for (const p of s.state.staff) assert.ok(Number.isFinite(p.x + p.y + p.heading) && p.skill <= 1, p.name);
  }
  console.log(`  longest stay ${(longest / TICKS_PER_MONTH).toFixed(1)} months, ${s.state.counters.guestsTotal} visitors, cash ${s.state.money.toFixed(0)}`);
  assert.ok(longest <= 6 * TICKS_PER_MONTH); assert.ok(Number.isFinite(s.state.money)); assert.ok(Object.keys(s.state.opinions ?? {}).length < 400);
});
const finite = (s: Sim) => { for (const o of [...s.state.guests, ...s.state.staff]) for (const [k, v] of Object.entries(o)) if (typeof v === 'number') assert.ok(Number.isFinite(v), `${o.name} ${k} ${v}`); };
test('people cope with a player who cannot leave anything alone', () => {
  const s = smallZoo(), r = { rng: 77 }, w = s.state.world, at = (): [number, number] => [randInt(r, 4, 50), randInt(r, 4, 52)]; let done = 0;
  for (let i = 0; i < 4000; i++) {
    s.step();
    if (i % 5 === 0) finite(s);
    if (i % 8) continue;
    const [x, y] = at(), n = randInt(r, 1, 6), m = randInt(r, 1, 6), some = <T>(a: readonly T[]) => a[randInt(r, 0, a.length - 1)], any = <T extends { id: number }>(a: T[]) => a[randInt(r, 0, Math.max(0, a.length - 1))]?.id ?? 0;
    const cmd: Command = some<() => Command>([
      () => ({ type: 'path', tiles: box(s, x, y, n, m), path: some(['gravel', null, 'asphalt']) }), () => ({ type: 'barrier', edges: rim(s, x, y, n + 3, m + 3), barrier: some(['split_rail', null, 'moat', 'stone_wall']) }),
      () => ({ type: 'bulldoze', tiles: box(s, x, y, n, m) }), () => ({ type: 'building', def: some<BuildingId>(['bench', 'bin', 'snack_kiosk', 'restroom', 'viewing_blind', 'overlook_deck', 'carousel']), x, y, rot: some([0, 1, 2, 3] as const) }),
      () => ({ type: 'removeBuilding', id: any(s.state.buildings.filter(b => b.def !== 'entrance')) }), () => ({ type: 'hire', role: some(['keeper', 'vet', 'groundskeeper', 'educator', 'aquarist'] as const), x, y }), () => ({ type: 'fire', id: any(s.state.staff) }),
      () => ({ type: 'moveStaff', id: any(s.state.staff), x: x + 0.5, y: y + 0.5 }), () => ({ type: 'sculpt', tiles: box(s, x, y, n, m), op: some(['raise', 'lower', 'level'] as const) }), () => ({ type: 'moveAnimal', id: any(s.state.animals), x: x + 0.5, y: y + 0.5 }),
      () => ({ type: 'assign', staff: any(s.state.staff), exhibits: [any(s.state.exhibits)] }), () => ({ type: 'setOpen', building: any(s.state.buildings), open: some([true, false]) }), () => ({ type: 'setPrice', building: any(s.state.buildings), price: randInt(r, 0, 30) / 10 }),
    ])();
    if (s.apply(cmd).ok) done++;
    if (i % 200 === 0) s.undo();
  }
  assert.ok(done > 150, `${done} commands went through`); assert.ok(w.litter.length > 0);
});
test('every scenario runs for three months with people in it', () => {
  for (const sc of SCENARIOS) { const s = createSim({ scenario: sc, zooName: sc.name }); for (const role of ['keeper', 'aquarist', 'vet', 'groundskeeper', 'educator'] as const) s.apply({ type: 'hire', role, x: s.state.entrance.x, y: s.state.entrance.y }); for (let i = 0; i < 1800; i++) { s.step(); if (i % 20 === 0) finite(s); } assert.ok(s.state.counters.guestsTotal > 0, sc.id); }
});
