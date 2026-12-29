// Leaving a big sheet for a look at the park and coming back to it, and the list of exhibits cut down to what needs work.
import test from 'node:test';
import assert from 'node:assert/strict';
import { TICKS_PER_MONTH, type Sim } from '../src/core/types.ts';
import type { NeedId } from '../src/sim/herd-plan.ts';
import { herdManager, type HerdTab } from '../src/ui/herd-manager.ts';
import { Lists } from '../src/ui/lists.ts';
import { blank, putAway, putBack, type HerdMemory } from '../src/ui/sheet-memory.ts';
import { desk, withPage, type Fake } from './fixture-dom.ts';
import { field, herd, yard } from './fixture-people.ts';

const all = (el: Fake): Fake[] => el.children.flatMap(c => [c, ...all(c)]);
type Box = Fake & { checked: boolean; onchange(): void };
/** Manage animals on a page of its own. `go` leaves it for the animal of this name. */
function sheet(s: Sim, m: HerdMemory, ...open: [need?: NeedId, exhibit?: number, tab?: HerdTab]) {
  const d = desk(s); let left = 0; Object.assign(d.app, { show() {} });
  const el = herdManager(d.app, () => { left++; putAway(m, el); }, m, ...open), box = el as unknown as Fake, find = (tag: string, name: RegExp) => { const x = all(box).find(e => e.tag === tag && name.test(e.getAttribute('aria-label') ?? e.textContent)); assert.ok(x, `no ${tag} ${name}`); return x as Box; };
  return { box, find, left: () => left, names: () => box.all('gm-list-link').map(e => e.textContent), pick: (name: RegExp, v: string) => { const e = find('select', name); e.value = v; e.onchange(); }, tick: (name: string) => { const e = find('input', new RegExp(`^Select ${name}$`)); e.checked = true; e.onchange(); }, go: (name: string) => find('button', new RegExp(`^${name}$`)).fire('click') };
}
function zoo() {
  const s = field(), a = yard(s, 6, 6, 10, 10, 'glass_wall', 'savanna'), b = yard(s, 24, 6, 10, 10, 'glass_wall', 'savanna'), z = herd(s, 'zebra', 9, 9, 4), g = herd(s, 'giraffe', 27, 9, 3);
  z.forEach((x, i) => { x.name = `Zed ${i}`; x.hunger = 20 + i; }); g.forEach((x, i) => { x.name = `Gigi ${i}`; x.hunger = 90; }); return { s, a, b, z, g };
}

test('coming back finds the filter, the order, the search and the ticks as they were, without those who have gone', () => withPage(() => {
  const { s, z } = zoo(), m: HerdMemory = blank(), one = sheet(s, m);
  one.pick(/^Show$/, 'hungry'); one.pick(/^Sort by$/, 'name'); const box = one.find('input', /^Find by name/); box.value = 'zed'; box.fire('input'); one.tick('Zed 0'); one.tick('Zed 1'); one.tick('Zed 2'); one.go('Zed 1'); assert.equal(one.left(), 1);
  z[1].hunger = 90; s.apply({ type: 'transferAnimal', id: z[2].id }); assert.ok(!s.d.byId.animal(z[2].id));
  const two = sheet(s, m); assert.deepEqual(two.names(), ['Zed 0', 'Zed 3']); assert.equal(two.find('input', /^Find by name/).value, 'zed'); assert.match(two.box.textContent, /2 selected1 not in view/); assert.equal(two.find('select', /^Sort by$/).value, 'name');
}));
test('opened afresh it keeps the way of looking and forgets the ticks, and a filter nobody fits any more', () => withPage(() => {
  const { s, z } = zoo(), m: HerdMemory = blank(), one = sheet(s, m); one.pick(/^Show$/, 'hungry'); one.pick(/^Sort by$/, 'name'); one.tick('Zed 0'); one.go('Zed 0');
  const two = sheet(s, blank(m.look)); assert.equal(two.names().length, 4); assert.match(two.box.textContent, /Tick the animals/); two.go('Zed 0');
  for (const a of z) a.hunger = 90; const three = sheet(s, blank(m.look)); assert.equal(three.names().length, 7); assert.equal(three.find('select', /^Sort by$/).value, 'name');
}));
test('the page of herd sizes comes back on its own filter', () => withPage(() => {
  const { s, a } = zoo(), m: HerdMemory = blank(), one = sheet(s, m, 'all', 0, 'sizes'); one.pick(/^Show$/, 'unset'); one.pick(/^Exhibit$/, String(a.id)); one.go(a.name); const two = sheet(s, m);
  assert.equal(two.find('select', /^Show$/).value, 'unset'); assert.equal(two.find('select', /^Exhibit$/).value, String(a.id)); assert.equal(two.box.all('hs-row').length, 1);
}));
test('scroll and focus are written down before a sheet goes and put back after', () => {
  const part = (cls: string, scrollTop: number) => ({ classList: [cls], scrollTop }), a = [part('modal-body', 0), part('gm-list', 0), part('gm-list', 140)], m = blank(), box = (l: typeof a) => ({ querySelectorAll: () => l, getElementsByClassName: (c: string) => l.filter(e => e.classList[0] === c), contains: () => false }) as unknown as HTMLElement;
  withPage(() => { putAway(m, box(a)); assert.deepEqual(m.scroll, [['gm-list', 1, 140]]); const b = [part('modal-body', 0), part('gm-list', 0), part('gm-list', 0)]; putBack(m, box(b)); assert.deepEqual(b.map(e => e.scrollTop), [0, 0, 140]); });
});

