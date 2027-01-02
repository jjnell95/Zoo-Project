// The light the zoo is shown in. It is a way of looking and nothing else: daylight is the picture it always was, and the sim never hears of it.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Stage } from '../src/render/view.ts';
import { KEY, fillLights, keyLight } from '../src/render/view-light.ts';
import { GLOW_TOP, LOOKS, TURN, between, type Look } from '../src/render/view-mood.ts';
import { SIGN, WINDOW, lampOf } from '../src/render/surface-tag.ts';
import { lightsOf, stamp, type Plot } from '../src/render/view-lamps.ts';
import { version } from '../src/render/view-lite.ts';
import { buildingShape } from '../src/render/view-objects.ts';
import { Shade } from '../src/render/view-shade.ts';
import { BUILDING_IDS } from '../src/content/ids.ts';
import { SANDBOX } from '../src/content/index.ts';
import { groundY } from '../src/core/grid.ts';
import { createSim, saveSim } from '../src/sim/sim.ts';
import type { App } from '../src/ui/app.ts';
import { loadPrefs, type Prefs } from '../src/ui/prefs.ts';
import { Daylight, LIGHTS, LIGHT_IDS, PASSING, SLOW_TURN, isLight, lightAt, turnLight, turnPassing } from '../src/ui/daylight.ts';

const zoo = () => createSim({ scenario: { ...SANDBOX, size: [40, 40], seed: 3, setup: z => { z.path(z.entrance.x, z.entrance.y, z.entrance.x, 8, 'brick', 1); z.fence(5, 10, 8, 7, 'chain_link'); z.terrain(6, 11, 3, 3, 'fresh'); z.fence(24, 10, 6, 5, 'tank_glass'); z.building('snack_kiosk', z.entrance.x + 1, 20, 1); z.building('lamp', z.entrance.x, 14, 0); z.scatter(6, 11, 5, 4, ['acacia'], 0.4); } }, zooName: 'Test', allResearch: true, freeBuild: true });
const staged = () => { const sim = zoo(), s = new Stage(sim, false); s.rig.resize(1200, 800); s.rig.place(20, 20, 30); const go = (dt = 1 / 30, n = 1) => { for (let i = 0; i < n; i++) s.frame(dt, 1, null, null); }; go(); return { sim, s, go }; };
const lights = (s: Stage) => { const l: string[] = []; s.scene.traverse(o => { if (o instanceof THREE.Light) l.push([o.type, o.intensity, ...o.color.toArray(), ...(o instanceof THREE.HemisphereLight ? o.groundColor.toArray() : []), ...(o.position.clone().normalize().toArray().map(v => v.toFixed(4)))].join(' ')); }); return l; };
/** What the map of lamp light holds at a place, 0..1. */
const lampAt = (s: Stage, x: number, z: number, channel: number) => { const u = s.shade.mood, t = u.uGlow.value as THREE.DataTexture, { width: w, height: h, data } = t.image as { width: number; height: number; data: Uint8Array }, a = u.uGlowAt.value, i = Math.min(w - 1, Math.floor((x * a.x + a.z) * w)), j = Math.min(h - 1, Math.floor((z * a.y + a.w) * h)); return data[(j * w + i) * 4 + channel] / 255; };

