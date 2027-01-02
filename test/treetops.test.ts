// Climbing poles, the ropes that tie themselves between them, and the animals that live up there.
import test from 'node:test'; import assert from 'node:assert/strict'; import * as THREE from 'three';
import { fence, hash, land, ok } from './core-util.ts';
import { TREETOP_IDS } from '../src/content/ids.ts';
import { BUILDINGS, PROPS, SPECIES } from '../src/content/index.ts';
import { angDiff, groundY } from '../src/core/grid.ts';
import { climbAt, climbOf, isTreetop, KNACKS, mendAloft, POST_IDS, POSTS, REACH, ropeAt, sagOf } from '../src/core/treetops.ts';
import type { Animal, Sim, SpeciesId } from '../src/core/types.ts';
import { groves, strung, strungSays, treetops } from '../src/sim/treetops.ts';
import { loadSim, saveSim } from '../src/sim/sim.ts';
import { spawnAnimal } from '../src/sim/animals.ts';
import { forecast } from '../src/sim/suitability.ts';
import { readiness } from '../src/sim/readiness.ts';
import { AnimalRenderer, rigOf } from '../src/render/animals.ts';
import { Ropes, perchView, ropeShape, swingView } from '../src/render/view-ropes.ts';
import { Culler } from '../src/render/view-batch.ts';
import { Stuff } from '../src/render/view-objects.ts';
import { Shade } from '../src/render/view-shade.ts';
import { allItems, buildingFacts, speciesFacts } from '../src/ui/catalogue.ts';
import { doing } from '../src/ui/text.ts';

const flat = () => { const s = land({ size: [40, 40] }); s.state.world.heights.fill(0); s.state.world.terrain.fill(0); return s; };
const pole = (s: Sim, x: number, y: number) => ok(s, { type: 'building', def: 'climbing_pole', x, y, rot: 0 });
const pen = (s = flat()) => { fence(s, 10, 10, 14, 10, 'glass_wall'); return s; };
const home = (id: SpeciesId, variation = 3) => { const s = flat(); ok(s, { type: 'habitat', species: id, x: 20, y: 20, variation, style: 'natural' }); return s; };
const ends = (s: Sim) => treetops(s).ropes.map(r => [r.x0, r.y0, r.x1, r.y1].join()).sort();

test('ropes tie themselves between posts that are near enough and have a clear line', () => {
  const s = pen(); pole(s, 12, 14); assert.equal(treetops(s).ropes.length, 0); pole(s, 16, 14); assert.equal(treetops(s).ropes.length, 1);
  pole(s, 22, 14); assert.equal(treetops(s).ropes.length, 1, 'six tiles is too far');
  const net = treetops(s), r = net.ropes[0]; assert.ok(r.len <= REACH); assert.equal(net, treetops(s), 'worked out once'); assert.equal(groves(s, r.a.exhibit).length, 2);
  for (const u of [0, 0.25, 0.5, 1]) assert.ok(ropeAt(r, u) <= Math.max(r.h0, r.h1) && ropeAt(r, u) >= Math.min(r.h0, r.h1) - sagOf(r.len));
  // Something tall in the way, and it is gone again when that is taken away.
  const before = ends(s), saved = saveSim(s); ok(s, { type: 'prop', items: [{ def: 'basalt_columns', x: 14.5, y: 14.5, rot: 0, scale: 1 }] }); assert.equal(treetops(s).ropes.length, 0);
  s.undo(); assert.deepEqual(ends(s), before); assert.equal(saveSim(s), saved, 'undo is exact, and ropes leave nothing in a save');
});

