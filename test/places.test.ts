// Ready-made places: one command, one price, one undo, and nothing in them that could not have been put down by hand.
import test from 'node:test';
import assert from 'node:assert/strict';
import { box, dice, fence, hash, land, ok } from './core-util.ts';
import { build, field as park, herd, hire, pave, yard } from './fixture-people.ts';
import { BUILDINGS, PATH_IDS, PATHS, PLACES, PLACE_IDS, PROPS, SCENARIOS, TERRAIN, TERRAIN_IDS } from '../src/content/index.ts';
import { frontTile, idx } from '../src/core/grid.ts';
import { buildingTiles } from '../src/sim/derive.ts';
import { connected, walkable } from '../src/sim/paths.ts';
import { placeBill, placeFor, placeResearch, placeSize, reach } from '../src/sim/places.ts';
import { createSim, loadSim } from '../src/sim/sim.ts';
import { growsOn } from '../src/core/roots.ts';
import { waterAt } from '../src/sim/world.ts';
import { itemOf, lockReason } from '../src/ui/catalogue.ts';
import { pathTiles } from '../src/ui/geom.ts';
import { audit } from './robust-util.ts';
import type { PlaceCommand, PlaceId, Rot, Sim } from '../src/core/types.ts';

const TURNS = [0, 1, 2, 3] as const, at = (place: PlaceId, rot: Rot = 0, x = 20, y = 18): PlaceCommand => ({ type: 'place', place, x, y, rot });
/** Flat, bare ground with a path at the gate. */
function field(o: Parameters<typeof land>[0] = {}): Sim {
  const s = land({ size: [48, 48], ...o }), w = s.state.world, e = s.state.entrance;
  w.heights.fill(2);
  if (!w.path[idx(w, e.x, e.y)]) ok(s, { type: 'path', tiles: [idx(w, e.x, e.y)], path: 'concrete' });
  return s;
}
const each = (f: (id: PlaceId, rot: Rot, msg: string) => void) => { for (const id of PLACE_IDS) for (const rot of TURNS) f(id, rot, `${id} turned ${rot}`); };
function refused(s: Sim, cmd: PlaceCommand, why: RegExp, marked = true) {
  const before = hash(s), undo = s.canUndo(), p = s.preview(cmd), o = s.apply(cmd);
  assert.equal(o.ok, false, `${cmd.place} should not fit`); assert.match(o.reason!, why); assert.deepEqual(o, p);
  if (marked) assert.ok(o.bad?.length, `nothing marked: ${o.reason}`);
  assert.ok(hash(s) === before, 'a refusal changed the zoo'); assert.equal(s.canUndo(), undo);
}

test('every plan is a proper drawing: whole rows, known letters, an edge to join, and furniture where it belongs', () => {
  for (const id of PLACE_IDS) {
    const d = PLACES[id], [w] = placeSize(id), used = new Set(d.plan.join(''));
    assert.equal(d.id, id); assert.ok(d.plan.every(r => r.length === w), id);
    for (const c of used) assert.ok('.:=~#^v<>'.includes(c) || c in d.beds, `${id}: what is "${c}"?`);
    for (const c of Object.keys(d.beds)) assert.ok(used.has(c), `${id} never uses "${c}"`);
    const p = placeFor(at(id, 0, 0, 0)), tile = new Map(p.tiles.map(t => [`${t.x},${t.y}`, t]));
    const built = new Set<string>();
    for (const b of p.stands) {
      const def = BUILDINGS[b.def];
      for (const t of buildingTiles({ w: 100 }, b)) { const k = `${t % 100},${Math.floor(t / 100)}`; assert.ok(!built.has(k), `${id}: two things at ${k}`); built.add(k); assert.equal(def.onPath ? tile.get(k)?.path : tile.get(k)?.built, true, `${id}: ${b.def} at ${k}`); }
      if (def.needsPath) { const f = frontTile(def, b.x, b.y, b.rot); assert.ok(tile.get(`${f.x},${f.y}`)?.path, `${id}: nobody can get to the ${b.def}`); }
    }
    for (const t of p.tiles) if (t.built) assert.ok(built.has(`${t.x},${t.y}`), `${id}: a hole at ${t.x},${t.y}`);
    for (const t of p.tiles) for (const q of t.plants) assert.ok(growsOn(PROPS[q.def], TERRAIN[t.soil!].water ?? null), `${id}: ${q.def}`);
    for (const j of d.joins) assert.ok(tile.get(`${j[0]},${j[1]}`)?.path, `${id}: the way in is no path`);
    for (const j of p.joins) assert.ok(!tile.has(`${j.x},${j.y}`), `${id}: the way in leads back inside`);
    // Good company: seats, a trash can by the food, and a few kinds of plants that come back.
    assert.ok(p.stands.some(b => BUILDINGS[b.def].role === 'rest'), `${id} has nowhere to sit`);
    if (p.stands.some(b => BUILDINGS[b.def].role === 'food' || BUILDINGS[b.def].dining)) assert.ok(p.stands.some(b => b.def === 'bin'), `${id} has no trash can`);
    const kinds = new Set(p.tiles.flatMap(t => t.plants.map(q => q.def))); assert.ok(kinds.size >= 3 && kinds.size <= 7, `${id}: ${kinds.size} kinds`);
    assert.ok(placeResearch(id).length <= 1, `${id} waits for two kinds of research`);
  }
});

