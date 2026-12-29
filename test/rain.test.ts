// Rain is a way of drawing the park. The ground gets wet, the crowd gets its ponchos out, and the sim never hears of either.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Stage } from '../src/render/view.ts';
import { DRY, SOAK } from '../src/render/view-weather.ts';
import { LOOKS } from '../src/render/view-mood.ts';
import { PeopleRenderer } from '../src/render/people.ts';
import { PART_IDS, type PartId } from '../src/render/people-parts.ts';
import { guestOutfit, hasPoncho, rainwear, type Outfit } from '../src/render/people-looks.ts';
import { tailor } from '../src/render/people-figure.ts';
import { SPELL, weather, type Weather } from '../src/sim/weather.ts';
import { SANDBOX } from '../src/content/index.ts';
import { createSim } from '../src/sim/sim.ts';
import type { BuildingId, GuestKind, Rot, Sim } from '../src/core/types.ts';

/* ------------------------------------------------------------------ the ground */
/** Any seed whose weather is like this today, so that the calendar can stand still. */
const seedFor = (st: Sim['state'], want: Weather) => { for (let seed = 1; ; seed++) if (weather({ ...st, seed }) === want) return seed; };
const park = (still = false, first: Weather = 'clear', month = 6) => {
  const sim = createSim({ scenario: { ...SANDBOX, size: [40, 40], setup: undefined }, zooName: 'Test' }), st = sim.state; st.startMonth = month; st.tick = SPELL; st.seed = seedFor(st, first);
  const s = new Stage(sim, still); s.rig.resize(1200, 800); s.rig.place(20, 20, 30);
  const sky = (want: Weather) => { st.seed = seedFor(st, want); };
  /** The game goes on for so many seconds, or stands still for them. */
  const go = (seconds: number, play = true) => { for (let i = 0; i < Math.round(seconds * 30); i++) { if (play) st.tick = SPELL + ((st.tick + 1) % SPELL); s.frame(1 / 30, 1, null, null); } };
  const dome = () => { let l!: THREE.HemisphereLight; s.scene.traverse(o => { if (o instanceof THREE.HemisphereLight) l = o; }); return l.intensity; };
  return { s, sky, go, dome, wet: () => s.shade.u.uWet.value };
};

test('a shower wets the park within a couple of seconds, and it dries when the rain is over', () => {
  const { s, sky, go, wet } = park(); go(0.2); assert.equal(wet(), 0); assert.equal(s.sky.damp, 0);
  sky('rain'); go(SOAK / 2); assert.ok(wet() > 0.4 && wet() < 0.6, `${wet()}`); go(SOAK); assert.equal(wet(), 1); assert.equal(s.sky.damp, 3);
  sky('clear'); go(1, false); const held = wet(); go(3, false); assert.equal(wet(), held, 'a paused park neither dries'); assert.ok(held > 0.85);
  go(DRY / 2); assert.ok(wet() > 0.3 && wet() < 0.6, `${wet()}`); go(DRY); assert.equal(wet(), 0); s.dispose();
});
test('the ground stays dry in snow, in a still picture and under an information layer', () => {
  const snow = park(false, 'snow', 0); snow.go(3); assert.equal(snow.wet(), 0); snow.s.dispose();
  const still = park(true, 'rain'); still.go(3); assert.equal(still.wet(), 0); still.s.dispose();
  const read = park(false, 'rain'); read.go(2); assert.equal(read.wet(), 1); read.s.marks.setOverlay('scenery'); read.go(3); assert.ok(read.wet() < 0.05, `${read.wet()}`); read.s.dispose();
});
test('heavy cloud moves light from the sun to the sky and never piles it up', () => {
  const { s, sky, go, dome } = park(), sun = s.sun.light; go(0.1); assert.equal(dome(), LOOKS.day.skyPower); assert.equal(sun.intensity, LOOKS.day.power);
  sky('rain'); go(6); const grey = dome(); assert.ok(Math.abs(sun.intensity / LOOKS.day.power - 0.55) < 0.01); assert.ok(grey > LOOKS.day.skyPower * 1.2);
  go(20); assert.ok(Math.abs(dome() - grey) < 1e-3);
  for (const id of ['evening', 'day'] as const) { s.mood.set(id); go(6); } assert.ok(Math.abs(dome() - grey) < 1e-3, 'nor over a change of light');
  sky('clear'); go(12); assert.ok(Math.abs(dome() - LOOKS.day.skyPower) < 1e-6); s.dispose();
});

