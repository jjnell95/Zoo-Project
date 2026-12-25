// Blueprints: any part of any zoo can be copied, turned, mirrored, set down as one job and handed on as text, and a part of the zoo can be moved.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { inflateRawSync } from 'node:zlib';
import { box, dice, fence, hash, land, ok, rect } from './core-util.ts';
import { audit, lookCommand, unexplained } from './robust-util.ts';
import { herd, hire, smallZoo } from './fixture-people.ts';
import { BARRIERS, BUILDINGS, PATH_IDS, PATHS, PROPS, SCENARIOS, TERRAIN, TERRAIN_IDS } from '../src/content/index.ts';
import { hEdge, idx, vEdge } from '../src/core/grid.ts';
import { PRINT_SIDE, type Area, type Blueprint, type PrintPart } from '../src/core/blueprint.ts';
import { coverOf, printCost, printCounts, printResearch, roomTiles, soundPrint, takeArea, turnPrint, type Taken } from '../src/sim/blueprint.ts';
import { CODE, printCode, readPrintCode } from '../src/sim/blueprint-code.ts';
import { ALREADY } from '../src/sim/stamp.ts';
import { createSim, loadSim } from '../src/sim/sim.ts';
import { waterAt } from '../src/sim/world.ts';
import type { Command, Rot, Sim, StampCommand } from '../src/core/types.ts';

const TURNS = [0, 1, 2, 3] as Rot[], EVERY = TURNS.flatMap(rot => [false, true].map(flip => ({ rot, flip }))), PARTS: PrintPart[] = ['all', 'garden', 'built', 'exhibit'];
const parks = ['coast', 'shores', 'canopy', 'lakeside', 'atlas-gardens', 'willow'].map(f => { const s = loadSim(inflateRawSync(Buffer.from(readFileSync(`src/content/${f}.zoo.txt`, 'utf8').replace(/\s+/g, '').slice(4), 'base64')).toString()); s.state.freeBuild = false; s.state.money = 5e6; return s; });
const bare = (o: Parameters<typeof land>[0] = {}): Sim => { const s = land({ size: [96, 96], money: 5e6, ...o }), w = s.state.world; w.heights.fill(2); ok(s, { type: 'bulldoze', tiles: box(s, 2, 2, 92, 93), what: 'props' }); (s as unknown as { undos: unknown[] }).undos.length = 0; return loadSim(hash(s)); };
const take = (s: Sim, x: number, y: number, w: number, h: number, part: PrintPart = 'all'): Taken => { const t = takeArea(s, { x, y, w, h }, part); if (typeof t === 'string') throw new Error(t); return t; };
const stamp = (print: Blueprint, x: number, y: number, rot: Rot = 0, flip = false): StampCommand => ({ type: 'stamp', print, x, y, rot, flip });
// Everything a zoo can wear: paint, stained fences, words on its signs and borders along its paths.
for (const [k, s] of parks.entries()) { const r = dice(k + 40); for (const b of s.state.buildings.filter(q => q.def === 'trail_sign').slice(0, 4)) { ok(s, { type: 'removeBuilding', id: b.id }); s.apply({ type: 'building', def: 'exhibit_sign', x: b.x, y: b.y, rot: b.rot }); } for (let i = 0; i < 260; i++) { const c = lookCommand(s, r); if (c.type !== 'zooColors') s.apply(c); } }
/** The box round an exhibit, a tile wider if there is room. */
const round = (s: Sim, id: number): Area => { const w = s.state.world, e = s.d.byId.exhibit(id)!, xs = e.tiles.map(t => t % w.w), ys = e.tiles.map(t => Math.floor(t / w.w)), x = Math.min(...xs), y = Math.min(...ys); return { x, y, w: Math.max(...xs) - x + 1, h: Math.max(...ys) - y + 1 }; };
/** The blueprint without what a second reading could tell differently: the name, and the order things were found in. */
const plain = (p: Blueprint) => ({ ...p, name: '', fence: [...p.fence].sort((a, b) => a[0] - b[0]), plants: p.plants.map(q => `${q.def} ${q.x} ${q.y} ${q.rot} ${q.scale}`).sort(), stands: p.stands.map(b => `${b.def} ${b.x} ${b.y} ${b.rot} ${b.paint} ${b.words}`).sort(), rooms: p.rooms.map(r => { const t = roomTiles(p, r); return `${Math.min(...t)} ${t.length} ${r.species} ${r.salinity} ${r.gate} ${r.stain}`; }).sort() });
/** Preview, build, look, take back, build again. */
function build(s: Sim, cmd: Command, msg: string) {
  const before = hash(s), p = s.preview(cmd); assert.ok(hash(s) === before, `${msg}: the preview changed the zoo`); assert.ok(p.ok, `${msg}: ${p.reason}`);
  const cash = s.state.money, o = ok(s, cmd); assert.equal(o.cost, p.cost, msg); assert.equal(o.reason, p.reason, msg); assert.deepEqual(o.earth, p.earth, msg); assert.ok(Math.abs(cash - s.state.money - p.cost) < 0.011, `${msg}: paid ${cash - s.state.money} for ${p.cost}`);
  assert.deepEqual(audit(s), [], msg); const after = hash(s); assert.ok(s.undo().ok); assert.ok(hash(s) === before, `${msg}: undo`); assert.ok(s.redo().ok); assert.ok(hash(s) === after, `${msg}: redo`); return o;
}
function refused(s: Sim, cmd: Command, why: RegExp | string, marked = true) {
  const before = hash(s), p = s.preview(cmd), o = s.apply(cmd); assert.equal(o.ok, false, `expected ${why}`); typeof why === 'string' ? assert.equal(o.reason, why) : assert.match(o.reason!, why); assert.deepEqual(o, p); if (marked) assert.ok(o.bad?.length, `nothing marked: ${o.reason}`); assert.ok(hash(s) === before);
}

