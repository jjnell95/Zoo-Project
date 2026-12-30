// A breakout from start to finish: who could get out, the emergency while they are out, and the way home.
import test from 'node:test';
import assert from 'node:assert/strict';
import type { Animal, Ref, Sim } from '../src/core/types.ts';
import { TICKS_PER_DAY } from '../src/core/types.ts';
import { SPECIES } from '../src/content/index.ts';
import { setLoose } from '../src/sim/animal-escape.ts';
import { removeAnimal, spawnAnimal } from '../src/sim/animals.ts';
import { breakout } from '../src/sim/emergency.ts';
import { loadSim, saveSim } from '../src/sim/sim.ts';
import { helpFor } from '../src/sim/staff-jobs.ts';
import { allClear, EmergencyBanner, heading, reading, subject } from '../src/ui/emergency.ts';
import { desk, withPage, type Fake } from './fixture-dom.ts';
import { field, herd, hire, must, pave, rim, yard } from './fixture-people.ts';

const fed = (s: Sim) => { for (const a of s.state.animals) { a.health = 95; a.hunger = 90; a.happiness = 90; } for (const e of s.state.exhibits) { e.food = 30; } };
const out = (s: Sim, a: Animal, x: number, y: number) => { a.x = a.px = a.tx = x; a.y = a.py = a.ty = y; setLoose(s, a, 'jumped'); };

test('a vet who has to cross another exhibit on the way still brings the animal to its own', () => {
  // The lions live in a yard inside the zebra paddock, so the only way to their gate is through the zebras.
  const s = field(), { x, y } = s.state.entrance; pave(s, x, y - 8, 1, 9);
  const inner = yard(s, x - 4, y - 24, 8, 8, 'glass_wall', 'savanna'), outer = s.d.byId.exhibit(yard(s, x - 10, y - 30, 20, 20, 'glass_wall', 'savanna').id)!;
  assert.notEqual(inner.id, outer.id);
  const [lion] = herd(s, 'lion', x, y - 20, 1), zebras = herd(s, 'zebra', x - 7, y - 27, 3); fed(s);
  assert.equal(lion.exhibit, inner.id); assert.ok(zebras.every(z => z.exhibit === outer.id)); lion.home = inner.id;
  hire(s, 'vet'); out(s, lion, x + 0.5, y - 4.5);
  let through = false;
  for (let i = 0; i < 4000 && (lion.escaped || lion.exhibit !== inner.id || s.state.staff.some(p => p.duty?.carry)); i++) { s.step(); fed(s); through ||= s.d.exhibitAt[Math.floor(lion.y) * s.state.world.w + Math.floor(lion.x)] === outer.id; }
  assert.ok(through, 'the walk went through the paddock');
  assert.equal(lion.exhibit, inner.id); assert.equal(lion.escaped, false); assert.equal(lion.home, inner.id);
  assert.deepEqual(zebras.map(z => [z.exhibit, z.escaped, s.state.animals.includes(z)]), zebras.map(() => [outer.id, false, true]), s.state.messages.map(m => m.text).join(' | '));
});

/* ------------------------------------------------------------------ the emergency */
type Told = { state: string; animals: number[]; ending?: string; lost?: number; by?: string };
/** Lions and zebras in two yards off an avenue. `vet`: somebody to bring them home. */
function park(vet = true) {
  const s = field(), { x, y } = s.state.entrance; pave(s, x, y - 26, 1, 27);
  const den = yard(s, x - 14, y - 22, 10, 10, 'glass_wall', 'savanna'), paddock = yard(s, x + 4, y - 22, 10, 10, 'glass_wall', 'savanna');
  const lions = herd(s, 'lion', x - 10, y - 18, 6), zebras = herd(s, 'zebra', x + 8, y - 18, 3); fed(s); for (const l of lions) l.home = den.id;
  const told: Told[] = [], hear = (q: Sim) => { q.on('emergency', e => told.push(e)); return q; }; hear(s);
  return { s, den, paddock, lions, zebras, told, hear, vet: vet ? hire(s, 'vet') : undefined, x, y };
}
const run = (s: Sim, n: number, until?: () => boolean) => { for (let i = 0; i < n && !until?.(); i++) { s.step(); fed(s); } };
const states = (t: Told[]) => t.map(e => e.state).join(' ');