test('the tables are used and can be seen: takeout beside them, and no tall tree in front of one, whichever way the place is turned', () => {
  // From each corner the camera looks along a diagonal, so a tree on a tile that touches a table by its corner hides it from one of them.
  for (const id of PLACE_IDS) {
    const p = placeFor(at(id, 0, 0, 0)), tables = p.stands.filter(b => BUILDINGS[b.def].dining === 'table'); if (!tables.length) continue;
    for (const t of p.tiles) if (t.plants.some(q => PROPS[q.def].kind === 'tree')) for (const b of tables) assert.ok(Math.abs(t.x - b.x) !== 1 || Math.abs(t.y - b.y) !== 1, `${id}: a tree at ${t.x},${t.y} hides the table at ${b.x},${b.y}`);
    if (p.stands.some(b => BUILDINGS[b.def].dining === 'restaurant')) assert.ok(p.stands.some(b => BUILDINGS[b.def].dining === 'takeout'), `${id}: a restaurant has seats of its own, so who uses the tables?`);
  }
  const s = park({ seed: 11 }), { x, y } = s.state.entrance, cmd = at('cafe_courtyard', 0, x + 4, y - 14); pave(s, x - 1, y - 22, 3, 23);
  for (const [k, id] of (['zebra', 'giraffe'] as const).entries()) { yard(s, x - 13, y - 11 - k * 10, 9, 7, 'moat', 'savanna'); herd(s, id, x - 10, y - 8 - k * 10, 3); pave(s, x - 13, y - 4 - k * 10, 12, 1); }
  build(s, 'restroom', x - 2, y - 6, 3); hire(s, 'keeper'); ok(s, cmd); const plan = placeFor(cmd); pave(s, x + 2, plan.joins[0].y, plan.joins[0].x - x - 1, 1);
  for (let i = 0; i < 4000; i++) s.step();
  const used = (def: string) => s.state.buildings.filter(b => b.def === def).map(b => b.used), tables = used('picnic_table'), said = `cafe ${used('rainforest_cafe')}, pizza ${used('pizza_stand')}, tables ${tables}`;
  assert.ok(used('rainforest_cafe')[0] > 200, said); assert.equal(tables.length, 2); assert.ok(tables.every(n => n > 60), said);
});

