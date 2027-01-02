import test from 'node:test';
import assert from 'node:assert/strict';
import { box, field, must, yard } from './fixture-people.ts';
import { PROP_IDS, PROPS, TERRAIN, TERRAIN_IDS, soilType } from '../src/content/index.ts';
import { BLOSSOM_TERRAIN, PATAGONIA_TERRAIN, WATERSIDE_TERRAIN, HABITAT_TERRAIN, WILDS_TERRAIN, WILDS_PROPS, REGION_TERRAIN, REGION_PLANTS, TROPIC_PLANTS } from '../src/content/ids.ts';
import { growsOn } from '../src/core/roots.ts';
import { LANDSCAPES } from '../src/content/wilds.ts';
import { saveSim, loadSim } from '../src/sim/sim.ts';
import { terrainIndex, waterAt } from '../src/sim/world.ts';
import { facts } from '../src/sim/suitability.ts';
import { landscapeStroke } from '../src/ui/landscape-brush.ts';
import { landscapeMix, scatterMix } from '../src/ui/planting.ts';
import { PaintPlan } from '../src/ui/paint-plan.ts';
import { departments, itemOf, matches } from '../src/ui/catalogue.ts';
import { WATER_ID } from '../src/render/view-relief.ts';

test('Ground keeps the original save codes and all new water is shared between navigation, drawing and suitability', () => {
  assert.equal(terrainIndex('fresh'), 12);
  assert.equal(terrainIndex('salt'), 13);
  assert.equal(terrainIndex('shell_bed'), 31);
  assert.deepEqual(TERRAIN_IDS.slice(32), [...WILDS_TERRAIN,...REGION_TERRAIN,...HABITAT_TERRAIN,...WATERSIDE_TERRAIN,...PATAGONIA_TERRAIN,...BLOSSOM_TERRAIN]);
  const s = field(),
    e = yard(s, 10, 10, 6, 6);
  const tiles = e.tiles.slice(0, WILDS_TERRAIN.length);
  must(s, { type: 'terrain', terrain: 'swamp', tiles, soils: [...WILDS_TERRAIN] });
  const back = loadSim(saveSim(s)),
    w = back.state.world;
  for (const [i, id] of WILDS_TERRAIN.entries()) {
    const tile = tiles[i],
      base = soilType(id);
    assert.equal(TERRAIN_IDS[w.terrain[tile]], id);
    assert.equal(waterAt(w, tile), TERRAIN[base].water ?? null, id);
    assert.equal(WATER_ID[w.terrain[tile]], !!TERRAIN[base].water, id);
    assert.notEqual(base, id);
  }
  const ground = facts(back, back.state.exhibits[0]).ground;
  assert.deepEqual([ground.fresh, ground.salt, ground.snow, ground.mud, ground.scree, ground.reef], [3, 2, 2, 2, 2, 1]);
});

test('All landscape brushes are continuous, preview each soil, charge once per tile and undo in one step', () => {
  for (const land of LANDSCAPES) {
    const s = field({ seed: 608 }),
      w = s.state.world,
      before = saveSim(s);
    const tiles = box(s, 8, 8, 25, 23),
      cmd = landscapeStroke(s, land, tiles);
    assert.deepEqual(new Set(cmd.soils), new Set([...land.banks, land.pond]), land.name);
    const reverse = landscapeStroke(s, land, [...tiles].reverse());
    assert.deepEqual(reverse.soils!.reverse(), cmd.soils);
    const plan = new PaintPlan();
    plan.add(s, landscapeStroke(s, land, box(s, 8, 8, 17, 23)));
    plan.add(s, landscapeStroke(s, land, box(s, 20, 8, 13, 23)));
    const proposal = plan.command(s)!;
    assert.equal(proposal.tiles.length, tiles.length);
    plan.add(s, { type: 'terrain', terrain: 'clay', tiles: tiles.slice(1, 19) });
    plan.undo();
    assert.deepEqual(plan.command(s), proposal);
    assert.equal(
      s.preview(proposal).cost,
      cmd.soils!.reduce((sum, id) => sum + TERRAIN[id].cost, 0),
    );
    assert.equal(saveSim(s), before);
    must(s, proposal);
    assert.deepEqual(
      tiles.map((t) => TERRAIN_IDS[w.terrain[t]]),
      cmd.soils,
    );
    assert.ok(s.undo().ok);
    assert.ok(saveSim(s) === before);
  }
});