test('a fence between two poles is said out loud, and the preview promises what building does', () => {
  const s = pen(); pole(s, 12, 14); ok(s, { type: 'barrier', edges: [...Array(10)].map((_, i) => { const w = s.state.world; return (10 + i) * (w.w + 1) + 14; }), barrier: 'split_rail' } as never);
  for (const [x, y] of [[12, 17], [16, 14], [20, 14], [13, 14]] as const) {
    const cmd = { type: 'building', def: 'climbing_pole', x, y, rot: 0 } as const, seen = strung(s, 'climbing_pole', x, y, 0).ropes.map(r => [r.x0, r.y0, r.x1, r.y1].join()).sort(), said = strungSays(s, 'climbing_pole', x, y, 0), had = ends(s), save = saveSim(s);
    const p = s.preview(cmd); assert.equal(p.ok, true); assert.equal(p.reason, said); assert.equal(saveSim(s), save); assert.doesNotMatch(said, /—|yard/); assert.ok(said.length < 90, said);
    const done = s.apply(cmd); assert.deepEqual([done.ok, done.cost], [p.ok, p.cost]); const now = ends(s).filter(e => !had.includes(e)); assert.deepEqual(now, seen, `${x},${y}: ${said}`); s.undo(); assert.equal(saveSim(s), save);
  }
});

test('climbing species are complete: words, looks, a place in the rules and in the catalogue', () => {
  assert.equal(TREETOP_IDS.length, 11); for (const id of POST_IDS) { assert.ok(BUILDINGS[id]); assert.match(buildingFacts(BUILDINGS[id]).join(' '), /rope/); }
  for (const id of TREETOP_IDS) {
    const sp = SPECIES[id]; assert.ok(isTreetop(id) && KNACKS[id]); assert.match(speciesFacts(sp).join(' '), /climbing poles/); assert.ok(allItems().some(i => i.species === id));
    for (const o of sp.mixes) assert.ok(SPECIES[o], `${id} with ${o}`);
    for (const [male, young] of [[true, false], [false, false], [true, true]] as const) { const r = rigOf(id, male, young), n = r.geo.reduce((k, g) => k + g.attributes.position.count / 3, 0), far = r.geo.reduce((k, g) => k + g.userData.rough().attributes.position.count / 3, 0); assert.ok(r.parts.length <= 16 && n < 6200 && far < 2300, `${id}: ${n} and ${far}`); assert.ok(r.plan.carry, id); }
    const a = { act: 'sit', species: id, plan: null, sire: 0 } as unknown as Animal; for (const way of ['deck', 'rope', 'ride'] as const) for (const act of ['idle', 'sit', 'eat', 'sleep', 'groom', 'roar', 'social'] as const) { const w = doing({ ...a, act, aloft: { way, at: 1, to: 0, d: 0, turn: 0, goal: 0, halt: 0 } } as Animal); assert.ok(w && !/undefined|—/.test(w), `${id} ${way} ${act}`); }
  }
});

test('the climb goes round the deck, never through it, and does not jump', () => {
  for (const id of TREETOP_IDS) for (const post of Object.values(POSTS)) {
    const c = climbOf(post.rim + 0.6, 1.04, post, KNACKS[id], 1); let last = climbAt(c, 0);
    for (let i = 1; i <= 400; i++) { const p = climbAt(c, i / 400); assert.ok(Math.abs(p.out - last.out) < 0.06 && Math.abs(p.up - last.up) < 0.06, `${id} jumps at ${i}`); if (p.up > 0.2 && p.up < 0.94) assert.ok(p.out >= post.skin, `${id} is inside the post`); last = p; }
    assert.ok(Math.abs(last.up - 1.04) < 0.01);
  }
});

test('they feel at home only where the ropes lead somewhere, and nobody else cares', () => {
  const s = pen(), ex = s.d.exhibitAt[14 * s.state.world.w + 14], score = () => forecast(s, ex, 'siamang', 2), row = () => score().parts.find(p => p.label === 'Ropes')!;
  const lion = () => forecast(s, ex, 'lion', 2), lions = lion(); assert.ok(!lions.parts.some(p => p.label === 'Ropes'));
  const none = score().score; assert.equal(row().score, 0); pole(s, 12, 14); const one = row().score; assert.ok(one > 0 && one < 50); pole(s, 16, 14); const two = row().score; assert.ok(two > one); pole(s, 14, 17); assert.ok(row().score > two && score().score > none);
  const after = lion(); assert.deepEqual(after.parts.map(p => p.key), lions.parts.map(p => p.key)); assert.ok(Math.abs(after.score - lions.score) < 1.5, 'three poles take up a little room, and that is all a lion makes of them');
  spawnAnimal(s, 'siamang', 'm', 13.5, 16.5); const rows = () => readiness(s, ex)!.rows; assert.ok(rows().find(r => r.key === 'climbing')!.done);
  for (const b of s.state.buildings.filter(q => POSTS[q.def])) ok(s, { type: 'removeBuilding', id: b.id }); const todo = rows().find(r => r.key === 'climbing')!; assert.ok(!todo.done && /climbing poles/.test(todo.text + todo.tip?.text), 'the list says what is missing');
});