test('daylight is exactly the light the game always had, before any other and after it', () => {
  const { s, go } = staged(), before = lights(s), haze = s.shade.u.uHaze.value.toArray(), sky = (s.scene.background as THREE.Color).toArray();
  const plain = new THREE.Scene(), { sky: dome } = fillLights(plain), key = keyLight(plain, 16, 1); assert.deepEqual(LOOKS.day.key, key.color.toArray()); assert.equal(LOOKS.day.power, key.intensity); assert.deepEqual(LOOKS.day.sky, dome.color.toArray()); assert.deepEqual(LOOKS.day.soil, dome.groundColor.toArray());
  const quiet = () => { const u = s.shade.mood; assert.equal(u.uMood.value, 0); assert.equal(u.uAir.value.w, 0); assert.equal(u.uLamps.value, 0); assert.equal(u.uDew.value, 0); assert.equal(u.uSpotBy.value.w, 0); assert.deepEqual(u.uExtra.value.toArray(), [1, 1, 1]); };
  s.mood.plain(true); go(); assert.deepEqual(lights(s), before); s.mood.plain(false); go();
  quiet(); assert.deepEqual(sky, s.shade.field.toArray());
  for (const id of ['golden', 'evening', 'misty'] as const) {
    s.mood.set(id, true); go(); assert.notDeepEqual(lights(s), before, id); assert.equal(s.shade.mood.uMood.value, 1);
    s.mood.set('day', true); go(); assert.deepEqual(lights(s), before, id); assert.deepEqual(s.shade.u.uHaze.value.toArray(), haze); assert.deepEqual((s.scene.background as THREE.Color).toArray(), sky); quiet();
  }
  s.dispose();
});
test('a new shade, such as the one portraits are taken in, stands in daylight', () => {
  const u = new Shade().mood; assert.equal(u.uMood.value, 0); for (const v of [u.uAir, u.uSheen]) assert.equal(v.value.w, 0);
});
test('one light turns into another without a jump, and the sun never dips under the land', () => {
  for (const a of LIGHT_IDS) for (const b of LIGHT_IDS) {
    let was: Look = LOOKS[a]; assert.equal(between(LOOKS[a], LOOKS[b], 0), LOOKS[a]); assert.equal(between(LOOKS[a], LOOKS[b], 1), LOOKS[b]);
    for (let t = 0.02; t < 1; t += 0.02) { const l = between(LOOKS[a], LOOKS[b], t); assert.ok(l.dir[1] > 0.28, `${a} ${b} ${t}`); assert.ok(Math.abs(Math.hypot(...l.dir) - 1) < 1e-6); assert.ok(Math.hypot(...l.dir.map((v, i) => v - was.dir[i])) < 0.2, `${a} ${b} ${t}`); const ground = (q: Look) => q.power * q.dir[1]; assert.ok(Math.abs(ground(l) - ground(was)) < 0.08, `${a} ${b} ${t}`); assert.ok(ground(l) <= Math.max(ground(LOOKS[a]), ground(LOOKS[b])) + 1e-6, 'it never flashes on the way'); was = l; }
  }
  const { s, go } = staged(); s.mood.set('evening'); go(0.1); const first = s.mood.now.lamps; assert.ok(s.mood.turning && first > 0 && first < 0.1); go(0.1, Math.ceil(TURN / 0.1)); assert.ok(!s.mood.turning); assert.equal(s.mood.now, LOOKS.evening);
  // Changing one's mind half way starts from what is on the screen.
  s.mood.set('day'); go(0.1, 8); const half = s.mood.now.power; s.mood.set('golden'); go(1e-6); assert.ok(Math.abs(s.mood.now.power - half) < 1e-2); s.dispose();
});
test('the key light goes round with the mood, and its shadows with it', () => {
  const { s, go } = staged(), way = () => s.sun.light.position.clone().sub(s.sun.light.target.position).normalize(); assert.ok(way().distanceTo(KEY) < 1e-6);
  const drawn = s.sun.maps; s.mood.set('golden', true); go(); assert.ok(way().distanceTo(new THREE.Vector3(...LOOKS.golden.dir)) < 1e-6); assert.ok(s.sun.maps > drawn); assert.ok(way().y < KEY.y); s.dispose();
});
test('lamps, windows and tanks light the land round them, and only when it is wanted', () => {
  const { sim, s, go } = staged(), lamp = sim.state.buildings.find(b => b.def === 'lamp')!, tank = sim.state.exhibits.find(e => e.tank)!, i = tank.tiles[Math.floor(tank.tiles.length / 2)], w = sim.state.world;
  assert.equal((s.shade.mood.uGlow.value as THREE.DataTexture).image.width, 1);                // by day nobody has worked it out
  s.mood.set('evening', true); go();
  assert.ok(lampAt(s, lamp.x + 0.5, lamp.y + 0.5, 0) > 0.8); assert.ok(lampAt(s, 2.5, 30.5, 0) < 0.05); assert.ok(lampAt(s, i % w.w + 0.5, ((i / w.w) | 0) + 0.5, 1) > 0.6); assert.ok(lampAt(s, 7.5, 12.5, 2) > 0.5);
  assert.ok(Math.abs(lampAt(s, 15, 30, 3) * GLOW_TOP - groundY(w, 15, 30)) < 0.05);
  const halos = s.scene.getObjectByName('Lamp light') as THREE.Points; assert.ok(halos.visible && halos.geometry.attributes.position.count > 5);
  // A shop that shuts puts its lights out. Undo is exact, so they come back.
  const shop = sim.state.buildings.find(b => b.def === 'snack_kiosk')!, spot = () => Math.max(...[-0.3, 0.5, 1.3].flatMap(x => [-0.3, 0.5, 1.3].map(z => lampAt(s, shop.x + x, shop.y + z, 0)))), lit = spot(); assert.ok(lit > 0.5);
  assert.ok(sim.apply({ type: 'setOpen', building: shop.id, open: false }).ok); go(0.3); assert.ok(spot() < lit * 0.5); s.dispose(); assert.equal(s.scene.children.length, 0);
});
test('pools that meet never burn out, and stop where they should', () => {
  const plot: Plot = { x: 0, z: 0, w: 40, h: 40, dots: 4 }, map = new Uint8Array(40 * 40 * 4), at = (x: number, z: number) => map[(Math.floor(z * 4) * 40 + Math.floor(x * 4)) * 4];
  stamp(map, plot, 0, Array.from({ length: 12 }, () => ({ x: 5, z: 5, reach: 2, power: 0.9 }))); assert.ok(at(5, 5) >= 254); assert.equal(at(7.6, 5), 0); assert.ok(map.every((v, i) => i % 4 === 0 || !v)); stamp(map, plot, 0, [{ x: -1, z: -1, reach: 1.6, power: 1 }]);
});
test('every building that serves guests has a light, and window glass is marked for the evening', () => {
  for (const id of BUILDING_IDS) { const l = lightsOf(id); assert.ok(l.length < 60, id); assert.ok(l.every(o => [o.x, o.y, o.z, o.reach, o.power, o.size].every(Number.isFinite) && o.power <= 1 && o.y > 0), id); }
  for (const id of ['entrance', 'snack_kiosk', 'cafeteria', 'gift_shop', 'restroom', 'carousel', 'lamp', 'heated_house', 'ferris_wheel'] as const) assert.ok(lightsOf(id).some(l => l.reach > 1), id);
  const tags = buildingShape('cafeteria').body.attributes.aGlow.array as Float32Array, lamps = new Set(Array.from(tags, lampOf)); assert.ok(lamps.has(WINDOW) && lamps.has(SIGN)); assert.ok(tags.every(t => t <= 0));
  // A triangle is lit or it is not, in the copies for far away too: a mark that ran from one corner to the next would pass through every other mark on its way.
  const far = version(buildingShape('cafeteria').body, 0.12).attributes.aGlow.array as Float32Array; for (let i = 0; i < far.length; i += 3) assert.ok(far[i] === far[i + 1] && far[i] === far[i + 2]); assert.ok(far.some(t => lampOf(t) === SIGN));
});
test('looking at a zoo in another light never changes it', () => {
  const a = staged(), b = staged(); b.s.mood.set('evening'); for (let i = 0; i < 120; i++) { a.sim.step(); a.go(); b.sim.step(); b.go(); if (i === 60) b.s.mood.set('misty'); }
  const save = (s: typeof a.sim) => saveSim(s); assert.equal(save(a.sim), save(b.sim)); a.s.dispose(); b.s.dispose();
});
test('fireflies come out in the evening, pollen in a low sun, and neither by day', () => {
  const { s, go } = staged(), specks = s.scene.getObjectByName('Fireflies') as THREE.Points; go(); assert.ok(!specks.visible);
  for (const id of ['evening', 'golden'] as const) { s.mood.set(id, true); go(0.6); assert.ok(specks.visible, id); assert.ok(specks.geometry.attributes.position.count > 0); } s.rig.place(20, 20, 70); go(); s.rig.resize(500, 400); go(); assert.ok(!specks.visible, 'too far off to be seen'); s.dispose();
});
test('the light is kept in this browser, and a setting that makes no sense is daylight', () => {
  const had = (globalThis as { localStorage?: Storage }).localStorage, hold = (v: string | null) => { Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: () => v, setItem() {} } }); };
  try { for (const [raw, want] of [[null, 'day'], ['{}', 'day'], ['{"light":"evening"}', 'evening'], ['{"light":"disco"}', 'day'], ['{"light":"toString"}', 'day'], ['{"light":7}', 'day']] as const) { hold(raw); assert.equal(loadPrefs().light, want, String(raw)); } 
    for (const [raw, want] of [['{}', false], ['{"passing":true}', true], ['{"passing":"yes"}', false]] as const) { hold(raw); assert.equal(loadPrefs().passing, want, String(raw)); } }
  finally { Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: had }); }
  assert.deepEqual(LIGHT_IDS, Object.keys(LOOKS)); assert.ok(!isLight('constructor')); for (const l of Object.values(LIGHTS)) for (const t of [l.name, l.blurb]) assert.ok(!/[\u2013\u2014]/.test(t) && /^[A-Z][^A-Z]*$/.test(t), t);
});

