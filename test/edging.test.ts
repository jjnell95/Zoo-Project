// Borders along paths: laid with the path or afterwards, taken away with it, saved by name, and of no concern to anybody but the eye.
import test from 'node:test'; import assert from 'node:assert/strict';
import { box, hash, land, ok } from './core-util.ts';
import { loadSim, saveSim } from '../src/sim/sim.ts';
import { EDGINGS, EDGING_IDS, PATHS, PATH_IDS } from '../src/content/index.ts';
import { ASIDE, edgingModel, KINDS, PIECE } from '../src/render/models-edging.ts';
import { eachPiece, pieces } from '../src/render/view-edging.ts';
import { flowPaths } from '../src/render/view-flow.ts';
import type { Relief } from '../src/render/view-relief.ts';
import type { Command, EdgingId, Sim } from '../src/core/types.ts';

const lay = (tiles: number[], edging?: EdgingId | null, path: 'concrete' | 'brick' | null = 'concrete'): Command => ({ type: 'path', tiles, path, ...(edging === undefined ? {} : { edging }) });
const spent = (s: Sim, c: Command) => { const said = s.preview(c), before = s.state.money, did = ok(s, c); assert.equal(said.cost, did.cost); assert.ok(Math.abs(before - s.state.money - did.cost) < 1e-6); return did.cost; };

