import test from 'node:test'; import assert from 'node:assert/strict';
import { land, rect, box, ok, fence, body, hash, dice } from './core-util.ts';
import { hEdge, vEdge, idx } from '../src/core/grid.ts';
import { BUILDING_IDS, BUILDINGS, PROP_IDS, BARRIER_IDS, PATH_IDS, TERRAIN_IDS } from '../src/content/index.ts';
import { derive, type DerivedCore } from '../src/sim/derive.ts';
import type { Command, Sim } from '../src/core/types.ts';

/** Derived data must be what a rebuild from the bare state would give. */
export const checkDerived = (s: Sim, where = '') => {
  const a = s.d as DerivedCore, b = derive(s.state);
  for (const k of ['exhibitAt', 'buildingAt', 'cover', 'tall', 'appeal', 'smooth', 'scenery'] as const) for (let i = 0; i < b[k].length; i++) if (!Object.is(a[k][i] + 0, b[k][i] + 0)) assert.fail(`${where} ${k}[${i}] is ${a[k][i]}, a rebuild gives ${b[k][i]}`);
  assert.deepEqual([...a.propsAt.entries()].sort((x, y) => x[0] - y[0]).map(([t, l]) => [t, l.map(p => p.id)]), [...b.propsAt.entries()].sort((x, y) => x[0] - y[0]).map(([t, l]) => [t, l.map(p => p.id)]), where);
};
const at = (s: Sim, x: number, y: number) => idx(s.state.world, x, y);

