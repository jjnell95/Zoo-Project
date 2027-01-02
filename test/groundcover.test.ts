import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { field, yard } from './fixture-people.ts';
import { TERRAIN_IDS, REGION_TERRAIN } from '../src/content/ids.ts';
import { plantHeight } from '../src/render/view-objects.ts';
import { groundCoverTile, GroundCover } from '../src/render/view-groundcover.ts';
import { buildChunk, ditches, ditchDepth, MODE, RUSH, EELGRASS, ALGAE, SALT_TANK, FRESH_TANK, PASSAGE_BED, type Relief, Tris, waterness } from '../src/render/view-relief.ts';

function meadow(moat = false): Relief {
  const s = field(),
    world = s.state.world;
  world.terrain.fill(TERRAIN_IDS.indexOf('meadow'));
  if (moat) yard(s, 12, 12, 8, 8);
  return { world, exhibitAt: s.d.exhibitAt, tank: new Uint8Array(world.w * world.h), built: s.d.buildingAt };
}
const tile = (r: Relief, x = 12, z = 12) => {
  const out = new Tris();
  groundCoverTile(r, x, z, out);
  return out;
};

test('Close grass and flower heads are unique to each tile and independent of visit order', () => {
  const r = meadow(),
    a = tile(r),
    b = tile(r, 13),
    c = tile(r);
  assert.ok(a.n > 300 && b.n > 300);
  assert.notDeepEqual(a.pos, b.pos);
  assert.deepEqual(a.pos, c.pos);
  assert.deepEqual(a.mat, c.mat);
  let petals = 0,
    bases = 0;
  for (let i = 0; i < a.n; i++) {
    const tag = a.mat[4 * i + 3];
    assert.equal(a.mat[4 * i], MODE.blade);
    assert.equal(a.mat[4 * i + 1], TERRAIN_IDS.indexOf('meadow'));
    if (tag >= 32) petals++;
    if ((tag & 7) === 0) bases++;
  }
  assert.ok(petals > 0 && bases > 0);
});

test('Close grass stops at paths, buildings, tanks, exposed rock and water', () => {
  const r = meadow(),
    i = 12 * r.world.w + 12;
  for (const bit of [r.world.path, r.built, r.tank]) {
    bit[i] = 1;
    assert.equal(tile(r).n, 0);
    bit[i] = 0;
  }
  const growing = TERRAIN_IDS.filter((_, id) => {
    r.world.terrain[i] = id;
    return tile(r).n > 0;
  });
  assert.equal(growing.length, 50);
  assert.deepEqual(growing.slice(-14),['flood_meadow','peat_bank','alder_litter','coastal_turf','oyster_sand','basalt_shore','steppe','lenga_floor',
    'petal_lawn','ginkgo_leaves','maple_drift','blue_flower_field','fern_bank','mossy_stone']);
  assert.ok(growing.includes('pasture') && growing.includes('tall_grass'));
  for (const id of REGION_TERRAIN) assert.ok(growing.includes(id), id);
  for (const id of ['marsh', 'hummocks', 'tundra', 'lichen_rock', 'moraine'] as const) assert.ok(growing.includes(id));
  assert.ok(growing.includes('savanna') && growing.includes('woodland'));
  for (const bare of ['salt', 'fresh', 'lagoon', 'reef', 'scree', 'snow', 'pack_ice', 'swamp', 'reed_channel', 'tide_pool', 'meltwater', 'blue_ice'] as const) assert.ok(!growing.includes(bare));
});

test('Blade roots follow the dry side of a moat and shoreline', () => {
  for (const moat of [true, false]) {
    const r = meadow(moat);
    if (!moat) r.world.terrain[12 * r.world.w + 11] = TERRAIN_IDS.indexOf('fresh');
    const d = ditches(r, 12, 12),
      t = tile(r);
    assert.equal(d.length > 0, moat);
    assert.ok(t.n > 0 && t.n < tile(meadow()).n);
    for (let i = 0; i < t.n; i++) {
      if (t.mat[4 * i + 3] & 7) continue;
      const x = t.pos[3 * i],
        z = t.pos[3 * i + 2];
      assert.ok(ditchDepth(d, x, z, .18) === 0 && waterness(r, x, z) < 0.36);
    }
  }
});

