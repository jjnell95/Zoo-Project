import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { SURFACES } from '../src/render/surface-data.ts';
import { barrierShape, buildingShape, Stuff } from '../src/render/view-objects.ts';
import { surfaceOf } from '../src/render/surface-tag.ts';
import { Shade } from '../src/render/view-shade.ts';

function paintCodes(g: THREE.BufferGeometry) {
  const tag = g.getAttribute('aGlow'),
    result = new Set<number>();
  for (let i = 0; i < tag.count; i += 3) {
    const code = tag.getX(i);
    assert.ok(code <= 0 && Number.isInteger(code));
    assert.equal(tag.getX(i + 1), code);
    assert.equal(tag.getX(i + 2), code);
    if (surfaceOf(code)) result.add(surfaceOf(code));
  }
  return result;
}

test('each face carries one material and the wood grain follows upright posts and horizontal rails', () => {
  const layers = Object.values(SURFACES);
  for (const [i, [layer, , spread]] of layers.entries()) {
    assert.ok(layer === i && layer < 32 && spread > 0);
  }
  const beam = SURFACES.rough_wood[0];
  const timber = paintCodes(barrierShape('heavy_timber', false).body);
  assert.ok(timber.has(beam) && timber.has(beam + 32));
  const shed = buildingShape('heated_house');
  const house = paintCodes(shed.body);
  assert.ok(house.has(beam) && house.has(beam + 64));
  assert.ok(house.has(SURFACES.roof_slates_03[0]));
  assert.ok(house.has(SURFACES.stacked_stone_wall[0]));
  assert.ok(shed.glow && shed.glow.getAttribute('aGlow').array.every((n) => n === 1));
  const bluff = paintCodes(barrierShape('rock_bluff',false).body);
  assert.ok(bluff.has(SURFACES.rock_boulder_cracked[0]) && bluff.has(SURFACES.leafy_grass[0]));
  const mud = paintCodes(buildingShape('mud_wallow').body);
  for (const surface of ['brown_mud', 'leafy_grass', 'rock_boulder_cracked'] as const)
    assert.ok(mud.has(SURFACES[surface][0]), surface);
  const den = paintCodes(buildingShape('rock_den').body);
  assert.ok(den.has(SURFACES.rock_boulder_cracked[0]) && den.has(SURFACES.leafy_grass[0]));
});

test('the catalog writes alpha on clear backgrounds, while the park keeps the canvas opaque', () => {
  const shade = new Shade();
  const world = new Stuff(shade),
    catalog = new Stuff(shade, true);
  for (const kind of ['plant', 'solid'] as const) {
    assert.equal(world[kind].blending, THREE.CustomBlending);
    assert.equal(catalog[kind].blending, THREE.NormalBlending);
    assert.notEqual(catalog[kind].customProgramCacheKey(), world[kind].customProgramCacheKey());
  }
  catalog.dispose();
  world.dispose();
  shade.dispose();
});
