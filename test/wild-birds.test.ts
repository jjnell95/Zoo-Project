// Sparrows and geese are drawn and nothing more: they keep clear of the exhibits, of parties and of bad weather, and the sim never hears of them.
import test from 'node:test'; import assert from 'node:assert/strict';
import * as THREE from 'three';
import { ALOOF, BIRDS, birdShape } from '../src/render/view-birds.ts';
import { Stage } from '../src/render/view.ts';
import { TERRAIN_IDS } from '../src/content/ids.ts';
import { weather } from '../src/sim/weather.ts';
import { saveSim } from '../src/sim/sim.ts';
import { TICKS_PER_DAY, type Sim } from '../src/core/types.ts';
import { dice } from './core-util.ts';
import { field, pave, yard, build } from './fixture-people.ts';

const STEP = 1 / 30;
// The birds throw the browser's dice. Here they are the same ones every time.
Math.random = dice(7).next;
/** A plaza and a lawn beside an exhibit, seen from above, with the clock turning but nobody in it unless asked for. */
const park = (still = false) => {
  const sim = field(); sim.state.world.terrain.fill(TERRAIN_IDS.indexOf('lawn')); pave(sim, 20, 20, 10, 10); yard(sim, 32, 20, 8, 8, 'chain_link'); sim.state.guests.length = 0; sim.state.staff.length = 0;
  while (weather(sim.state) === 'rain') sim.state.tick += TICKS_PER_DAY;
  const s = new Stage(sim, still); s.rig.resize(1200, 800); s.rig.place(26, 25, 22);
  return { sim, s, go: (seconds: number, running = true) => { for (let n = Math.round(seconds / STEP); n > 0; n--) s.birds.frame(STEP, s.rig, running, s.mood.now.dusk); } };
};
const down = (s: Stage) => s.birds.flocks.filter(f => f.state === 'down');
const aloof = (sim: Sim, x: number, z: number) => { const w = sim.state.world; for (let j = -ALOOF; j <= ALOOF; j++) for (let i = -ALOOF; i <= ALOOF; i++) if (sim.d.exhibitAt[(Math.floor(z) + j) * w.w + Math.floor(x) + i]) return false; return true; };

