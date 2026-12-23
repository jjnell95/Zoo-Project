import test from 'node:test';
import assert from 'node:assert/strict';
import { Bench } from './fixture-animals.ts';
import type { BuildingId, PropId, SpeciesId, TerrainId } from '../src/core/types.ts';
import { BUILDINGS, PROP_IDS, PROPS, SPECIES } from '../src/content/index.ts';
import { spawnAnimal } from '../src/sim/animals.ts';
import { forecast, likedToys, shelterUnits, suitability } from '../src/sim/suitability.ts';

/** Build what the card asks for: right size, right ground, right planting, somewhere to sleep, three things to do. */
function ideal(id: SpeciesId, b = new Bench(60, 60)) {
  const sp = SPECIES[id], n = Math.max(1, sp.groupMin), tank = sp.water === 'aquatic', need = sp.space + sp.spaceEach * (n - 1), side = Math.max(5, Math.ceil(Math.sqrt(need)) + 1);
  const ex = b.yard(5, 5, side, side, tank ? 'tank_glass' : 'moat');
  let at = 0;
  for (const [t, share] of Object.entries(sp.terrain) as [TerrainId, number][]) { const k = Math.round(share * ex.tiles.length); b.paint(ex.tiles.slice(at, at + k), t); at += k; }
  if (at < ex.tiles.length) b.paint(ex.tiles.slice(at), (Object.entries(sp.terrain) as [TerrainId, number][]).sort((p, q) => q[1] - p[1])[0][0]);
  const place = (i: number) => { const t = ex.tiles[(i * 7 + 3) % ex.tiles.length]; return [t % 60 + 0.5, Math.floor(t / 60) + 0.5] as const; };
  const biome = sp.biome === 'polar' && tank ? 'coast' : sp.biome;
  const plants = PROP_IDS.filter(p => PROPS[p].kind !== 'rock' && PROPS[p].kind !== 'garden' && PROPS[p].biomes.includes(biome) && (PROPS[p].needs === 'tank') === tank && PROPS[p].needs !== 'water').sort((p, q) => PROPS[q].cover - PROPS[p].cover);
  const rock = PROP_IDS.find(p => PROPS[p].kind === 'rock' && PROPS[p].biomes.includes(biome)) ?? 'boulder';
  let i = 0;
  if (plants.length) for (let c = 0; c < sp.foliage * ex.tiles.length - 0.1; i++) { const p: PropId = plants[i % Math.min(2, plants.length)]; b.prop(p, ...place(i)); c += PROPS[p].cover; }
  for (let r = 0; r < Math.round(sp.rocks * ex.tiles.length / 10); r += PROPS[rock].size) b.prop(rock, ...place(i++));
  for (let r = 0; r < sp.relief; r++) b.state.world.heights[(8) * 61 + 8] = 2 + Math.ceil(sp.relief);
  const roof = (['lean_to', 'rock_den', 'heated_house', 'nest_platform', 'great_barn'] as BuildingId[]).filter(k => sp.shelter.includes(BUILDINGS[k].shelter!)).sort((p, q) => BUILDINGS[q].capacity! - BUILDINGS[p].capacity!)[0];
  if (roof) for (let have = 0, k = 0; have < shelterUnits(sp) * n; have += BUILDINGS[roof].capacity!, k++) b.building(roof, 5 + k * BUILDINGS[roof].w, 5);
  likedToys(id).slice(0, 3).forEach((k, j) => b.building(k, 5 + j * 2, 5 + side - 2));
  if (tank && sp.salinity) ex.salinity = sp.salinity;
  b.rebuild();
  for (let k = 0; k < n; k++) spawnAnimal(b, id, k % 3 ? 'f' : 'm', ...place(k * 3 + 1));
  return { b, ex, a: b.state.animals[0] };
}
const VARIED: SpeciesId[] = ['zebra', 'giraffe', 'lion', 'elephant', 'okapi', 'red_panda', 'snow_leopard', 'penguin', 'kangaroo', 'gray_wolf', 'gorilla', 'flamingo', 'capybara', 'giant_tortoise', 'polar_bear', 'dolphin', 'beluga', 'octopus', 'reef_shark', 'sea_otter', 'triceratops', 'diplodocus', 'dodo', 'thylacine'];
for (const id of VARIED) test(`an ideal exhibit for ${id} scores above 90`, () => {
  const { b, a } = ideal(id), s = suitability(b, a);
  assert.ok(s.score > 90, `${id} ${s.score.toFixed(1)}: ${s.parts.filter(p => p.score < 90).map(p => `${p.key} ${p.score.toFixed(0)} ${p.advice}`).join(' | ')}`);
  assert.ok(Math.abs(s.parts.reduce((n, p) => n + p.weight, 0) - 100) < 1e-6);
});
test('every species scores and gives advice in a bare lawn', () => {
  for (const id of Object.keys(SPECIES) as SpeciesId[]) {
    const b = new Bench(), ex = b.yard(5, 5, 4, 4, 'split_rail'), f = forecast(b, ex.id, id);
    assert.ok(f.score >= 0 && f.score < 80 && f.parts.length > 5, `${id} ${f.score}`);
    for (const p of f.parts) {
      assert.ok(Number.isFinite(p.score) && p.score >= 0 && p.score <= 100, `${id} ${p.key} ${p.score}`);
      if (p.score < 75) assert.match(p.advice, /^[A-Z].*[.!]$/, `${id} ${p.key}: "${p.advice}"`); else assert.equal(p.advice, '');
      assert.ok(!/undefined|NaN|\u2014|\s\s/.test(p.advice), p.advice);
    }
  }
});
test('forecast before buying matches the score after', () => {
  const { b, ex, a } = ideal('zebra');
  b.state.animals.length = 0;
  const before = forecast(b, ex.id, 'zebra', 3).score;
  for (let i = 0; i < 3; i++) spawnAnimal(b, 'zebra', 'f', 8, 8 + i);
  assert.ok(Math.abs(before - suitability(b, b.state.animals[0]).score) < 1e-9);
  assert.equal(suitability(b, { ...a, exhibit: 0 }).score, 0);
  assert.equal(forecast(b, 9999, 'zebra').parts.length, 0);
});
test('advice names quantities and things on sale', () => {
  const b = new Bench(), ex = b.yard(5, 5, 6, 5, 'split_rail'), a = spawnAnimal(b, 'zebra', 'f', 7, 7), say = (k: string) => suitability(b, a).parts.find(p => p.key === k)!.advice;
  assert.match(say('terrain'), /^The zebra would like about 23 more tiles of savanna grass and about six of red dirt, and less grass\.$/);
  assert.equal(say('social'), 'The zebra is lonely. Adopt two more to keep it company.');
  assert.match(say('enrichment'), /^The zebra would like something to play with\. Try a salt lick/);
  assert.match(say('shelter'), /wooden shelter/);
  b.building('lean_to', 5, 5); b.rebuild();
  assert.equal(say('shelter'), '');
  assert.ok(ex.tiles.length === 30);
});
test('hunters, strangers and friends next door', () => {
  const b = new Bench(), ex = b.yard(5, 5, 12, 12, 'moat', 'savanna'), z = spawnAnimal(b, 'zebra', 'f', 7, 7), part = () => suitability(b, z).parts.find(p => p.key === 'company');
  assert.equal(part(), undefined);
  const o = spawnAnimal(b, 'ostrich', 'f', 9, 9); assert.equal(part()!.score, 100);
  o.species = 'penguin'; assert.equal(part()!.score, 55);
  o.species = 'lion'; assert.equal(part()!.score, 0); assert.match(part()!.advice, /lions/);
  assert.ok(ex.id > 0);
});
test('a tank wants the right water', () => {
  const { b, ex, a } = ideal('dolphin'), w = () => suitability(b, a).parts.find(p => p.key === 'water')!;
  assert.equal(w().score, 100);
  ex.waterQuality = 40; assert.match(w().advice, /water filter/);
  ex.waterQuality = 100; ex.salinity = 'fresh'; assert.match(w().advice, /salt water/);
});
