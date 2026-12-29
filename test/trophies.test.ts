// Trophies: one for each award, placed or changed for free, with the name and the day on the plaque, and none of it lost on the way.
import test from 'node:test';
import assert from 'node:assert/strict';
import { hash, land, ok } from './core-util.ts';
import { AWARDS, metalOf } from '../src/content/awards.ts';
import type { Building, Command, Sim } from '../src/core/types.ts';
import { dayDate } from '../src/core/dates.ts';
import { printCode, readPrintCode } from '../src/sim/blueprint-code.ts';
import { takeArea } from '../src/sim/blueprint.ts';
import type { Blueprint } from '../src/core/blueprint.ts';
import { loadSim, saveSim } from '../src/sim/sim.ts';
import { signFace } from '../src/sim/signs.ts';
import { awardOn, nextOnShow, trophyFor } from '../src/sim/trophies.ts';
import { shapeOf } from '../src/render/view-objects.ts';
import type { App } from '../src/ui/app.ts';
import { lockReason, itemOf } from '../src/ui/catalogue.ts';
import { Binds } from '../src/ui/dom.ts';
import { awardPicker, trophyPanel } from '../src/ui/trophies.ts';
import { desk, withPage, type Fake } from './fixture-dom.ts';

/** A lawn whose owner has won three awards, one of each metal. */
function winner() { const s = land(); s.state.awards = [{ id: 'opening', tick: 211 }, { id: 'species_10', tick: 1451 }, { id: 'first_baby', tick: 9111 }]; return s; }
const put = (s: Sim, x: number, y: number, award?: string) => s.d.byId.building(ok(s, { type: 'building', def: 'award_trophy', x, y, rot: 0, ...(award && { award }) }).created![0])!;
const shown = (s: Sim) => s.state.buildings.filter(b => b.def === 'award_trophy').map(b => b.award);
/** Do it, take it back, do it again: the zoo is the same each time. */
const thereAndBack = (s: Sim, cmd: Command) => { const was = hash(s), said = s.preview(cmd); assert.equal(hash(s), was); const o = ok(s, cmd), now = hash(s); assert.equal(o.cost, said.cost); assert.notEqual(now, was); assert.ok(s.undo().ok); assert.equal(hash(s), was); assert.ok(s.redo().ok); assert.equal(hash(s), now); return o; };

test('no trophy before the first award, and then one for each', () => {
  const s = land(), at = (x: number, award?: string): Command => ({ type: 'building', def: 'award_trophy', x, y: 20, rot: 0, ...(award && { award }) }), refused = (z: Sim, c: Command, why: RegExp) => { const was = hash(z), o = z.apply(c); assert.equal(o.ok, false); assert.match(o.reason!, why); assert.equal(hash(z), was); };
  refused(s, at(20), /^Win your first award/); assert.match(lockReason(s, itemOf('u:award_trophy')!), /^Win your first award/); s.state.freeBuild = true; refused(s, at(20), /^Win your first award/);
  const z = winner(), cash = z.state.money; assert.equal(lockReason(z, itemOf('u:award_trophy')!), ''); refused(z, at(20, 'ocean'), /not won/); refused(z, at(20, 'toString'), /not won/);
  assert.equal(nextOnShow(z.state), 'first_baby'); const a = put(z, 20, 20, 'first_baby'); assert.equal(z.state.money, cash, 'it is free'); assert.equal(nextOnShow(z.state), 'species_10');
  refused(z, at(22, 'first_baby'), /Another trophy shows New Arrival already/); const b = put(z, 22, 20); refused(z, { type: 'showAward', building: b.id, award: 'first_baby' }, /Another trophy/); refused(z, { type: 'showAward', building: a.id, award: 'first_baby' }, /already/); refused(z, { type: 'showAward', building: b.id, award: null }, /already/);
  const bench = ok(z, { type: 'building', def: 'lion_statue', x: 26, y: 20, rot: 0 }).created![0]; refused(z, { type: 'showAward', building: bench, award: 'opening' }, /Only a trophy/);
});