test('a bird is a small shape, drawn by the one mesh there is for all of them', () => {
  const g = birdShape(), n = g.attributes.position.count / 3; assert.ok(n >= 20 && n <= 30, `${n} triangles`); for (const a of Object.values(g.attributes)) assert.ok((a.array as Float32Array).every(Number.isFinite));
  // Every side of the body is wound outward: seen from behind it would be lit from below, and the birds come out black.
  const at = (i: number) => new THREE.Vector3().fromBufferAttribute(g.attributes.position, i), mid = new THREE.Vector3(0, 0.24, 0);
  for (let t = 0; t < 8; t++) { const a = at(t * 3), out = at(t * 3 + 1).sub(a).cross(at(t * 3 + 2).sub(a)); assert.ok(out.dot(a.sub(mid)) > 0, `side ${t}`); }
  const { s, go } = park(); go(1); const mine: THREE.Object3D[] = []; s.scene.traverse(o => { if (o.name === 'Wild birds') mine.push(o); }); assert.equal(mine.length, 1); assert.ok(s.birds.mesh.count > 20 && s.birds.mesh.count <= BIRDS && BIRDS < 60); s.dispose();
});
test('sparrows stay on paving and grass, well away from every exhibit, wherever they move to', () => {
  const { sim, s, go } = park(); let seen = 0; const homes = new Set<string>();
  for (let k = 0; k < 120; k++) { go(1); for (const f of down(s)) { homes.add(`${f.x},${f.z}`); for (const b of f.birds) { seen++; assert.ok(aloof(sim, b.x, b.z) && s.birds.fits(b.x, b.z), `${b.x} ${b.z}`); if (!b.time) assert.ok(Math.abs(b.y - s.ground.footing(b.x, b.z)) < 1e-9); } } }
  assert.ok(seen > 2000, `${seen}`); assert.ok(homes.size > 6, `${homes.size}`);
  // Fence in the ground they stand on, and they are gone from it.
  const f = down(s)[0], t = Math.floor(f.z) * sim.state.world.w + Math.floor(f.x); assert.ok(f); sim.d.exhibitAt[t] = 99; go(0.5); assert.notEqual(f.state, 'down'); s.dispose();
});
test('a party that walks up to a flock, or a building put down beside it, sends it up and over to another place', () => {
  const { sim, s, go } = park(); go(1); const f = down(s)[0], was = [f.x, f.z];
  sim.state.guests.push({ id: 9e6, x: f.x + 0.5, y: f.z, px: f.x, py: f.z, members: [] } as unknown as Sim['state']['guests'][number]); go(0.6); assert.equal(f.state, 'up'); assert.ok(f.birds.some(b => b.y > 0.3 + s.ground.footing(b.x, b.z)));
  assert.notDeepEqual([f.x, f.z], was); go(6); assert.equal(f.state, 'down'); assert.ok(Math.hypot(f.x - was[0], f.z - was[1]) > 2); sim.state.guests.length = 0;
  const x = Math.floor(f.x) + 1, z = Math.floor(f.z); pave(sim, x, z, 1, 1); build(sim, 'lamp', x, z); go(0.6); assert.equal(f.state, 'up'); s.dispose();
});
test('they stop with the game, and nothing about the zoo is changed by them', () => {
  const { sim, s, go } = park(), before = saveSim(sim); go(130); assert.equal(saveSim(sim), before);
  const at = JSON.stringify(s.birds.flocks); go(5, false); assert.equal(JSON.stringify(s.birds.flocks), at); assert.ok(s.birds.mesh.visible); s.dispose();
});
test('none are out in the evening, in rain, from far off, beside a portrait, or for people who ask for less motion', () => {
  const { sim, s, go } = park(), out = () => { go(0.1); return s.birds.mesh.visible; }; assert.ok(out());
  s.rig.span = 50; assert.ok(!out()); s.rig.span = 22; assert.ok(out()); s.rig.close = true; assert.ok(!out()); s.rig.close = false; assert.ok(out());
  s.mood.set('evening', true); assert.ok(!out()); s.mood.set('golden', true); go(20); assert.ok(out() && down(s).length > 0);
  const day = sim.state.tick; let t = 0; while (weather(sim.state) !== 'rain' && t++ < 720) sim.state.tick += TICKS_PER_DAY; assert.equal(weather(sim.state), 'rain'); go(0.5); assert.equal(down(s).length, 0); go(6); assert.ok(!out()); sim.state.tick = day; go(20); assert.ok(out()); s.dispose();
  const calm = park(true); calm.go(2); assert.ok(!calm.s.birds.mesh.visible); calm.s.dispose();
});
test('a skein of seven to nine geese crosses every minute or two, high up in a V', () => {
  const { s, go } = park(), k = s.birds.skein, gaps: number[] = []; let last = 0, t = 0, middle = 0;
  while (gaps.length < 3 && t < 600) { const was = k.on; go(0.5); t += 0.5; if (k.on && !was) { if (last) gaps.push(t - last); } if (!k.on && was) last = t; if (k.on) {
    assert.ok(k.n >= 7 && k.n <= 9); const flock = s.birds.geese.slice(0, k.n), lead = flock[0]; for (const b of flock) { const h = b.y - s.ground.footing(b.x, b.z); assert.ok(h > 4 && h < 8, `${h}`); if (b !== lead) assert.ok((b.x - lead.x) * k.dx + (b.z - lead.z) * k.dz < -0.3); }
    const p = new THREE.Vector3(lead.x, lead.y, lead.z).project(s.rig.camera); if (Math.abs(p.x) < 0.6 && Math.abs(p.y) < 0.6) middle++;
  } }
  assert.equal(gaps.length, 3); for (const g of gaps) assert.ok(g > 59 && g < 122, `${g}`); assert.ok(middle > 6, `${middle}`); s.dispose();
});
