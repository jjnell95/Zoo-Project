// Blueprints carry how things look as well: paint, words on signs, stained fences and the borders of paths. What is worked out from the zoo, such as
// the ropes between climbing poles and the name on an exhibit sign, is worked out again where the copy stands.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { box, fence, hash, land, ok, rect } from './core-util.ts';
import { audit } from './robust-util.ts';
import { BUILDINGS, EDGINGS, EDGING_IDS, PATHS } from '../src/content/index.ts';
import { PAINTS, coatOf } from '../src/content/paints.ts';
import { idx } from '../src/core/grid.ts';
import type { Blueprint, PrintPart } from '../src/core/blueprint.ts';
import type { Command, Rot, Sim } from '../src/core/types.ts';
import { Ground } from '../src/render/view-ground.ts';
import { PrintGhost } from '../src/render/view-blueprint.ts';
import { diorama } from '../src/render/view-diorama.ts';
import { Shade } from '../src/render/view-shade.ts';
import { printRopes } from '../src/sim/print-zoo.ts';
import { printCode, readPrintCode } from '../src/sim/blueprint-code.ts';
import { printCost, soundPrint, takeArea, turnPrint, type Taken } from '../src/sim/blueprint.ts';
import { exhibitBeside, signFace } from '../src/sim/signs.ts';
import { ALREADY } from '../src/sim/stamp.ts';
import { treetops } from '../src/sim/treetops.ts';

/** A dressed corner at 10, 10: a bordered path with a painted stand and two signs, and a stained exhibit with two climbing poles and a hot spring. */
function corner() {
  const s = land({ size: [72, 72], money: 5e6 }), w = s.state.world; w.heights.fill(2); ok(s, { type: 'bulldoze', tiles: box(s, 2, 2, 68, 60), what: 'props' });
  ok(s, { type: 'path', tiles: box(s, 10, 19, 12, 1), path: 'brick', edging: 'hedge' }); ok(s, { type: 'path', tiles: box(s, 10, 19, 3, 1), path: 'brick', edging: null }); fence(s, 10, 10, 9, 8); const e = s.state.exhibits[0]; ok(s, { type: 'planFor', exhibit: e.id, species: 'zebra' }); ok(s, { type: 'stain', exhibit: e.id, stain: 'navy' });
  const put = (c: Omit<Extract<Command, { type: 'building' }>, 'type'>) => ok(s, { type: 'building', ...c }).created![0], stand = put({ def: 'snack_kiosk', x: 20, y: 18, rot: 0, paint: ['teal', 'own'] }), shop = put({ def: 'gift_shop', x: 13, y: 20, rot: 2, paint: [null, 'rose'] }), sign = put({ def: 'exhibit_sign', x: 14, y: 19, rot: 0 }), arch = put({ def: 'welcome_arch', x: 19, y: 19, rot: 0, words: 'By the sea', paint: ['grape', null] });
  put({ def: 'climbing_pole', x: 12, y: 13, rot: 0 }); put({ def: 'climbing_pole', x: 15, y: 13, rot: 0 }); put({ def: 'hot_spring', x: 12, y: 15, rot: 1 });
  ok(s, { type: 'prop', items: [{ def: 'flower_bed', x: 20.5, y: 12.5 }] }); (s as unknown as { undos: unknown[] }).undos.length = 0; return { s, w, e, stand, shop, sign, arch };
}
const take = (s: Sim, x: number, y: number, w: number, h: number, part: PrintPart = 'all') => { const t = takeArea(s, { x, y, w, h }, part); if (typeof t === 'string') throw new Error(t); return t as Taken; };
const built = (s: Sim, cmd: Command) => { const before = hash(s), said = s.preview(cmd); assert.equal(hash(s), before); assert.ok(said.ok, said.reason); const o = ok(s, cmd); assert.equal(o.cost, said.cost); const after = hash(s); assert.ok(s.undo().ok); assert.equal(hash(s), before); assert.ok(s.redo().ok); assert.equal(hash(s), after); assert.deepEqual(audit(s), []); return o; };
const ropes = (s: Sim, exhibit: number) => treetops(s).ropes.filter(r => r.a.exhibit === exhibit).length;
const wears = (s: Sim, def: string) => s.state.buildings.filter(b => b.def === def).map(b => [b.paint, b.words]);