test('Landscape painting protects planted banks, paths, floating lilies and tanks', () => {
  const s = field(),
    w = s.state.world,
    tiles = box(s, 8, 8, 20, 20);
  const tree = tiles[0],
    lily = tiles[1],
    path = tiles[2];
  must(s, { type: 'terrain', terrain: 'swamp', tiles: [lily] });
  must(s, {
    type: 'prop',
    items: [
      { def: 'oak', x: 8.5, y: 8.5 },
      { def: 'water_lily', x: 9.5, y: 8.5 },
    ],
  });
  must(s, { type: 'path', path: 'brick', tiles: [path] });
  const tank = yard(s, 17, 18, 6, 6, 'tank_glass');
  for (const land of LANDSCAPES) {
    const cmd = landscapeStroke(s, land, tiles);
    assert.ok(!cmd.tiles.includes(path));
    must(s, cmd);
    assert.equal(waterAt(w, tree), null);
    assert.ok(waterAt(w, lily));
    assert.equal(
      tank.tiles.some((t) => waterAt(w, t)),
      false,
    );
    assert.equal(s.d.propsAt.get(tree)?.[0].def, 'oak');
    assert.equal(s.d.propsAt.get(lily)?.[0].def, 'water_lily');
  }
});

test('Tidal plants root in salt ponds and marine tanks, with the same limits for a mixed brush', () => {
  const s = field(),
    tiles = box(s, 10, 10, 8, 7),
    sea = yard(s, 19, 10, 7, 7, 'tank_glass');
  const plant = { type: 'prop' as const, items: [{ def: 'sea_palm' as const, x: 10.25, y: 10.25 }] };
  must(s, { type: 'terrain', terrain: 'reed_channel', tiles });
  assert.match(s.preview(plant).reason!, /saltwater/);
  must(s, { type: 'terrain', terrain: 'tide_pool', tiles });
  must(s, plant);
  const tank = { ...plant, items: [{ ...plant.items[0], x: 19.25 }] };
  assert.ok(s.preview(tank).ok);
  const mix = landscapeMix(LANDSCAPES[3]);
  const both = scatterMix(s, [...sea.tiles, ...tiles], mix, 95);
  assert.ok(both.some((p) => p.x >= 19 && PROPS[p.def].needs === 'tidal'));
  must(s, { type: 'setSalinity', exhibit: sea.id, salinity: 'fresh' });
  assert.match(s.preview(tank).reason!, /saltwater/);
  assert.ok(scatterMix(s, sea.tiles, mix, 95).every((p) => PROPS[p.def].needs !== 'tidal'));
  must(s, { type: 'terrain', terrain: 'swamp', tiles });
  assert.equal(s.d.propsAt.get(tiles[0])?.length ?? 0, 0);
  assert.ok(s.undo().ok);
  assert.equal(s.d.propsAt.get(tiles[0])?.[0].def, 'sea_palm');
});

test('All additions appear in the landscape filters and shop search', () => {
  for (const id of [...WILDS_PROPS,...REGION_PLANTS,...TROPIC_PLANTS]) {
    assert.ok(PROP_IDS.includes(id));
    const it = itemOf('r:' + id)!;
    assert.ok(
      LANDSCAPES.some((l) => departments(it).includes(l.group) && matches(it, l.group)),
      id,
    );
  }
  for (const id of [...WILDS_TERRAIN,...REGION_TERRAIN,...WATERSIDE_TERRAIN,...PATAGONIA_TERRAIN,...BLOSSOM_TERRAIN])
    assert.ok(
      LANDSCAPES.some((l) => matches(itemOf('t:' + id)!, l.group)),
      id,
    );
});

test('freshwater snowflakes float, sedge also grows on the bank and screw pines can extend into the sea',()=>{
  for(const id of ['screw_pine','umbrella_palm','water_snowflake'] as const){
    const p=PROPS[id];
    assert.ok(growsOn(p,'fresh'));
    assert.equal(growsOn(p,null),id!=='water_snowflake');
    assert.equal(growsOn(p,'salt'),id==='screw_pine');
    assert.ok(!growsOn(p,'fresh',true)&&!growsOn(p,'salt',true));
  }
});