test('eight ways to lay a blueprint: four turns come round again, two flips cancel, and nothing gets lost', () => {
  const s = parks[4], e = s.state.exhibits.filter(q => { const r = round(s, q.id); return r.w < 38 && r.h < 38; })[2], { x, y, w, h } = round(s, e.id), p = take(s, x - 1, y - 1, w + 2, h + 2).print; assert.ok(p.stands.length + p.plants.length > 5 && p.fence.length > 20); assert.ok(soundPrint(p));
  for (const { rot, flip } of EVERY) {
    const q = turnPrint(p, rot, flip), msg = `${rot} ${flip}`; assert.ok(soundPrint(structuredClone(q)), msg); assert.deepEqual([q.w, q.h], rot % 2 ? [p.h, p.w] : [p.w, p.h]); assert.equal(turnPrint(p, rot, flip), q, 'worked out once');
    assert.deepEqual(printCounts(q), printCounts(p)); assert.equal(printCost(q), printCost(p)); assert.equal(coverOf(q).reduce((n, v) => n + v, 0), coverOf(p).reduce((n, v) => n + v, 0));
    const back = flip ? turnPrint(q, rot, true) : turnPrint(q, ((4 - rot) % 4) as Rot), a = plain(back), b = plain(p); assert.deepEqual({ ...a, plants: 0 }, { ...b, plants: 0 }, msg);
    // Four turns by a quarter of 6.28 and a bit: a plant may be a hundredth off.
    back.plants.forEach((g, i) => { const was = p.plants[i], d = Math.abs(g.rot - was.rot); assert.deepEqual([g.def, g.x, g.y, g.scale], [was.def, was.x, was.y, was.scale]); assert.ok(d < 0.021 || d > 6.26, `${g.rot} ${was.rot}`); });
  }
  // A building that looks south, at the west end, looks west at the north end once turned, and east when it is a mirror image as well.
  const q: Blueprint = { name: '', w: 3, h: 2, soil: ['lawn', 'lawn', 'lawn', 'lawn', 'lawn', 'lawn'], path: Array(6).fill(null), fence: [[0, 'chain_link']], plants: [{ def: 'reeds', x: 0.25, y: 0.75, rot: 1, scale: 1 }], stands: [{ def: 'snack_kiosk', x: 2, y: 0, rot: 1 }], rooms: [] };
  assert.deepEqual(turnPrint(q, 1).stands, [{ def: 'snack_kiosk', x: 1, y: 2, rot: 2 }]); assert.deepEqual(turnPrint(q, 0, true).stands, [{ def: 'snack_kiosk', x: 0, y: 0, rot: 3 }]);
  assert.deepEqual(turnPrint(q, 1).fence, [[vEdge({ w: 2, h: 3 }, 2, 0), 'chain_link']]); assert.deepEqual(turnPrint(q, 0, true).plants, [{ def: 'reeds', x: 2.75, y: 0.75, rot: 5.28, scale: 1 }]);
});