test('the planner always builds a home with a route in it', () => {
  for (const id of TREETOP_IDS) for (const style of ['box', 'natural', 'reserve'] as const) for (const variation of [0, 1, 4, 9]) {
    const s = flat(), o = s.apply({ type: 'habitat', species: id, x: 20, y: 20, variation, style }); assert.ok(o.ok, o.reason);
    const ex = s.state.exhibits[0].id, g = groves(s, ex); assert.equal(g.length, 1, `${id} ${style} ${variation}: loose pieces`); assert.ok(g[0].length >= 2); assert.ok(forecast(s, ex, id, SPECIES[id].groupMin).score >= 90, `${id} ${style} ${variation}`);
  }
});

const live = (s: Sim, ticks: number, each: (a: Animal) => void) => { for (let i = 0; i < ticks; i++) { s.step(); for (const e of s.state.exhibits) { e.food = Math.max(e.food, 40); e.dirt = 0; } for (const a of s.state.animals) each(a); } };
test('a life up there: most of the day aloft, fed, safe at home, and never a jump', { timeout: 120000 }, () => {
  for (const id of TREETOP_IDS) {
    const s = home(id); ok(s, { type: 'buyAnimal', species: id, x: 20.5, y: 20.5, sex: 'f', group: true }); const ex = s.state.animals[0].exhibit, acts = new Set<string>(); let up = 0, all = 0;
    live(s, 4500, a => { all++; if (a.aloft) { up++; acts.add(a.aloft.way + ':' + a.act); const net = treetops(s); assert.ok(a.aloft.way === 'ride' || net.stops.has(a.aloft.at)); } assert.ok([a.x, a.y, a.z, a.heading].every(Number.isFinite)); assert.ok(Math.hypot(a.x - a.px, a.y - a.py) < 0.4, `${id} jumps while it ${a.act}s`); assert.equal(a.exhibit, ex); assert.ok(a.z >= 0 && a.z < 3 && a.hunger > 5, `${id} ${a.hunger}`); });
    assert.ok(up / all > 0.45, `${id} is up there ${(up / all * 100).toFixed()}% of the time`); assert.ok(acts.has('rope:swing') && acts.has('up:climb') && [...acts].some(a => a.startsWith('deck:')), [...acts].join());
  }
});

test('a save made in mid-swing carries on exactly, and a bad place on the ropes is forgotten', { timeout: 60000 }, () => {
  const s = home('siamang'); ok(s, { type: 'buyAnimal', species: 'siamang', x: 20.5, y: 20.5, sex: 'f', group: true });
  for (let i = 0; i < 4000 && !s.state.animals.some(a => a.aloft?.way === 'rope' && a.act === 'swing'); i++) s.step();
  assert.ok(s.state.animals.some(a => a.aloft?.way === 'rope')); const t = loadSim(saveSim(s)); for (let i = 0; i < 300; i++) { s.step(); t.step(); } assert.equal(hash(t), hash(s));
  const plain = home('zebra'); ok(plain, { type: 'buyAnimal', species: 'zebra', x: 20.5, y: 20.5, sex: 'f' }); assert.ok(!saveSim(plain).includes('aloft'), 'nothing new in a zoo without them');
  const bad = saveSim(s).replace(/\{"way":[^}]*\}/g, '{"way":"sideways","at":-4,"d":"x"}'), u: Sim = loadSim(bad); assert.ok(bad.includes('sideways')); assert.ok(u.state.animals.every(a => !a.aloft)); for (let i = 0; i < 40; i++) u.step(); assert.ok(u.state.animals.every(a => a.aloft || a.z === 0), 'and everybody is on the ground');
  for (const v of [null, 3, {}, { way: 'rope', at: 1.5, to: 0, d: 0, turn: 0, goal: 0, halt: 0 }, { way: 'deck', at: 1, to: 0, d: NaN, turn: 0, goal: 0, halt: 0 }]) assert.equal(mendAloft(v), false); assert.ok(mendAloft({ way: 'deck', at: 1, to: 0, d: 0, turn: 0, goal: 0, halt: 0 }));
});