/** Two exhibits with a month behind them, and an empty one closed in today. */
function books(free = false) {
  const q = zoo(), { s, a, b } = q; if (free) s.state.freeBuild = true; s.state.tick = TICKS_PER_MONTH * 3 + 5; const c = yard(s, 6, 24, 6, 6, 'glass_wall', 'savanna');
  Object.assign(a, { name: 'Alpha', built: 0, viewersLast: 0, donationsLast: 2, spentLast: 10, donations: 5, stars: 3 }); Object.assign(b, { name: 'Beta', built: 0, viewersLast: 60, donationsLast: 40, spentLast: 10, donations: 0, stars: 1 }); Object.assign(c, { name: 'Gamma', stars: 0 });
  const l = new Lists(desk(s).app), body = l.el as unknown as Fake, names = () => body.all('row-t').map(r => r.children[0].textContent), chip = (name: RegExp) => { const x = body.all('chip-f').find(e => name.test(e.textContent)); if (x) x.fire('click'); return !!x; }; l.open('exhibits');
  return { ...q, c, l, body, names, chip };
}
test('exhibits can be cut down to those with no guests or that cost more than they get, and turned round', () => withPage(() => {
  const { body, names, chip } = books(); assert.deepEqual(names(), ['Alpha', 'Beta', 'Gamma']);
  const net = () => body.all('row-net').map(e => e.hidden ? '' : e.children[1].textContent); assert.deepEqual(net(), ['\u2212$80', '+$300', '']); assert.match(body.all('row-net')[0].getAttribute('title')!, /Wages, tickets and your zoo rating are not counted/);
  chip(/^Lowest first$/); assert.deepEqual(names(), ['Gamma', 'Beta', 'Alpha']); chip(/^Happiness$/); assert.equal(names().at(-1), 'Gamma'); chip(/^Lowest first$/); assert.equal(names().at(-1), 'Gamma', 'nobody lives there, so it is not the saddest'); chip(/^Stars$/); assert.deepEqual(names(), ['Gamma', 'Beta', 'Alpha'], 'each order has a switch of its own');
  chip(/^No guests last month$/); assert.deepEqual(names(), ['Alpha'], 'a new one had no last month'); chip(/^No guests/); chip(/^Costs more/); assert.deepEqual(names(), ['Alpha']); assert.match(body.textContent, /worth more than this says/);
}));
test('a row names the first thing to do, and the chip leaves out what is ready', () => withPage(() => {
  const { body, names, chip } = books(); assert.match(body.all('row-todo')[0].textContent, /^To do: [a-z].* and \w+ more things?$/); chip(/^Needs work$/); assert.ok(names().length); for (const r of body.all('row-todo')) assert.equal(r.hidden, false);
}));
test('with money no object, the list says nothing about it', () => withPage(() => {
  const { body, chip } = books(true); assert.equal(chip(/^Costs more/), false); assert.equal(body.all('row-net').length, 0); assert.equal(chip(/^No guests last month$/), true);
}));