test('every exhibit of every tour park can be copied whole and built on bare ground, facing any way, with its fence closed and its species planned', () => {
  let n = 0, tanks = 0, hills = 0, stains = 0;
  for (const [k, park] of parks.entries()) {
    const s = bare({ seed: k + 3 });
    for (const [i, e] of park.state.exhibits.entries()) {
      const a = round(park, e.id); if (a.w > PRINT_SIDE || a.h > PRINT_SIDE) { assert.match(takeArea(park, a, 'exhibit') as string, /40 by 40/); continue; }
      const t = takeArea(park, { ...a, exhibit: e.id }, 'exhibit'); if (typeof t === 'string') throw new Error(`${e.name}: ${t}`); const { print } = t, msg = `${k} ${e.name}`;
      assert.ok(soundPrint(print), msg); assert.equal(print.rooms.length, 1); assert.equal(coverOf(print).filter(Boolean).length, e.tiles.length, msg); const { rot, flip } = EVERY[i % 8], cmd = stamp(print, 24, 24, rot, flip); if (print.rise) hills++;
      build(s, cmd, msg); const made = s.state.exhibits; assert.equal(made.length, 1, msg); assert.equal(made[0].tiles.length, e.tiles.length, msg); assert.equal(made[0].tank, e.tank, msg); assert.equal(made[0].stain, e.stain, msg); if (e.stain) stains++; if (e.tank) { tanks++; assert.equal(made[0].salinity, e.salinity, msg); }
      const lives = park.d.animalsIn(e.id); if (lives.length) assert.ok(lives.some(q => q.species === made[0].intended), msg); assert.ok(s.state.world.barrier[made[0].gate], msg);
      assert.equal(s.state.animals.length, 0); assert.equal(s.state.staff.length, 0); s.undo(); n++;
    }
  }
  assert.ok(n > 90 && tanks > 15 && hills > 5 && stains > 40, `${n} exhibits, ${tanks} tanks, ${hills} with hills, ${stains} stained`);
});

test('any rectangle, any part: what was copied is what stands there, reads back the same, and goes through text unchanged', () => {
  const r = dice(9); let n = 0, borders = 0, painted = 0; const tally: Record<PrintPart, number> = { all: 0, garden: 0, built: 0, exhibit: 0 };
  for (const [k, park] of parks.entries()) {
    const w = park.state.world, s = bare({ seed: 50 + k });
    for (let i = 0; i < 26; i++) {
      const pw = 3 + r.int(i % 5 ? 14 : 37), ph = 3 + r.int(i % 5 ? 14 : 37), part = PARTS[i % 4], area = part === 'exhibit' ? round(park, r.of(park.state.exhibits).id) : { x: r.int(w.w - pw), y: r.int(w.h - ph), w: pw, h: ph }, t = takeArea(park, area, part); if (typeof t === 'string') { assert.match(t, /\.$/); continue; }
      const { print } = t, msg = `${k}/${i} ${part}`; assert.ok(soundPrint(print), msg); const code = printCode({ ...print, name: 'Näme 7' }), back = readPrintCode(code); if (typeof back === 'string') throw new Error(`${msg}: ${back}`);
      assert.equal(back.name, 'Näme 7'); assert.deepEqual(plain(back), plain(print), msg); assert.ok(code.length < 60 + 8 * (print.plants.length + print.stands.length + print.fence.length + print.w * print.h) + 900, `${msg}: ${code.length}`);
      const { rot, flip } = EVERY[i % 8], cmd = stamp(print, 20, 20, rot, flip), p = s.preview(cmd);
      // Plants that live in a tank want one around them, and a part of a tank has none to give.
      if (!p.ok) { assert.match(p.reason!, part === 'garden' ? /only lives in a tank|tank or|tank\./ : /too steep/, `${msg}: ${p.reason}`); continue; }
      build(s, cmd, msg); const lies = turnPrint(print, rot, flip), again = take(s, 20, 20, lies.w, lies.h).print, c = coverOf(lies); tally[part]++; n++; painted += lies.stands.filter(b => b.paint).length;
      for (let q = 0; q < c.length; q++) if (c[q]) { assert.equal(again.path[q], lies.path[q], msg); assert.equal(again.edging?.[q] ?? null, lies.edging?.[q] ?? null, msg); if (lies.edging?.[q]) borders++;  if (lies.soil[q]) assert.equal(again.soil[q], lies.soil[q], msg); }
      assert.deepEqual(plain(again).plants, plain(lies).plants, msg); assert.deepEqual(plain(again).stands, plain(lies).stands, msg); assert.deepEqual(plain(again).fence, plain(lies).fence, msg);
      refused(s, cmd, ALREADY, false); s.undo();
    }
  }
  assert.ok(n > 60 && PARTS.every(p => tally[p] > 4), JSON.stringify(tally)); assert.ok(borders > 60 && painted > 24, `${borders} borders, ${painted} painted`);
});