test('take the poles away and everybody comes down softly, inside the exhibit', { timeout: 60000 }, () => {
  for (const id of TREETOP_IDS) {
    const s = home(id); ok(s, { type: 'buyAnimal', species: id, x: 20.5, y: 20.5, sex: 'f', group: true }); for (let i = 0; i < 6000 && s.state.animals.filter(a => a.aloft && a.z > 0.8).length < 2; i++) s.step();
    assert.ok(s.state.animals.some(a => a.z > 0.8), id); const ex = s.state.animals[0].exhibit; for (const b of s.state.buildings.filter(q => POSTS[q.def])) ok(s, { type: 'removeBuilding', id: b.id });
    let drop = 0; for (let i = 0; i < 60; i++) { s.step(); for (const a of s.state.animals) drop = Math.max(drop, a.pz - a.z); } assert.ok(drop < 0.2, `${id} falls ${drop}`); for (const a of s.state.animals) { assert.ok(!a.aloft && a.z === 0, id); assert.equal(a.exhibit, ex); assert.equal(s.d.exhibitAt[Math.floor(a.y) * s.state.world.w + Math.floor(a.x)], ex); }
  }
});

test('a baby rides on its parent, on the ropes too, and gets off when it has grown', { timeout: 60000 }, () => {
  for (const id of TREETOP_IDS) {
    const s = home(id), ma = spawnAnimal(s, id, 'f', 20.5, 20.5), pa = spawnAnimal(s, id, 'm', 20.7, 20.5), kid = spawnAnimal(s, id, 'f', 20.5, 20.6); for (const a of [ma, pa]) a.born = -SPECIES[id].maturity * 1.5 * 12 * 720; kid.dam = ma.id; kid.sire = pa.id; kid.born = s.state.tick;
    const kin = id === 'golden_lion_tamarin' ? [pa, ma] : [ma]; let rode = 0, high = 0, late = 0; live(s, 1500, a => { if (a === kid && a.aloft?.way === 'ride') { rode++; const at = a.aloft.at, who = kin.find(q => q.id === at)!; assert.ok(who, `${id} on somebody else`); if (a.z > 0.6) high++; const off = Math.hypot(a.x - who.x, a.y - who.y); assert.ok(off < 1); if (off > 0.2) late++; } }); assert.ok(rode > 1000, `${id} ${rode}`); assert.ok(late < 30, `${id} was ${late} ticks behind its parent`); assert.ok(high > 200, `${id} never left the ground`);
    assert.match(doing(kid), /parent|mother|father/); kid.born = ma.born; live(s, 400, () => {}); assert.notEqual(kid.aloft?.way, 'ride', id);
  }
});

test('getting off its parent, a baby stays where it is and shuffles aside', () => {
  const s = pen(), id = 'golden_lion_tamarin'; ok(s, { type: 'building', def: 'treetop_tower', x: 14, y: 13, rot: 0 }); const stop = [...treetops(s).stops.values()][0];
  const pa = spawnAnimal(s, id, 'm', stop.x, stop.y), kid = spawnAnimal(s, id, 'f', stop.x, stop.y, { ageYears: 0, sire: pa.id, dam: 0 }); pa.born = -1e5;
  pa.aloft = { way: 'deck', at: stop.id, to: 0, d: 0, turn: 1, goal: 0, halt: 0 }; pa.act = 'sleep'; pa.actUntil = 9999; kid.aloft = { ...pa.aloft, way: 'ride', at: pa.id }; const way = () => kid.aloft?.way; for (let i = 0; i < 40; i++) s.step(); assert.equal(way(), 'ride');
  kid.born = -1e5; let most = 0; for (let i = 0; i < 60; i++) { s.step(); if (way() === 'deck' && !kid.aloft!.to) most = Math.max(most, Math.hypot(kid.x - kid.px, kid.y - kid.py)); } assert.equal(way(), 'deck'); assert.ok(most < 0.15, `it jumps ${most.toFixed(2)} tiles`); assert.ok(Math.hypot(kid.x - pa.x, kid.y - pa.y) > 0.15, 'and makes room');
});