test('paint, words, a stained fence and borders come along, turned and mirrored, and through text', () => {
  const { s, w } = corner(), p = take(s, 10, 10, 12, 13).print;
  assert.deepEqual(p.stands.find(b => b.def === 'snack_kiosk')!.paint, ['teal', 'own']); assert.equal(p.stands.find(b => b.def === 'welcome_arch')!.words, 'By the sea'); assert.equal(p.rooms[0].stain, 'navy'); assert.equal(p.edging!.filter(t => t === 'hedge').length, 9);
  const back = readPrintCode(printCode({ ...p, name: 'Corner' })) as Blueprint; assert.deepEqual({ ...back, name: '' }, { ...p, name: '' }); assert.ok(soundPrint(back));
  for (const [i, [rot, flip]] of ([[1, false], [2, true]] as [Rot, boolean][]).entries()) {
    const x = 30 + 16 * i, y = 30; built(s, { type: 'stamp', print: back, x, y, rot, flip }); const lies = turnPrint(back, rot, flip), again = take(s, x, y, lies.w, lies.h).print;
    assert.deepEqual(again.edging, lies.edging); assert.equal(s.state.exhibits.at(-1)!.stain, 'navy'); assert.deepEqual(again.stands.map(b => [b.def, b.paint, b.words]).sort(), lies.stands.map(b => [b.def, b.paint, b.words]).sort());
  }
  // Only borders there is a path for, and none for those who take a garden or an exhibit.
  assert.equal(take(s, 10, 10, 12, 13, 'garden').print.edging, undefined); assert.equal(take(s, 10, 10, 12, 13, 'exhibit').print.edging, undefined); assert.equal(take(s, 10, 10, 12, 13, 'exhibit').print.rooms[0].stain, 'navy');
  const paved = take(s, 10, 10, 12, 13, 'built').print; assert.equal(paved.edging!.length, paved.w * paved.h); assert.equal(paved.edging!.filter(Boolean).length, 9); assert.deepEqual(wears(s, 'welcome_arch')[0], [['grape', null], 'By the sea']); assert.ok(w.edging);
});

test('what is worked out from the zoo is worked out again: ropes tie up, the sign names its new exhibit, and a building without paint wears its zoo', () => {
  const { s, e, sign } = corner(), p = take(s, 10, 10, 12, 13).print, had = ropes(s, e.id); assert.ok(had > 0); ok(s, { type: 'rename', ref: { type: 'exhibit', id: e.id }, name: 'Stripes' }); assert.equal(signFace(s, s.d.byId.building(sign)!).text, 'Stripes');
  built(s, { type: 'stamp', print: p, x: 40, y: 30, rot: 1 }); const next = s.state.exhibits.at(-1)!, copy = s.state.buildings.filter(b => b.def === 'exhibit_sign').at(-1)!; assert.notEqual(next.id, e.id); assert.equal(ropes(s, next.id), had);
  assert.equal(exhibitBeside(s, copy)!.id, next.id); assert.deepEqual([signFace(s, copy).text, signFace(s, copy).species], [next.name, 'zebra']); assert.notEqual(next.name, 'Stripes');
  assert.equal(s.state.buildings.filter(b => b.def === 'hot_spring').length, 2); ok(s, { type: 'zooColors', colors: 'harbor' }); const shop = s.state.buildings.filter(b => b.def === 'gift_shop').at(-1)!; assert.deepEqual(shop.paint, [null, 'rose']); assert.deepEqual(coatOf(s.state, shop), ['teal', 'rose']);
});

