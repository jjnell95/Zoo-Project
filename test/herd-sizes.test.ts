// The page of herd sizes: nothing is set before it is saved, and nobody is sent away before the player has read who would go.
import test from 'node:test';
import assert from 'node:assert/strict';
import { SPECIES } from '../src/content/index.ts';
import type { Command, Sim } from '../src/core/types.ts';
import { TICKS_PER_YEAR } from '../src/sim/animal-memory.ts';
import { spawnAnimal } from '../src/sim/animals.ts';
import { saveSim } from '../src/sim/sim.ts';
import type { Question } from '../src/ui/app.ts';
import { herdSizes, relatedWord, unsavedSizes } from '../src/ui/herd-sizes.ts';
import { desk, withPage, type Fake } from './fixture-dom.ts';
import { field, herd, yard } from './fixture-people.ts';

/** Two adopted zebras with six grown young, and three adopted giraffes. */
function zoo() {
  const s = field({ freeBuild: true }), e = yard(s, 6, 6, 14, 14, 'glass_wall', 'savanna'), g = yard(s, 28, 6, 14, 14, 'glass_wall', 'savanna'), [dad, mum] = herd(s, 'zebra', 9, 9, 2);
  const kids = Array.from({ length: 6 }, (_, i) => spawnAnimal(s, 'zebra', i % 2 ? 'm' : 'f', 9 + i, 13, { ageYears: SPECIES.zebra.maturity + 0.5, sire: dad.id, dam: mum.id }));
  for (const a of [dad, mum]) a.born = -Math.round((SPECIES.zebra.maturity + 6) * TICKS_PER_YEAR);
  herd(s, 'giraffe', 32, 10, 3); for (const a of s.state.animals) a.health = 95;
  return { s, e, g, kids };
}
const all = (el: Fake): Fake[] => el.children.flatMap(c => [c, ...all(c)]);
function open(s: Sim, yes = true) {
  const d = desk(s), asked: Question[] = [], said: string[] = [], chosen: number[][] = [], [tools, body, bar] = ['', '', ''].map(() => document.createElement('div')), parts = [tools, body, bar] as unknown as Fake[];
  Object.assign(d.app, { ask: async (q: Question) => { asked.push(q); return yes; }, run: (cmd: Command) => { const o = s.apply(cmd); if (o.ok) d.tools.note(cmd); return o; } });
  herdSizes(d.app, { tools, body, bar, exhibit: 0, say: t => { said.push(t); }, visit() {}, choose: l => { chosen.push(l); } })();
  const key = (name: RegExp) => { const b = parts.flatMap(all).find(x => x.tag === 'button' && name.test(x.getAttribute('aria-label') ?? x.textContent)); assert.ok(b, `no button ${name}`); return b; };
  return { ...d, asked, said, chosen, bar: parts[2], body: parts[1], key, press: (name: RegExp) => key(name).fire('click') };
}
const flush = () => new Promise(r => setImmediate(r));
/** The page is only there for as long as a function runs, so what is awaited in between keeps one of its own. */
async function page(f: () => Promise<void>) {
  const g = globalThis as Record<string, unknown>, old = [g.document, g.Node]; [g.document, g.Node] = withPage(() => [g.document, g.Node]);
  try { await f(); } finally { [g.document, g.Node] = old; }
}

test('suggesting sizes for all opens on asking, says who would leave when sending is picked, and sets nothing before that', () => page(async () => {
  const { s, e, kids } = zoo(); kids[0].named = true; const before = saveSim(s), p = open(s);
  p.press(/^Suggest sizes for all$/); assert.equal(saveSim(s), before);
  const means = () => p.body.all('hs-means')[0].textContent, radio = (v: string) => all(p.body).find(x => x.tag === 'input' && x.value === v)! as Fake & { checked: boolean; onchange(): void };
  assert.equal(radio('ask').checked, true); assert.equal(radio('send').checked, false); assert.match(means(), /^Nobody leaves your zoo/); p.key(/^Set 2 sizes$/);
  radio('send').onchange(); assert.match(means(), /would leave|leave your zoo later/); assert.match(means(), /do not come back/); p.key(/^Set 2 sizes and send extras$/); assert.equal(saveSim(s), before);
  // Leaving and coming back starts from asking again.
  p.press(/^Cancel$/); p.press(/^Suggest sizes for all$/); assert.equal(radio('ask').checked, true); p.press(/^Set 2 sizes$/);
  assert.equal(p.asked.length, 0); assert.ok(s.state.exhibits.every(x => Object.values(x.standing ?? {}).every(q => q.extra === 'ask'))); assert.ok(e.standing?.zebra);
  assert.equal(p.tools.undoing(), 'the herd sizes'); assert.ok(p.tools.undo()); assert.equal(e.standing, undefined); assert.ok(p.tools.redo()); assert.ok(e.standing);
}));

test('a herd set to send is asked about first, with numbers, and going back changes nothing', () => page(async () => {
  const { s, e, kids } = zoo(); kids[0].named = true; let p = open(s, false);
  p.press(/^Set a size for plains zebras/i); for (let i = 0; i < 99 && !(p.key(/^Lower the size/) as Fake & { disabled?: boolean }).disabled; i++) p.press(/^Lower the size/);
  for (let i = 0; i < 3; i++) p.press(/^Raise the size/);
  assert.match(p.bar.textContent, /1 change not saved.*send nobody away/); p.press(/^Send: extra/); assert.match(p.bar.textContent, /4 animals would leave/);
  assert.equal(e.standing, undefined); assert.ok(unsavedSizes(s));
  p.press(/^Save sizes$/); await flush(); assert.equal(p.asked.length, 1); assert.match(p.asked[0].body, /^As things stand, 4 animals would leave at the end of this month: 4 /); assert.equal(p.asked[0].danger, true); assert.equal(e.standing, undefined);
  // The changes wait while the sheet is closed.
  p = open(s); assert.match(p.bar.textContent, /1 change not saved/); p.press(/^Save sizes$/); await flush();
  assert.deepEqual(e.standing, { zebra: { keep: 4, extra: 'send' } }); assert.ok(!unsavedSizes(s)); assert.equal(s.state.animals.length, 11);
  p.press(/^Ask me: extra/); p.press(/^Save sizes$/); await flush(); assert.equal(p.asked.length, 1, 'sending less needs no question'); assert.deepEqual(s.d.byId.exhibit(e.id)?.standing, { zebra: { keep: 4, extra: 'ask' } });
  p.press(/^Choose who goes$/); assert.equal(p.chosen[0].length, 4); assert.ok(!p.chosen[0].includes(kids[0].id));
}));

test('how close a herd is comes in words', () => {
  assert.deepEqual([0, 0.03, 0.125, 0.25].map(relatedWord), ['Not related', 'Distant relatives', 'Close relatives', 'As close as brothers and sisters']);
});
