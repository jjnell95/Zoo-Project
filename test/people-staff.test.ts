import test from 'node:test'; import assert from 'node:assert/strict';
import { hireStaff, tickStaff, WAGES } from '../src/sim/staff.ts';
import { spawnAnimal } from '../src/sim/animals.ts';
import { SPECIES } from '../src/content/index.ts';
import { hEdge, idx } from '../src/core/grid.ts';
import type { Animal, Sim } from '../src/core/types.ts';
import { build, field, herd, hire, must, pave, smallZoo, yard } from './fixture-people.ts';
import { helpFor, helpSays, jobsFor, type Need } from '../src/sim/staff-jobs.ts';

const run = (s: Sim, n: number, each?: () => void) => { for (let i = 0; i < n; i++) { s.step(); each?.(); } };
const loose = (a: Animal, x: number, y: number) => { a.x = a.px = a.tx = x; a.y = a.py = a.ty = y; a.exhibit = 0; a.escaped = true; };
/** Three yards on one walk. */
function threeYards(): Sim {
  const s = field(), { x, y } = s.state.entrance; pave(s, x, y - 12, 1, 12); pave(s, x - 16, y - 12, 34, 2);
  yard(s, x - 16, y - 20, 10, 8, 'moat', 'savanna'); yard(s, x - 5, y - 20, 10, 8, 'moat', 'prairie'); yard(s, x + 6, y - 20, 10, 8, 'moat', 'savanna');
  herd(s, 'zebra', x - 12, y - 17, 4); herd(s, 'bison', x - 1, y - 17, 3); herd(s, 'ostrich', x + 10, y - 17, 4);
  return s;
}