test('a border is part of the price, and what stands there already takes the look the blueprint names, for nothing', () => {
  const { s, w, stand, arch, e } = corner(), p = take(s, 10, 10, 12, 13).print, plain: Blueprint = structuredClone({ ...p, edging: undefined, rooms: p.rooms.map(({ stain: _, ...r }) => r), stands: p.stands.map(({ paint: _p, words: _w, ...b }) => b) }); delete plain.edging;
  assert.equal(printCost(p) - printCost(plain), 9 * EDGINGS.hedge.cost); const over = (print: Blueprint): Command => ({ type: 'stamp', print, x: 10, y: 10, rot: 0 });
  // On top of itself there is nothing to do, and a blueprint that says nothing about looks leaves them alone.
  assert.equal(s.preview(over(p)).reason, ALREADY); assert.equal(s.preview(over(plain)).reason, ALREADY); const dressed = hash(s);
  const other: Blueprint = structuredClone(p); other.stands.find(b => b.def === 'snack_kiosk')!.paint = ['poppy', 'cream']; other.stands.find(b => b.def === 'welcome_arch')!.words = 'Hello'; other.rooms[0].stain = 'mint'; assert.equal(built(s, over(other)).cost, 0);
  assert.deepEqual(s.d.byId.building(stand)!.paint, ['poppy', 'cream']); assert.deepEqual([s.d.byId.building(arch)!.words, s.d.byId.building(arch)!.paint], ['Hello', ['grape', null]]); assert.equal(s.d.byId.exhibit(e.id)!.stain, 'mint'); assert.equal(s.state.buildings.filter(b => b.def === 'snack_kiosk').length, 1);
  // Undone long afterwards as well.
  for (let i = 0; i < 30; i++) s.step(); assert.ok(s.undo().ok); assert.deepEqual(s.d.byId.building(stand)!.paint, ['teal', 'own']); assert.equal(s.d.byId.building(arch)!.words, 'By the sea'); assert.equal(s.d.byId.exhibit(e.id)!.stain, 'navy'); assert.notEqual(dressed, '');
  Object.assign(s.state.world, { barrierCond: s.state.world.barrierCond.map(v => (v ? 100 : 0)) }); const rope: Blueprint = { ...p, edging: p.edging!.map(t => t && 'rope') }; assert.equal(built(s, over(rope)).cost, 9 * EDGINGS.rope.cost); assert.equal(EDGING_IDS[w.edging![idx(w, 15, 19)] - 1], 'rope');
});

test('a move takes every bit of it along and leaves none behind, for half', () => {
  const { s, w, e } = corner(), before = take(s, 10, 10, 12, 13).print, move: Command = { type: 'shift', from: { x: 10, y: 10, w: 12, h: 13 }, part: 'all', x: 40, y: 30, rot: 0 }; ok(s, { type: 'rename', ref: { type: 'exhibit', id: e.id }, name: 'Stripes' }); s.d.byId.building(s.state.buildings.find(b => b.def === 'snack_kiosk')!.id)!.income = 12;
  built(s, move); const after = take(s, 40, 30, 12, 13).print; assert.deepEqual(after.edging, before.edging); assert.deepEqual(after.stands.map(b => [b.def, b.paint, b.words]).sort(), before.stands.map(b => [b.def, b.paint, b.words]).sort()); assert.equal(s.state.exhibits.length, 1); assert.deepEqual([s.state.exhibits[0].stain, s.state.exhibits[0].name], ['navy', 'Stripes']); assert.ok(box(s, 10, 10, 12, 13).every(t => !w.edging![t] && !w.path[t]));
  assert.equal(signFace(s, s.state.buildings.find(b => b.def === 'exhibit_sign')!).text, 'Stripes'); assert.equal(s.state.buildings.find(b => b.def === 'snack_kiosk')!.income, 12);
  // Only a step to the side: the border goes with its path, over its own old place.
  built(s, { type: 'shift', from: { x: 40, y: 39, w: 12, h: 1 }, part: 'built', x: 41, y: 39, rot: 0 }); assert.equal(w.edging![idx(w, 40, 39)], 0); assert.deepEqual(Array.from({ length: 12 }, (_, i) => EDGING_IDS[w.edging![idx(w, 41 + i, 39)] - 1] ?? null), [null, null, null, ...Array(9).fill('hedge')]);
  const run = box(s, 20, 5, 6, 1); ok(s, { type: 'path', tiles: run, path: 'brick', edging: 'flowers' }); assert.equal(built(s, { type: 'shift', from: { x: 20, y: 5, w: 6, h: 1 }, part: 'built', x: 20, y: 7, rot: 0 }).cost, 6 * (PATHS.brick.cost + EDGINGS.flowers.cost) / 2);
});

