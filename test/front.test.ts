// The first impression: names, pictures for everything that can be chosen, tunes that add up, and a call for every animal.
import test from 'node:test'; import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { NAME, TAGLINE, FILE } from '../src/core/brand.ts';
import { FREE_MAPS, SANDBOX, SCENARIOS, SPECIES_IDS, freeMap } from '../src/content/index.ts';
import { FRONT_STILLS, PICTURES } from '../src/ui/pictures/index.ts';
import { logo } from '../src/ui/logo.ts';
import { PURSES, defaultName } from '../src/ui/title.ts';
import { money } from '../src/ui/text.ts';
import { chords, melody, PLAYLIST, TUNES } from '../src/audio/tunes.ts';
import { moodOf } from '../src/audio/audio.ts';
import { VOICE, voiceOf } from '../src/audio/voices.ts';
import { drum, note, type Drum, type Tone } from '../src/audio/dsp.ts';
import { createSim } from '../src/sim/sim.ts';
import * as THREE from 'three';
import { AnimalRenderer } from '../src/render/animals.ts';
import { stageZoo } from '../src/render/front.ts';
import type { Animal } from '../src/core/types.ts';

const rms = (d: Float32Array) => { let top = 0, s = 0, n = 0; for (const v of d) top = Math.max(top, Math.abs(v)); for (const v of d) if (Math.abs(v) > top * 0.06) { s += v * v; n++; } return { top, loud: Math.sqrt(s / Math.max(1, n)) }; };

