// The drawn body and the ground: what the renderer draws, the sim keeps inside its fence and out of everybody else.
import test from 'node:test'; import assert from 'node:assert/strict';
import { SPECIES, SPECIES_IDS } from '../src/content/index.ts';
import type { Animal, SpeciesId } from '../src/core/types.ts';
import { bodyOf, drawnSize } from '../src/core/bodies.ts';
import { rigOf } from '../src/render/animals.ts';
import { bodyFor } from '../src/sim/animal-mind.ts'; import { spawnAnimal } from '../src/sim/animals.ts';
import { Bench } from './fixture-animals.ts';

test('the measures the sim keeps to are those of the drawings', () => {
  for (const s of SPECIES_IDS) {
    const r = rigOf(s, true, false), l = drawnSize(SPECIES[s].size), b = bodyOf(s, SPECIES[s].size), k = l / r.spec.len;
    assert.ok(Math.abs(b.fore - r.box.max.x * k) < 0.03 * l && Math.abs(b.aft + r.box.min.x * k) < 0.03 * l, `${s}: ${(r.box.max.x / r.spec.len).toFixed(2)} ahead and ${(-r.box.min.x / r.spec.len).toFixed(2)} behind in the drawing. Check the drawing and update core/bodies.ts`);
    assert.ok(b.half * 1.15 >= r.halfW * k, `${s} is wider than the sim thinks`);
  }
});
const points = (a: Animal, b: { fore: number; aft: number; half: number }) => ([[b.fore, 0], [-b.aft, 0], [b.fore * 0.5, b.half], [b.fore * 0.5, -b.half], [-b.aft * 0.5, b.half], [-b.aft * 0.5, -b.half]] as const).map(([t, u]) => [a.x + Math.cos(a.heading) * t - Math.sin(a.heading) * u, a.y + Math.sin(a.heading) * t + Math.cos(a.heading) * u] as const);
/** Watch one kind in a pen of its own. Shares of the time that a body was in the fence, and well inside a neighbour, and the emptiest stomach. */
function watch(id: SpeciesId, n: number, w: number, h: number, ticks = 2500) {
  const tank = SPECIES[id].water === 'aquatic', b = new Bench(40, 40, 7), ex = b.yard(8, 8, w, h, tank ? 'tank_glass' : 'rampart', tank ? 'sand' : 'savanna'); for (let i = 0; i < n; i++) spawnAnimal(b, id, i ? 'f' : 'm', 8 + w * (0.3 + 0.4 * (i / Math.max(1, n - 1))), 8 + h * 0.5);
  let out = 0, deep = 0, all = 0, low = 100, fed = 0; b.run(ticks, () => {
    ex.food = 20; ex.dirt = 0; ex.waterQuality = 95; if (b.state.tick < 60) return;
    for (const a of b.state.animals) {
      a.composure = 90; a.health = 95; a.sick = null; a.pregnant = 0; const o = bodyFor(b, a); all++; low = Math.min(low, a.hunger); if (a.act === 'eat') fed++; if (points(a, o).some(([x, y]) => x < 8 - 0.02 || y < 8 - 0.02 || x > 8 + w + 0.02 || y > 8 + h + 0.02)) out++;
      for (const q of b.state.animals) { if (q === a || Math.abs(q.z - a.z) > 0.5) continue; const p = bodyFor(b, q), c = Math.cos(q.heading), s = Math.sin(q.heading); if ([-0.7 * o.aft, 0, 0.7 * o.fore].some(t => { const dx = a.x + Math.cos(a.heading) * t - q.x, dy = a.y + Math.sin(a.heading) * t - q.y, l = Math.max(-0.7 * p.aft, Math.min(0.8 * p.fore, dx * c + dy * s)); return Math.hypot(dx - c * l, dy - s * l) < (o.half + p.half) * 0.55; })) { deep++; break; } }
    }
  }); return { out: out / all, deep: deep / all, low, fed };
}
test('nothing pokes through a fence or another animal, and everybody still eats', () => {
  for (const [id, n, w, h] of [['elephant', 3, 6, 6], ['lion', 4, 7, 6], ['giraffe', 3, 8, 6], ['tyrannosaurus', 1, 8, 8], ['diplodocus', 2, 11, 9], ['brachiosaurus', 2, 11, 9], ['peafowl', 3, 4, 3], ['meerkat', 8, 4, 3], ['dolphin', 4, 8, 7], ['orca', 2, 10, 9], ['great_white', 1, 8, 8], ['elasmosaurus', 1, 10, 9], ['asian_elephant', 3, 8, 8], ['koala', 2, 5, 6], ['therizinosaurus', 2, 10, 10], ['bluespot', 3, 6, 6]] as const) {
    const r = watch(id, n, w, h); assert.ok(r.out < 0.02, `${n} ${id} in ${w} by ${h}: through the fence ${(r.out * 100).toFixed(1)}% of the time`); assert.ok(r.deep < 0.12, `${id}: inside one another ${(r.deep * 100).toFixed(1)}% of the time`); assert.ok(r.low > 15 && r.fed > 0, `${id}: down to ${r.low.toFixed(0)}`);
  }
});
test('cats lie on flat rocks, and come down again', () => {
  const b = new Bench(40, 40, 3); b.yard(8, 8, 10, 8, 'moat', 'savanna'); b.prop('sandstone_slab', 13.5, 12.5); b.rebuild(); for (let i = 0; i < 3; i++) spawnAnimal(b, 'lion', i ? 'f' : 'm', 10 + i * 2, 10);
  let up = 0, down = 0, was = false; b.run(6000, () => { b.state.exhibits[0].food = 20; for (const a of b.state.animals) a.composure = 90; const on = b.state.animals.some(a => a.z > 0.4 && Math.hypot(a.x - 13.5, a.y - 12.5) < 0.2); if (on) up++; if (was && !on) down++; was = on; }); assert.ok(up > 200, `${up} ticks on the rock`); assert.ok(down > 0, 'it came down');
});
test('the young keep up with their mother', () => {
  const b = new Bench(48, 48, 4); b.yard(6, 6, 24, 20, 'moat', 'savanna'); const dam = spawnAnimal(b, 'zebra', 'f', 14, 14), foal = spawnAnimal(b, 'zebra', 'm', 14.5, 14.5, { ageYears: 0.1, dam: dam.id }); for (let i = 0; i < 4; i++) spawnAnimal(b, 'zebra', 'f', 12 + i * 2, 12); let far = 0, n = 0;
  b.run(4000, () => { b.state.exhibits[0].food = 20; for (const a of b.state.animals) a.composure = 90; foal.born = b.state.tick - 700; if (b.state.tick % 10) return; n++; if (Math.hypot(foal.x - dam.x, foal.y - dam.y) > 5) far++; }); assert.ok(far / n < 0.25, `more than five tiles away ${(far / n * 100).toFixed(0)}% of the time`);
});
test('animals do something worth watching every little while', () => {
  for (const id of ['lion', 'elephant', 'gorilla', 'brown_bear', 'zebra'] as const) { const b = new Bench(40, 40, 6); b.yard(8, 8, 12, 10, 'rampart', 'savanna'); for (let i = 0; i < 4; i++) spawnAnimal(b, id, i % 2 ? 'f' : 'm', 10 + i * 2, 12); let fun = 0, gap = 0, worst = 0; b.run(5000, () => { b.state.exhibits[0].food = 20; for (const a of b.state.animals) { a.composure = 90; a.happiness = 75; a.sick = null; } if (b.state.animals.some(a => ['play', 'roar', 'roll', 'groom', 'rear', 'enrich', 'court', 'social', 'run'].includes(a.act))) { fun++; gap = 0; } else worst = Math.max(worst, ++gap); }); assert.ok(fun > 1500 && worst < 700, `${id}: ${(fun / 50).toFixed(0)}% of the time, longest wait ${worst / 10} s`); }
});

test('a grazing mare also keeps a resting foal close across different herd movements',()=>{
  let apart=0,samples=0;
  for(const seed of [1,6,10,15,19,23]){
    const b=new Bench(48,48,seed);
    b.yard(6,6,24,20,'moat','savanna');
    const mare=spawnAnimal(b,'zebra','f',14,14);
    const foal=spawnAnimal(b,'zebra','m',14.5,14.5,{ageYears:.1,dam:mare.id});
    for(let i=0;i<4;i++)spawnAnimal(b,'zebra','f',12+i*2,12);
    b.run(4000,()=>{
      b.state.exhibits[0].food=20;
      for(const a of b.state.animals)a.composure=90;
      foal.born=b.state.tick-700;
      if(b.state.tick%10)return;
      samples++;
      if(Math.hypot(foal.x-mare.x,foal.y-mare.y)>5)apart++;
    });
  }
  assert.ok(apart/samples<.2,'frequent separations while the herd is grazing');
});
