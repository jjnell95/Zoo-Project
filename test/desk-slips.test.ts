// Slips of the hand and the keyboard: a stray finger, a passenger who has gone, a name still being typed, and a zoo that was lost before it was closed.
import test from 'node:test';
import assert from 'node:assert/strict';
import { land, ok } from './core-util.ts';
import { desk, withPage } from './fixture-dom.ts';
import { field, herd, hire, smallZoo, yard } from './fixture-people.ts';
import { spawnGroup } from '../src/sim/guests.ts';
import { CustomZoo } from '../src/ui/custom-zoo.ts';
import { Endings } from '../src/ui/endings.ts';
import { Wildlife } from '../src/ui/wildlife.ts';
import type { Sim } from '../src/core/types.ts';

test('undo names the furnishing and then the path, whatever was ordered from a panel', () => withPage(() => {
  const s = field(), e = yard(s, 8, 8, 12, 12), d = desk(s), { tools } = d, last = () => d.said.at(-1)!;
  (s as unknown as { undos: unknown[] }).undos.length = 0;
  const path = s.state.world.path.findIndex((p, t) => !p && !s.d.exhibitAt[t] && s.preview({ type: 'path', tiles: [t], path: 'brick' }).ok);
  assert.ok(tools.order({ type: 'path', tiles: [path], path: 'brick' }).ok); assert.equal(tools.undoing(), 'the path');
  assert.ok(tools.order({ type: 'furnish', exhibit: e.id, def: 'toy_ball', x: 12, y: 12, rot: 0 }).ok); assert.equal(tools.undoing(), 'the furnishing');
  assert.ok(tools.undo()); assert.match(last(), /^Undid the furnishing\./); assert.equal(tools.undoing(), 'the path'); assert.equal(tools.redoing(), 'the furnishing'); assert.equal(s.state.buildings.some(b => b.def === 'toy_ball'), false);
  assert.ok(tools.undo()); assert.match(last(), /^Undid the path\./);
  // Something without a name of its own, and something that builds nothing.
  assert.ok(tools.order({ type: 'prop', items: [{ def: 'oak', x: 13.5, y: 13.5 }] }).ok); assert.equal(tools.undoing(), 'the last change');
  assert.ok(tools.order({ type: 'setAdmission', price: 7 }).ok); assert.equal(tools.undoing(), 'the last change'); assert.ok(tools.undo()); assert.equal(s.canUndo(), false);
  // Work done after a farewell comes back at the first press.
  const [a] = herd(s, 'zebra', 14.5, 14.5, 1); assert.ok(tools.order({ type: 'transferAnimal', id: a.id }).ok); assert.ok(tools.order({ type: 'furnish', exhibit: e.id, def: 'toy_ball', x: 12, y: 12, rot: 0 }).ok);
  assert.ok(tools.undo()); assert.equal(s.canUndo(), false); assert.equal(tools.undo(), false); assert.match(last(), /moved to another zoo/);
}));

test('whoever is carried and has gone leaves the hand empty, and says so once', () => withPage(() => {
  const s = smallZoo(), d = desk(s), { tools } = d, gone = (why: RegExp) => { const n = d.said.length; tools.frame(0.016); tools.frame(0.016); assert.equal(tools.tool, null); assert.equal(d.said.length, n + 1); assert.match(d.said.at(-1)!, why); };
  const e = s.state.exhibits[0], t = e.tiles[0], w = s.state.world.w, [a] = herd(s, 'zebra', t % w + 0.5, Math.floor(t / w) + 0.5, 1);
  assert.ok(tools.lift({ type: 'animal', id: a.id })); tools.frame(0.016); assert.equal(tools.tool!.kind, 'moveAnimal'); ok(s, { type: 'transferAnimal', id: a.id }); gone(/no longer in the zoo/);
  const p = hire(s, 'keeper'); assert.ok(tools.lift({ type: 'staff', id: p.id })); ok(s, { type: 'fire', id: p.id }); gone(/no longer work here/);
  const g = spawnGroup(s)!; assert.ok(g); assert.ok(tools.lift({ type: 'guest', id: g.id })); tools.frame(0.016); assert.equal(tools.tool!.kind, 'moveGuest'); s.state.guests = s.state.guests.filter(q => q.id !== g.id); gone(/gone home/);
}));