test('front 1: the sign and the page carry the name and claim nobody else\'s', () => {
  const sign = logo(NAME, TAGLINE); for (const w of NAME.split(' ')) assert.ok(sign.includes(`>${w}<`), w); assert.ok(sign.includes(TAGLINE)); assert.match(FILE, /^[a-z0-9-]+$/);
  const files = ['tools/build.mjs', 'package.json', 'src/ui/title.ts', 'src/ui/logo.ts', 'src/ui/shots.ts', 'src/ui/dialogs.ts', 'src/main.ts', ...readdirSync('src/audio').map(f => 'src/audio/' + f)]; for (const f of files) assert.doesNotMatch(readFileSync(f, 'utf8'), /Zoo Tycoon|Microsoft|Blue Fang|1962/i, f);
});
test('front 2: every scenario and every map has a picture, and no picture is left over', () => {
  const want = [...SCENARIOS.map(s => s.id), ...FREE_MAPS.map(m => 'map-' + m.id)];
  assert.deepEqual(Object.keys(PICTURES).sort(), want.sort());
  for (const id of want) assert.ok(PICTURES[id]?.startsWith('data:image/webp'), `node tools/pictures.mjs ${id.startsWith('map-') ? 'map:' + id.slice(4) : 'scenario:' + id}`);
  assert.deepEqual(Object.keys(FRONT_STILLS).sort(), ['front-tall', 'front-wide']);
  for (const image of Object.values(FRONT_STILLS)) assert.ok(image.startsWith('data:image/webp'));
  const bytes = (set: Record<string, string>) => Object.values(set).reduce((n, u) => n + u.length, 0);
  assert.ok(bytes(PICTURES) + bytes(FRONT_STILLS) < 1.6e6, 'menu pictures and stage references');
});
test('front 3: freeform offers the purses it should, and every map starts with each of them', () => {
  assert.deepEqual(PURSES.map(p => (p ? money(p) : 'Unlimited')), ['$50,000', '$100,000', '$250,000', '$500,000', 'Unlimited']); assert.equal(defaultName('City Zoo'), 'City Zoo'); assert.equal(defaultName('Savanna'), 'Savanna Zoo');
  for (const m of FREE_MAPS) { const s = createSim({ scenario: freeMap(m, true), zooName: 'T', size: m.size, climate: m.climate, money: 5000, seed: m.seed }); assert.equal(s.state.scenario, SANDBOX.id, m.id); assert.equal(s.state.money, 5000, m.id); assert.ok(s.state.animals.length >= 2, m.id); }
});
test('front 4: tunes are whole: eight bars a part, a chord for each, and the first beat of nearly every bar sits in its chord', () => {
  for (const [id, t] of Object.entries(TUNES)) for (const [text, under] of [[t.a, t.ac], [t.b, t.bc]]) {
    const m = melody(text, t.beat), c = chords(under); assert.equal(text.split('|').length, 8, id); assert.equal(c.length, 8, id); let off = 0; for (const n of m) { if (n.at % t.beat) continue; const k = c[Math.floor(n.at / t.beat)][0]; if (!k.tones.includes((((n.pitch - k.root) % 12) + 12) % 12)) off++; } assert.ok(off <= 1, `${id}: ${off} bars start outside their chord`);
    for (const n of m) assert.ok(t.key + n.pitch >= 45 && t.key + n.pitch <= 86, `${id} ${n.pitch}`);
  }
  for (const l of Object.values(PLAYLIST)) for (const id of l) assert.ok(TUNES[id], id);
});
test('front 5: ocean, snow and dinosaur scenarios sound different from the rest', () => {
  const m = Object.fromEntries(SCENARIOS.map(s => [s.id, moodOf({ scenario: s.id, climate: s.climate })])); assert.equal(m.first_yard, 'zoo'); assert.equal(m.low_tide, 'ocean'); assert.equal(m.shark_cove, 'ocean'); assert.equal(m.long_winter, 'snow'); assert.equal(m.deep_time, 'dino'); assert.equal(m.tar_and_ice, 'dino');
  assert.equal(moodOf({ scenario: 'sandbox', climate: 'coastal' }), 'ocean'); assert.ok(new Set(Object.values(m)).size >= 5);
});
test('front 6: every animal has a call, short, soft and not clipped', () => {
  for (const id of SPECIES_IDS) { assert.ok(VOICE[id], id); const d = voiceOf(id, 16000), { top, loud } = rms(d); assert.ok(d.length > 16000 * 0.2 && d.length < 16000 * 2.6, `${id} lasts ${(d.length / 16000).toFixed(2)} s`); assert.ok(top <= 0.81 && top > 0.02, `${id} peaks at ${top.toFixed(2)}`); assert.ok(loud > 0.02 && loud < 0.26, `${id} is ${loud.toFixed(3)} loud`); assert.ok(d.every(Number.isFinite), id); }
});
test('front 7: instruments are in tune and end in silence', () => {
  const sr = 22050; for (const t of ['marimba', 'kalimba', 'guitar', 'bass', 'pan', 'bell', 'flute', 'pizz', 'wash'] as Tone[]) {
    const f = t === 'bass' ? 98 : 440, d = note(t, sr, f, 0.8), at = Math.floor(sr * 0.06), n = Math.min(4096, d.length - at), power = (q: number) => { let a = 0, b = 0; for (let i = 0; i < n; i++) { const w = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / n), p = (2 * Math.PI * q * i) / sr; a += d[at + i] * w * Math.cos(p); b += d[at + i] * w * Math.sin(p); } return a * a + b * b; };
    let best = 0, top = 0; for (let c = -60; c <= 60; c += 4) { const p = power(f * 2 ** (c / 1200)); if (p > top) { top = p; best = c; } } assert.ok(Math.abs(best) <= 16, `${t} is ${best} cents out`); assert.ok(Math.abs(d[d.length - 1]) < 0.002, t);
  }
  for (const k of ['shaker', 'conga', 'tumba', 'slap', 'block', 'log', 'logLow', 'tom', 'tomLow', 'sleigh', 'thump', 'click'] as Drum[]) { const { top } = rms(drum(k, sr)); assert.ok(top > 0.05 && top <= 0.96, `${k} ${top}`); }
});
test('front 8: the animals on the title stage can be drawn in every pose they strike there', () => {
  const n = 64 * 64, world = { w: 64, h: 64, heights: new Uint8Array(65 * 65), terrain: new Uint8Array(n), path: new Uint8Array(n), barrier: new Uint8Array(1), barrierCond: new Uint8Array(1), litter: new Uint8Array(n), owned: new Uint8Array(n) };
  const zoo = stageZoo(world, []), pen = new AnimalRenderer(new THREE.Scene());
  for (const [i, [species, act]] of ([['dolphin', 'show'], ['elephant', 'roar'], ['penguin', 'idle'], ['tyrannosaurus', 'roar']] as const).entries()) zoo.state.animals.push({ id: i + 1, species, name: '', sex: 'm', born: 0, x: 30 + i, y: 40, z: 1, px: 30 + i, py: 40, pz: 1, heading: 0, act, actUntil: 9, exhibit: 9, sick: null, sedated: 0, bold: 0.5 } as unknown as Animal);
  for (let i = 1; i < 20; i++) { zoo.state.tick = i; pen.sync(zoo, 1, i / 20, 0.05, 400, null); }
});