test('Sliding grass mesh sleeps at park zoom, follows the lens and responds to a repaint', () => {
  const r = meadow(),
    stage = new THREE.Group(),
    material = new THREE.MeshBasicMaterial();
  const cover = new GroundCover(stage, material),
    mesh = stage.children[0] as THREE.Mesh;
  cover.update(r, 12, 12, 123);
  assert.equal(mesh.visible, false);
  assert.ok(!mesh.geometry.attributes.position);
  cover.update(r, 12, 12, 250);
  assert.equal(mesh.visible, true);
  const g = mesh.geometry,
    pos = g.getAttribute('position') as THREE.BufferAttribute;
  assert.ok(g.drawRange.count > 0 && g.drawRange.count < 300000);
  const version = pos.version;
  cover.update(r, 12.25, 12.1, 165);
  assert.equal(pos.version, version);
  assert.deepEqual(cover.focus.toArray(), [12.25, 12.1, 0.5]);
  cover.update(r, 13, 12, 250);
  assert.ok(mesh.geometry !== g || pos.version > version);
  r.world.terrain.fill(TERRAIN_IDS.indexOf('snow'));
  cover.invalidate();
  cover.update(r, 13, 12, 250);
  assert.equal(mesh.visible, false);
  assert.equal(mesh.geometry.drawRange.count, 0);
  cover.dispose();
  assert.equal(stage.children.length, 0);
  material.dispose();
});

test('eelgrass and red algae appear only on suitable saltwater tank beds', () => {
  const r = meadow(), i = 12*r.world.w+12;
  r.world.terrain[i] = TERRAIN_IDS.indexOf('tidal_rock');
  r.tank[i] = 1;
  assert.equal(tile(r).n,0);
  r.tank[i] = 2;
  const bed = tile(r);
  assert.ok(bed.n>0);
  assert.ok(bed.pos.every(Number.isFinite));
  assert.deepEqual(tile(r).pos,bed.pos);
  r.built[i] = 12;
  assert.equal(tile(r).n,0);
});

test('rushes appear at natural freshwater banks only, and rebuild deterministically', () => {
  const r = meadow(), { world: w } = r;
  const lake = (id: 'fresh' | 'salt' | 'meltwater') => {
    for (let y=3; y<12; y++) for (let x=3; x<12; x++) w.terrain[y*w.w+x] = TERRAIN_IDS.indexOf(id);
    const g = buildChunk(r, 0, 0);
    const roots = [];
    for (let i=g.hard; i<g.n; i++) {
      if (g.mat[i*4] === MODE.blade && g.mat[i*4+3] === RUSH) {
        const x = g.pos[i*3], z = g.pos[i*3+2];
        const wet = waterness(r,x,z);
        assert.ok(wet > .12 && wet < .7, 'blades hug the water line');
        roots.push([x,z]);
      }
    }
    return roots;
  };
  const bank = lake('fresh');
  assert.ok(bank.length > 0);
  assert.equal(lake('salt').length, 0);
  assert.equal(lake('meltwater').length, 0);
  assert.deepEqual(lake('fresh'), bank);
  r.tank.fill(1);
  assert.equal(lake('fresh').length, 0);
});

test('reef beds leave channels of open sand and respect fresh water and construction', () => {
  const r = meadow();
  const plants = (substrate: 'reef' | 'sand' | 'meadow', water = SALT_TANK) => {
    r.world.terrain.fill(TERRAIN_IDS.indexOf(substrate));
    r.tank.fill(water);
    const g = buildChunk(r,0,0);
    const roots = [];
    for (let i = g.hard; i < g.n; i++) {
      const tag = g.mat[4*i+3];
      if (g.mat[4*i] === MODE.blade && (tag === EELGRASS || tag === ALGAE)) {
        roots.push([g.pos[3*i],g.pos[3*i+2],tag]);
      }
    }
    return roots;
  };
  const reef = plants('reef'), sand = plants('sand');
  assert.ok(reef.some(p => p[2] === ALGAE) && reef.some(p => p[2] === EELGRASS));
  assert.ok(sand.length > 0 && sand.length < reef.length && sand.every(p => p[2] === EELGRASS));
  assert.ok(new Set(reef.map(([x,z]) => Math.floor(x)+16*Math.floor(z))).size < 220);
  assert.equal(plants('reef', FRESH_TANK).length, 0);
  assert.equal(plants('meadow').length, 0);
  assert.deepEqual(plants('reef'), reef);
  r.beds=new Uint8Array(r.tank.length).fill(PASSAGE_BED);
  assert.equal(plants('reef').length,0);
  assert.equal(tile(r).n,0);
  r.beds[12*r.world.w+12]=63;
  assert.ok(tile(r).n>0);
  assert.equal(tile(r,12,13).n,0);
  r.beds=undefined;
  assert.deepEqual(plants('reef'),reef);
  r.built.fill(12);
  assert.equal(plants('reef').length, 0);
});