/** Bare ground with a path from the gate, a kiosk, a bench, a bed of flowers and a zebra exhibit with one tree and a pond. */
function corner(o: Parameters<typeof bare>[0] = {}) {
  const s = bare({ size: [64, 64], ...o }), { x, y } = s.state.entrance; ok(s, { type: 'path', tiles: box(s, x, y - 30, 1, 31), path: 'brick' }); ok(s, { type: 'terrain', tiles: box(s, x + 2, y - 28, 7, 6), terrain: 'savanna' }); ok(s, { type: 'terrain', tiles: box(s, x + 5, y - 26, 2, 2), terrain: 'fresh' });
  fence(s, x + 2, y - 28, 7, 6); ok(s, { type: 'prop', items: [{ def: 'acacia', x: x + 3.5, y: y - 26.5, rot: 1, scale: 1.1 }, { def: 'flower_bed', x: x - 1.5, y: y - 24.5, rot: 0, scale: 1 }] }); ok(s, { type: 'building', def: 'snack_kiosk', x: x + 1, y: y - 20, rot: 1 }); ok(s, { type: 'building', def: 'bench', x, y: y - 24, rot: 3 });
  return { s, x, y, w: s.state.world, e: s.state.exhibits[0] };
}

test('the four choices take what they say', () => {
  const { s, x, y } = corner(); ok(s, { type: 'planFor', exhibit: s.state.exhibits[0].id, species: 'zebra' }); const area = [x - 3, y - 30, 14, 14] as const;
  const all = take(s, ...area).print, garden = take(s, ...area, 'garden').print, built = take(s, ...area, 'built').print, home = take(s, ...area, 'exhibit').print;
  assert.deepEqual(printCounts(all), { paths: 14, fences: 26, plants: 2, buildings: 1, furniture: 1, ponds: 4, rooms: 1 }); assert.deepEqual([all.w, all.h, all.rise], [14, 14, undefined]);
  // Garden: the savanna, the pond, the tree and the bed of flowers, and not the lawn between them.
  assert.deepEqual(printCounts(garden), { paths: 0, fences: 0, plants: 2, buildings: 0, furniture: 0, ponds: 4, rooms: 0 }); assert.equal(coverOf(garden).filter(Boolean).length, 42 + 1);
  assert.deepEqual(printCounts(built), { paths: 14, fences: 0, plants: 0, buildings: 1, furniture: 1, ponds: 0, rooms: 0 }); assert.deepEqual([built.w, built.h, coverOf(built).filter(Boolean).length], [2, 14, 15]);
  assert.deepEqual(printCounts(home), { paths: 0, fences: 26, plants: 1, buildings: 0, furniture: 0, ponds: 4, rooms: 1 }); assert.deepEqual([home.w, home.h, home.rooms[0].species], [7, 6, 'zebra']);
  assert.match(takeArea(s, { x: x - 9, y: y - 9, w: 3, h: 3 }, 'garden') as string, /No plants or ponds/); assert.match(takeArea(s, { x: x - 9, y: y - 9, w: 3, h: 3 }, 'built') as string, /No paths/); assert.match(takeArea(s, { x: x + 3, y: y - 28, w: 9, h: 9 }, 'exhibit') as string, /all the way around/);
  // Half an exhibit is ground and plants: no loose ends of fence. The gate, land of others and animals are nobody's to copy.
  assert.equal(take(s, x + 1, y - 29, 5, 10).print.fence.length, 0); assert.equal(typeof takeArea(s, { x: 0, y: 0, w: 2, h: 5 }), 'string'); const g = take(s, x - 3, y - 3, 7, 5).print; assert.ok(!g.stands.some(b => b.def === 'entrance')); assert.equal(g.path.filter(Boolean).length, 3, 'all but the tile at the gate');
  for (const bad of [{ x: -1, y: 0, w: 4, h: 4 }, { x: 0.5, y: 0, w: 4, h: 4 }, { x: 0, y: 0, w: 41, h: 4 }, { x: 60, y: 60, w: 9, h: 9 }, { x: 0, y: 0, w: NaN, h: 1 }]) assert.equal(typeof takeArea(s, bad), 'string');
});