test('every place in every direction costs what it said, can be walked, undoes exactly and survives a save', () => {
  each((id, rot, msg) => {
    const s = field(), w = s.state.world, before = hash(s), cmd = at(id, rot), plan = placeFor(cmd);
    assert.deepEqual([plan.width, plan.depth], placeSize(id, rot));
    const p = s.preview(cmd); assert.ok(p.ok, `${msg}: ${p.reason}`); assert.match(p.reason!, /cannot get in yet/, 'far from any path it says so, and builds'); assert.ok(hash(s) === before, `${msg}: preview changed the zoo`);
    const cash = s.state.money, o = ok(s, cmd);
    assert.equal(o.cost, p.cost); assert.equal(s.state.money, cash - p.cost); assert.equal(o.cost, placeBill(id).cost, `${msg}: not the price in the catalog on bare grass`);
    assert.equal(s.state.buildings.filter(b => b.def !== 'entrance').length, plan.stands.length, msg);
    for (const b of plan.stands) assert.ok(buildingTiles(w, b).every(t => s.d.byId.building(s.d.buildingAt[t])?.def === b.def), msg);
    const paths = plan.tiles.filter(t => t.path).map(t => idx(w, t.x, t.y));
    for (const t of plan.tiles) {
      const i = idx(w, t.x, t.y); assert.equal(!!w.path[i], t.path, msg); assert.equal(walkable(s, i), t.path, msg);
      if (t.soil) assert.equal(TERRAIN_IDS[w.terrain[i]], t.soil, msg); assert.equal((s.d.propsAt.get(i) ?? []).length, t.plants.length, msg);
    }
    assert.ok(paths.every(t => !connected(s, t)), msg); assert.equal(reach(s, plan).open, false);

    // A path round the outside, two tiles off, and one tile more at any of the marked ways in opens the whole of it.
    const back = hash(s), e = s.state.entrance, x0 = cmd.x - 2, y0 = cmd.y - 2, x1 = cmd.x + plan.width + 1, y1 = cmd.y + plan.depth + 1;
    const loop = [...pathTiles(w, { x: x0, y: y0 }, { x: x1, y: y1 }, true), ...pathTiles(w, { x: x0, y: y0 }, { x: x1, y: y1 }, false), ...pathTiles(w, { x: x0, y: y1 }, e, false)];
    for (const [k, j] of plan.joins.entries()) {
      ok(s, { type: 'path', tiles: loop, path: 'brick' }); assert.equal(reach(s, plan).open, false); ok(s, { type: 'path', tiles: [idx(w, j.x, j.y)], path: 'brick' });
      assert.ok(paths.every(t => connected(s, t)), `${msg}: way in ${k} does not open it`); const r = reach(s, plan); assert.ok(r.open && r.joins[k].open, `${msg}: way in ${k}`);
      assert.ok(s.undo().ok && s.undo().ok);
    }
    assert.ok(hash(s) === back);

    const again = loadSim(back); assert.ok(hash(again) === back, `${msg}: not the zoo that was saved`);
    for (let i = 0; i < 40; i++) { s.step(); again.step(); } assert.ok(hash(again) === hash(s), `${msg}: plays on differently`); assert.deepEqual(audit(s), [], msg);
    const t = field(); ok(t, cmd); assert.ok(t.undo().ok); assert.ok(hash(t) === before, `${msg}: undo`); assert.equal(t.canUndo(), field().canUndo());
  });
});

test('afterwards it is all ordinary: any part can be taken away or built on, and pays back as usual', () => {
  const s = field(), w = s.state.world, cmd = at('picnic_nook'), plan = placeFor(cmd); ok(s, cmd);
  const table = s.state.buildings.find(b => b.def === 'picnic_table')!; assert.equal(ok(s, { type: 'removeBuilding', id: table.id }).cost, -BUILDINGS.picnic_table.cost / 2);
  const bed = plan.tiles.find(t => t.plants.length)!; assert.equal(ok(s, { type: 'bulldoze', tiles: [idx(w, bed.x, bed.y)], what: 'props' }).cost, -bed.plants.reduce((n, p) => n + PROPS[p.def].cost, 0) / 2);
  const t = plan.tiles.find(t => t.path)!; ok(s, { type: 'path', tiles: [idx(w, t.x, t.y)], path: 'brick' });
});

