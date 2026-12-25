// The examples in the blueprint library: they are what tools/starter-prints.ts draws, they can be built, they suit whom they are for, and they are nobody's to delete.
import test from 'node:test';
import assert from 'node:assert/strict';
import { box, hash, land, ok } from './core-util.ts';
import { audit } from './robust-util.ts';
import { desk, withPage } from './fixture-dom.ts';
import { STARTERS as CODES } from '../src/content/starters.ts';
import { RESEARCH, SPECIES, TERRAIN, TERRAIN_IDS } from '../src/content/index.ts';
import { printCode, readPrintCode } from '../src/sim/blueprint-code.ts';
import { printCost, printResearch, takeArea, turnPrint, type Taken } from '../src/sim/blueprint.ts';
import { forecast } from '../src/sim/suitability.ts';
import { exhibitBeside } from '../src/sim/signs.ts';
import type { Blueprint } from '../src/core/blueprint.ts';
import type { Rot } from '../src/core/types.ts';
import { rereadShelf, savedPrints, starters } from '../src/ui/blueprints.ts';
import { everyItem, itemOf, lockReason, matches } from '../src/ui/catalogue.ts';
import { STARTERS } from '../tools/starter-prints.ts';

const drawer = () => { const kept = new Map<string, string>(); (globalThis as Record<string, unknown>).localStorage = { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => { kept.set(k, v); } }; rereadShelf(); };

test('they are the drawings in tools/starter-prints.ts, written down as codes', () => {
  assert.deepEqual(CODES.map(s => s.id), STARTERS.map(s => s.id)); assert.ok(CODES.length >= 6 && CODES.length <= 8); assert.equal(starters().length, CODES.length); assert.equal(new Set(starters().map(s => s.print.name)).size, CODES.length);
  for (const [i, s] of STARTERS.entries()) assert.equal(CODES[i].code, printCode(s.print()), `${s.id}: run node tools/starters.mjs`);
  for (const { blurb, code } of CODES) { assert.match(blurb, /^[A-Z][^!\u2013\u2014]+\.$/); assert.ok(blurb.length < 90 && code.length < 5000); }
});

test('each can be built any way round on level ground and undone, reads back the same, and suits its animals', () => {
  for (const [i, { print }] of starters().entries()) {
    const s = land({ size: [64, 64], money: 1e6 }); s.state.world.heights.fill(2); ok(s, { type: 'bulldoze', tiles: box(s, 2, 2, 60, 58), what: 'props' }); const rot = (i % 4) as Rot, flip = i % 3 === 1, before = hash(s), said = s.preview({ type: 'stamp', print, x: 14, y: 14, rot, flip });
    assert.ok(said.ok, `${print.name}: ${said.reason}`); assert.equal(ok(s, { type: 'stamp', print, x: 14, y: 14, rot, flip }).cost, said.cost); assert.deepEqual(audit(s), [], print.name); const lies = turnPrint(print, rot, flip), again = (takeArea(s, { x: 14, y: 14, w: lies.w, h: lies.h }) as Taken).print;
    assert.deepEqual(again.edging, lies.edging); assert.deepEqual(again.stands.map(b => `${b.def} ${b.x} ${b.y} ${b.paint}`).sort(), lies.stands.map(b => `${b.def} ${b.x} ${b.y} ${b.paint}`).sort()); assert.equal(again.plants.length, lies.plants.length, print.name);
    for (const e of s.state.exhibits) { assert.ok(e.intended && e.stain, print.name); const f = forecast(s, e.id, e.intended!, SPECIES[e.intended!].groupMin + 1); assert.ok(f.score >= 80, `${print.name}: ${f.score}`); const sign = s.state.buildings.find(b => b.def === 'exhibit_sign')!; assert.equal(exhibitBeside(s, sign)!.id, e.id); }
    assert.ok(s.undo().ok); assert.equal(hash(s), before);
  }
});

test('the price on the card is what each costs on bare, level ground, its hills included', () => {
  for (const { print } of starters()) {
    const s = land({ size: [64, 64], money: 1e6 }), w = s.state.world, plain = TERRAIN_IDS.find(id => !TERRAIN[id].water && !print.soil.includes(id))!; w.heights.fill(2); w.terrain.fill(TERRAIN_IDS.indexOf(plain)); ok(s, { type: 'bulldoze', tiles: box(s, 2, 2, 60, 58), what: 'props' });
    assert.equal(printCost(print), s.preview({ type: 'stamp', print, x: 14, y: 14, rot: 0 }).cost, print.name);
  }
  assert.ok(starters().some(s => s.print.rise));
});

test('they show what the tools can do, and most of them need no research', () => {
  const all = starters().map(s => s.print), some = (f: (p: Blueprint) => unknown) => all.filter(f).length;
  assert.ok(some(p => p.edging) >= 6 && some(p => p.stands.some(b => b.paint)) >= 3 && some(p => p.rooms[0]?.stain) >= 3 && some(p => p.stands.some(b => b.def === 'exhibit_sign')) >= 3 && some(p => p.stands.some(b => b.def === 'hot_spring')) && some(p => p.stands.some(b => b.def === 'climbing_pole')));
  assert.ok(some(p => !printResearch(p).length) >= 5); for (const p of all) { assert.ok(printCost(p) < 17000, p.name); for (const r of printResearch(p)) assert.ok(RESEARCH.some(n => n.id === r)); }
});

test('in the library they come after the player\'s own, say what they still need, and can be copied but not renamed or deleted', () => withPage(() => {
  drawer(); const s = land({ size: [64, 64] }), poor = land({ allResearch: false }), items = everyItem().filter(i => i.key.startsWith('bp:e')); assert.equal(items.length, CODES.length); assert.equal(everyItem().at(-1), items.at(-1)); assert.equal(itemOf('bp:eplaza'), items.find(i => i.name === 'Welcome plaza'));
  assert.ok(items.some(i => matches(i, 'flamingo'))); assert.equal(lockReason(poor, itemOf('bp:eplaza')!), ''); assert.match(lockReason(poor, itemOf('bp:etreetop')!), /^Research Toys first\./); assert.equal(savedPrints().length, 0);
  const d = desk(s), { tools } = d; tools.set({ kind: 'stamp', id: 'eplaza' }); assert.equal(tools.hand!.print.name, 'Welcome plaza'); d.point(30.5, 30.5); assert.equal(d.ghost()?.kind, 'stamp'); assert.match(tools.readout.note, /^Welcome plaza/); tools.set({ kind: 'stamp', id: 'enone' }); assert.equal(tools.tool, null);
  assert.equal(typeof readPrintCode(CODES[0].code), 'object');
}));