test('with water all round every pole nobody starves up there, and the player hears what is wrong', { timeout: 60000 }, () => {
  const s = pen(), at = [[13, 13], [17, 13], [15, 16]]; for (const [x, y] of at) pole(s, x, y); const ex = s.d.exhibitAt[14 * s.state.world.w + 11], ropes = () => forecast(s, ex, 'siamang', 3).parts.find(p => p.label === 'Ropes')!; const was = ropes().score;
  for (let i = 0; i < 3; i++) spawnAnimal(s, 'siamang', i ? 'f' : 'm', 14.5, 14.5 + i * 0.3, { ageYears: 6 }); live(s, 1200, () => {}); for (let i = 0; i < 3000 && !s.state.animals.every(a => a.aloft); i++) live(s, 1, () => {}); assert.ok(s.state.animals.every(a => a.aloft));
  ok(s, { type: 'terrain', tiles: at.flatMap(([x, y]) => [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]].map(([i, j]) => j * s.state.world.w + i)), terrain: 'fresh' });
  let low = 100; live(s, 2400, a => { low = Math.min(low, a.hunger); }); assert.ok(low > 15, `hungriest ${low.toFixed(0)}`);
  assert.ok(ropes().score < was / 2); assert.match(ropes().advice, /no way up to the ropes/); assert.ok(!readiness(s, ex)!.rows.find(r => r.key === 'climbing')!.done);
});

test('in a large exhibit nobody swings past its dinner until it starves', { timeout: 60000 }, () => {
  const s = flat(); fence(s, 6, 10, 24, 12, 'glass_wall'); for (let i = 0; i < 24; i += 4) for (const j of [2, 6, 10]) pole(s, 6 + i, 10 + j); for (let i = 0; i < 6; i++) spawnAnimal(s, 'siamang', i % 2 ? 'f' : 'm', 26.5, 14.5 + i * 0.4, { ageYears: 6 });
  let low = 100, thin = 0, all = 0; live(s, 6000, a => { all++; low = Math.min(low, a.hunger); if (a.hunger < 30) thin++; }); assert.ok(low > 12 && thin < all * 0.04, `hungriest ${low.toFixed(0)}, below 30 for ${(100 * thin / all).toFixed(1)}% of the time`);
});