test('a herd of six over the fence is one emergency, and the all clear comes once, when the last is home', () => {
  const { s, lions, told, den, x, y } = park(); run(s, 20); assert.equal(s.state.emergency, undefined); assert.equal(told.length, 0);
  lions.forEach((l, i) => out(s, l, x + 0.5, y - 3.5 - i)); s.step();
  assert.equal(states(told), 'begun'); assert.deepEqual(told[0].animals, lions.map(l => l.id)); assert.deepEqual(breakout(s).map(a => a.id).sort(), lions.map(l => l.id).sort());
  let early = false;
  run(s, 20000, () => { early ||= !s.state.emergency && (lions.some(l => l.escaped) || s.state.staff.some(p => p.duty?.carry)); return !s.state.emergency; });
  assert.equal(early, false, 'never while one is out or on the trolley'); assert.equal(states(told), 'begun over');
  const end = told[1]; assert.equal(end.ending, 'caught'); assert.equal(end.lost, 0); assert.equal(end.by, s.state.staff[0].name); assert.deepEqual([...end.animals].sort(), lions.map(l => l.id).sort());
  assert.ok(lions.every(l => l.exhibit === den.id && !l.escaped)); run(s, 200); assert.equal(states(told), 'begun over');
});

test('a second escape during the wait keeps the same emergency open and adds to it', () => {
  const { s, lions, told, x, y } = park(); out(s, lions[0], x + 0.5, y - 3.5); s.step();
  run(s, 20000, () => (s.state.emergency?.quiet ?? 0) >= 4); assert.ok(s.state.emergency?.quiet, 'in the wait');
  out(s, lions[1], x + 0.5, y - 5.5); s.step(); assert.equal(s.state.emergency?.quiet, undefined); assert.equal(states(told), 'begun grown'); assert.deepEqual(told[1].animals, [lions[1].id]);
  run(s, 20000, () => !s.state.emergency); assert.equal(states(told), 'begun grown over'); assert.deepEqual(told[2].animals, [lions[0].id, lions[1].id]);
});

test('only an animal that is dangerous on a path makes one: not a zebra, and not a shark', () => {
  const { s, zebras, told, x, y } = park(false); out(s, zebras[0], x + 0.5, y - 3.5);
  const tank = yard(s, x + 4, y - 40, 12, 12, 'tank_glass'), [shark] = herd(s, 'great_white', x + 9, y - 35, 1); assert.ok(tank.tank && SPECIES.great_white.danger >= 2);
  shark.exhibit = 0; shark.escaped = true; shark.x = x + 0.5; shark.y = y - 6.5; run(s, 40);
  assert.equal(told.length, 0); assert.equal(s.state.emergency, undefined); assert.deepEqual(breakout(s), []);
});

test('with nobody to catch it the emergency stays open, through a vet who is fired on the way, until somebody brings it home', () => {
  const { s, lions, told, den, x, y } = park(false); out(s, lions[0], x + 0.5, y - 3.5); run(s, 400); assert.equal(states(told), 'begun'); assert.ok(s.state.emergency && lions[0].escaped);
  const first = hire(s, 'vet'); run(s, 20000, () => first.duty?.carry === lions[0].id); assert.equal(first.duty?.carry, lions[0].id); assert.equal(s.state.emergency!.by, first.name); must(s, { type: 'fire', id: first.id }); run(s, 60); assert.equal(states(told), 'begun', 'dropped on the path is still out'); assert.ok(lions[0].escaped);
  const second = hire(s, 'vet'); run(s, 20000, () => !s.state.emergency); assert.equal(states(told), 'begun over'); assert.equal(told[1].ending, 'caught'); assert.equal(told[1].by, second.name); assert.equal(lions[0].exhibit, den.id);
});

test('an animal with no exhibit to go to is put to sleep where it lies, and the emergency waits for one to be built', () => {
  const { s, lions, told, den, x, y } = park(); for (const l of lions.slice(1)) removeAnimal(s, l.id);
  must(s, { type: 'barrier', edges: rim(s, x - 14, y - 22, 10, 10), barrier: null }); assert.equal(s.d.byId.exhibit(den.id), undefined); run(s, 1500);
  assert.equal(states(told), 'begun'); assert.ok(lions[0].escaped && s.state.emergency); assert.ok(breakout(s).length === 1);
  yard(s, x - 14, y - 22, 10, 10, 'glass_wall'); run(s, 20000, () => !s.state.emergency);
  // Fenced in where it lay, or carried in: either way it is over once, and nobody is lost.
  assert.equal(states(told), 'begun over'); assert.equal(told[1].lost, 0); assert.ok(!lions[0].escaped && lions[0].exhibit);
});