test('ground is charged only where it changes, and the rest is reported', () => {
  const s = land(), tiles = box(s, 10, 10, 3, 2);
  assert.equal(ok(s, { type: 'terrain', tiles, terrain: 'savanna' }).cost, 18); assert.equal(s.state.money, 1e6 - 18); assert.equal(s.state.ledger.construction, -18);
  assert.equal(ok(s, { type: 'terrain', tiles: box(s, 10, 10, 4, 2), terrain: 'savanna' }).cost, 6);
  const none = s.apply({ type: 'terrain', tiles, terrain: 'savanna' }); assert.equal(none.ok, false); assert.equal(none.cost, 0);
  const rim = s.apply({ type: 'terrain', tiles: [at(s, 0, 20), at(s, 1, 20), at(s, 2, 20)], terrain: 'sand' });
  assert.ok(rim.ok); assert.deepEqual(rim.bad, [at(s, 0, 20), at(s, 1, 20)]); assert.equal(rim.reason, 'That tile is outside your land.');
});
test('a purchase past the till says how short it is', () => {
  const s = land({ money: 100 }), o = s.apply({ type: 'building', def: 'snack_kiosk', x: 20, y: 20, rot: 0 });
  assert.deepEqual([o.ok, o.cost, o.reason], [false, 480, 'Needs $3,800 more.']); assert.equal(s.state.money, 100);
  const free = land({ money: 100, freeBuild: true }); ok(free, { type: 'building', def: 'snack_kiosk', x: 20, y: 20, rot: 0 });
  assert.equal(free.state.money, 100); assert.equal(free.state.ledger.construction, -480);
});
test('research gates name the research', () => {
  const s = land({ allResearch: false });
  assert.equal(s.apply({ type: 'barrier', edges: rect(s, 10, 10, 4, 4), barrier: 'moat' }).reason, 'Research "Natural barriers" first.');
  assert.equal(s.apply({ type: 'building', def: 'gift_shop', x: 20, y: 20, rot: 0 }).reason, 'Research "Souvenirs" first.');
  assert.equal(s.apply({ type: 'path', tiles: [at(s, 20, 20)], path: 'brick' }).reason, 'Research "Nicer paths" first.');
  assert.equal(s.canBuy('zebra').ok, true); assert.match(s.canBuy('tyrannosaurus').reason!, /^Research "/);
});
test('sculpting costs six dollars a corner a level and drags steep neighbours along', () => {
  const s = land(), w = s.state.world, lvl = (x: number, y: number) => w.heights[y * (w.w + 1) + x], base = lvl(20, 20);
  assert.equal(ok(s, { type: 'sculpt', tiles: [at(s, 20, 20)], op: 'raise' }).cost, 24);
  ok(s, { type: 'sculpt', tiles: [at(s, 20, 20)], op: 'raise' }); assert.equal(lvl(19, 20), base);
  const third = ok(s, { type: 'sculpt', tiles: [at(s, 20, 20)], op: 'raise' });
  assert.equal(lvl(20, 20), base + 3); assert.equal(lvl(19, 20), base + 1); assert.equal(third.cost, (4 + 8) * 6);
  for (let y = 0; y <= w.h; y++) for (let x = 0; x <= w.w; x++) { if (x) assert.ok(Math.abs(lvl(x, y) - lvl(x - 1, y)) <= 2); if (y) assert.ok(Math.abs(lvl(x, y) - lvl(x, y - 1)) <= 2); }
  ok(s, { type: 'building', def: 'restroom', x: 30, y: 30, rot: 0 });
  assert.match(s.apply({ type: 'sculpt', tiles: [at(s, 30, 30)], op: 'raise' }).reason!, /restroom is in the way/);
});
test('buildings level a gentle slope and charge for it, but not a steep one', () => {
  const s = land(); ok(s, { type: 'sculpt', tiles: [at(s, 20, 20)], op: 'raise' });
  const p = s.preview({ type: 'building', def: 'snack_kiosk', x: 21, y: 20, rot: 0 }), o = ok(s, { type: 'building', def: 'snack_kiosk', x: 21, y: 20, rot: 0 });
  assert.equal(o.cost, 480 + 12); assert.equal(p.cost, o.cost);
  const w = s.state.world, c = [0, 1, w.w + 1, w.w + 2].map(k => w.heights[20 * (w.w + 1) + 21 + k]); assert.equal(new Set(c).size, 1);
  for (let i = 0; i < 4; i++) ok(s, { type: 'sculpt', tiles: [at(s, 40, 20)], op: 'raise' });
  assert.match(s.apply({ type: 'building', def: 'research_lab', x: 40, y: 20, rot: 0 }).reason!, /Too steep/);
});
test('buildings do not overlap anything they should not', () => {
  const s = land(), say = (c: Command) => s.apply(c).reason!;
  ok(s, { type: 'path', tiles: box(s, 20, 20, 6, 1), path: 'gravel' });
  assert.match(say({ type: 'building', def: 'research_lab', x: 20, y: 19, rot: 0 }), /path in the way/);
  assert.match(say({ type: 'building', def: 'bench', x: 20, y: 25, rot: 0 }), /goes on a path/);
  ok(s, { type: 'building', def: 'bench', x: 21, y: 20, rot: 0 }); assert.match(say({ type: 'building', def: 'bin', x: 21, y: 20, rot: 0 }), /bench is there already/);
  ok(s, { type: 'building', def: 'restroom', x: 20, y: 18, rot: 0 }); assert.match(say({ type: 'building', def: 'snack_kiosk', x: 21, y: 18, rot: 0 }), /restroom is in the way/);
  assert.match(say({ type: 'barrier', edges: [vEdge(s.state.world, 21, 18)], barrier: 'hedge' }), /cannot run through the restroom/);
  fence(s, 30, 30, 6, 6); assert.match(say({ type: 'building', def: 'snack_kiosk', x: 32, y: 32, rot: 0 }), /outside the fence, not in Exhibit 1/);
  ok(s, { type: 'building', def: 'lean_to', x: 32, y: 32, rot: 1 }); assert.match(say({ type: 'building', def: 'current_jet', x: 34, y: 34, rot: 0 }), /inside a tank/);
  assert.match(say({ type: 'building', def: 'entrance', x: 10, y: 10, rot: 0 }), /One front gate/);
  assert.match(say({ type: 'building', def: 'snack_kiosk', x: 0, y: 10, rot: 0 }), /outside your land/);
  assert.match(say({ type: 'path', tiles: [at(s, 20, 18)], path: 'gravel' }), /restroom is in the way/);
  assert.match(ok(s, { type: 'building', def: 'snack_kiosk', x: 40, y: 40, rot: 0 }).reason!, /needs a path/);
  assert.match(ok(s, { type: 'building', def: 'snack_kiosk', x: 24, y: 19, rot: 0 }).reason!, /cannot reach it from the entrance/);
  const {x,y}=s.state.entrance;
  ok(s,{type:'path',tiles:box(s,x,y-5,1,6),path:'gravel'});
  assert.equal(ok(s,{type:'building',def:'snack_kiosk',x,y:y-6,rot:0}).reason,undefined);
});
test('plants snap to quarter tiles, four to a tile, and respect the ground', () => {
  const s = land(), o = ok(s, { type: 'prop', items: [1, 2, 3, 4, 5].map(() => ({ def: 'birch' as const, x: 20.1, y: 20.1 })) });
  assert.equal(o.created!.length, 4); assert.equal(o.cost, 140); assert.equal(o.reason, 'That tile is full.');
  assert.deepEqual(new Set(s.d.propsAt.get(at(s, 20, 20))!.map(p => `${p.x},${p.y}`)), new Set(['20.25,20.25', '20.75,20.25', '20.25,20.75', '20.75,20.75']));
  assert.equal(s.apply({ type: 'prop', items: [{ def: 'oak', x: 20.5, y: 20.5 }] }).ok, false);
  assert.match(s.apply({ type: 'prop', items: [{ def: 'water_lily', x: 25, y: 25 }] }).reason!, /needs a pond/);
  assert.match(s.apply({ type: 'prop', items: [{ def: 'kelp', x: 25, y: 25 }] }).reason!, /only lives in a tank/);
  ok(s, { type: 'terrain', tiles: box(s, 25, 25, 3, 3), terrain: 'fresh' }); ok(s, { type: 'prop', items: [{ def: 'water_lily', x: 25, y: 25 }] });
  assert.match(s.apply({ type: 'prop', items: [{ def: 'oak', x: 26, y: 26 }] }).reason!, /needs dry land/);
  ok(s, { type: 'terrain', tiles: box(s, 25, 25, 3, 3), terrain: 'lawn' }); assert.equal(s.d.propsAt.get(at(s, 25, 25)), undefined, 'lilies go with the pond');
});
test('demolition pays half, and spares the gate, the animals and the fences', () => {
  const s = land(), { x, y } = s.state.entrance; fence(s, 10, 10, 5, 5); const a = body(s, 'zebra', 12.5, 12.5);
  ok(s, { type: 'building', def: 'salt_lick', x: 11, y: 11, rot: 0 }); ok(s, { type: 'prop', items: [{ def: 'oak', x: 13, y: 13 }] });
  const fences = s.state.world.barrier.slice(), o = ok(s, { type: 'bulldoze', tiles: box(s, 10, 10, 5, 5) });
  assert.equal(o.cost, -(40 + 60) / 2); assert.equal(s.state.ledger.refunds, 50); assert.deepEqual(s.state.world.barrier, fences); assert.equal(s.d.byId.animal(a.id), a);
  assert.match(s.apply({ type: 'bulldoze', tiles: box(s, x - 1, y, 3, 2) }).reason!, /needs its front gate|step in from the gate/);
  assert.equal(s.apply({ type: 'removeBuilding', id: s.state.buildings[0].id }).ok, false); assert.ok(s.state.world.path[at(s, x, y)]);
});
test('drawing over a worn fence mends it for the share that is gone', () => {
  const s = land(), e = hEdge(s.state.world, 20, 20); ok(s, { type: 'barrier', edges: [e], barrier: 'stone_wall' });
  assert.equal(s.apply({ type: 'barrier', edges: [e], barrier: 'stone_wall' }).ok, false);
  s.state.world.barrierCond[e] = 25; assert.equal(ok(s, { type: 'barrier', edges: [e], barrier: 'stone_wall' }).cost, 12); assert.equal(s.state.world.barrierCond[e], 100);
});
test('animals need a closed exhibit of the right sort', () => {
  const s = land(), buy = (species: 'zebra' | 'sea_lion', x: number, y: number) => s.apply({ type: 'buyAnimal', species, sex: 'f', x, y });
  assert.match(buy('zebra', 30.5, 30.5).reason!, /inside an exhibit/); fence(s, 10, 10, 6, 6); fence(s, 20, 10, 8, 6, 'tank_glass');
  assert.match(buy('sea_lion', 12, 12).reason!, /live in water/); assert.match(buy('zebra', 22, 12).reason!, /need dry land/);
  const money = s.state.money, o = buy('zebra', 12, 12); assert.ok(o.ok); assert.equal(s.state.money, money - 450); assert.equal(s.d.byId.animal(o.created![0])!.exhibit, s.d.exhibitAt[at(s, 12, 12)]);
  assert.equal(s.d.byId.exhibit(s.d.exhibitAt[at(s, 12, 12)])!.name, 'Zebra Exhibit');
  const m = ok(s, { type: 'transferAnimal', id: o.created![0] }); assert.ok(m.cost <= 0); assert.equal(s.state.animals.length, 0); assert.equal(s.state.counters.transfers, 1);
});
test('the office: loans, prices, research queue, names', () => {
  const s = land({ allResearch: false, money: 20000 });
  assert.equal(ok(s, { type: 'loan', amount: 1e9 }).ok, true); assert.equal(s.state.loan, s.state.loanLimit); assert.equal(s.apply({ type: 'loan', amount: 1 }).ok, false);
  ok(s, { type: 'loan', amount: -1e9 }); assert.equal(s.state.loan, 0); assert.equal(s.state.money, 20000);
  ok(s, { type: 'setAdmission', price: 1.337 }); assert.equal(s.state.admission, 1.34); assert.equal(s.apply({ type: 'setAdmission', price: NaN }).ok, false);
  ok(s, { type: 'research', node: 'giants' }); assert.deepEqual([s.state.research.active, s.state.research.queue], ['heavy_engineering', ['giants']]);
  ok(s, { type: 'research', node: 'menus' }); assert.deepEqual([s.state.research.active, s.state.research.queue], ['menus', ['heavy_engineering', 'giants']]);
  assert.equal(s.apply({ type: 'rename', ref: 'zoo', name: '   ' }).ok, false); ok(s, { type: 'rename', ref: 'zoo', name: 'Marsh End' }); assert.equal(s.state.zooName, 'Marsh End');
  assert.match(s.apply({ type: 'expedition', site: 'la_brea' }).reason!, /^Research "/);
});

/** A command chosen by dice, sensible often enough to do something and wild often enough to be refused. */
export function anyCommand(s: Sim, r: ReturnType<typeof dice>): Command {
  const x = 3 + r.int(44), y = 3 + r.int(44), bw = 1 + r.int(8), bh = 1 + r.int(8), tiles = box(s, x, y, Math.min(bw, 53 - x), Math.min(bh, 53 - y));
  switch (r.int(12)) {
    case 0: return { type: 'terrain', tiles, terrain: r.of(TERRAIN_IDS) };
    case 1: return { type: 'sculpt', tiles, op: r.of(['raise', 'lower', 'level'] as const) };
    case 2: return { type: 'path', tiles: r.next() < 0.5 ? box(s, x, y, 1, Math.min(9, 53 - y)) : box(s, x, y, Math.min(9, 53 - x), 1), path: r.next() < 0.2 ? null : r.of(PATH_IDS) };
    case 3: case 4: return { type: 'barrier', edges: rect(s, x, y, 3 + r.int(6), 3 + r.int(6)).filter(e => e < s.state.world.barrier.length), barrier: r.of(BARRIER_IDS) };
    case 5: return { type: 'barrier', edges: rect(s, x, y, 4, 4).slice(0, 1 + r.int(16)), barrier: r.next() < 0.6 ? null : r.of(BARRIER_IDS) };
    case 6: case 7: return { type: 'prop', items: Array.from({ length: 12 }, () => ({ def: r.of(PROP_IDS), x: x + r.next() * 6, y: y + r.next() * 6 })) };
    case 8: case 9: return { type: 'building', def: r.of(BUILDING_IDS), x, y, rot: r.int(4) as 0 };
    case 10: return { type: 'bulldoze', tiles, what: r.of(['all', 'props', 'buildings', 'paths'] as const) };
    default: { const e = s.state.exhibits[r.int(Math.max(1, s.state.exhibits.length))]; return e ? { type: 'moveGate', exhibit: e.id, edge: r.of(rect(s, x, y, 3, 3)) } : { type: 'removeBuilding', id: s.state.buildings[r.int(s.state.buildings.length)].id }; }
  }
}
test('undo restores the game exactly, one command at a time, over random building', () => {
  let undone = 0;
  for (let seed = 1; seed <= 12; seed++) {
    const s = land({ seed, money: 4e5 }), r = dice(seed * 7919), past: string[] = [];
    fence(s, 12, 12, 9, 7); fence(s, 30, 14, 8, 8, 'tank_glass'); for (let i = 0; i < 4; i++) body(s, 'zebra', 13.5 + i, 14.5);
    while (s.canUndo()) { (s as unknown as { undos: unknown[] }).undos.pop(); }
    for (let i = 0; i < 40; i++) {
      const before = hash(s), cmd = anyCommand(s, r), p = s.preview(cmd); assert.equal(hash(s), before, 'preview changes nothing');
      const o = s.apply(cmd); assert.deepEqual({ ...p, created: undefined }, { ...o, created: undefined }, `preview and apply agree on ${cmd.type}`);
      if (o.ok) past.push(before); else assert.equal(hash(s), before, `a refused ${cmd.type} changes nothing`);
      checkDerived(s, `seed ${seed} step ${i} ${cmd.type}`);
    }
    while (past.length) { assert.ok(s.canUndo()); const o = s.undo(); assert.ok(o.ok, o.reason); assert.equal(hash(s), past.pop(), `seed ${seed}, ${past.length} left`); undone++; }
    checkDerived(s, `seed ${seed} undone`); assert.equal(s.canUndo(), false); assert.equal(s.undo().ok, false);
  }
  assert.ok(undone > 150, `only ${undone} commands were undone`);
});
test('undo after time has passed puts the ground and money back without reviving anybody', () => {
  const s = land(); fence(s, 10, 10, 8, 8);
  const a = s.apply({ type: 'buyAnimal', species: 'zebra', sex: 'f', x: 12.5, y: 12.5 }).created![0];
  ok(s, { type: 'prop', items: [{ def: 'oak', x: 15, y: 15 }] }); for (let i = 0; i < 50; i++) s.step();
  const money = s.state.money, spent = s.state.ledger.construction!;
  assert.ok(s.undo().ok); assert.equal(s.d.propsAt.get(at(s, 15, 15)), undefined); assert.equal(s.state.money, money + 60); assert.equal(s.state.ledger.construction, spent + 60);
  const o = s.undo(); assert.equal(o.ok, false); assert.match(o.reason!, /live behind that fence/); assert.equal(s.state.exhibits.length, 1); assert.ok(s.d.byId.animal(a)); checkDerived(s);
  ok(s, { type: 'transferAnimal', id: a }); assert.ok(s.undo().ok); assert.equal(s.state.exhibits.length, 0); assert.equal(s.state.world.barrier.some(Boolean), false); checkDerived(s);
});
test('undoing a demolished fence later brings the exhibit back under its old name', () => {
  const s = land(), w = s.state.world; fence(s, 10, 10, 6, 6); const id = s.state.exhibits[0].id; ok(s, { type: 'rename', ref: { type: 'exhibit', id }, name: 'Long Meadow' });
  ok(s, { type: 'barrier', edges: [hEdge(w, 12, 10)], barrier: null }); assert.equal(s.state.exhibits.length, 0); for (let i = 0; i < 30; i++) s.step();
  assert.ok(s.undo().ok); assert.deepEqual(s.state.exhibits.map(e => [e.id, e.name]), [[id, 'Long Meadow']]); checkDerived(s);
});
test('a gate moved by hand can be moved back, at once or later', () => {
  for (const wait of [0, 40]) {
    const s = land(), w = s.state.world; fence(s, 10, 10, 6, 6); const e = s.state.exhibits[0], was = [e.gate, e.gateManual, e.foodAt], to = rect(s, 10, 10, 6, 6).find(x => x !== e.gate)!; let told = 0; s.on('exhibits', () => told++);
    ok(s, { type: 'moveGate', exhibit: e.id, edge: to }); assert.equal(e.gate, to); assert.equal(told, 1); for (let i = 0; i < wait; i++) s.step();
    const v = s.d.versions.exhibits; assert.ok(s.undo().ok); assert.deepEqual([e.gate, e.gateManual, e.foodAt], was); assert.equal(told, 2); assert.ok(s.d.versions.exhibits > v); assert.ok(w.barrier[e.gate]);
  }
});
test('forty commands can be taken back', () => { const s = land(); for (let i = 0; i < 45; i++) ok(s, { type: 'terrain', tiles: [at(s, 5 + i, 20)], terrain: 'sand' }); let n = 0; while (s.undo().ok) n++; assert.equal(n, 45); });
test('lookups survive other modules splicing the arrays', () => {
  const s = land(); fence(s, 10, 10, 8, 8); const l = [0, 1, 2, 3, 4].map(i => body(s, 'zebra', 11.5 + i, 12.5));
  for (const a of l) assert.equal(s.d.byId.animal(a.id), a);
  s.state.animals.splice(1, 1); assert.equal(s.d.byId.animal(l[1].id), undefined); assert.equal(s.d.byId.animal(l[4].id), l[4]);
  const n = body(s, 'zebra', 12, 12); assert.equal(s.d.byId.animal(n.id), n); s.state.animals = s.state.animals.filter(a => a !== l[0]);
  assert.equal(s.d.byId.animal(l[0].id), undefined); assert.equal(s.d.byId.animal(n.id), n); assert.equal(s.d.animalsIn(s.state.exhibits[0].id).length, 4);
});
test('every building has a place it can stand', () => {
  const s = land(); s.state.awards = [{ id: 'opening', tick: 1 }]; fence(s, 10, 10, 12, 12); fence(s, 26, 10, 12, 12, 'tank_glass'); ok(s, { type: 'path', tiles: box(s, 10, 40, 30, 1), path: 'gravel' });
  for (const d of Object.values(BUILDINGS)) if (d.role !== 'entrance') { const [x, y] = d.onPath ? [15, 40] : d.place === 'exhibit' ? [14, 14] : d.place === 'tank' ? [30, 14] : [15, 40 - d.d]; const o = s.preview({ type: 'building', def: d.id, x, y, rot: 0 }); assert.ok(o.ok, `${d.id}: ${o.reason}`); assert.equal(o.cost, d.cost); }
});