test('the plaque says what was won and when, in the metal of its group', () => {
  const s = winner(), a = put(s, 20, 20, 'species_10'), b = put(s, 22, 20, 'opening'), c = put(s, 24, 20, 'first_baby'), d = put(s, 26, 20);
  assert.deepEqual(signFace(s, a), { text: 'Animal Collector', under: dayDate(s.state, 1451) }); assert.deepEqual(signFace(s, d), { text: '' });
  assert.deepEqual([a, b, c, d].map(q => metalOf(q.award)), ['gold', 'silver', 'bronze', 'bronze']); assert.equal(new Set([a, b, c].map(q => shapeOf(q).body)).size, 3); assert.equal(shapeOf(c).body, shapeOf(d).body);
  for (const q of AWARDS) assert.equal(metalOf(q.id), q.group === 'collection' ? 'gold' : q.group === 'guests' ? 'silver' : 'bronze');
});

test('a trophy comes through undo, redo, a save, a move and a turn with its award', () => {
  const s = winner(); const id = thereAndBack(s, { type: 'building', def: 'award_trophy', x: 20, y: 20, rot: 0, award: 'opening' }).created![0];
  thereAndBack(s, { type: 'showAward', building: id, award: 'species_10' }); thereAndBack(s, { type: 'showAward', building: id, award: null }); thereAndBack(s, { type: 'showAward', building: id, award: 'first_baby' });
  // Undo reaches back past the clock, and so does redo.
  for (let i = 0; i < 30; i++) s.step(); assert.ok(s.undo().ok); assert.deepEqual(shown(s), [undefined]); for (let i = 0; i < 30; i++) s.step(); assert.ok(s.redo().ok); assert.deepEqual(shown(s), ['first_baby']);
  thereAndBack(s, { type: 'building', from: id, def: 'award_trophy', x: 24, y: 22, rot: 1 }); assert.deepEqual(shown(s), ['first_baby']); const moved = trophyFor(s.state, 'first_baby')!; assert.deepEqual([moved.x, moved.rot], [24, 1]);
  thereAndBack(s, { type: 'removeBuilding', id: moved.id }); assert.deepEqual(shown(s), []); assert.ok(s.undo().ok); assert.deepEqual(shown(s), ['first_baby']);
  const text = saveSim(s), back = loadSim(text); assert.equal(saveSim(back), text); assert.deepEqual(shown(back), ['first_baby']); assert.equal(awardOn(back.state, back.state.buildings.find(b => b.def === 'award_trophy')!)!.tick, 9111);
  assert.ok(!/"award"/.test(saveSim(land())), 'nothing new in a save without trophies');
});

test('a copy has a blank plaque, the original keeps its own, and a part of the zoo that moves takes it along', () => {
  const s = winner(); put(s, 20, 20, 'opening'); const taken = takeArea(s, { x: 19, y: 19, w: 3, h: 3 }, 'all'); assert.ok(typeof taken !== 'string'); const print = taken.print;
  assert.ok(!('award' in print.stands[0])); const read = readPrintCode(printCode({ ...print, name: 'Cup' })) as Blueprint; assert.equal(read.stands[0].def, 'award_trophy');
  thereAndBack(s, { type: 'stamp', print: read, x: 30, y: 19, rot: 1 }); assert.deepEqual(shown(s), ['opening', undefined]);
  thereAndBack(s, { type: 'shift', from: { x: 19, y: 19, w: 3, h: 3 }, x: 40, y: 19, rot: 1 } as Command); assert.deepEqual(shown(s).sort(), ['opening', undefined]); assert.equal(trophyFor(s.state, 'opening')!.x, 41);
  // Laid over itself it changes nothing. In a zoo without an award it has to wait like the trophy itself.
  const o = land().apply({ type: 'stamp', print: read, x: 30, y: 19, rot: 0 }); assert.equal(o.ok, false); assert.match(o.reason!, /^Win your first award/);
});