test('a third finger during a pinch builds nothing, and one finger still draws afterwards', () => withPage(() => {
  const s = land(), d = desk(s), { tools } = d; Object.assign(d.app.game.view, { pan() {}, zoomBy() {} }); tools.set({ kind: 'path', id: 'brick' }); tools.setOpts({ pathMode: 'brush' });
  const touch = (kind: string, id: number, x: number, y: number) => d.world.fire(kind, { ...d.point(x, y), pointerId: id, pointerType: 'touch', clientX: x * 10, clientY: y * 10 });
  const { edits } = s; touch('pointerdown', 1, 10.5, 10.5); touch('pointerdown', 2, 14.5, 10.5); touch('pointerdown', 3, 20.5, 20.5); touch('pointermove', 3, 24.5, 20.5); tools.frame(0.016); touch('pointerup', 3, 24.5, 20.5);
  touch('pointerup', 2, 14.5, 10.5); touch('pointerup', 1, 10.5, 10.5); assert.equal(s.edits, edits);
  touch('pointerdown', 1, 20.5, 20.5); touch('pointermove', 1, 23.5, 20.5); tools.frame(0.016); touch('pointerup', 1, 23.5, 20.5); assert.equal(s.edits, edits + 1);
}));

test('Ctrl S in the designer takes the name that is still being typed', () => {
  const g = globalThis as Record<string, unknown>, was = [g.document, g.HTMLTextAreaElement, g.HTMLInputElement]; let name = 'My Zoo', saved = '', held = 0;
  const field = { type: 'text', isConnected: true, blur() { name = 'Otter Cove'; }, focus() { held++; } }, me = { save() { saved = name; }, revert() { assert.fail(); } };
  g.document = { activeElement: field }; g.HTMLTextAreaElement = class {}; g.HTMLInputElement = class {};
  const key = (o: object) => { let stopped = false; (CustomZoo.prototype as unknown as { key(e: object): void }).key.call(me, { key: 's', code: 'KeyS', ctrlKey: true, metaKey: false, altKey: false, shiftKey: false, target: field, preventDefault() { stopped = true; }, ...o }); return stopped; };
  try { assert.equal(key({ altKey: true, key: 'ś' }), false, 'AltGr types a letter'); assert.equal(saved, ''); assert.ok(key({})); assert.equal(saved, 'Otter Cove'); assert.equal(held, 1, 'the keyboard stays in the box'); } finally { [g.document, g.HTMLTextAreaElement, g.HTMLInputElement] = was; }
});

test('the wildlife camera keeps only its own keys from the browser', () => {
  const g = globalThis as Record<string, unknown>, was = g.HTMLSelectElement; g.HTMLSelectElement = class {}; let steps = 0;
  const me = { app: { game: { view: { rotate() {}, zoomBy() {} } } }, tourOn() {}, step() { steps++; }, toggle() {} };
  const held = (code: string, key = code, repeat = false) => { let stopped = false; Wildlife.prototype.key.call(me as unknown as Wildlife, { code, key, repeat, target: null, preventDefault() { stopped = true; } } as unknown as KeyboardEvent); return stopped; };
  try {
    for (const code of ['F5', 'F11', 'F12', 'PageDown', 'ArrowDown']) assert.equal(held(code), false, code);
    for (const repeat of [false, true]) { for (const code of ['ArrowLeft', 'Space', 'KeyQ']) assert.ok(held(code, code, repeat), code); assert.ok(held('Equal', '+', repeat)); }
    assert.equal(steps, 1);
  } finally { g.HTMLSelectElement = was; }
});

test('a lost zoo asks again when it is reopened, once, and only while it is still there and still lost', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const zoo = (outcome: string) => ({ state: { outcome } }) as unknown as Sim, lost = zoo('lost'); let here: Sim | null = lost; const shown: boolean[] = [], endings = new Endings(s => s === here, won => shown.push(won)), wait = () => { t.mock.timers.tick(1000); return shown.splice(0); };
  endings.reopened(lost); assert.deepEqual(shown, [], 'the Load dialog closes everything first'); assert.deepEqual(wait(), [false]);
  endings.reopened(lost); endings.reopened(lost); assert.deepEqual(wait(), [false]);
  for (const o of ['playing', 'won', 'continued']) { endings.reopened(here = zoo(o)); assert.deepEqual(wait(), [], o); }
  endings.reopened(here = lost); here = null; assert.deepEqual(wait(), []);
  here = zoo('lost'); endings.after(here, false); here.state.outcome = 'continued'; assert.deepEqual(wait(), []);
  endings.after(here = zoo('won'), true); assert.deepEqual(wait(), [true]);
});