test('codes: one without looks is written as ever, one from a later edition says so, and bad looks are refused or left out', () => {
  const { s } = corner(), p = { ...take(s, 10, 10, 12, 13).print, name: 'Corner' }, code = printCode(p), plain = printCode({ ...p, edging: undefined, rooms: p.rooms.map(({ stain: _, ...r }) => r), stands: p.stands.map(({ paint: _p, words: _w, ...b }) => b) });
  assert.ok(code.length > plain.length && code.length < plain.length + 200); const old = readPrintCode(plain) as Blueprint; assert.ok(!('edging' in old) && old.stands.every(b => !('paint' in b) && !('words' in b)));
  // The bytes of a code, with more written behind them.
  const longer = (t: string, more: number[]) => { const b = [...atob(t.slice(4).replace(/-/g, '+').replace(/_/g, '/'))].map(c => c.charCodeAt(0)).slice(0, -2).concat(more); let h = 0x811c; for (const v of b) h = Math.imul(h ^ v, 0x193) >>> 0 & 0xffff ^ (h >>> 7); h &= 0xffff; return 'ZB1.' + btoa(String.fromCharCode(...b, h & 255, h >> 8)).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_'); };
  assert.deepEqual(readPrintCode(longer(code, [])), readPrintCode(code)); for (const more of [[2], [2, 5, 5], [9]]) for (const t of [code, plain]) assert.match(readPrintCode(longer(t, more)) as string, /newer version/);
  const text = (t: string) => [t.length, ...[...t].map(c => c.charCodeAt(0))]; assert.match(readPrintCode(longer(plain, [1, 1, ...text('glitter'), 0, 0, 0])) as string, /does not have/); assert.match(readPrintCode(longer(plain, [1, 0, 0, 0, 1, ...text('neon'), 28, 1, 128, 1, 0])) as string, /does not have/); assert.match(readPrintCode(longer(plain, [1, 0, 200])) as string, /damaged/);
  // Paint on what takes none, and words on what is no sign, are left out. They are no reason to refuse a design.
  const pole = p.stands.findIndex(b => b.def === 'climbing_pole'), odd = readPrintCode(longer(plain, [1, 1, ...text('teal'), 1, pole, 1, 0, ...text('Hi'), 0, 0])) as Blueprint; assert.ok(typeof odd !== 'string' && !odd.stands[pole].paint && !odd.stands[pole].words);
  const bad = (q: object) => assert.equal(soundPrint({ ...structuredClone(p), ...q } as Blueprint), false); bad({ edging: ['rope'] }); bad({ edging: p.soil.map(() => 'rope') }); bad({ edging: p.edging!.map(t => t && 'gold') }); bad({ stands: p.stands.map(b => ({ ...b, paint: ['plaid', null] })) }); bad({ stands: p.stands.map(b => ({ ...b, words: 'x' })) }); bad({ rooms: p.rooms.map(r => ({ ...r, stain: 'constructor' })) });
});

test('redo of paint, stain, zoo colors, words and borders, at once and long after, also when the thing itself was undone with them', () => {
  const s = land({ size: [48, 48] }), tiles = box(s, 10, 20, 8, 1), steps: string[] = [hash(s)], act = (c: Command) => { const o = ok(s, c); steps.push(hash(s)); return o; };
  act({ type: 'path', tiles, path: 'brick' }); act({ type: 'barrier', edges: rect(s, 10, 12, 6, 6), barrier: 'split_rail' }); const shop = act({ type: 'building', def: 'snack_kiosk', x: 17, y: 19, rot: 0 }).created![0], sign = act({ type: 'building', def: 'exhibit_sign', x: 12, y: 20, rot: 0 }).created![0];
  act({ type: 'paint', building: shop, coat: ['teal', 'cream'] }); act({ type: 'stain', exhibit: s.state.exhibits[0].id, stain: 'brick' }); act({ type: 'zooColors', colors: 'candy' }); act({ type: 'zooColors', colors: ['navy', 'snow'] }); act({ type: 'signWords', building: sign, words: 'Quiet' }); act({ type: 'path', tiles, path: 'brick', edging: 'rope' }); act({ type: 'paint', building: shop, coat: null });
  for (let i = steps.length - 2; i >= 0; i--) { assert.ok(s.undo().ok); assert.equal(hash(s), steps[i]); } for (let i = 1; i < steps.length; i++) { assert.ok(s.redo().ok); assert.equal(hash(s), steps[i], `step ${i}`); }
  while (s.canUndo()) s.undo(); s.step(); for (let i = 1; i < steps.length; i++) { const o = s.redo(); assert.ok(o.ok, `${i}: ${o.reason}`); }
  const w = s.state.world, b = s.state.buildings.find(q => q.def === 'snack_kiosk')!; assert.equal(b.paint, undefined); assert.equal(s.state.buildings.find(q => q.def === 'exhibit_sign')!.words, 'Quiet'); assert.deepEqual(s.state.colors, ['navy', 'snow']); assert.equal(s.state.exhibits[0].stain, 'brick'); assert.ok(tiles.every(t => EDGING_IDS[w.edging![t] - 1] === 'rope')); assert.deepEqual(audit(s), []); assert.ok(BUILDINGS.exhibit_sign);
});

test('the ghost and the model wear it all: paint, stain, borders along the flowing line, ropes, and the zoo\'s colors on what has none', () => {
  const { s } = corner(), p = take(s, 10, 10, 12, 13).print, ink = () => ({ solid: new THREE.MeshLambertMaterial(), leaf: new THREE.MeshLambertMaterial() }), inks = { good: ink(), bad: ink() }, g = new PrintGhost(inks), relief = new Ground(new THREE.Group(), new Shade(), s).relief;
  const colors = (o: THREE.Mesh) => { const c = o.geometry.attributes.color.array as Float32Array, seen = new Set<string>(); for (let i = 0; i < c.length; i += 3) seen.add([c[i], c[i + 1], c[i + 2]].map(v => v.toFixed(3)).join()); return seen; }, paint = (hex: string, k = 1) => { const c = new THREE.Color(hex); return [c.r * k, c.g * k, c.b * k].map(v => Math.min(1, v).toFixed(3)).join(); };
  const has = (root: THREE.Object3D, hex: string) => { let n = 0; root.traverse(o => { if (o instanceof THREE.Mesh && o.visible && o.geometry.attributes.color) { const all = colors(o); if (Array.from({ length: 21 }, (_, k) => paint(hex, (k + 7) / 16)).some(c => all.has(c))) n++; } }); return n; };
  const show = (print: Blueprint, over: object = {}) => { g.show(s, { kind: 'stamp', print, x: 40, y: 30, ok: true, ...over }, relief, 'summer'); return g.root.children.filter(c => c.visible); }, near = (o: THREE.Object3D[]) => o.length;
  const dressed = near(show(p)); assert.ok(has(g.root, PAINTS.teal.hex) && has(g.root, PAINTS.navy.hex) && has(g.root, PAINTS.grape.hex)); assert.ok(g.flow && g.land!.path[idx(g.land!, 45, 39)] > 0);
  // Borders and ropes are drawn only where there are any, and follow the pointer.
  const bare = { ...p, edging: undefined }, without = near(show(bare as Blueprint)); assert.ok(without < dressed, `${without} of ${dressed}`); const noPoles = near(show({ ...bare, stands: p.stands.filter(b => b.def !== 'climbing_pole') } as Blueprint)); assert.ok(noPoles < without); assert.equal(printRopes(p)!.ropes.length, ropes(s, s.state.exhibits[0].id)); assert.equal(printRopes({ ...p, stands: [] }), null);
  // Paint of the zoo on the shop, whose main color is left to it.
  assert.equal(has(g.root, PAINTS.leaf.hex), 0); ok(s, { type: 'zooColors', colors: ['leaf', 'snow'] }); show(p); assert.ok(has(g.root, PAINTS.leaf.hex)); show(p, { ok: false }); show(p, { x: -3, y: 70 }); g.hide(); assert.equal(g.root.children.filter(c => c instanceof THREE.InstancedMesh).length, 0); g.dispose();
  const model = new THREE.Group(), clear: (() => void)[] = [], mat = new THREE.MeshLambertMaterial(), all = { solid: mat, leaf: mat, lit: mat, pane: mat, depth: mat }; diorama(model, p, all, clear); const plain = new THREE.Group(); diorama(plain, bare as Blueprint, all, clear); assert.ok(model.children.length > plain.children.length + 9, 'pieces of hedge'); for (const c of ['teal', 'navy', 'grape'] as const) assert.ok(has(model, PAINTS[c].hex), c); for (const c of clear) c();
});