test('hiring sets the wage and a place to stand', () => {
  const s = field();
  for (const role of ['keeper', 'aquarist', 'vet', 'groundskeeper', 'educator'] as const) { const p = hireStaff(s, role, s.state.entrance.x, s.state.entrance.y); assert.equal(p.wage, WAGES[role]); assert.ok(p.name.includes(' ')); assert.equal(s.d.byId.staff(p.id), p); assert.ok(p.skill > 0 && p.skill < 0.5); }
  build(s, 'cafeteria', 20, 20); const p = hireStaff(s, 'keeper', 21, 20); assert.equal(s.d.buildingAt[idx(s.state.world, Math.floor(p.x), Math.floor(p.y))], 0);
  assert.equal(new Set(s.state.staff.map(q => q.name)).size, 6);
});
test('one keeper keeps three exhibits fed and clean, and the feed bill is right', () => {
  const s = threeYards(); hire(s, 'keeper'); for (const e of s.state.exhibits) e.dirt = 60; run(s, 600);
  let empty = 0, dirt = 0, n = 0, bill = 0, worst = 100, due = 0; s.on('money', e => { if (e.key === 'feed') bill -= e.delta; });
  run(s, 2400, () => { for (const e of s.state.exhibits) { n++; dirt += e.dirt; if (e.food < 0.5) empty++; } for (const a of s.state.animals) { worst = Math.min(worst, a.hunger); due += SPECIES[a.species].foodCost / 600; } });
  assert.ok(empty / n < 0.03, `no food ${(100 * empty / n).toFixed(1)}% of the time`); assert.ok(dirt / n < 45, `mean dirt ${(dirt / n).toFixed(0)}`); assert.ok(worst > 25, `hungriest ${worst.toFixed(0)}`);
  assert.ok(Math.abs(bill - due) < due * 0.35, `feed ${bill.toFixed(0)} against ${due.toFixed(0)}, for however many there were to feed`);
  assert.ok(s.state.staff[0].skill > 0.3); assert.ok(s.state.staff[0].done >= 0);
});
test('a vet darts an escaped wolf and brings it home, a keeper walks a capybara back', () => {
  for (const [species, role] of [['gray_wolf', 'vet'], ['capybara', 'keeper']] as const) {
    const s = smallZoo({ staff: false }), a = s.state.animals.find(q => q.species === species)!, home = a.exhibit; hire(s, role); run(s, 30);
    loose(a, s.state.entrance.x + 0.5, s.state.entrance.y - 22.5); assert.equal(s.d.byId.animal(a.id), a);
    let t = 0; while (t < 1300 && a.exhibit !== home) { s.step(); t++; assert.ok(!a.exhibit || a.exhibit === home, `put in ${a.exhibit} instead of ${home}`); }
    run(s, 60);
    assert.equal(a.exhibit, home, species); assert.equal(a.escaped, false); assert.equal(s.d.exhibitAt[idx(s.state.world, Math.floor(a.x), Math.floor(a.y))], home);
    assert.ok(s.state.messages.some(m => /safely back to/.test(m.text))); run(s, 200); assert.ok(a.act !== 'sleep' || a.sedated <= s.state.tick);
  }
});
test('a keeper leaves dangerous animals to the vet', () => {
  const s = smallZoo({ staff: false }), p = hire(s, 'keeper'), a = s.state.animals.find(q => q.species === 'lion')!; loose(a, s.state.entrance.x + 0.5, s.state.entrance.y - 14.5);
  run(s, 300, () => assert.notEqual(p.task.type, 'capture'));
});
test('with no exhibit to go to, a loose bear is put to sleep and the player is told once', () => {
  const s = field(); hire(s, 'vet'); const { x, y } = s.state.entrance, a = spawnAnimal(s, 'brown_bear', 'f', x, y - 8); a.escaped = true; run(s, 900);
  assert.ok(a.sedated > s.state.tick); assert.equal(s.state.messages.filter(m => /no exhibit to go to/.test(m.text)).length, 1);
});
test('no two people take the same job', () => {
  const s = smallZoo(); for (let i = 0; i < 3; i++) { hire(s, 'keeper'); hire(s, 'groundskeeper'); }
  run(s, 1800, () => { const t = s.state.staff.filter(p => p.task.type !== 'none' && p.task.type !== 'patrol').map(p => `${p.task.type}:${p.task.id}`); assert.equal(new Set(t).size, t.length, t.join(' ')); });
});
test('a groundskeeper sweeps, empties bins and mends fences at the zoo\'s expense', () => {
  const s = threeYards(), w = s.state.world, { x, y } = s.state.entrance, bin = build(s, 'bin', x - 3, y - 11); hire(s, 'groundskeeper');
  bin.litterLoad = 90; const t = idx(w, x + 5, y - 11); w.litter[t] = 200; const e = w.barrier.findIndex(v => v > 0); w.barrierCond[e] = 40;
  const before = s.state.ledger.upkeep ?? 0; run(s, 500);
  assert.equal(w.litter[t], 0); assert.equal(bin.litterLoad, 0); assert.ok(w.barrierCond[e] > 95); assert.ok((s.state.ledger.upkeep ?? 0) < before - 1);
});
test('a worker can mend or rebuild a fence from inside when a shop blocks the outside', () => {
  for (const condition of [40, 0]) {
    const s = field(), w = s.state.world, e = yard(s, 8, 8, 12, 12, 'chain_link'), edge = hEdge(w, 11, 8);
    build(s, 'snack_kiosk', 11, 7);
    const worker = hire(s, 'groundskeeper', 10, 6);
    w.barrierCond[edge] = condition;
    for (let i = 0; i < 500 && w.barrierCond[edge] < 100; i++) s.step();
    assert.equal(w.barrierCond[edge], 100);
    assert.equal(worker.done, 1);
    assert.equal(s.d.exhibitAt[idx(w, 11, 8)], e.id);
  }
});
test('a vet heals, and twice as fast with a hospital', () => {
  const time = (hospital: boolean) => { const s = threeYards(), { x, y } = s.state.entrance; if (hospital) build(s, 'vet_hospital', x + 3, y - 8); const v = hire(s, 'vet'); v.skill = 0.3; const a = s.state.animals[0]; a.sick = 'a cough'; a.health = 60;
    let work = 0, t = 0; while (a.sick && t++ < 900) { s.step(); if (v.state === 'work') work++; } assert.equal(a.sick, null); assert.ok(a.health > 80); return work; };
  const a = time(false), b = time(true); assert.ok(b <= a * 0.6, `${b} with, ${a} without`);
});
test('an aquarist looks after a tank, a keeper does not', () => {
  const s = field(), { x, y } = s.state.entrance; pave(s, x, y - 10, 1, 10); const e = yard(s, x + 1, y - 10, 8, 6, 'tank_glass'); assert.ok(e.tank); herd(s, 'sea_lion', x + 4, y - 7, 2); const k = hire(s, 'keeper');
  run(s, 300); assert.equal(e.food, 0); assert.equal(k.task.type === 'feed', false);
  e.waterQuality = 40; e.dirt = 60; hire(s, 'aquarist'); run(s, 400); assert.ok(e.food > 0); assert.ok(e.dirt < 60); assert.ok(e.waterQuality > 45, `${e.waterQuality}`);
});
test('assigned staff stay with their exhibits', () => {
  const s = threeYards(), p = hire(s, 'keeper'), [a, b, c] = s.state.exhibits; must(s, { type: 'assign', staff: p.id, exhibits: [b.id] });
  run(s, 700, () => { if (p.task.type === 'feed' || p.task.type === 'clean') assert.equal(p.task.id, b.id); });
  assert.ok(b.food > 0); assert.equal(a.food + c.food, 0);
});
test('an exhibit nobody can walk to is still fed over the fence, and nobody freezes', () => {
  const s = field(), { x, y } = s.state.entrance, e = yard(s, x - 12, y - 14, 10, 8, 'moat', 'savanna'); herd(s, 'zebra', x - 8, y - 11, 3);
  must(s, { type: 'barrier', edges: [e.gate], barrier: 'stone_wall' }); const p = hire(s, 'keeper'); run(s, 400); assert.ok(e.food > 0); assert.ok(p.done > 0);
});
test('educators talk where the crowd is, and people learn from it', () => {
  const learn = (n: number, seed: number) => { const s = smallZoo({ staff: false, opts: { seed } }); if (n) for (let i = 0; i < 2; i++) hire(s, 'educator'); let talks = 0, work = 0; s.on('thought', e => { if (/gave a talk|asked .* a question|answered nine|does not talk down/.test(e.text)) talks++; }); run(s, 3000, () => { for (const p of s.state.staff) if (p.task.type === 'talk' && p.state === 'work') work++; }); return { talks, work, l: s.state.books!.learning }; };   // what people went home with, which is steadier than who happens to be here now
  const with2 = [1, 2, 3].map(q => learn(2, q)), none = [1, 2, 3].map(q => learn(0, q)), mean = (v: { l: number }[]) => v.reduce((q, r) => q + r.l, 0) / v.length; assert.ok(mean(with2) > mean(none) + 2, `${mean(with2).toFixed(1)} with, ${mean(none).toFixed(1)} without`); // Two or three remarks are all a zoo this small hears, and now and then none: whether a talk is given is seen from the guide, not from what guests happen to say.
  assert.ok(with2.every(q => q.work > 400), `${with2.map(q => q.work)} ticks of talks`); assert.ok(with2.some(q => q.talks > 0), 'and people speak of them'); assert.ok(none.every(q => q.talks === 0 && q.work === 0));
});
test('losing the job, the exhibit or the animal in mid-task is taken calmly', () => {
  const s = smallZoo(); run(s, 200); const w = s.state.world;
  s.state.animals.splice(0, 6); run(s, 30); w.barrier.fill(0); w.barrierCond.fill(0); s.state.exhibits.length = 0; s.d.exhibitAt.fill(0); s.d.versions.barriers++; s.d.versions.exhibits++;
  for (const a of s.state.animals) { a.exhibit = 0; a.escaped = true; }
  for (let i = 0; i < 300; i++) { s.state.tick++; tickStaff(s); }
  for (const p of s.state.staff) assert.ok(Number.isFinite(p.x + p.y + p.heading + p.skill));
});