test('wide outcrops sink into a slope while tree roots stay in the middle', () => {
  const r = meadow(), w = r.world;
  const seat = (scale: number) => plantHeight(r,'basalt_columns',12.5,12.5,scale);
  const tree = () => plantHeight(r,'acacia',12.5,12.5);
  assert.equal(seat(1),tree());
  for (const z of [12,13]) w.heights[z*(w.w+1)+13] += 1;
  assert.ok(seat(.7)<tree() && seat(1)<seat(.7));
  r.tank.fill(SALT_TANK);
  assert.equal(seat(1),tree());
});

test('a moving groundcover patch has the same triangles as a fresh patch at edges and after gardening',()=>{
  const r=meadow(),w=r.world,n=w.w*w.h;
  r.beds=new Uint8Array(n);
  for(let i=0;i<n;i++){
    w.terrain[i]=TERRAIN_IDS.indexOf(i%6===0?'reef':i%5===0?'meadow':'snow');
    if(i%6===0){r.tank[i]=SALT_TANK;r.beds[i]=63;}
  }
  const stage=new THREE.Group(),mat=new THREE.MeshBasicMaterial();
  const cover=new GroundCover(stage,mat);
  const mesh=stage.children[0] as THREE.Mesh;
  // Reused tiles precede new ones in the single draw. Check all their
  // points, colours, normals and bend weights independent of tile order.
  function rows(p:Float32Array,m:Uint8Array,n:Int8Array,count:number){
    const bits=new Uint32Array(p.buffer,p.byteOffset,p.length);
    const out=new Uint32Array(count/3);
    for(let i=0;i<count;i+=3){
      let h=0;
      for(let j=3*i;j<3*(i+3);j++)h=Math.imul(h^bits[j],16777619);
      for(let j=4*i;j<4*(i+3);j++)h=Math.imul(h^((n[j]<<8)|m[j]),16777619);
      out[i/3]=h;
    }
    return out.sort();
  }
  let i=0;
  for(const [x,z] of [[3,4],[4,4],[5,5],[4,6],[4,6],[2,5],[1,1],[18,7],[w.w-1,w.h-1],[0,0]]){
    if(++i===5){
      r.beds.fill(0);
      r.built[4+6*w.w]=32;
      cover.invalidate();
    }
    cover.update(r,x,z,245);
    const fresh=new Tris();
    for(let j=Math.max(0,z-4);j<Math.min(w.h,z+4);j++)
      for(let k=Math.max(0,x-4);k<Math.min(w.w,x+4);k++)groundCoverTile(r,k,j,fresh);
    const g=mesh.geometry,a=g.attributes;
    assert.equal(g.drawRange.count,fresh.n);
    assert.deepEqual(rows(a.position.array as Float32Array,a.aMat.array as Uint8Array,a.normal.array as Int8Array,fresh.n),
      rows(fresh.pos,fresh.mat,fresh.nor,fresh.n));
  }
  cover.dispose();mat.dispose();
});

test('shell fragments stay on marine beds and river shingle follows the gravel',()=>{
  const r=meadow();
  function grains(water:number,terrain:'oyster_sand'|'shale'|'snow'){
    const t=12*r.world.w+12;
    r.tank[t]=water;
    r.world.terrain[t]=TERRAIN_IDS.indexOf(terrain);
    const g=tile(r),tags=new Set<number>();
    for(let i=0;i<g.n;i++)tags.add(g.mat[i*4+3]);
    return tags;
  }
  const marine=grains(SALT_TANK,'oyster_sand');
  const river=grains(FRESH_TANK,'shale');
  assert.ok(marine.has(97)||marine.has(99));
  assert.ok(river.has(103)&&!river.has(97)&&!river.has(99));
  assert.equal(grains(FRESH_TANK,'oyster_sand').size,0);
  assert.equal(grains(SALT_TANK,'snow').size,0);
});