test('in the picture a hand, a foot or the tail always has hold of the rope', () => {
  const s = flat(); pole(s, 10, 10); pole(s, 14, 10); const [A, B] = [...treetops(s).stops.values()], v = new THREE.Vector3();
  for (const id of TREETOP_IDS) for (const act of ['swing', 'idle'] as const) {
    const k = KNACKS[id], a = spawnAnimal(s, id, 'm', 12.5, 10.5); a.born = -1e7; a.aloft = { way: 'rope', at: A.id, to: B.id, d: 1.2, turn: 0, goal: 0, halt: 0 }; a.act = act; a.actUntil = 9e9; a.heading = 0; const R = new AnimalRenderer(new THREE.Scene()); R.net = treetops(s); R.age = () => 99; const rope = R.net.ropes[0]; let worst = 0;
    for (let i = 0; i < 90; i++) {
      if (act === 'swing') a.aloft.d = 1.2 + 1.4 * i / 90; const x = A.x + a.aloft.d, line = ropeAt(rope, a.aloft.d / rope.len); a.x = a.px = x; a.y = a.py = 10.5; a.z = a.pz = line - k.hang - groundY(s.state.world, x, 10.5); s.state.tick++; R.sync(s, 1, i * 0.05, 0.05, 200); if (i < 30) continue;
      const actor = (R as unknown as { actors: Map<number, { rig: ReturnType<typeof rigOf>; x: number; floor: number; z: number; heading: number; scale: number }> }).actors.get(a.id)!, m = actor.rig.joints.m; let near = Infinity;
      actor.rig.geo.forEach((g, p) => { if (!/lower|shin|fore|arm|leg|tail|front|hind/i.test(actor.rig.parts[p].name)) return; const q = g.attributes.position, o = p * 12; for (let n = 0; n < q.count; n += 2) { v.fromBufferAttribute(q as THREE.BufferAttribute, n); const X = m[o] * v.x + m[o + 1] * v.y + m[o + 2] * v.z + m[o + 3], Y = m[o + 4] * v.x + m[o + 5] * v.y + m[o + 6] * v.z + m[o + 7], Z = m[o + 8] * v.x + m[o + 9] * v.y + m[o + 10] * v.z + m[o + 11], u = (actor.x + X * actor.scale - A.x) / rope.len; near = Math.min(near, Math.hypot(actor.floor + Y * actor.scale - ropeAt(rope, Math.min(1, Math.max(0, u))), actor.z + Z * actor.scale - 10.5)); } });
      worst = Math.max(worst, near);
    }
    assert.ok(worst < 0.06, `${id} ${act}: ${worst.toFixed(3)} from the rope`); s.state.animals.length = 0;
  }
  assert.ok(ropeShape(treetops(s).ropes, false).attributes.position.count < ropeShape(treetops(s).ropes, true).attributes.position.count / 2, 'a plain rope for far away');
});

test('nobody at rest on a deck sits with a rope in its face', () => {
  const s = pen(); for (const [x, y] of [[12, 13], [16, 13], [14, 17]]) pole(s, x, y); const net = treetops(s), at = [...net.stops.values()][0]; assert.equal(at.to.length, 2);
  const a = spawnAnimal(s, 'siamang', 'm', at.x, at.y); a.born = -1e7; a.hunger = 100; a.energy = 100; a.aloft = { way: 'deck', at: at.id, to: 0, d: 0, turn: Math.atan2(at.to[0].y - at.y, at.to[0].x - at.x), goal: 0, halt: 0 }; a.act = 'sit'; a.actUntil = s.state.tick + 60;
  for (let i = 0; i < 40; i++) s.step(); assert.equal(a.aloft?.way, 'deck'); for (const q of at.to) assert.ok(Math.abs(angDiff(Math.atan2(q.y - at.y, q.x - at.x), a.aloft!.turn)) > 0.6);
});

test('an animal indoors is still drawn small enough for the room', () => {
  const s = pen(), scale = (x: number, y: number) => { s.state.animals.length = 0; const a = spawnAnimal(s, 'diplodocus', 'm', x, y); a.born = -1e7; a.id = 7; Object.assign(a, { x, y, px: x, py: y }); const R = new AnimalRenderer(new THREE.Scene()); R.age = () => 99; for (let i = 0; i < 5; i++) { s.state.tick++; R.sync(s, 1, i / 10, 0.1, 200); } return (R as unknown as { actors: Map<number, { scale: number }> }).actors.get(a.id)!.scale; };
  ok(s, { type: 'building', def: 'heated_house', x: 12, y: 13, rot: 0 }); const d = BUILDINGS.heated_house; const inside = scale(12 + d.w / 2, 13 + d.d / 2), out = scale(20.5, 17.5); assert.ok(inside < out * 0.7, `${inside} and ${out}`);
});

