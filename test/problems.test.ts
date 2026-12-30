// The list of what is wrong, the badge and key that lead through it, and the line of news that must not lose an escape.
import test from 'node:test';
import assert from 'node:assert/strict';
import { hEdge } from '../src/core/grid.ts';
import type { Ref, Sim } from '../src/core/types.ts';
import { setLoose } from '../src/sim/animal-escape.ts';
import { visitorReport } from '../src/sim/guest-report.ts';
import { problemHelp, problems } from '../src/sim/problems.ts';
import { loadSim, saveSim } from '../src/sim/sim.ts';
import { failingFences } from '../src/sim/staff-jobs.ts';
import type { App } from '../src/ui/app.ts';
import { Newsline } from '../src/ui/hud.ts';
import { Lists } from '../src/ui/lists.ts';
import { Watch } from '../src/ui/problems.ts';
import { desk, withPage, type Fake } from './fixture-dom.ts';
import { rect } from './core-util.ts';
import { build, field, herd, hire, must, pave, smallZoo, yard } from './fixture-people.ts';

const keys = (s: Sim) => problems(s).map(p => p.key), find = (s: Sim, k: string) => problems(s).find(p => p.key.startsWith(k));
/** Two exhibits of well fed animals behind sound glass. */
function zoo() {
  const s = field(), a = yard(s, 6, 6, 10, 10, 'glass_wall', 'savanna'), b = yard(s, 24, 6, 10, 10, 'glass_wall', 'savanna'), z = herd(s, 'zebra', 9, 9, 4), g = herd(s, 'giraffe', 27, 9, 3);
  for (const x of s.state.animals) { x.health = 95; x.hunger = 90; } for (const e of [a, b]) { e.food = 20; e.foodAt = e.tiles[0]; } return { s, a, b, z, g };
}

test('one line for each place and cause, the worst first, and none for dirt or tight space', () => {
  const { s, a, b, z, g } = zoo(); a.dirt = b.dirt = 100; assert.deepEqual(keys(s), []);
  for (const x of z) x.hunger = 20; assert.deepEqual(keys(s), [], 'there is food, they will eat'); a.food = 0; z[1].sick = z[2].sick = 'a cold'; z[2].health = 40; setLoose(s, g[0], 'jumped');
  assert.deepEqual(keys(s), [`loose:${g[0].home ?? 0}:giraffe`, 'sick:' + a.id, 'hungry:' + a.id]);
  const [out, sick, food] = problems(s); assert.ok(out.urgent && sick.urgent && food.urgent); assert.deepEqual(sick.ref, { type: 'animal', id: z[2].id }); assert.match(sick.text, /^2 animals are sick in /);
  assert.match(out.text, new RegExp(`^${g[0].name} the giraffe is loose$`)); assert.match(problemHelp(s, sick), new RegExp(`^${z[2].name}: Hire a veterinarian\\.$`)); assert.match(problemHelp(s, food), /^Hire a zookeeper/);
  // Somebody has set out: it is still there, and no longer urgent.
  const vet = hire(s, 'vet'); vet.task = { type: 'heal', id: z[1].id, tile: a.tiles[0] }; assert.equal(find(s, 'sick')!.urgent, true); z[2].sick = null; assert.equal(find(s, 'sick')!.urgent, false); assert.match(problemHelp(s, find(s, 'sick')!), /is on the way\.$/);
  z[1].sick = null; a.food = 10; g[0].escaped = false; assert.deepEqual(keys(s), []);
});

test('a fence that fell or is about to is named with its exhibit, and mending it clears the line', () => {
  const { s, a } = zoo(), w = s.state.world, edge = hEdge(w, 9, 6); w.barrierCond[edge] = 4; let p = find(s, 'weak')!;
  assert.equal(p.key, 'weak:' + a.id); assert.equal(p.urgent, false); assert.equal(problemHelp(s, p), 'Hire a maintenance worker.'); hire(s, 'groundskeeper'); assert.equal(problemHelp(s, p), 'Waiting for a maintenance worker.');
  w.barrierCond[edge] = 0; s.step(); p = find(s, 'down')!; assert.equal(p.key, 'down:' + a.id); assert.equal(p.urgent, true); assert.equal(p.ref, null); assert.ok(p.text.endsWith(a.name)); assert.ok(find(s, 'loose')); assert.equal(find(s, 'weak'), undefined);
  must(s, { type: 'barrier', edges: [edge], barrier: 'glass_wall' }); assert.equal(find(s, 'down'), undefined); assert.equal(find(s, 'weak'), undefined);
});