/* ------------------------------------------------------------------ the crowd */
const N = 24;
function crowd(guests: Record<string, unknown>[], buildings: { id: number; def: BuildingId; x: number; y: number; rot: Rot }[] = []) {
  const state = { tick: SPELL, startMonth: 6, climate: 'temperate', seed: 1, guests, staff: [], buildings, world: { w: N, h: N, heights: new Uint8Array((N + 1) ** 2), path: new Uint8Array(N * N), terrain: new Uint8Array(N * N) } };
  const sim = { state, d: { buildingAt: new Int32Array(N * N), byId: { building: (id: number) => buildings.find(b => b.id === id) } } } as unknown as Sim, scene = new THREE.Scene(), r = new PeopleRenderer(scene);
  let time = 0; const sky = (want: Weather) => { state.seed = seedFor(sim.state, want); };
  /** `speed` ticks a tenth of a second. 0 is paused. */
  const go = (seconds: number, speed = 1) => { for (let i = 0; i < Math.round(seconds * 30); i++) { time += 1 / 30; if (speed && i % 3 === 0) state.tick = SPELL + ((state.tick + speed) % SPELL); r.sync(sim, 1, time); } };
  const inner = r as unknown as { crowd: { bins: { count: number }[] }; parties: Map<number, { bodies: { outfit: Outfit; cut: Float32Array }[] }> };
  return { r, sky, go, count: (n: PartId) => inner.crowd.bins[PART_IDS.indexOf(n)].count, bodies: (id: number) => inner.parties.get(id)!.bodies };
}
const party = (id: number, kinds: GuestKind[], o: Record<string, unknown> = {}) => ({ id, x: 2 + id % 20, y: 2 + Math.floor(id / 20), px: 2 + id % 20, py: 2 + Math.floor(id / 20), heading: 0, state: 'walk', goal: { type: 'none', id: 0, tile: -1 }, carry: 'none', thoughtTone: 0, arrived: 0, members: kinds.map((kind, i) => ({ kind, look: id * 1001 + i * 77 })), ...o });

test('ponchos go on through the crowd when it rains, and come off again afterward', () => {
  const c = crowd(Array.from({ length: 200 }, (_, i) => party(i + 1, ['adult', 'adult']))); c.go(1); assert.equal(c.count('poncho'), 0);
  c.sky('rain'); c.go(0.2); const few = c.count('poncho'); assert.ok(few > 0 && few < 80, `${few} at once`);
  c.go(2); const all = c.count('poncho'); assert.ok(all > 200 && all < 280, `${all} of 400`); assert.equal(c.count('hood'), all);
  const before = c.bodies(7).map(b => b.outfit);
  c.sky('clear'); c.go(2); assert.equal(c.count('poncho'), all, 'not for a break in the clouds'); c.go(6); assert.equal(c.count('poncho'), 0);
  c.sky('rain'); c.go(2); assert.deepEqual(c.bodies(7).map(b => b.outfit === before[c.bodies(7).indexOf(b)]), [true, true], 'the same clothes, not new ones'); c.r.dispose();
});
test('a park opened in the rain has everybody dressed for it, even while it is paused', () => {
  const c = crowd(Array.from({ length: 200 }, (_, i) => party(i + 1, ['adult', 'adult']))); c.sky('rain'); c.go(0.1, 0); const at = c.count('poncho'); assert.ok(at > 200 && at < 280, `${at} of 400`);
  c.go(3); assert.equal(c.count('poncho'), at); c.r.dispose();
});
test('nobody changes while paused, at top speed, or sitting down', () => {
  const c = crowd([...Array.from({ length: 40 }, (_, i) => party(i + 1, ['adult', 'adult'])), ...Array.from({ length: 40 }, (_, i) => party(i + 61, ['adult'], { state: 'rest' }))]);
  c.go(3, 8); c.sky('rain'); c.go(4, 8); assert.equal(c.count('poncho'), 0);
  c.go(1, 0); c.go(3); const all = c.count('poncho'); assert.ok(all > 30 && all <= 80);
  for (let id = 61; id <= 100; id++) assert.ok(c.bodies(id).every(b => !b.outfit.pieces.some(p => p.part === 'poncho'))); c.r.dispose();
});
test('whoever holds the umbrella needs no poncho, and only a party that bought one has any', () => {
  const four: GuestKind[] = ['adult', 'adult', 'adult', 'adult'], c = crowd(Array.from({ length: 60 }, (_, i) => party(i + 1, four, { visit: { umbrella: i < 40, sunhat: i < 20 } }))); c.go(0.2); assert.equal(c.count('brim') >= 20, true);
  c.sky('rain'); c.go(3); const up = c.count('umbrella'); assert.ok(up > 48 && up < 72, `${up} umbrellas for forty parties`);
  const held = Array.from({ length: 60 }, (_, i) => c.bodies(i + 1)).flat() as unknown as { outfit: Outfit; extra: { part: PartId }[] }[]; assert.ok(held.every(b => !(b.extra.some(e => e.part === 'umbrella') && b.outfit.pieces.some(p => p.part === 'poncho'))));
  c.sky('clear'); c.go(9); assert.equal(c.count('umbrella'), 0); assert.equal(c.count('poncho'), 0); assert.ok(c.count('brim') >= 20, 'and the sun hats are still there'); c.r.dispose();
});
test('a poncho covers hat and backpack, and shows its color from far off', () => {
  let worn = 0; const shades = new Set<number>();
  for (let look = 1; look < 300; look++) {
    worn += +hasPoncho(look); const dry = guestOutfit({ kind: look % 3 ? 'adult' : 'child', look }, look, 'mild'), wet = rainwear(dry, look), parts = wet.pieces.map(p => p.part);
    for (const p of ['cap', 'brim', 'beanie', 'backpack', 'ponytail'] as const) assert.ok(!parts.includes(p)); assert.ok(parts.includes('poncho') && parts.includes('hood') && wet.hatted && !dry.pieces.some(p => p.part === 'poncho'));
    const cut = tailor(wet); assert.equal(cut[0], cut[3], 'hood and cloth alike'); assert.equal(cut[4] % 2, 1, 'it hangs like a skirt'); shades.add(cut[0]);
  }
  assert.ok(worn > 150 && worn < 210, `${worn}`); assert.equal(shades.size, 4);
});