test('the fence goes while they are up there: down they come softly, and off they walk, also from the middle of a climb', { timeout: 60000 }, () => {
  for (const id of TREETOP_IDS) for (const way of ['up', 'down', 'deck', 'rope'] as const) {
    const s = pen(); pole(s, 12, 14); pole(s, 16, 14); const [A, B] = [...treetops(s).stops.values()], a = spawnAnimal(s, id, 'm', 14.5, 17.5); a.born = -1e7; a.hunger = a.energy = 100;
    a.aloft = { way, at: A.id, to: way === 'rope' ? B.id : 0, d: way === 'rope' ? 1.5 : 0.7, turn: 0, goal: 0, halt: 0 }; a.act = way === 'rope' ? 'swing' : way === 'deck' ? 'sit' : 'climb'; a.actUntil = s.state.tick + 9999; a.tx = A.x; a.ty = A.y + 0.72; for (let i = 0; i < 3; i++) s.step(); assert.ok(a.aloft && a.z > 0.3, `${id} ${way} ${a.z}`);
    const w = s.state.world; ok(s, { type: 'barrier', edges: [...w.barrier.keys()].filter(e => w.barrier[e]), barrier: null }); assert.ok(a.escaped); const from = { x: a.x, y: a.y }; let fall = 0, went = 0;
    for (let i = 0; i < 700; i++) { s.step(); fall = Math.max(fall, a.pz - a.z); went = Math.max(went, Math.hypot(a.x - from.x, a.y - from.y)); } assert.ok(fall < 0.1, `${id} ${way} drops ${fall}`); assert.ok(went > 1, `${id} ${way} stands there as if nailed down`);
  }
});

test('a fence built between a pole and the spot below it: nobody climbs down on the wrong side', () => {
  for (const way of ['up', 'down'] as const) for (const d of [0.9, 0.5, 0.05]) {
    const s = pen(); pole(s, 16, 14); const A = [...treetops(s).stops.values()][0], a = spawnAnimal(s, 'siamang', 'm', 16.5, 16.5), at = () => s.d.exhibitAt[Math.floor(a.y) * s.state.world.w + Math.floor(a.x)]; a.born = -1e7; a.hunger = a.energy = 100;
    Object.assign(a, { aloft: { way, at: A.id, to: 0, d, turn: Math.PI / 2, goal: 0, halt: 0 }, act: 'climb', actUntil: 1e9, tx: A.x, ty: A.y + 0.72 }); s.step(); const w = s.state.world; ok(s, { type: 'barrier', edges: Array.from({ length: 14 }, (_, i) => 15 * w.w + 10 + i), barrier: 'glass_wall' }); assert.equal(s.state.exhibits.length, 2);
    for (let i = 0; i < 200; i++) { s.step(); assert.equal(at(), a.exhibit, `${way} ${d}, tick ${i}`); assert.ok(Math.hypot(a.x - a.px, a.y - a.py) < 0.4); }
  }
});

test('a baby that is off sick, or has grown, sits down beside its parent without a jump', () => {
  const s = pen(); ok(s, { type: 'building', def: 'treetop_tower', x: 14, y: 13, rot: 0 }); const A = [...treetops(s).stops.values()][0], ma = spawnAnimal(s, 'spider_monkey', 'f', 13.5, 17.5), kid = spawnAnimal(s, 'spider_monkey', 'f', 13.5, 17.5); ma.born = -SPECIES.spider_monkey.maturity * 1.5 * 12 * 720; ma.hunger = ma.energy = 100;
  Object.assign(kid, { dam: ma.id, born: s.state.tick, aloft: { way: 'ride', at: ma.id, to: 0, d: 0, turn: 0, goal: 0, halt: 0 } }); Object.assign(ma, { aloft: { way: 'deck', at: A.id, to: 0, d: 0, turn: 0.4, goal: 0, halt: 0 }, act: 'sit', actUntil: 1e9 });
  for (let i = 0; i < 30; i++) s.step(); assert.equal(kid.aloft?.way, 'ride'); kid.sick = 'a cold'; let far = 0; for (let i = 0; i < 6; i++) { s.step(); far = Math.max(far, Math.hypot(kid.x - kid.px, kid.y - kid.py)); } assert.notEqual(kid.aloft?.way, 'ride'); assert.ok(far < 0.25, `${far}`);
});