test('a fence that never could hold its animals is listed too, and one that can is not', () => {
  const { s, a, z } = zoo(); assert.equal(find(s, 'weak'), undefined); must(s, { type: 'barrier', edges: rect(s, 6, 6, 10, 10), barrier: 'split_rail' }); assert.equal(find(s, 'weak'), undefined);
  s.state.animals = s.state.animals.filter(q => !z.includes(q)); const t = loadSim(saveSim(s)); herd(t, 'elephant', 9, 9, 1); const p = find(t, 'weak')!;
  assert.equal(p.key, 'weak:' + a.id); assert.match(p.text, /is too weak for the .*elephants$/); assert.equal(problemHelp(t, p), 'Build a stronger fence.'); assert.equal(p.urgent, false);
});

test('a facility cut off from the gate is listed until a path reaches it or it closes', () => {
  const s = field(), { x, y } = s.state.entrance; pave(s, x, y - 6, 1, 7); const far = build(s, 'snack_kiosk', x + 8, y - 10), cut = () => problems(s).filter(p => p.cause === 'cut').map(p => p.job.id);
  assert.deepEqual(cut(), [far.id]); assert.deepEqual(visitorReport(s).doors.filter(d => d.isolated).map(d => d.service.b.id), [far.id]); far.open = false; assert.deepEqual(cut(), []); far.open = true; assert.deepEqual(cut(), [far.id]);
  pave(s, x, y - 9, 12, 1); pave(s, x, y - 9, 1, 4); assert.deepEqual(cut(), []);
});

test('looking changes nothing: a zoo that is watched runs as one that is not', () => {
  const text = saveSim(smallZoo()), a = loadSim(text), b = loadSim(text); let seen = 0;
  for (const s of [a, b]) { for (const x of s.state.animals.slice(0, 6)) x.sick = 'a cold'; setLoose(s, s.state.animals[8], 'jumped'); s.state.world.barrierCond[hEdge(s.state.world, s.state.entrance.x - 10, s.state.entrance.y - 10)] = 3; }
  for (let i = 0; i < 300; i++) { a.step(); b.step(); for (const p of problems(a)) { seen++; problemHelp(a, p); } }
  assert.ok(seen > 50); assert.equal(saveSim(a), saveSim(b));
});

