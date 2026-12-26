import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { LANDSCAPE_ANIMALS, SCENARIOS, SPECIES, SPECIES_IDS } from '../src/content/index.ts';
import type { AnimalAct, SpeciesId } from '../src/core/types.ts';
import { rigOf } from '../src/render/animals.ts';
import { animate, newPose, settle, type Cue, type Rig } from '../src/render/animals-motion.ts';
import { pelt } from '../src/render/animals-pelt.ts';
import { Shape } from '../src/render/animals-rig.ts';
import { MUTE, verse, VOICE } from '../src/audio/voices.ts';
import { createSim } from '../src/sim/sim.ts';

const TWELVE: SpeciesId[] = ['siamang', 'spider_monkey', 'golden_lion_tamarin', 'two_toed_sloth', 'gerenuk', 'pallas_cat', 'crested_porcupine', 'japanese_macaque', 'platypus', 'river_otter', 'pelican', 'leafy_seadragon'];
const count = (g: THREE.BufferGeometry) => (g.attributes.position?.count ?? 0) / 3;
const cue = (act: AnimalAct, o: Partial<Cue> = {}): Cue => ({ act, t: 5, dt: 1e6, seed: 0.4, style: 0.2, phase: 0, speed: 0, mv: 0, run: 0, reach: 1, turn: 0, climb: 0, air: 0, dry: 0, over: 0, leaps: 0, spin: 0, look: 0, grown: 1, male: true, slope: 0, bank: 0, droop: 0, p: newPose(), ...o });
/** Where a joint of a posed animal is. */
const joint = (r: Rig, name: string, x = 0, y = 0, z = 0): THREE.Vector3 => { const m = r.joints.m, o = r.byName.get(name)! * 12; return new THREE.Vector3(m[o] * x + m[o + 1] * y + m[o + 2] * z + m[o + 3], m[o + 4] * x + m[o + 5] * y + m[o + 6] * z + m[o + 7], m[o + 8] * x + m[o + 9] * y + m[o + 10] * z + m[o + 11]); };

test('the treetop and landscape animals keep to the budget at every distance, males, females and young', () => {
  for (const id of [...TWELVE, ...LANDSCAPE_ANIMALS, 'moose'] as const) for (const [male, young] of [[true, false], [false, false], [true, true]] as const) {
    const r = rigOf(id, male, young), day = r.geo.reduce((n, g) => n + count(g), 0), far = r.geo.reduce((n, g) => n + count(g.userData.rough()), 0), near = r.geo.reduce((n, g) => n + count(g.userData.close(Infinity)), 0);
    assert.ok(r.parts.length <= 16 && day <= 6200 && far <= 2300 && near >= day && near < 19500, `${id}: ${r.parts.length} parts, ${far}, ${day} and ${near}`);
  }
});

test('hair grows the same way every time, evenly, alike on both sides, and does not make the body any wider', () => {
  const draw = (detail = 1) => { const s = new Shape(true, detail); s.hull([[-1, 0.4, -0.4, 0.1], [0, 0.6, -0.6, 0.5], [1, 0.4, -0.4, 0.1]], '#444444'); const bare = s.build().attributes.position.count; pelt(s, { n: 60, both: true, long: 0.4, wide: 0.1, lift: 0.5, flow: () => [-1, -0.5, 0] }); return { g: s.build(), bare }; };
  const { g, bare } = draw(), again = draw().g; assert.deepEqual(g.attributes.position.array, again.attributes.position.array);
  const p = g.attributes.position; assert.ok(count(g) > bare / 3 + 300, 'a coat of sixty locks'); let left = 0, right = 0, low = 9, high = -9;
  for (let i = bare; i < p.count; i++) { p.getZ(i) > 0 ? right += p.getZ(i) : left -= p.getZ(i); low = Math.min(low, p.getX(i)); high = Math.max(high, p.getX(i)); }
  assert.ok(Math.abs(left - right) < 0.05 * right, 'as much on the left as on the right'); assert.ok(low < -0.8 && high > 0.6, 'from end to end');
  const [bottom, top, half] = g.userData.girth as number[]; assert.ok(Math.abs(half - 0.5) < 0.02 && Math.abs(top - 0.6) < 0.02 && Math.abs(bottom + 0.6) < 0.02, 'the measures are those of the bare body');
  assert.ok(count(draw(1.7).g) > count(g) * 1.6, 'and thicker in front of the wildlife camera');
});