test('an edit somewhere else leaves the drawn ropes alone, and one that moves a rope makes that exhibit new ones', () => {
  const s = pen(), scene = new THREE.Scene(), r = new Ropes(scene, new Stuff(new Shade())), meshes = () => scene.children.slice(); fence(s, 26, 10, 10, 10, 'glass_wall');
  for (const x of [12, 16, 28, 32]) pole(s, x, 14); r.sync(s); const first = meshes(); assert.equal(first.length, 2);
  ok(s, { type: 'prop', items: [{ def: 'flower_bed', x: 3.5, y: 3.5 }] }); r.sync(s); assert.deepEqual(meshes().map(m => m.id), first.map(m => m.id));
  let gone = 0; for (const m of first) (m as THREE.Mesh).geometry.addEventListener('dispose', () => gone++);
  pole(s, 30, 17); r.sync(s); const next = meshes(); assert.equal(next.length, 2); assert.equal(next.filter(m => first.includes(m)).length, 1); assert.equal(gone, 1);
  s.undo(); r.sync(s); assert.equal(meshes().length, 2); r.dispose(); assert.equal(scene.children.length, 0);
});

test('the wildlife camera sees a crossing from the side without a second rope at eye level',()=>{
  const s=pen();
  pole(s,12,13);pole(s,16,13);pole(s,12,14);pole(s,16,14);
  const net=treetops(s);
  const main=net.ropes.find(r=>r.y0===13.5&&r.y1===13.5)!;
  assert.ok(main&&net.ropes.some(r=>r.y0===14.5&&r.y1===14.5));
  for(const a of [main.a,main.b]){
    const b=a===main.a?main.b:main.a;
    const yaw=swingView(net,a.id,b.id,Math.PI/2,.36,1.08);
    assert.ok(Math.sin(yaw)<-.75,'look from the clear side');
    assert.equal(swingView(net,a.id,-1,yaw,.36,1.08),yaw,'a removed anchor does not turn the view');
  }
});

test('a landing does not leave the wildlife camera on the far side of the platform pole',()=>{
  const s=pen();
  pole(s,12,13);
  const net=treetops(s),front={x:12.32,y:13.5};
  assert.equal(perchView(net,front,Math.PI,Math.PI),Math.PI,'keep a clear line of sight');
  const moved=perchView(net,front,0,Math.PI);
  assert.ok(Math.cos(moved)<0,'see the near side of the mast');
  assert.equal(perchView(net,front,moved,Math.PI),moved,'the new position is stable');
});

test('a close swing cuts only empty foreground spans and restores the whole mesh on return',()=>{
  const s=pen(), scene=new THREE.Scene(), ropes=new Ropes(scene,new Stuff(new Shade()));
  for(const x of [12,16])for(const y of [13,14])pole(s,x,y);
  ropes.sync(s);
  const net=treetops(s),r=net.ropes.find(q=>q.y0===13.5&&q.y1===13.5)!;
  const front=net.ropes.find(q=>q.y0===14.5&&q.y1===14.5)!;
  const mesh=scene.children[0] as THREE.Mesh, c=new Culler();
  const a=spawnAnimal(s,'siamang','m',13,14);
  const eye=new THREE.Vector3(0,.4,1).normalize();
  const watch={from:r.b.id,to:r.a.id,eye,height:1.09,herd:[a]};
  for (const dots of [180,80]){
    ropes.commit(c,dots);
    const g=mesh.geometry,base=mesh.material;
    const shown=(line:typeof r)=>{
      if(!Array.isArray(mesh.material))return true;
      const before=ropeShape(net.ropes.slice(0,net.ropes.indexOf(line)),dots>95);
      const offset=before.attributes.position.count;
      before.dispose();
      return g.groups.some(({start,count})=>start<=offset&&offset<start+count);
    };
    delete a.aloft;
    ropes.commit(c,dots,watch);
    assert.ok(shown(r));
    assert.ok(!shown(front));
    a.aloft={way:'rope',at:front.a.id,to:front.b.id,d:1.12,turn:0,goal:0,halt:0};
    ropes.commit(c,dots,watch);
    assert.ok(shown(r)&&shown(front),'both animals must keep their handholds');
    delete a.aloft;
    ropes.commit(c,dots,watch);
    assert.ok(!shown(front));
    ropes.commit(c,dots);
    assert.equal(mesh.geometry,g);
    assert.equal(mesh.material,base);
    assert.equal(g.groups.length,0);
  }
  ropes.dispose();
});