test('a border is laid with a path, changed by itself, and taken back exactly', () => {
  const s = land(), w = s.state.world, run = box(s, 20, 20, 6, 1); assert.equal(w.edging, undefined);
  const bare = hash(s); assert.equal(spent(s, lay(run, 'hedge')), 6 * (PATHS.concrete.cost + EDGINGS.hedge.cost)); assert.ok(run.every(t => EDGING_IDS[w.edging![t] - 1] === 'hedge'));
  assert.ok(s.undo().ok); assert.equal(hash(s), bare); ok(s, lay(run)); const plain = hash(s);
  assert.equal(spent(s, lay(run, 'rope')), 6 * EDGINGS.rope.cost, 'a path that is there is not paid for again'); assert.ok(!s.preview(lay(run, 'rope')).ok && !s.preview(lay(run)).ok);
  assert.equal(spent(s, lay(run.slice(0, 2), 'stone')), 2 * EDGINGS.stone.cost); assert.equal(spent(s, lay(run, null)), 0); assert.ok(run.every(t => !w.edging![t]));
  assert.ok(s.undo().ok); assert.deepEqual(run.map(t => EDGING_IDS[w.edging![t] - 1]), ['stone', 'stone', 'rope', 'rope', 'rope', 'rope']);
  // New paving keeps the border unless something is said about it.
  ok(s, lay(run, undefined, 'brick')); assert.ok(run.every(t => w.edging![t] > 0)); for (let k = 0; k < 3; k++) assert.ok(s.undo().ok); assert.equal(hash(s), plain);
  assert.ok(!s.preview({ ...lay(run), edging: 'gold' } as unknown as Command).ok);
});
test('it goes with the path, for half the money', () => {
  const s = land(), w = s.state.world, run = box(s, 20, 20, 4, 1); ok(s, lay(run, 'flowers')); const o = ok(s, { type: 'bulldoze', tiles: run, what: 'paths' });
  assert.equal(o.cost, -4 * (PATHS.concrete.cost + EDGINGS.flowers.cost) / 2); assert.ok(run.every(t => !w.path[t] && !w.edging![t])); assert.ok(s.undo().ok); assert.ok(run.every(t => w.path[t] && w.edging![t]));
});
test('saves carry it by name, old ones do without, and nonsense is left out', () => {
  const s = land(), run = box(s, 20, 20, 6, 1); ok(s, lay(run)); const before = JSON.parse(saveSim(s)); assert.ok(!('edging' in before.world) && !('edging' in before.ids)); assert.equal(loadSim(JSON.stringify(before)).state.world.edging, undefined);
  ok(s, lay(run, 'timber')); const raw = JSON.parse(saveSim(s)), again = loadSim(JSON.stringify(raw)); assert.deepEqual(again.state.world.edging, s.state.world.edging); assert.equal(saveSim(again), saveSim(s));
  // Another edition may have listed them in another order, or have one we do not know.
  const code = EDGING_IDS.indexOf('timber'), named = raw.ids.edging.slice(); raw.ids.edging = named.map((v: string, i: number) => (i === code ? 'hedge' : v)); assert.ok(run.every(t => EDGING_IDS[loadSim(JSON.stringify(raw)).state.world.edging![t] - 1] === 'hedge'));
  raw.ids.edging[code] = 'gold'; assert.equal(loadSim(JSON.stringify(raw)).state.world.edging, undefined); raw.ids.edging = named;
  for (const bad of ['zzz', 7, null, 'r' + btoa('\u00ff\u0001')]) { raw.world.edging = bad; const l = loadSim(JSON.stringify(raw)); assert.equal(l.state.world.edging, undefined); assert.ok(run.every(t => l.state.world.path[t])); }
  // A border with no path under it is no border.
  raw.world.edging = 'b' + btoa(String.fromCharCode(...new Uint8Array(s.state.world.path.length).fill(1))); const l = loadSim(JSON.stringify(raw)); l.state.world.edging!.forEach((v, t) => assert.equal(v > 0, l.state.world.path[t] > 0));
});
test('nobody in the zoo takes any notice of it', () => {
  const a = land({ seed: 5 }), b = land({ seed: 5 }), { x, y } = a.state.entrance; for (const s of [a, b]) ok(s, lay(box(s, x, y - 14, 1, 14))); ok(b, { ...lay(box(b, x, y - 14, 1, 14)), edging: 'flowers' } as Command);
  b.state.money = a.state.money; b.state.ledger = { ...a.state.ledger }; for (let i = 0; i < 400; i++) { a.step(); b.step(); }
  const bare = (s: Sim) => { const o = JSON.parse(saveSim(s)); delete o.world.edging; delete o.ids.edging; return JSON.stringify(o); }; assert.equal(bare(a), bare(b));
});
test('pieces follow the kerb end to end, and stay away from fences', () => {
  const s = land(), w = s.state.world, tiles: number[] = []; for (let i = 0; i < 8; i++) tiles.push((20 + i) * w.w + 20 + i, (20 + i) * w.w + 21 + i); for (const t of tiles) w.path[t] = PATH_IDS.indexOf('concrete') + 1;
  const r: Relief = { world: w, exhibitAt: s.d.exhibitAt, tank: new Uint8Array(w.path.length), built: s.d.buildingAt }, f = flowPaths(r); let n = 0;
  const ends: [number, number][] = [];
  for (const t of tiles) for (let side = 0; side < 4; side++) for (const p of pieces(f, t % w.w, (t / w.w) | 0, side, ASIDE.hedge, () => 0)) {
    n++; assert.ok(Math.hypot(p.dx, p.dz) * 2 < PIECE * 1.6); assert.ok(!f.covers(p.x, p.z) && f.covers(p.x + p.nx * 0.2, p.z + p.nz * 0.2), 'beside the paving, with its back to the grass'); ends.push([p.x + p.dx, p.z + p.dz], [p.x - p.dx, p.z - p.dz]);
  }
  assert.ok(n > 30); for (const [i, a] of ends.entries()) assert.ok(ends.some((b, j) => j !== i && Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-6), 'every piece meets the next');
  const t = tiles[0]; w.barrier[t] = 1; assert.equal(pieces(flowPaths(r), t % w.w, (t / w.w) | 0, 3, 0, () => 0).length, 0);
});
test('no rope ends in the air: there is a post at both ends of every length', () => {
  const s = land(), w = s.state.world, tiles = box(s, 20, 20, 7, 3); for (const t of tiles) w.path[t] = PATH_IDS.indexOf('boardwalk') + 1; for (const t of box(s, 25, 23, 1, 4)) w.path[t] = PATH_IDS.indexOf('brick') + 1;
  // Rope on part of it, and a fence along some of that.
  w.edging = new Uint8Array(w.path.length); for (const t of box(s, 20, 20, 4, 3)) w.edging[t] = EDGING_IDS.indexOf('rope') + 1; for (const t of box(s, 24, 20, 3, 3)) w.edging[t] = EDGING_IDS.indexOf('stone') + 1; w.barrier[20 * w.w + 21] = 1;
  const f = flowPaths({ world: w, exhibitAt: s.d.exhibitAt, tank: new Uint8Array(w.path.length), built: s.d.buildingAt }), posts: number[][] = [], ends: number[][] = [];
  for (const t of tiles) if (EDGING_IDS[w.edging[t] - 1] === 'rope') eachPiece(w, f, t, 'rope', (kind, m) => { const e = m.elements, at = (k: number) => [e[12] + e[0] * k, e[14] + e[2] * k]; if (kind) posts.push(at(PIECE / 2)); else { ends.push(at(-PIECE / 2), at(PIECE / 2)); posts.push(at(-PIECE / 2)); } });
  assert.ok(ends.length > 20); for (const a of ends) assert.ok(posts.some(b => Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.02), String(a)); assert.ok(posts.length <= ends.length / 2 + 4);
});
test('every border has a name, a hint and a light model that fits its place', () => {
  for (const id of EDGING_IDS) for (let kind = 0; kind < KINDS[id]; kind++) for (const season of ['winter', 'summer'] as const) {
    assert.ok(EDGINGS[id].name && EDGINGS[id].hint && EDGINGS[id].cost > 0); const g = edgingModel(id, kind, season), b = g.boundingBox!, tris = g.attributes.position.count / 3;
    assert.ok(tris > 10 && tris < 170, `${id} ${tris}`); assert.ok(b.max.y < 0.32 && b.min.y > -0.05 && b.max.x < 0.36 && b.min.x > -0.36, id); assert.ok(b.max.z < 0.19 && b.min.z > -0.19, id);
  }
});

test('a border brush can cross mixed paths, bare earth and bridges without repaving',()=>{
  const s=land(), w=s.state.world, tiles=box(s,12,12,5,1);
  for(const [i,path] of (['brick','boardwalk','paw_stones','sunburst'] as const).entries())
    ok(s,{type:'path',tiles:[tiles[i]],path});
  const before=hash(s), road=w.path.slice();
  const brush:Command={type:'path',path:'concrete',tiles,borderOnly:true,edging:'lanterns'};
  assert.equal(spent(s,brush),EDGINGS.lanterns.cost*4);
  assert.deepEqual(w.path,road);
  assert.deepEqual(tiles.map(t=>EDGING_IDS[w.edging![t]-1]),['lanterns','lanterns','lanterns','lanterns',undefined]);
  assert.equal(s.preview(brush).ok,false);
  assert.ok(s.undo().ok);
  assert.equal(hash(s),before);
  assert.ok(s.redo().ok);
  assert.equal(spent(s,{...brush,edging:null}),0);
  assert.deepEqual(w.path,road);
  assert.ok(tiles.every(t=>!w.edging![t]));
  assert.ok(!s.preview({...brush,path:null}).ok);
});