test('one price, by the rules of its parts, and what is there already is kept and free', () => {
  const { s, x, y, w } = corner(), all = take(s, x, y - 30, 11, 14).print, to = [x + 14, y - 30] as const, flowers = PROPS.acacia.cost;
  const bill = 14 * PATHS.brick.cost + 26 * BARRIERS.split_rail.cost + 38 * TERRAIN.savanna.cost + 4 * TERRAIN.fresh.cost + flowers + BUILDINGS.snack_kiosk.cost + BUILDINGS.bench.cost; assert.equal(build(s, stamp(all, ...to), 'corner').cost, bill); assert.equal(s.state.exhibits.length, 2);
  // Next to itself: the two exhibits stand fence to fence, and share it.
  const home = take(s, x + 2, y - 28, 7, 6, 'exhibit').print; assert.equal(build(s, stamp(home, x + 2, y - 22), 'below').cost, (26 - 7) * BARRIERS.split_rail.cost + 38 * TERRAIN.savanna.cost + 4 * TERRAIN.fresh.cost + PROPS.acacia.cost); assert.equal(s.state.exhibits.length, 3);
  const z = corner(), glass = take(z.s, x + 2, y - 28, 7, 6, 'exhibit').print; ok(z.s, { type: 'barrier', edges: rect(z.s, x + 2, y - 28, 7, 6), barrier: 'chain_link' }); refused(z.s, stamp(glass, x + 2, y - 22), /Another kind of fence/);
  // Fence and plants that are paid for already come out of the shed first.
  const q = bare(); q.state.post = { ...q.state.post!, shed: { split_rail: 30, acacia: 1 } } as typeof q.state.post; const before = hash(q); assert.equal(ok(q, stamp(home, 30, 30)).cost, 38 * TERRAIN.savanna.cost + 4 * TERRAIN.fresh.cost); assert.deepEqual(q.state.post!.shed, { split_rail: 4 }); q.undo(); assert.ok(hash(q) === before); assert.ok(q.redo().ok); assert.deepEqual(q.state.post!.shed, { split_rail: 4 });
  s.state.money = 10; refused(s, stamp(all, x - 20, y - 30), /Needs/, false); assert.ok(w.path.length);
});

test('it says no with a reason, marks the tiles and changes nothing', () => {
  const { s, x, y, e } = corner(), all = take(s, x, y - 30, 11, 14).print, home = take(s, x + 2, y - 28, 7, 6, 'exhibit').print, garden = take(s, x - 3, y - 30, 13, 14, 'garden').print;
  refused(s, stamp(all, x + 5, y - 30), /in the way|not in|cannot walk/); refused(s, stamp(home, x + 4, y - 27), new RegExp(`outside the fence, not in ${e.name}`)); refused(s, stamp(all, 0, 10), /outside your land/); refused(s, stamp(all, 60, 10), /outside your land/); refused(s, stamp(all, -90, 10), /outside your land/, false); refused(s, stamp(garden, x - 5, y - 30), /path in the way/);
  const t = bare(); ok(t, { type: 'terrain', tiles: box(t, 30, 30, 4, 4), terrain: 'fresh' }); refused(t, stamp(take(s, x, y - 30, 2, 14, 'built').print, 30, 28), /boardwalk/); assert.ok(t.preview(stamp(all, 28, 28)).ok, 'the ground of the blueprint fills a pond in');
  ok(t, { type: 'barrier', edges: [hEdge(t.state.world, 45, 45)], barrier: 'chain_link' }); refused(t, stamp(all, 45, 40), /fence/); t.state.props.push({ id: t.id(), def: 'boxcar', x: 60.5, y: 60.5, rot: 0, scale: 1 }); const u = loadSim(hash(t)); refused(u, stamp(all, 60, 60), /landmark/);
  for (let j = 0; j <= 96; j++) for (let i = 0; i <= 96; i++) u.state.world.heights[j * 97 + i] = Math.min(8, Math.max(0, (i - 20) * 2)); refused(u, stamp(all, 16, 5), /too steep/);
  for (const cmd of [stamp(all, 20, 20, 7 as Rot), stamp({ ...all, w: 5 }, 20, 20), stamp({ ...all, plants: [{ def: 'constructor' as 'oak', x: 0.5, y: 0.5, rot: 0, scale: 1 }] }, 20, 20), stamp(null as unknown as Blueprint, 20, 20), stamp({ ...all, stands: [{ def: 'entrance', x: 0, y: 0, rot: 0 }] }, 1, 1), stamp({ ...all, plants: [{ def: 'boxcar', x: 5.5, y: 12.5, rot: 0, scale: 1 }] }, 20, 20)]) refused(s, cmd, /cannot be read/, false);
  refused(s, stamp(all, 20.5, 20), /outside/, false); refused(s, stamp(all, NaN, 20), /outside/, false);
  // Research, and fences a scenario does without.
  const poor = land({ size: [64, 64], allResearch: false }), glass: Blueprint = { ...home, fence: home.fence.map(([q]) => [q, 'tank_glass']) }; assert.ok(printResearch(glass).length); refused(poor, stamp(glass, 20, 20), /^Research ".+" first\.$/, false);
  const strict = SCENARIOS.find(q => q.noBarriers?.length)!, z = createSim({ scenario: strict, zooName: 'T', allResearch: true, money: 1e6 }), ban = strict.noBarriers![0]; refused(z, stamp({ ...home, fence: home.fence.map(([q]) => [q, ban]) }, 20, 20), /cannot use a .* in this scenario/, false);
});