test('it says no with a reason, and marks the tiles: water, slopes, exhibits, fences, buildings, paths, landmarks and other people’s land', () => {
  for (const id of PLACE_IDS) {
    const [fw, fd] = placeSize(id), dry = placeFor(at(id)).tiles.find(t => t.soil && !TERRAIN[t.soil].water)!, w0 = field().state.world, bed = idx(w0, dry.x, dry.y);
    let s = field(); ok(s, { type: 'terrain', tiles: box(s, 20, 18, 2, 2), terrain: 'fresh' }); if (id !== 'wetland_overlook') refused(s, at(id), /dry land/);
    s = field(); ok(s, { type: 'terrain', tiles: [bed], terrain: 'salt' }); if (!placeFor(at(id)).tiles.find(t => t.x === dry.x && t.y === dry.y)!.plants.every(p => PROPS[p.def].needs === 'any')) refused(s, at(id), /dry land/);
    s = field(); for (let y = 0; y <= 48; y++) for (let x = 0; x <= 48; x++) s.state.world.heights[y * 49 + x] = Math.min(8, Math.max(0, (x - 18) * 2)); refused(s, at(id), /too steep/);
    s = field(); fence(s, 18, 16, 5, 5); refused(s, at(id), /outside the fence, not in/);
    s = field(); ok(s, { type: 'barrier', edges: [22 + 48 * 19], barrier: 'split_rail' }); refused(s, at(id), /fence in the way/);
    s = field(); ok(s, { type: 'building', def: 'lion_statue', x: dry.x, y: dry.y, rot: 0 }); refused(s, at(id), /lion statue is in the way/);
    s = field(); ok(s, { type: 'path', tiles: [bed], path: 'brick' }); refused(s, at(id), /path in the way/);
    s = field(); s.state.props.push({ id: s.id(), def: 'boxcar', x: 21.5, y: 19.5, rot: 0, scale: 1 }); s = loadSim(hash(s)); refused(s, at(id), /landmark/);
    s = field(); refused(s, at(id, 0, 0, 18), /outside your land/); refused(s, at(id, 0, 48 - fw + 1, 18), /outside your land/); refused(s, at(id, 0, 20, -fd), /outside your land/, false);
    s.state.world.owned[bed] = 0; refused(s, at(id), /outside your land/); assert.deepEqual(s.preview(at(id)).bad, [bed]);
    s = field(); s.state.money = s.preview(at(id)).cost - 1; refused(s, at(id), /cost|need|have/i, false); s.state.money++; ok(s, at(id)); assert.equal(s.state.money, 0);
  }
  const s = field(); for (const cmd of [at('nowhere' as PlaceId), at('constructor' as PlaceId), at('picnic_nook', 7 as Rot), at('picnic_nook', 0, 20.5), at('picnic_nook', 0, NaN)]) refused(s, cmd, /no such place|outside/, false);
});

test('a path or a pond that is there already is kept, with the bench on it, and not paid for twice', () => {
  const s = field(), w = s.state.world, cmd = at('savanna_bay'), front = placeFor(cmd).tiles.filter(t => t.y === 20).map(t => idx(w, t.x, t.y)), full = s.preview(cmd).cost;
  assert.equal(front.length, 7); ok(s, { type: 'path', tiles: front, path: 'brick' }); ok(s, { type: 'building', def: 'lamp', x: 21, y: 20, rot: 0 }); const lamp = s.state.buildings.at(-1)!.id;
  // The trash can would stand where the lamp is. The lamp was there first.
  assert.equal(ok(s, cmd).cost, full - 7 * PATHS.gravel.cost - BUILDINGS.bin.cost); assert.ok(front.every(t => w.path[t] === PATH_IDS.indexOf('brick') + 1)); assert.equal(s.d.buildingAt[idx(w, 21, 20)], lamp); assert.ok(!s.state.buildings.some(b => b.def === 'bin'));

  const p = field(), q = p.state.world, over = at('wetland_overlook'), wet = placeFor(over).tiles.filter(t => t.soil === 'fresh').map(t => idx(q, t.x, t.y)), all = p.preview(over).cost;
  ok(p, { type: 'terrain', tiles: wet.slice(-7), terrain: 'reed_channel' }); assert.equal(ok(p, over).cost, all - 7 * TERRAIN.fresh.cost); assert.ok(wet.every(t => waterAt(q, t))); assert.equal(TERRAIN_IDS[q.terrain[wet.at(-1)!]], 'reed_channel');
});

test('uneven ground is leveled under a building or a pond, for the same price as any digging, and plants give way', () => {
  for (const id of ['cafe_courtyard', 'wetland_overlook'] as const) {
    const s = field(), w = s.state.world, plan = placeFor(at(id)), foot = plan.tiles.find(t => t.built || t.soil === 'fresh')!; w.heights[(foot.y + 1) * 49 + foot.x + 1] = 3;
    ok(s, { type: 'prop', items: [{ def: 'oak', x: 21.5, y: 18.5 }] }); const before = hash(s), p = s.preview(at(id)); assert.equal(p.cost, placeBill(id).cost + 6);
    ok(s, { type: 'path', tiles: pathTiles(w, { x: plan.joins[0].x, y: plan.joins[0].y }, { x: plan.joins[0].x, y: plan.joins[0].y }, true), path: 'brick' }); s.undo();
    ok(s, at(id)); assert.equal(w.heights[(foot.y + 1) * 49 + foot.x + 1], 2); assert.ok(!s.state.props.some(q => q.def === 'oak' && q.x === 21.5 && q.y === 18.5)); assert.ok(s.undo().ok); assert.ok(hash(s) === before);
  }
});

