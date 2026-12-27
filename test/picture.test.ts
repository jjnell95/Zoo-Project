import { Culler } from '../src/render/view-batch.ts';
// Things that stand where the eye expects them: nothing sticks through a fence, floats, or sinks.
import test from 'node:test'; import assert from 'node:assert/strict';
import { box, land } from './core-util.ts';
import { groundY, tileEdges } from '../src/core/grid.ts';
import { PATH_IDS, TERRAIN_IDS } from '../src/content/ids.ts';
import * as THREE from 'three';
import { Plants, Stuff, buildingShape, buildingSpot } from '../src/render/view-objects.ts';
import { lightsOf } from '../src/render/view-lamps.ts';
import { Shade } from '../src/render/view-shade.ts';
import { flowPaths, lay } from '../src/render/view-flow.ts';
import { ovalTiles } from '../src/ui/curve.ts';
import { buildChunk, MODE, type Relief } from '../src/render/view-relief.ts';
import type { Prop, Rot } from '../src/core/types.ts';

test('no part of an exhibit sign sticks through the fences round its tile', () => {
  const s = land(), w = s.state.world, x = 20, y = 20; for (const t of box(s, 17, 17, 7, 7)) w.path[t] = PATH_IDS.indexOf('concrete') + 1;
  const shape = buildingShape('exhibit_sign').body, p = shape.attributes.position;
  for (const rot of [0, 1, 2, 3] as Rot[]) for (const end of [null, 1, 3]) {
    const edges = tileEdges(w, x, y); for (const e of edges) w.barrier[e] = 0;
    // The fence it has its back to, and one at right angles to that.
    const up = [rot, ...(end === null ? [] : [(rot + end) & 3])]; for (const k of up) w.barrier[edges[k]] = 1;
    const o = buildingSpot(s, 'exhibit_sign', x, y, rot), c = Math.cos(o.turn), n = Math.sin(o.turn);
    let least = 9; for (let i = 0; i < p.count; i++) { const X = o.x + p.getX(i) * c + p.getZ(i) * n - x, Z = o.z - p.getX(i) * n + p.getZ(i) * c - y; for (const k of up) least = Math.min(least, [Z, 1 - X, 1 - Z, X][k]); }
    assert.ok(least > 0.015, `facing ${rot}, fence at ${end}: ${least.toFixed(3)}`);
  }
});

test('no snow lies on what stands under water in a tank', () => {
  const s = land(), w = s.state.world, tank = new Uint8Array(w.w * w.h), prop = (id: number, x: number): Prop => ({ id, def: 'boulder', x, y: 20.5, rot: 0, scale: 1 }) as Prop;
  s.state.props = [prop(9001, 20.5), prop(9002, 24.5)]; tank[20 * w.w + 20] = 1;
  const plants = new Plants(new THREE.Scene(), new Stuff(new Shade()), { relief: { world: w, exhibitAt: s.d.exhibitAt, tank, built: s.d.buildingAt } } as never); plants.sync(s, true);
  // Below 1 the shader keeps the snow away. What comes after the point is how far a plant has faded.
  const state = (id: number) => { const { slot } = (plants as unknown as { all: Map<number, { slot: { i: number; pool: { read(i: number, m: THREE.Matrix4): number[] } } }> }).all.get(id)!; return slot.pool.read(slot.i, new THREE.Matrix4())[3]; };
  assert.ok(state(9001) < 1 && state(9001) > 0.95); assert.ok(state(9002) >= 1);
  tank[20 * w.w + 20] = 0; tank[20 * w.w + 24] = 1; plants.reseat(s, null); assert.ok(state(9001) >= 1 && state(9002) < 1); plants.dispose();
});

test('beside a curved kerb benches keep every foot on the paving, and no sign hangs in the air', () => {
  const s = land(), w = s.state.world, tiles = new Set(ovalTiles(w, { x: 12, y: 12 }, { x: 26, y: 26 })); assert.ok(tiles.size > 120); for (const t of tiles) w.path[t] = PATH_IDS.indexOf('concrete') + 1;
  const f = lay(w, flowPaths({ world: w, exhibitAt: s.d.exhibitAt, tank: new Uint8Array(w.path.length), built: s.d.buildingAt })), feet = (def: 'bench' | 'exhibit_sign') => { const p = buildingShape(def).body.attributes.position; return Array.from({ length: p.count }, (_, i) => [p.getX(i), p.getY(i), p.getZ(i)]).filter(q => q[1] < 0.02); };
  let bent = 0, low = 0; for (const def of ['bench', 'exhibit_sign'] as const) { const list = feet(def); assert.ok(list.length > 10); for (const t of tiles) for (const rot of [0, 1, 2, 3] as Rot[]) {
    const x = t % w.w, y = (t / w.w) | 0, o = buildingSpot(s, def, x, y, rot), c = Math.cos(o.turn), n = Math.sin(o.turn); if (f.near[t] && o.turn % (Math.PI / 2)) bent++;
    for (const [u, , v] of list) { const X = o.x + u * c + v * n, Y = o.z - u * n + v * c, d = f.depth(X, Y); if (def === 'bench') assert.ok(!d || d.d > 0.005, `bench ${x},${y} ${rot}: ${d?.d}`); else if (!f.covers(X, Y, 0.06)) { low++; assert.ok(o.y <= groundY(w, X, Y) + 0.001, `sign ${x},${y} ${rot}`); } }
  } }
  assert.ok(bent > 10 && low > 10);
});