test('hills come along, foundations are leveled, and a garden fits into an exhibit where the animals have their say', () => {
  const { s, x, y, w } = corner(), at = (a: number, b: number) => b * (w.w + 1) + a; ok(s, { type: 'sculpt', tiles: box(s, x + 3, y - 24, 2, 1), op: 'raise' }); ok(s, { type: 'sculpt', tiles: box(s, x + 3, y - 24, 1, 1), op: 'raise' });
  const home = take(s, x + 2, y - 28, 7, 6, 'exhibit').print; assert.equal(Math.max(...home.rise!), 2); const o = build(s, stamp(home, x + 14, y - 28), 'hill'); assert.ok(o.earth!.length >= 4); assert.equal(w.heights[at(x + 15, y - 24)], 4); assert.equal(w.heights[at(x + 14, y - 28)], 2);
  const flat = take(corner().s, x + 1, y - 20, 1, 1, 'built').print; w.heights[at(x - 9, y - 20)] = 3; const p = s.preview(stamp(flat, x - 9, y - 20)); assert.equal(p.cost, BUILDINGS.snack_kiosk.cost + 6); assert.match(p.reason!, /does not touch a path/); ok(s, stamp(flat, x - 9, y - 20)); assert.equal(w.heights[at(x - 9, y - 20)], 2);
  const z = corner(), e = z.e; herd(z.s, 'zebra', x + 3, y - 25, 3); const grass: Blueprint = { name: '', w: 1, h: 1, soil: ['savanna'], path: [null], fence: [], plants: [{ def: 'acacia', x: 0.5, y: 0.5, rot: 1, scale: 1 }], stands: [], rooms: [] }; let faces = 0; z.s.on('reaction', () => faces++);
  ok(z.s, stamp(grass, x + 7, y - 27)); assert.equal(z.s.d.exhibitAt[idx(z.w, x + 7, y - 27)], e.id); assert.ok(faces > 0, 'the zebras noticed'); assert.ok((e.spent ?? 0) > 0);
  refused(z.s, stamp(take(z.s, x + 2, y - 28, 7, 6, 'exhibit').print, x + 3, y - 28), /outside the fence/); const design = take(corner().s, x + 2, y - 28, 7, 6, 'exhibit').print; assert.equal(ok(z.s, stamp(design, x + 2, y - 28)).cost, 0, 'its own design put back, with the zebras at home'); assert.equal(z.s.d.animalsIn(e.id).length, 3); refused(z.s, stamp(design, x + 2, y - 28), ALREADY, false);
});

test('moving: the exhibit goes with its name, its gate, its keeper and its food, for half the price of a copy, and undo brings all of it back', () => {
  const { s, x, y, w, e } = corner(); ok(s, { type: 'rename', ref: { type: 'exhibit', id: e.id }, name: 'Stripes' }); const gate = vEdge(w, x + 9, y - 25); ok(s, { type: 'moveGate', exhibit: e.id, edge: gate }); const k = hire(s, 'keeper'); ok(s, { type: 'assign', staff: k.id, exhibits: [e.id] }); e.food = 12; ok(s, { type: 'planFor', exhibit: e.id, species: 'zebra' });
  const from: Area = { x: x + 1, y: y - 29, w: 9, h: 8 }, shift = (part: PrintPart, a: number, b: number, rot: Rot = 0, flip = false): Command => ({ type: 'shift', from, part, x: a, y: b, rot, flip });
  const print = take(s, from.x, from.y, from.w, from.h, 'exhibit').print, half = 26 * BARRIERS.split_rail.cost / 2 + PROPS.acacia.cost / 2, ground = 38 * TERRAIN.savanna.cost + 4 * TERRAIN.fresh.cost + 42 * TERRAIN.lawn.cost;
  const o = build(s, shift('exhibit', x + 14, y - 28, 1), 'far'); assert.equal(o.cost, Math.round((half + ground) * 100) / 100); assert.equal(s.state.exhibits.length, 1); const now = s.state.exhibits[0]; assert.deepEqual([now.name, now.food, now.intended, now.gateManual, k.assigned], ['Stripes', 12, 'zebra', true, [now.id]]);
  assert.equal(now.gate, hEdge(w, x + 14 + (6 - 1 - 3), y - 28 + 7)); assert.ok(box(s, x + 2, y - 28, 7, 6).every(t => TERRAIN_IDS[w.terrain[t]] === 'lawn' && !s.d.propsAt.has(t)), 'grass closes over the gap'); assert.ok(!s.state.ruins?.length);
  // Taken back later, with the clock running.
  for (let i = 0; i < 60; i++) s.step(); assert.ok(s.undo().ok); assert.deepEqual(s.state.exhibits.map(q => [q.id, q.name, q.gate]), [[e.id, 'Stripes', gate]]); assert.deepEqual(k.assigned, [e.id]); assert.deepEqual(audit(s), []);
  // Onto part of its own ground.
  build(s, shift('exhibit', x + 4, y - 26), 'a step'); assert.equal(s.state.exhibits.length, 1); assert.equal(s.state.exhibits[0].name, 'Stripes'); assert.equal(printCounts(take(s, x + 4, y - 26, 7, 6, 'exhibit').print).fences, 26); assert.equal(print.fence.length, 26); s.undo();
  refused(s, shift('exhibit', x + 2, y - 28), ALREADY, false);
  herd(s, 'zebra', x + 3, y - 25, 2); refused(s, shift('exhibit', x + 14, y - 28), /Animals live in Stripes\. Move them out first/); refused(s, shift('all', x + 14, y - 28), /Animals live in Stripes/);
});