test('research locks it by name, the catalog shows it, and plants in the shed are used first', () => {
  const s = land({ size: [48, 48], allResearch: false }); s.state.world.heights.fill(2);
  assert.deepEqual(PLACE_IDS.filter(id => placeResearch(id).length), ['wetland_overlook', 'cafe_courtyard', 'market_square', 'tide_court']);
  for (const id of PLACE_IDS) placeResearch(id).length ? refused(s, at(id), /^Research ".+" first\.$/, false) : assert.ok(s.preview(at(id)).ok, id);
  assert.deepEqual(PLACE_IDS.map(id => lockReason(s, itemOf('k:' + id)!)), ['', '', 'Research Nicer paths first.', 'Research Better food first.', '', 'Research Better food first.', '', 'Research Nicer paths first.']); assert.ok(PLACE_IDS.every(id => !lockReason(field(), itemOf('k:' + id)!)));
  const g = field(), n = placeFor(at('savanna_bay')).tiles.flatMap(t => t.plants).filter(p => p.def === 'elephant_grass').length; g.state.post = { ...g.state.post!, shed: { elephant_grass: n + 2 } } as typeof g.state.post;
  const before = hash(g); assert.equal(ok(g, at('savanna_bay')).cost, placeBill('savanna_bay').cost - n * PROPS.elephant_grass.cost); assert.equal(g.state.post!.shed.elephant_grass, 2); g.undo(); assert.ok(hash(g) === before);
  // Some places can be afforded and built from the first day of every zoo.
  for (const scenario of SCENARIOS) { const z = createSim({ scenario, zooName: 'T' }); assert.ok(PLACE_IDS.filter(id => { const r = z.preview(at(id)); return !/Research/.test(r.reason ?? '') && placeBill(id).cost < z.state.money; }).length >= 3, scenario.id); }
});

test('it sits beside an exhibit, sees it, and never closes one off', () => {
  const s = field(), w = s.state.world; fence(s, 18, 21, 10, 8); const cmd = at('savanna_bay'), plan = placeFor(cmd);
  assert.equal(reach(s, plan, 0).seen, true); assert.equal(reach(s, plan, 2).seen, false); const tiles = s.state.exhibits[0].tiles.length; ok(s, cmd);
  assert.equal(s.state.exhibits.length, 1); assert.equal(s.state.exhibits[0].tiles.length, tiles); assert.equal(s.state.exhibits[0].spent, ok(land(), { type: 'barrier', edges: [1000], barrier: 'split_rail' }).cost * 36);
  // A path on the other side of a fence is no way in.
  const front = plan.tiles.filter(t => t.y === 20); ok(s, { type: 'path', tiles: [idx(w, 19, 20)], path: 'brick' }); assert.equal(reach(s, plan).open, false); assert.ok(front.length);
  // Nor is a path that leads nowhere, and it says which of the two is wrong.
  const t = field(); ok(t, { type: 'path', tiles: [idx(w, 23, 17)], path: 'brick' }); assert.deepEqual([reach(t, plan).joined, reach(t, plan).open, reach(t, plan).joins.map(j => j.open)], [true, false, [true, false, false]]);
  assert.match(t.preview(cmd).reason!, /does not lead to the gate/); t.undo(); assert.match(t.preview(cmd).reason!, /Join its path/);
});

test('anywhere at all, in any direction: what is said is what is done, and undo puts it back', () => {
  for (const [k, scenario] of SCENARIOS.entries()) {
    const s = createSim({ scenario, zooName: 'T', money: 1e6, allResearch: true }), r = dice(k + 5); let built = 0;
    for (let i = 0; i < 60; i++) {
      const cmd = at(r.of(PLACE_IDS), r.int(4) as Rot, r.int(s.state.world.w), r.int(s.state.world.h)), before = hash(s), p = s.preview(cmd), o = s.apply(cmd);
      assert.deepEqual([o.ok, o.cost, o.reason, o.bad], [p.ok, p.cost, p.reason, p.bad]); if (!o.ok) { assert.ok(hash(s) === before); continue; }
      built++; assert.deepEqual(audit(s), [], scenario.id); if (i % 2) { assert.ok(s.undo().ok); assert.ok(hash(s) === before, scenario.id); }
    }
    assert.ok(built, scenario.id);
  }
});
