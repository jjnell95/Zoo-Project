// A family that sees nobody from where it stands walks along the fence to where somebody shows, before it gives up.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawnGroup } from '../src/sim/guests.ts';
import { loadSim, saveSim } from '../src/sim/sim.ts';
import { sightings } from '../src/sim/exposure.ts';
import { connected, NOTICE, viewSpotInfo } from '../src/sim/paths.ts';
import { sightingStats } from '../src/sim/visiting.ts';
import { tx } from '../src/core/grid.ts';
import { openStore } from '../src/saves.ts';
import type { Sim } from '../src/core/types.ts';
import { field, herd, must, pave, yard } from './fixture-people.ts';

/** A yard along the whole of a walk, one small animal asleep near the east end of it, and a party at the west end of the rail. */
function scene() {
  const s = field(), { x, y } = s.state.entrance; pave(s, x, y - 12, 1, 13); pave(s, x - 9, y - 12, 19, 1);
  must(s, { type: 'setOpen', building: s.state.buildings.find(b => b.def === 'entrance')!.id, open: false });
  const e = yard(s, x - 9, y - 19, 19, 6, 'moat', 'lawn'), [a] = herd(s, 'red_fox', x + 7.5, y - 14.5, 1), g = spawnGroup(s)!, w = s.state.world;
  const from = viewSpotInfo(s, e.id).filter(p => tx(w, p.tile) < x).sort((p, q) => tx(w, p.tile) - tx(w, q.tile))[0];
  assert.ok(!sightings(s, from.x, from.y).some(q => q.clarity >= NOTICE), 'nothing shows from the west end');
  g.x = g.px = from.x; g.y = g.py = from.y; g.state = 'walk'; g.path = []; g.goal = { type: 'exhibit', id: e.id, tile: from.tile };
  Object.assign(g.visit!, { at: from.tile, sx: -1, sy: -1, slot: 0, via: 0, off: false, parties: 1 });
  return { s, e, a, g, from };
}
const still = (s: Sim) => { for (const a of s.state.animals) { a.act = 'sleep'; a.plan = null; a.actUntil = s.state.tick + 50; a.hunger = a.composure = 100; } };
const until = (s: Sim, done: () => boolean) => { for (let i = 0; i < 400 && !done(); i++) { still(s); s.step(); } };

test('a party that sees nobody tries farther along the rail, and it is one visit', () => {
  const { s, e, g, from } = scene();
  until(s, () => !!g.visit!.along); assert.equal(g.visit!.along, 1); assert.equal(g.goal.id, e.id); assert.notEqual(g.goal.tile, from.tile);
  // A game saved on the way plays on the same.
  const t = loadSim(saveSim(s)); for (let i = 0; i < 60; i++) { still(s); still(t); s.step(); t.step(); } assert.equal(saveSim(t), saveSim(s));
  until(s, () => sightingStats(e.watching).stops > 0);
  const n = g.members.length, { saw, missed } = sightingStats(e.watching);
  assert.deepEqual([saw, missed, e.viewers], [n, 0, n]); assert.equal(g.visited.filter(id => id === e.id).length, 1); assert.ok(g.seen.includes('red_fox'));
});

test('with nobody showing from anywhere it leaves as before, and says so', () => {
  const { s, e, a, g } = scene(); a.sedated = 1e9;
  // Everybody is in a corner behind a thicket that the whole rail looks into.
  a.x = a.px = a.tx = g.x + 8; const items = []; const w = s.state.world;
  for (const t of e.tiles) for (const d of [0.25, 0.75]) for (const f of [0.25, 0.75]) items.push({ def: 'bamboo' as const, x: tx(w, t) + d, y: Math.floor(t / w.w) + f });
  must(s, { type: 'prop', items });
  assert.ok(!viewSpotInfo(s, e.id).some(p => sightings(s, p.x, p.y).some(q => q.animal === a && q.clarity >= NOTICE)));
  until(s, () => sightingStats(e.watching).stops > 0);
  assert.equal(sightingStats(e.watching).saw, 0); assert.equal(sightingStats(e.watching).missed, g.members.length); assert.equal(g.visit!.along, undefined);
});

test('the deep exhibits of the ready-made parks can be watched from the back as well', async () => {
  for (const [file, names] of [['coast-redwood', ['Berry Hollow']], ['wild-encounters', ['Cretaceous Rise']], ['whale-coast', ['Tiger Lagoon', 'Fossa Ridge']]] as const) {
    const s = loadSim(await openStore().unpack(readFileSync(`src/content/${file}.zoo.txt`, 'utf8'))), hidden = new Map<string, number>();
    const homes = names.map(n => s.state.exhibits.find(e => e.name === n)!);
    for (let t = 0; t < 1200; t++) {
      s.step(); if (t % 20) continue;
      for (const e of homes) if (!viewSpotInfo(s, e.id).some(p => connected(s, p.tile) && sightings(s, p.x, p.y).some(q => q.animal.exhibit === e.id && q.clarity >= NOTICE))) hidden.set(e.name, (hidden.get(e.name) ?? 0) + 1);
    }
    for (const e of homes) assert.ok((hidden.get(e.name) ?? 0) <= 3, `${e.name}: nobody shows ${hidden.get(e.name)} times in 60`);
  }
});