test('moving a kiosk keeps its till and its price, and moving a path leaves none behind', () => {
  const { s, x, y, w } = corner(), b = s.state.buildings.find(q => q.def === 'snack_kiosk')!; ok(s, { type: 'setPrice', building: b.id, price: 2 }); b.income = 77; b.condition = 60; const from = { x, y: y - 22, w: 2, h: 4 }, n = w.path.filter(Boolean).length;
  build(s, { type: 'shift', from, part: 'built', x: x - 8, y: y - 22, rot: 0 }, 'kiosk'); const now = s.state.buildings.find(q => q.def === 'snack_kiosk')!; assert.deepEqual([now.x, now.price, now.income, now.condition], [x - 7, 2, 77, 60]); assert.equal(w.path.filter(Boolean).length, n); assert.equal(w.path[idx(w, x, y - 21)], 0);
  // Two exhibits that share a fence: the one that stays keeps it.
  const z = corner(), home = take(z.s, x + 2, y - 28, 7, 6, 'exhibit').print; ok(z.s, stamp(home, x + 2, y - 22)); build(z.s, { type: 'shift', from: { x: x + 2, y: y - 28, w: 7, h: 6 }, part: 'exhibit', x: x + 14, y: y - 28, rot: 0 }, 'shared'); assert.equal(z.s.state.exhibits.length, 2);
});

test('a code that has been cut, altered, made up or made for something else is refused in one plain sentence', () => {
  const p = take(corner().s, corner().x, corner().y - 30, 11, 14).print, code = printCode({ ...p, name: '<b>Pond\u202e & "bench"</b>' }), r = dice(4), polite = (v: unknown) => { const o = readPrintCode(v); assert.equal(typeof o, 'string', `taken for a blueprint: ${String(v).slice(0, 40)}`); assert.match(o as string, /^[A-Z][^—]{8,90}\.( Codes begin with ZB1\.)?$/); };
  assert.ok(code.startsWith(CODE)); assert.match(code, /^ZB1\.[\w-]+$/); assert.equal((readPrintCode(`  ${code.replace(/(.{40})/g, '$1\n')} `) as Blueprint).name, '<b>Pond & "bench"</b>'); assert.ok(code.length < 700, `${code.length} characters`);
  for (const v of [undefined, null, 7, {}, '', '   ', 'hello', 'MM1.abcd', 'ZB2.abcd', 'ZB1.', 'ZB1.!!!!', 'ZB1.AAAA', 'x'.repeat(2e6), CODE + 'A'.repeat(1e5)]) polite(v);
  for (let i = 5; i < code.length; i += 7) polite(code.slice(0, i));
  for (let i = 0; i < 400; i++) { const k = 4 + r.int(code.length - 4), c = r.of([...'ABCDEFxyz0189-_']); if (code[k] !== c) { const o = readPrintCode(code.slice(0, k) + c + code.slice(k + 1)); if (typeof o !== 'string') assert.ok(soundPrint(o)); } }
  // With the check put right by hand, whatever is inside is still looked at.
  const bytes = Buffer.from(code.slice(4), 'base64url'), sign = (b: Buffer) => { let h = 0x811c; for (let i = 0; i < b.length - 2; i++) h = Math.imul(h ^ b[i], 0x193) >>> 0 & 0xffff ^ (h >>> 7); h &= 0xffff; b[b.length - 2] = h & 255; b[b.length - 1] = h >> 8; return CODE + b.toString('base64url'); }; assert.equal(sign(Buffer.from(bytes)), code); let taken = 0;
  for (let i = 0; i < 3000; i++) { const b = Buffer.from(bytes); for (let q = 0; q <= i % 3; q++) b[r.int(b.length - 2)] = r.int(256); const o = readPrintCode(sign(b)); if (typeof o === 'string') continue; taken++; assert.ok(soundPrint(structuredClone(o))); const s = bare(); if (taken < 12) { const a = s.preview(stamp(o, 20, 20)), z = s.apply(stamp(o, 20, 20)); assert.equal(a.ok, z.ok); assert.deepEqual(audit(s), []); } }
  const from = structuredClone(p) as Blueprint; from.plants[0].def = 'nowhere_tree' as 'oak'; assert.match(readPrintCode(printCode({ ...from, name: 'X' })) as string, /does not have/);
});