test('a monkey that sits down lays its hands on its knees, sleeps with its head bowed, and brings its hands to its mouth to eat', () => {
  for (const id of ['spider_monkey', 'golden_lion_tamarin', 'japanese_macaque'] as const) {
    const r = rigOf(id, true, false), len = r.spec.len, pose = (act: AnimalAct, o: Partial<Cue> = {}) => { const c = cue(act, o); settle(r, c); animate(r, c); };
    pose('sit'); for (const s of ['R', 'L']) { const hand = joint(r, 'frontFoot' + s), knee = joint(r, 'hindLower' + s); assert.ok(hand.distanceTo(knee) < 0.16 * len, `${id}: hand ${hand.distanceTo(knee) / len} from the knee`); }
    const face = () => { const at = r.parts[r.head].at; return joint(r, 'head', r.muzzle[0] - at[0], r.muzzle[1] - at[1]); }, up = face().y;
    pose('sleep', { style: 0.05 }); assert.ok(face().y < up - 0.05 * len, `${id} nods`);
    let near = 9; for (let t = 0; t < 9; t += 0.25) { pose('eat', { t }); near = Math.min(near, joint(r, 'frontFootR').distanceTo(face())); } assert.ok(near < 0.22 * len, `${id}: the hand stays ${near / len} from the mouth`);
  }
});

test('from further off a left leg points to the left', () => {
  // The few facets of the left side used to be borrowed from the right, and a lizard's or a sloth's leg went in through the body.
  for (const id of ['two_toed_sloth', 'crocodile', 'giant_tortoise', 'gila_monster'] as SpeciesId[]) {
    const r = rigOf(id, true, false), box = (name: string) => { const g = r.geo[r.byName.get(name)!].userData.rough() as THREE.BufferGeometry; g.computeBoundingBox(); return g.boundingBox!; };
    for (const part of ['frontUpper', 'hindUpper', 'frontLower', 'hindLower']) { const a = box(part + 'R'), b = box(part + 'L'); assert.ok(Math.abs(a.max.z + b.min.z) < 1e-6 && Math.abs(a.min.z + b.max.z) < 1e-6, `${id} ${part}`); }
  }
});

test('the throat of a siamang hangs small and slack, and fills until it is as large as its head', () => {
  const r = rigOf('siamang', true, false), i = r.byName.get('sac')!, box = r.geo[i].boundingBox!, size = new THREE.Vector3(), head = 0.2; box.getSize(size); const wide: number[] = [];
  const c = cue('idle'); settle(r, c); animate(r, c); const slack = r.joints.sz[i] * size.z; assert.ok(slack > 0.4 * head && slack < 0.75 * head, `${slack} wide at rest: seen, but no balloon`);
  for (let t = 0; t < 5; t += 0.1) { const s = cue('roar', { t }); settle(r, s); animate(r, s); wide.push(r.joints.sz[i] * size.z); }
  assert.ok(Math.max(...wide) > head * 1.05 && Math.min(...wide) < head * 0.95, `${Math.min(...wide)} to ${Math.max(...wide)}`);
});

test('every cat counts in Big Cat Country, and nothing but cats', () => {
  const cats = SPECIES_IDS.filter(id => SPECIES[id].cat), sc = SCENARIOS.find(s => s.id === 'big_cats')!; assert.ok(cats.length >= 15 && cats.includes('pallas_cat') && cats.includes('smilodon') && !cats.includes('hyena'));
  assert.deepEqual([...sc.only!].sort(), [...cats].sort()); assert.match(sc.goals[0].label, /7 kinds of cats/);
  const GENERA = /^(Panthera|Puma|Lynx|Felis|Acinonyx|Neofelis|Caracal|Leptailurus|Leopardus|Otocolobus|Smilodon) /; for (const id of SPECIES_IDS) assert.equal(GENERA.test(SPECIES[id].latin), !!SPECIES[id].cat, id);
  const s = createSim({ scenario: sc, zooName: 'T' }), at = (id: SpeciesId) => s.preview({ type: 'buyAnimal', species: id, sex: 'm', x: 1.5, y: 1.5 } as never).reason ?? ''; for (const id of ['pallas_cat','scottish_wildcat','sand_cat','canada_lynx'] as const) {
    assert.doesNotMatch(at(id), /in this scenario/);
  }
  assert.match(at('zebra'), /in this scenario/);
});

test('siamangs sing by turns for as long as they sing, everybody else calls once, and a seadragon not at all', () => {
  const a = { id: 1, species: 'siamang' as SpeciesId, actUntil: 900 }, b = { ...a, id: 2 }, parts = (x: typeof a) => Array.from({ length: 80 }, (_, i) => i * 0.1).filter((t, i, l) => i && verse(x, t) !== verse(x, l[i - 1]));
  assert.equal(parts(a).length, 3); const first = parts(a), second = parts(b); assert.ok(first.every(t => second.every(q => Math.abs(q - t) > 0.9)), 'one after the other'); assert.equal(parts({ ...a, species: 'gorilla' }).length, 0);
  assert.ok(MUTE.has('leafy_seadragon') && VOICE.leafy_seadragon[2]! < 0.4); assert.equal(VOICE.siamang[0], 'siamang'); assert.equal(VOICE.crested_porcupine[0], 'rattle');
});