const edit = (s: Sim) => { (s as { edits: number }).edits++; };
function watched(s: Sim) {
  const d = desk(s), said: string[] = [], went: Ref[] = []; let at = 0;
  Object.assign(d.app, { toast: (t: string) => { said.push(t); }, show: (r: Ref) => { went.push(r); }, list() {}, listOpen: () => null, manageCare() {} }); const watch = d.app.watch = new Watch(d.app, () => at);
  return { ...d, watch, said, went, later: (ms: number) => { at += ms; } };
}
test('the key goes round worst first, and a new escape comes before what is left', () => withPage(() => {
  const { s, a, b, z, g } = zoo(); z[0].sick = 'a cold'; g[0].sick = 'a cold'; z[0].health = 30; const w = watched(s);
  w.watch.next(); assert.deepEqual(w.went.at(-1), { type: 'animal', id: z[0].id }); assert.match(w.said.at(-1)!, /^1 of 2\. /);
  setLoose(s, z[1], 'jumped'); edit(s); w.later(1001); w.watch.next(); assert.deepEqual(w.went.at(-1), { type: 'animal', id: z[1].id }); w.watch.next(); assert.deepEqual(w.went.at(-1), { type: 'animal', id: g[0].id });
  w.watch.next(); assert.deepEqual(w.went.at(-1), { type: 'animal', id: z[1].id }, 'round again'); assert.ok(a && b);
  for (const x of [...z, ...g]) { x.sick = null; x.escaped = false; } edit(s); w.later(1001); w.watch.next(); assert.equal(w.said.at(-1), 'Nothing needs you right now.');
}));
test('a place that was looked at comes first again when it gets worse', () => withPage(() => {
  const { s, z, g } = zoo(), w = watched(s), next = () => { edit(s); w.later(1001); w.watch.next(); return w.went.at(-1)!; }; setLoose(s, z[0], 'jumped'); for (const x of g) x.sick = 'a cold';
  assert.equal(next().id, z[0].id); setLoose(s, z[1], 'jumped'); assert.equal(next().id, z[0].id); assert.match(w.said.at(-1)!, /^1 of 2\. 2 /); assert.ok(g.some(x => x.id === next().id)); assert.equal(next().id, z[0].id, 'round again');
}));
test('a solved problem leaves the list and the badge within a second', () => withPage(() => {
  const { s, a, z } = zoo(); a.food = 0; for (const x of z) x.hunger = 10; z[0].sick = 'a cold'; const w = watched(s), l = new Lists(w.app as App), body = l.el as unknown as Fake; l.open('problems');
  assert.equal(body.all('row-problem').length, 2); assert.match(body.all('row-problem')[0].textContent, /is sick in .*Hire a veterinarian\.Urgent$/); assert.deepEqual(w.watch.count(), { urgent: 2, soon: 0 });
  z[0].sick = null; edit(s); l.update(); assert.equal(body.all('row-problem').length, 2, 'one look a second'); w.later(1001); l.update(); assert.equal(body.all('row-problem').length, 1); assert.deepEqual(w.watch.count(), { urgent: 1, soon: 0 });
}));
test('messages can be cut down to problems or good news, and open on all of them', () => withPage(() => {
  const { s } = zoo(), w = watched(s), l = new Lists(w.app as App), body = l.el as unknown as Fake; s.state.messages.length = 0; for (const tone of ['good', 'bad', 'info'] as const) s.say(tone, `Something ${tone} happened`);
  const n = () => body.all('msg').map(m => m.textContent.match(/Something (\w+)/)![1]).sort(); l.open('messages'); assert.deepEqual(n(), ['bad', 'good', 'info']); l.open('messages', 'bad'); assert.deepEqual(n(), ['bad']); l.open('messages', 'good'); assert.deepEqual(n(), ['good']);
  l.open(null); l.open('messages'); assert.equal(n().length, 3);
}));

test('quiet news clears queued chatter, preserves warnings and still answers player actions', () => withPage(() => {
  const line = new Newsline(), el = line.el as unknown as Fake;
  const now = () => el.all('news-t')[0]?.textContent ?? '';
  const tell = (text: string, tone: 'good' | 'bad' | 'info', mine = false) => line.say({text, tone, mine, ms:8000});
  tell('Monthly report', 'info'); tell('New arrival', 'good');
  line.quietNews(true);
  assert.equal(now(), '');
  tell('Busy day', 'info'); assert.equal(now(), '');
  tell('Fence down', 'bad'); tell('Another guest', 'good');
  assert.equal(now(), 'Fence down');
  tell('Path built','good',true); assert.equal(now(), 'Path built');
  for (let i=0; i<40; i++) line.frame(.1);
  assert.equal(now(), 'Fence down');
  line.quietNews(false);
  for (let i=0; i<90; i++) line.frame(.1);
  assert.equal(now(), '');
  tell('New arrival','good'); assert.equal(now(), 'New arrival');
}));