test('only an award makes a trophy worth looking at', () => {
  const s = winner(), look = () => s.d.scenery[20 * s.state.world.w + 20], was = look(), blank = put(s, 20, 20); assert.equal(look(), was);
  const same = () => assert.deepEqual([...s.d.scenery], [...loadSim(saveSim(s)).d.scenery]); same();
  ok(s, { type: 'showAward', building: blank.id, award: 'opening' }); const shows = look(); assert.ok(shows > was); same();
  s.undo(); assert.equal(look(), was); same(); s.redo(); assert.equal(look(), shows); same(); s.undo(); s.step(); s.redo(); assert.equal(look(), shows); same(); s.undo(); assert.equal(look(), was); same();
  ok(s, { type: 'showAward', building: blank.id, award: 'opening' }); ok(s, { type: 'showAward', building: blank.id, award: null }); assert.equal(look(), was); same();
});

test('a strange or a doubled award in a save opens with a blank plaque', () => {
  const s = winner(), a = put(s, 20, 20, 'opening'), b = put(s, 22, 20), c = put(s, 24, 20), d = put(s, 26, 20), lion = s.d.byId.building(ok(s, { type: 'building', def: 'lion_statue', x: 28, y: 20, rot: 0 }).created![0])!;
  b.award = 'opening'; c.award = 'from_a_later_version'; d.award = 7 as never; lion.award = 'species_10';
  const t = loadSim(saveSim(s)), of = (q: Building) => t.d.byId.building(q.id)!; assert.deepEqual([a, b, c, d, lion].map(q => of(q).award), ['opening', undefined, 'from_a_later_version', undefined, undefined]);
  assert.deepEqual(signFace(t, of(c)), { text: '' }); assert.equal(awardOn(t.state, of(c)), undefined); ok(t, { type: 'showAward', building: c.id, award: 'species_10' }); assert.equal(signFace(t, of(c)).text, 'Animal Collector');
  assert.equal(t.state.buildings.length, s.state.buildings.length);
});

test('the choice is a list of what was won, and one trophy after another takes the next', () => withPage(() => {
  const s = winner(), { app, tools, point } = desk(s), b = new Binds(), place = (x: number) => { point(x + 0.5, 20.5); tools.nudge(); tools.frame(0.1); assert.ok(tools.commit()); }; (app as { run: unknown }).run = (c: Command) => s.apply(c);
  tools.set({ kind: 'building', id: 'award_trophy' }); tools.setOpts({ award: 'opening' }); place(20); place(22); place(24); place(26); assert.deepEqual(shown(s), ['opening', 'first_baby', 'species_10', undefined]);
  tools.set(null); tools.set({ kind: 'building', id: 'award_trophy' }); assert.equal(tools.award(), undefined); ok(s, { type: 'removeBuilding', id: trophyFor(s.state, 'opening')!.id }); assert.equal(tools.award(), 'opening'); tools.setOpts({ award: null }); assert.equal(tools.award(), undefined);
  const T = s.state.buildings.find(q => q.def === 'award_trophy' && !q.award)!, panel = trophyPanel(app as App, b, () => s.d.byId.building(T.id)!) as unknown as Fake; b.update(); assert.match(panel.textContent, /blank/); assert.match(panel.textContent, /New Arrival \(on show\)/);
  const box = panel.all('award-pick')[0], pick = box.children[0] as unknown as Fake & { value: string }; pick.value = 'opening'; pick.fire('change'); b.update(); assert.equal(s.d.byId.building(T.id)!.award, 'opening'); assert.match(panel.textContent, /Won on /); assert.equal(box.children[0], pick as never, 'the list keeps the focus');
  assert.equal(trophyPanel(app as App, b, () => ({ ...T, def: 'bench' })), null); assert.ok(awardPicker(app as App, b, () => undefined, () => {}));
}));