test('one that does not come back ends it quietly, and one fenced in where it stands ends it without a catch', () => {
  const a = park(false); out(a.s, a.lions[0], a.x + 0.5, a.y - 3.5); run(a.s, 30); removeAnimal(a.s, a.lions[0].id); run(a.s, 30);
  assert.equal(states(a.told), 'begun over'); assert.equal(a.told[1].ending, 'gone'); assert.equal(a.told[1].lost, 1);
  const b = park(false); out(b.s, b.lions[0], b.x - 20.5, b.y - 40.5); run(b.s, 5); const l = b.lions[0], lx = Math.floor(l.x), ly = Math.floor(l.y);
  l.sedated = b.s.state.tick + 400; yard(b.s, lx - 3, ly - 3, 7, 7, 'glass_wall'); run(b.s, 30);
  assert.equal(states(b.told), 'begun over'); assert.equal(b.told[1].ending, 'fenced'); assert.equal(b.told[1].by, undefined); assert.ok(!l.escaped);
});

test('saved and opened again at any moment of a breakout, it ends the same way on the same tick', () => {
  const moments: [string, (s: Sim, lion: Animal) => boolean][] = [
    ['just out', s => !!s.state.emergency], ['asleep', (s, l) => l.sedated > s.state.tick], ['on the trolley', s => s.state.staff.some(p => p.duty?.carry)], ['in the wait', s => (s.state.emergency?.quiet ?? 0) >= 5]];
  for (const [name, when] of moments) {
    const { s, lions, told, hear, x, y } = park(); out(s, lions[0], x + 0.5, y - 3.5); run(s, 20000, () => when(s, lions[0])); assert.ok(when(s, lions[0]) && s.state.emergency, name);
    const copy = hear(loadSim(saveSim(s))), before = told.length; assert.deepEqual(copy.state.emergency, s.state.emergency, name);
    run(s, 20000, () => !s.state.emergency); const mine = told.splice(before); run(copy, 20000, () => !copy.state.emergency);
    assert.equal(states(mine), 'over', name); assert.deepEqual(told.splice(before), mine, name); assert.equal(copy.state.tick, s.state.tick, name); assert.equal(saveSim(copy), saveSim(s), name);
  }
});

test('a record that cannot be read is dropped on opening, and the next tick starts a fresh one', () => {
  const { s, lions, x, y } = park(false); out(s, lions[0], x + 0.5, y - 3.5); run(s, 5); const since = s.state.emergency!.since;
  const bad = JSON.parse(saveSim(s)); assert.deepEqual(bad.rest.emergency, { since, out: [lions[0].id] }); bad.rest.emergency = { since: 'yesterday', out: [lions[0].id] };
  const t = loadSim(JSON.stringify(bad)); assert.equal(t.state.emergency, undefined); t.step(); assert.deepEqual(t.state.emergency, { since: t.state.tick, out: [lions[0].id] }); assert.ok(t.state.tick > since);
});

/* ------------------------------------------------------------------ the banner */
test('the banner says who is out, who is coming and what only the player can do, and is right while the game stands still', () => {
  const { s, lions, x, y } = park(false); assert.equal(reading(s), null);
  out(s, lions[0], x + 0.5, y - 3.5);                              // not one tick has passed: the fence came down with the game paused
  let r = reading(s)!; assert.equal(r.title, `${lions[0].name} the lion is loose`); assert.equal(r.lack, 'vet'); assert.equal(r.says, 'Hire a veterinarian, quick!'); assert.equal(r.since, 'Just got out'); assert.equal(r.mood, 'out');
  out(s, lions[1], x + 0.5, y - 5.5); out(s, lions[2], x + 0.5, y - 7.5); assert.equal(heading(reading(s)!), `${lions[0].name} the lion is loose and 2 more`); assert.equal(reading(s)!.more, 2);
  run(s, 3 * TICKS_PER_DAY + 2); assert.equal(reading(s)!.since, 'Out for 3 days'); assert.equal(reading(s)!.animal, lions[0]);
  const vet = hire(s, 'vet'); assert.equal(reading(s)!.lack, null); assert.match(reading(s)!.says, new RegExp(`^${vet.name} `));
  run(s, 20000, () => vet.duty?.carry === subject(s)?.id); r = reading(s)!; assert.equal(r.mood, 'carried'); assert.match(r.says, / is bringing h(im|er) back now\.$/);
});