test('the side of a boardwalk goes down to the water in one line, round a bend and past the end of the pond', () => {
  const s = land(), w = s.state.world; for (const t of box(s, 1, 1, 14, 14)) { w.terrain[t] = TERRAIN_IDS.indexOf('lawn'); w.path[t] = 0; } for (const t of box(s, 2, 6, 6, 6)) w.terrain[t] = TERRAIN_IDS.indexOf('fresh');
  for (const t of [...box(s, 2, 5, 9, 2), ...box(s, 9, 7, 2, 6)]) w.path[t] = PATH_IDS.indexOf('boardwalk') + 1;
  const r: Relief = { world: w, exhibitAt: s.d.exhibitAt, tank: new Uint8Array(w.path.length), built: s.d.buildingAt }, g = buildChunk(r, 0, 0), ends = new Map<string, Set<number>>(); let deep = 9, shallow = -9;
  // The outer faces are the upright ones of the kerb. Their lower corners lie right below the upper ones.
  for (let i = g.soil; i < g.hard; i += 3) if (g.mat[i * 4] === MODE.kerb && Math.abs(g.nor[i * 4 + 1]) < 3) for (let k = 0; k < 3; k++) { const [x, y, z] = g.pos.slice((i + k) * 3, (i + k) * 3 + 3), up = y - groundY(w, x, z); if (up > 0.04) continue; const key = `${x.toFixed(3)},${z.toFixed(3)}`; (ends.get(key) ?? ends.set(key, new Set()).get(key)!).add(+up.toFixed(3)); deep = Math.min(deep, up); shallow = Math.max(shallow, up); }
  assert.ok(ends.size > 20 && deep < -0.2 && shallow > -0.05, `${ends.size} ${deep} ${shallow}`); for (const [at, ys] of ends) assert.equal(ys.size, 1, `${at}: ${[...ys]}`);
});

test('awnings have a top, and the lamp over a door hangs under its eaves', () => {
  // Look straight down on the middle of each awning: something has to be there before the floor.
  for (const [id, z, y] of [['encounter', 0, 1.3], ['high_walk', 0, 1.8], ['touch_pool', -0.65, 1.1], ['butterfly_dome', 1.4, 1]] as const) {
    const mesh = new THREE.Mesh(buildingShape(id).body, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })); for (const x of [-0.3, 0.02, 0.3]) for (const d of [-0.06, 0, 0.06]) { const hit = new THREE.Raycaster(new THREE.Vector3(x, 5, z + d), new THREE.Vector3(0, -1, 0)).intersectObject(mesh)[0]; assert.ok(hit && hit.point.y > y, `${id}: ${hit?.point.y}`); }
  }
  for (const id of ['encounter', 'washrooms', 'first_aid', 'vet_hospital'] as const) { const g = buildingShape(id).body; g.computeBoundingBox(); for (const l of lightsOf(id)) if (l.size) assert.ok(l.z <= g.boundingBox!.max.z, `${id}: a lamp hangs in the air at ${l.z}`); }
});

test('replanting a sea fan under the same ID moves its rendered trunk, changes its crown and removes the old instance',()=>{
  const s=land(), w=s.state.world, tank=new Uint8Array(w.w*w.h).fill(1);
  const fan:Prop={id:9003,def:'sea_fan',x:20.25,y:20.75,rot:0,form:0,scale:1};
  s.state.props=[fan];
  const stuff=new Stuff(new Shade()),scene=new THREE.Scene();
  const view=new Plants(scene,stuff,{relief:{world:w,exhibitAt:s.d.exhibitAt,tank,built:s.d.buildingAt}} as never);
  const culler=new Culler();culler.sees=culler.shows=()=>true;
  const active=()=>{
    view.commit(culler);
    const live:THREE.InstancedMesh[]=[];
    scene.traverse(o=>{if(o instanceof THREE.InstancedMesh&&o.count)live.push(o);});
    assert.equal(live.length,1);assert.equal(live[0].count,1);
    return live[0];
  };
  const vertices=()=>Array.from(active().geometry.attributes.position.array);
  view.sync(s);const original=vertices();
  s.state.props[0]={...fan,x:21.25,form:2,scale:1.15,rot:.91};
  s.d.versions.props++;view.sync(s);
  const next=active(),matrix=new THREE.Matrix4();
  assert.ok(vertices().some((v,i)=>v!==original[i]));
  next.getMatrixAt(0,matrix);assert.equal(matrix.elements[12],21.25);
  assert.ok(Math.abs(matrix.getMaxScaleOnAxis()-1.15)<1e-5);
  s.state.props[0]=fan;s.d.versions.props++;view.sync(s);
  assert.deepEqual(vertices(),original);
  view.dispose();stuff.dispose();
});