test('whether help is coming is read from the staff as they stand, in every state there is', () => {
  const s = threeYards(), [e, other] = s.state.exhibits, z = s.d.animalsIn(e.id)[0], heal = () => helpFor(s, 'heal', z.id), says = () => helpSays(s, 'heal', z.id), ill = () => { z.sick = 'a head cold'; z.health = 80; };
  ill(); assert.deepEqual(heal(), { state: 'none', role: 'vet' }); assert.equal(says(), 'Hire a veterinarian.');
  // The only vet is kept to another exhibit: she will never come, and nobody says she will.
  const vet = hire(s, 'vet'); must(s, { type: 'assign', staff: vet.id, exhibits: [other.id] });
  assert.equal(heal().state, 'unassigned'); assert.equal(says(), `No veterinarian looks after ${e.name}. Assign one to it.`);
  run(s, 400, () => { ill(); assert.notEqual(vet.task.type, 'heal'); assert.equal(heal().state, 'unassigned'); });
  // Free to roam: first she is free, then on the way, then at work, and then it is done.
  must(s, { type: 'assign', staff: vet.id, exhibits: [] }); assert.deepEqual(heal(), { state: 'soon', role: 'vet', who: vet }); assert.equal(says(), `${vet.name} will come soon.`);
  const seen = new Set<string>(); let t = 0; while (z.sick && t++ < 900) { s.step(); const h = heal(); seen.add(h.state); if (h.state === 'coming') { assert.equal(vet.state, 'walk'); assert.equal(says(), `${vet.name} is on the way.`); } if (h.state === 'working') { assert.equal(vet.state, 'work'); assert.equal(says(), `${vet.name} is treating ${z.sex === 'm' ? 'him' : 'her'} now.`); } }
  assert.equal(z.sick, null); assert.ok(seen.has('coming') && seen.has('working'), [...seen].join()); assert.equal(heal().state, 'done'); assert.equal(says(), '');
  // One vet and two patients: the second is told the truth about waiting.
  const b = s.d.animalsIn(other.id)[0]; ill(); b.sick = 'a cough'; b.health = 80; t = 0; while (vet.task.type !== 'heal' && t++ < 200) s.step();
  const waits = vet.task.id === z.id ? b : z; assert.deepEqual(helpFor(s, 'heal', waits.id), { state: 'busy', role: 'vet', who: vet }); assert.equal(helpSays(s, 'heal', waits.id), `${vet.name} is busy and will come after that.`);
  // A job she found no way to is not promised either, for as long as she is not going to try again.
  vet.duty!.skip = [`heal:${waits.id}`]; vet.duty!.skipTo = s.state.tick + 50; assert.equal(helpFor(s, 'heal', waits.id).state, 'blocked'); assert.equal(helpSays(s, 'heal', waits.id), `${vet.name} cannot find a way to ${s.d.byId.exhibit(waits.exhibit)!.name}.`);
  vet.duty!.skipTo = s.state.tick; assert.equal(helpFor(s, 'heal', waits.id).state, 'busy');
});
test('feeding, cleaning and catching are answered by the same rule, and asking changes nothing', () => {
  const s = threeYards(), [e, other] = s.state.exhibits; e.food = 0; e.dirt = 60;
  assert.equal(helpSays(s, 'feed', e.id), 'Hire a zookeeper to feed them.'); assert.equal(helpSays(s, 'clean', e.id), 'Hire a zookeeper.'); assert.equal(helpFor(s, 'feed', e.id).role, 'keeper');
  const k = hire(s, 'keeper'); must(s, { type: 'assign', staff: k.id, exhibits: [other.id] }); hire(s, 'vet'); hire(s, 'aquarist');
  for (const need of ['feed', 'clean'] as const) { assert.equal(helpFor(s, need, e.id).state, 'unassigned', 'a vet and a marine biologist do not feed zebras'); assert.equal(helpSays(s, need, e.id), `No zookeeper looks after ${e.name}. Assign one to it.`); }
  must(s, { type: 'assign', staff: k.id, exhibits: [] }); const seen = new Set<string>(); let t = 0;
  while (t++ < 900 && !(e.food > 4 && e.dirt < 20)) { s.step(); for (const need of ['feed', 'clean'] as const) { const h = helpFor(s, need, e.id); seen.add(`${need} ${h.state}`); if (h.state === 'coming' || h.state === 'working') assert.deepEqual(k.task, { ...k.task, type: need, id: e.id }); } }
  for (const want of ['feed coming', 'feed working', 'clean coming', 'clean working', 'clean busy']) assert.ok(seen.has(want), `${want}: ${[...seen].join(', ')}`);
  assert.equal(helpFor(s, 'feed', e.id).state, 'done'); assert.equal(helpSays(s, 'feed', e.id), `There is food in ${e.name} now.`); assert.equal(helpSays(s, 'clean', e.id), '');
  // Out of the exhibit. A zebra can be walked home by a zookeeper, a wolf needs the vet, and an animal with no exhibit at all has nowhere to go.
  const bare = field(), wolf = spawnAnimal(bare, 'gray_wolf', 'm', 20, 20), cap = spawnAnimal(bare, 'capybara', 'f', 22, 20); loose(wolf, 20.5, 20.5); loose(cap, 22.5, 20.5);
  assert.deepEqual(helpFor(bare, 'capture', wolf.id), { state: 'none', role: 'vet' }); assert.equal(helpSays(bare, 'capture', wolf.id), 'Hire a veterinarian, quick!'); assert.equal(helpSays(bare, 'capture', cap.id), 'Hire a zookeeper to bring her back.');
  const kk = hire(bare, 'keeper'); assert.equal(helpFor(bare, 'capture', wolf.id).state, 'none', 'a zookeeper does not go near a wolf'); assert.equal(helpFor(bare, 'capture', cap.id).state, 'nowhere'); assert.equal(helpSays(bare, 'capture', cap.id), 'There is no exhibit for her to go to.');
  assert.equal(cap.homeless, undefined, 'asking leaves no note on the animal'); const before = JSON.stringify(bare.state.animals); helpFor(bare, 'capture', cap.id); helpSays(bare, 'capture', wolf.id); assert.equal(JSON.stringify(bare.state.animals), before);
  yard(bare, 26, 16, 8, 8, 'moat', 'lawn'); herd(bare, 'capybara', 28, 18, 2); assert.deepEqual(helpFor(bare, 'capture', cap.id), { state: 'soon', role: 'keeper', who: kk });
  t = 0; const caught = new Set<string>(); while (cap.escaped && t++ < 600) { bare.step(); caught.add(helpFor(bare, 'capture', cap.id).state); } assert.ok(!cap.escaped && caught.has('coming') && caught.has('working'), [...caught].join());
});
test('what is promised is what the work list holds: help that is said to be coming has the job, and help that is not has none', () => {
  const s = smallZoo({ services: false }), st = s.state, count: Record<string, number> = {}; must(s, { type: 'assign', staff: st.staff.find(p => p.role === 'vet')!.id, exhibits: [st.exhibits[0].id, st.exhibits[1].id] });
  const check = (need: Need, id: number) => {
    const h = helpFor(s, need, id), has = (p: (typeof st.staff)[number]) => jobsFor(s, p).some(j => j.type === need && j.id === id); count[h.state] = (count[h.state] ?? 0) + 1;
    if (h.state === 'soon') { const w = h.who!, j = jobsFor(s, w).find(q => !(w.duty && st.tick < w.duty.skipTo && w.duty.skip.includes(`${q.type}:${q.id}`))); assert.ok(j && j.type === need && j.id === id, `${need} ${id} is promised soon by ${w.name}, whose next job is ${j?.type} ${j?.id}`); }
    if (h.state === 'coming' || h.state === 'working') { assert.equal(h.who!.task.type, need); assert.equal(h.who!.task.id, id); }
    else if (h.state === 'soon' || h.state === 'busy') assert.ok(has(h.who!), `${need} ${id} is ${h.state} for ${h.who!.name}, who has no such job`);
    else if (h.state !== 'blocked') assert.ok(!st.staff.some(has), `${need} ${id} is ${h.state}, and somebody has the job`);
  };
  for (let t = 0; t < 1500; t++) {
    s.step();
    if (t % 150 === 20) { const a = st.animals[(t / 150 | 0) * 5 % st.animals.length]; if (a.exhibit) { a.sick = 'a cough'; a.health = 70; } }
    if (t === 400) { const a = st.animals.find(q => q.species === 'capybara')!; loose(a, st.entrance.x + 0.5, st.entrance.y - 22.5); }
    if (t % 7) continue;
    for (const e of st.exhibits) for (const need of ['feed', 'clean', 'filter'] as const) check(need, e.id);
    for (const a of st.animals) { if (a.sick) check('heal', a.id); if (!a.exhibit) check('capture', a.id); }
  }
  for (const state of ['coming', 'working', 'done', 'unassigned']) assert.ok(count[state] > 0, `${state}: ${JSON.stringify(count)}`);
});