test('leaving a daylight exhibit releases the placeholder lamp texture exactly once',()=>{
  for(const dusk of [false,true]){
    const stage=new Stage(zoo(),true);
    let count=0;
    stage.shade.mood.uGlow.value.addEventListener('dispose',()=>count++);
    if(dusk)stage.mood.set('evening',true);
    stage.frame(.05,1,null,null);
    stage.dispose();
    assert.equal(count,1);
  }
});

test('a passing day goes from a misty morning to evening and round again', () => {
  const round = PASSING.reduce((n, [, s]) => n + s, 0); assert.deepEqual(PASSING.map(([id]) => id).sort(), [...LIGHT_IDS].sort());
  for (const [at, want] of [[0, 'misty'], [59.9, 'misty'], [60, 'day'], [269.9, 'day'], [270, 'golden'], [359.9, 'golden'], [360, 'evening'], [479.9, 'evening'], [480, 'misty'], [480 * 7 + 100, 'day']] as const) assert.equal(lightAt(at), want, String(at));
  const prefs = { light: 'golden', passing: false, still: false } as Prefs, d = new Daylight(prefs); assert.equal(d.frame(1000), null); assert.equal(d.light, 'golden');
  d.begin(); const turns = []; for (let t = 0; t < round * 2; t++) { const id = d.frame(1); if (id) turns.push(id); } assert.deepEqual(turns, ['day', 'golden', 'evening', 'misty', 'day', 'golden', 'evening', 'misty']);
  // Less motion keeps the light that was picked.
  d.frame(100); assert.equal(d.light, 'day'); prefs.still = true; assert.equal(d.light, 'golden'); assert.equal(d.frame(1000), null); prefs.still = false; assert.equal(d.light, 'day');
});
test('a light picked by hand ends a passing day and follows on from the light on the screen', () => {
  const prefs = { light: 'evening', passing: false, still: false } as Prefs, daylight = new Daylight(prefs), app = { prefs, daylight, prefsChanged() {}, sfx() {} } as unknown as App;
  turnPassing(app); assert.ok(prefs.passing); assert.equal(daylight.light, 'misty'); assert.equal(prefs.light, 'evening');
  daylight.frame(100); turnLight(app); assert.ok(!prefs.passing); assert.equal(daylight.light, 'golden'); assert.equal(daylight.frame(1000), null);
  turnPassing(app); daylight.frame(100); turnPassing(app); assert.ok(!prefs.passing); assert.equal(prefs.light, 'day', 'stopped by hand, it stays in the light it had come to');
});
test('a passing day turns slowly, but not in the plain picture', () => {
  const { s, go } = staged(), takes = (plain: boolean) => { s.mood.set('day', true); s.mood.plain(plain); s.mood.set('golden', false, SLOW_TURN); let n = 0; while (s.mood.turning) { go(0.1); n++; } return n / 10; };
  assert.ok(Math.abs(takes(false) - SLOW_TURN) < 0.21); assert.ok(Math.abs(takes(true) - TURN) < 0.21);
  // A light picked afterwards comes as soon as ever.
  s.mood.plain(false); s.mood.set('day'); go(0.1, Math.ceil(TURN / 0.1)); assert.equal(s.mood.now, LOOKS.day); s.dispose();
});
test('a picture taken half way through a turn does not finish it', () => {
  const { s, go } = staged(); s.mood.set('golden', false, 8); go(0.1, 20); const half = s.mood.now, back = s.mood.hold();
  s.mood.set('evening', true); go(0); assert.equal(s.mood.now, LOOKS.evening); back(); assert.equal(s.mood.id, 'golden'); assert.ok(s.mood.turning); assert.deepEqual(s.mood.now, half);
  go(0.1); assert.ok(Math.abs(s.mood.now.power - half.power) < 0.05); go(0.1, 62); assert.ok(!s.mood.turning); assert.equal(s.mood.now, LOOKS.golden); s.dispose();
});

test('water keeps its own color under a low sun, and by day nothing is done to it', () => {
  const { s, go } = staged(), deep = s.shade.mood.uDeep.value; assert.deepEqual(deep.toArray(), [1, 1, 1]);
  s.mood.set('golden', true); go(0);
  // The key light is warm. What it adds in red over blue has to be taken back out of the lake.
  const [r, , b] = LOOKS.golden.key; assert.ok(r / b > 2 && deep.x / deep.z < 0.6, `${r / b} ${deep.x / deep.z}`);
  s.mood.set('day', true); assert.deepEqual(deep.toArray(), [1, 1, 1]); s.dispose();
});