test('two escapes in a row are both read, and small talk is what a full queue drops', () => withPage(() => {
  const l = new Newsline(), el = l.el as unknown as Fake, now = () => el.all('news-t')[0]?.textContent ?? '', say = (text: string, tone: 'good' | 'bad' | 'info', mine = false) => l.say({ text, tone, ms: 8000, mine }), wait = (sec: number) => { for (let i = 0; i < sec * 10; i++) l.frame(0.1); };
  say('Hello', 'info'); say('Lion out', 'bad'); say('Bear out', 'bad'); assert.equal(now(), 'Bear out'); for (let i = 0; i < 6; i++) say('Chat ' + i, 'info'); wait(5.2); assert.equal(now(), 'Lion out');
  say('Built', 'good', true); assert.equal(now(), 'Built'); wait(3.8); assert.equal(now(), 'Lion out', 'the answer to a click does not lose it either'); wait(5.2); assert.equal(now(), 'Chat 3');
  // Behind a page nothing is read, so nothing runs out.
  Object.assign(l.el, { offsetWidth: 0 }); wait(60); assert.equal(now(), 'Chat 3'); Object.assign(l.el, { offsetWidth: 500 }); wait(5.5); assert.equal(now(), 'Chat 4');
}));

test('a fence the animals can jump or climb is listed with the fence that would hold them, one line an exhibit', () => {
  const { s, a, b, z, g } = zoo(), gone = (l: typeof z) => { s.state.animals = s.state.animals.filter(q => !l.includes(q)); };
  gone(z); gone(g); must(s, { type: 'barrier', edges: rect(s, 6, 6, 10, 10), barrier: 'split_rail' }); must(s, { type: 'barrier', edges: rect(s, 24, 6, 10, 10), barrier: 'chain_link' });
  const t = loadSim(saveSim(s)); herd(t, 'lion', 9, 9, 2); herd(t, 'orangutan', 27, 9, 2); for (const x of t.state.animals) { x.health = 95; x.hunger = 90; }
  const low = problems(t).find(p => p.key === 'weak:' + a.id)!, ladder = problems(t).find(p => p.key === 'weak:' + b.id)!;
  assert.match(low.text, /^The fence at .+ is too low for the lions$/); assert.equal(problemHelp(t, low), 'Build a taller fence.'); assert.equal(low.urgent, false); assert.equal(low.species, 'lion');
  assert.match(ladder.text, /^The orangutans can climb the fence at /); assert.equal(problemHelp(t, ladder), 'Build a fence that cannot be climbed.');
  assert.equal(problems(t).filter(p => p.cause === 'weak').length, 2, 'two animals of a kind are one line');
  // A worn section there is the same line: mending would not keep them in.
  t.state.world.barrierCond[hEdge(t.state.world, 9, 6)] = 4; assert.equal(problems(t).filter(p => p.key === 'weak:' + a.id).length, 1); assert.equal(problems(t).find(p => p.key === 'weak:' + a.id)!.job.need, 'taller');
  // The more dangerous animal is the one named, whatever came first.
  herd(t, 'zebra', 10, 12, 2); assert.equal(problems(t).find(p => p.key === 'weak:' + a.id)!.species, 'lion');
  must(t, { type: 'barrier', edges: rect(t, 6, 6, 10, 10), barrier: 'steel_mesh' }); must(t, { type: 'barrier', edges: rect(t, 24, 6, 10, 10), barrier: 'glass_wall' }); assert.deepEqual(problems(t).filter(p => p.cause === 'weak'), []);
});

test('the glass of a tank is only worth a line when it is all but gone, however strong the animal behind it', () => {
  // The list reads the fences once a tick, so each condition gets a tank of its own.
  const at = (cond: number) => {
    const s = field(), e = yard(s, 6, 6, 14, 14, 'tank_glass'); assert.ok(e.tank); const [o] = herd(s, 'livyatan', 12, 12, 1); o.health = 95; o.hunger = 90; e.food = 20; e.waterQuality = 100;
    s.state.world.barrierCond[hEdge(s.state.world, 9, 6)] = cond; return { worn: failingFences(s).length, weak: problems(s).filter(p => p.cause === 'weak') };
  };
  assert.ok(at(90).worn > 0, 'the crew still counts it as urgent work'); assert.deepEqual(at(90).weak, []); assert.deepEqual(at(40).weak, []);
  const gone = at(4).weak; assert.equal(gone.length, 1); assert.match(gone[0].text, /^The glass at .+ could give way$/);
});