test('an animal with nowhere to go asks for an exhibit, a hungry one says so, and the one on show stays on show', () => {
  const { s, lions, den, x, y } = park(); for (const l of lions.slice(2)) removeAnimal(s, l.id);
  const wolf = spawnAnimal(s, 'gray_wolf', 'f', x + 0.5, y - 9.5); assert.ok(SPECIES.lion.danger > SPECIES.gray_wolf.danger); wolf.exhibit = 0; wolf.escaped = true;
  assert.equal(subject(s)!.id, wolf.id);
  // A more dangerous one does not take the banner over while it sleeps, and does the moment it is up. An equal that gets out later never does.
  out(s, lions[0], x + 0.5, y - 3.5); lions[0].sedated = s.state.tick + 50; assert.equal(subject(s, wolf.id)!.id, wolf.id); assert.equal(subject(s)!.id, lions[0].id, 'with nobody on show yet, the worst');
  lions[0].sedated = 0; assert.equal(subject(s, wolf.id)!.id, lions[0].id); out(s, lions[1], x + 0.5, y - 5.5); assert.equal(subject(s, lions[1].id)!.id, lions[1].id); assert.equal(subject(s, lions[0].id)!.id, lions[0].id);
  removeAnimal(s, wolf.id); removeAnimal(s, lions[1].id);
  must(s, { type: 'barrier', edges: rim(s, x - 14, y - 22, 10, 10), barrier: null }); assert.equal(s.d.byId.exhibit(den.id), undefined); s.state.ruins = []; s.state.fallen = [];
  run(s, 2000, () => lions[0].sedated > s.state.tick && helpFor(s, 'capture', lions[0].id).state === 'nowhere');
  let r = reading(s)!; assert.equal(r.lack, 'exhibit'); assert.equal(r.says, 'Asleep, and needs an exhibit.'); assert.equal(r.mood, 'asleep');
  lions[0].hunger = 12; r = reading(s)!; assert.equal(r.mood, 'hungry'); assert.match(r.says, /^Asleep, and needs an exhibit\. He is going hungry out here\.$/);
});

test('the all clear names one animal and counts many, and says plainly when one did not come back', () => {
  const over = (ending: 'caught' | 'fenced' | 'gone', n: number, lost = 0, by?: string) => allClear({ state: 'over', animals: Array.from({ length: n }, (_, i) => i + 1), ending, lost, by, since: 0 }, ['Duke', 'Nala', 'Zuri'].slice(0, n));
  assert.deepEqual(over('caught', 1, 0, 'Ann Lee'), { glad: true, text: 'All clear! Ann Lee brought Duke home.' }); assert.equal(over('caught', 3, 0, 'Ann Lee').text, 'All clear! All 3 animals are back in their exhibits.');
  assert.equal(over('fenced', 1).text, 'All clear! Duke is behind a fence again.'); assert.equal(over('fenced', 2).text, 'All clear! All 2 animals are behind a fence again.');
  assert.deepEqual(over('gone', 1, 1), { glad: false, text: 'The emergency is over. Duke did not come back.' }); assert.equal(over('gone', 3, 1).text, 'The emergency is over. 1 of the 3 animals did not come back.'); assert.equal(over('gone', 2, 2).text, 'The emergency is over. None of them came back.');
});

test('one banner from the first animal out to the all clear, which takes itself down', () => withPage(() => {
  const { s, lions, x, y } = park(), d = desk(s), went: Ref[] = []; let ms = 0, following: Ref | null = null;
  Object.assign(d.app, { show: (r: Ref) => { went.push(r); }, follow: (r: Ref | null) => { following = r; }, following: () => following, habitat() {} });
  const banner = new EmergencyBanner(d.app, () => ms), el = banner.el as unknown as Fake, text = (c: string) => el.all(c)[0]?.textContent ?? '', tick = (n: number) => { run(s, n); ms += 250; banner.update(); };
  banner.attach(s); assert.equal(el.hidden, true);
  out(s, lions[0], x + 0.5, y - 3.5); banner.update(); assert.equal(el.hidden, false, 'before the clock has moved'); assert.equal(text('em-title'), `${lions[0].name} the lion is loose`, 'one animal: no count'); assert.equal(el.all('em-main').length, 0);
  el.all('em-show')[0].fire('click'); assert.deepEqual(went, [{ type: 'animal', id: lions[0].id }]); el.all('em-follow')[0].fire('click'); assert.deepEqual(following, { type: 'animal', id: lions[0].id }); assert.equal(el.all('em-follow')[0].getAttribute('aria-pressed'), 'true');
  tick(1); assert.ok(s.state.emergency); for (let i = 0; i < 4000 && s.state.emergency; i++) tick(5);
  assert.equal(s.state.emergency, undefined); assert.equal(el.hidden, false); assert.equal(el.all('em-live')[0].hidden, true); assert.match(text('em-done'), new RegExp(`^All clear! .+ brought ${lions[0].name} home\\.$`)); assert.ok(el.classList.contains('em-clear'));
  banner.frame(8); assert.equal(el.hidden, false); banner.frame(2); assert.equal(el.hidden, true);
}));