test('anywhere in any zoo, copying and moving with the clock running: the zoo stays sound and the books add up', () => {
  for (const [k, scenario] of SCENARIOS.entries()) {
    const s = createSim({ scenario, zooName: 'T', money: 1e6, allResearch: true }), r = dice(k + 31), w = s.state.world, base = unexplained(s), prints: Blueprint[] = []; let built = 0, moved = 0;
    for (let i = 0; i < 90; i++) {
      const area = { x: r.int(w.w - 12), y: r.int(w.h - 12), w: 2 + r.int(10), h: 2 + r.int(10) }, part = r.of(PARTS), rot = r.int(4) as Rot, flip = r.next() < 0.5, t = takeArea(s, area, part); if (typeof t !== 'string') prints.push(t.print);
      const cmd: Command = r.next() < 0.5 && prints.length ? { type: 'stamp', print: r.of(prints), x: r.int(w.w), y: r.int(w.h), rot, flip } : { type: 'shift', from: area, part, x: area.x + r.int(9) - 4, y: area.y + r.int(9) - 4, rot, flip }, before = hash(s), p = s.preview(cmd), o = s.apply(cmd);
      assert.deepEqual([o.ok, o.cost, o.reason, o.bad, o.earth], [p.ok, p.cost, p.reason, p.bad, p.earth]); if (!o.ok) { assert.ok(hash(s) === before); assert.match(o.reason!, /^[A-Z].*\.$/); continue; }
      cmd.type === 'stamp' ? built++ : moved++; assert.deepEqual(audit(s), [], `${scenario.id} ${i} ${JSON.stringify({ ...cmd, print: 0 })}`); if (i % 3 === 0) { const after = hash(s); assert.ok(s.undo().ok); assert.ok(hash(s) === before, `${scenario.id} ${i}`); assert.ok(s.redo().ok); assert.ok(hash(s) === after); } if (i % 4 === 0) for (let q = 0; q < 8; q++) s.step();
    }
    assert.ok(built + moved > 8, `${scenario.id}: ${built} and ${moved}`); assert.ok(Math.abs(unexplained(s) - base) < 0.05); while (s.undo().ok); assert.deepEqual(audit(s), [], scenario.id); const again = loadSim(hash(s)); assert.ok(hash(again) === hash(s));
  }
});

test('a full blueprint is looked at quickly enough to follow the pointer on the largest map', () => {
  const park = parks[0], w = park.state.world; let print: Blueprint | undefined, most = 0;
  for (let y = 4; y < w.h - 40; y += 9) for (let x = 4; x < w.w - 40; x += 9) { const t = takeArea(park, { x, y, w: 40, h: 40 }); if (typeof t !== 'string' && t.print.plants.length > most) { most = t.print.plants.length; print = t.print; } }
  const s = land({ size: [128, 128], money: 1e7 }); s.state.world.heights.fill(2); assert.ok(s.preview(stamp(print!, 30, 30)).ok); let at = 0, each = Infinity; for (let i = 0; i < 30; i++) { const start = performance.now(); at += Number(s.preview(stamp(print!, 20 + i, 30 + i % 3)).ok); each = Math.min(each, performance.now() - start); }   // the quickest look: the others wait for the rest of the machine
  console.log(`# ${most} plants, ${print!.fence.length} fences: ${each.toFixed(1)} ms for a look, ${printCode(print!).length} characters, ${at} fit`); assert.ok(each < 40, `${each} ms`);
});
