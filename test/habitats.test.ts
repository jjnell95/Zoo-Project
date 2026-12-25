import test from 'node:test';
import assert from 'node:assert/strict';
import { hash, land, ok } from './core-util.ts';
import { BARRIERS, BUILDINGS, PROPS, SPECIES, SPECIES_IDS, TERRAIN_IDS, TERRAIN } from '../src/content/index.ts';
import { edgeTiles, idx } from '../src/core/grid.ts';
import { habitatFor, starterGroup } from '../src/sim/habitats.ts';
import { layout } from '../src/sim/layout.ts';
import { groundOf, wallsOf } from '../src/sim/animal-nav.ts';
import { holds } from '../src/sim/animal-escape.ts';
import { forecast } from '../src/sim/suitability.ts';
import { loadSim } from '../src/sim/sim.ts';
import { buildingTiles } from '../src/sim/derive.ts';
import type { HabitatCommand } from '../src/core/types.ts';

const pattern: HabitatCommand = { type: 'habitat', species: 'zebra', x: 20, y: 20, variation: 0, style: 'natural' };
function plot() {
  const s = land({ size: [48, 48] });
  s.state.world.heights.fill(2);
  return s;
}

test('All three habitat styles enclose a suitable home for every species and undo as one edit', () => {
  const s = plot(), before = hash(s), w = s.state.world;
  for (const species of SPECIES_IDS) for (const style of ['box', 'natural', 'reserve'] as const) {
    const cmd = { ...pattern, species, style, variation: SPECIES_IDS.indexOf(species) }, sp = SPECIES[species], msg = species + ' ' + style;
    const p = s.preview(cmd);
    assert.ok(p.ok && p.cost > 0, msg + ' ' + p.reason);
    assert.ok(hash(s) === before, 'preview mutated ' + msg);
    const balance = s.state.money, o = ok(s, cmd);
    assert.equal(o.cost, p.cost);
    assert.equal(s.state.money, balance - o.cost);
    assert.equal(s.state.exhibits.length, 1);
    const e = s.state.exhibits[0];
    assert.equal(e.tank, sp.water === 'aquatic', msg);
    assert.ok(e.tiles.includes(idx(w, cmd.x, cmd.y)), msg);
    assert.ok(e.tiles.length >= sp.space + (starterGroup(sp) - 1) * sp.spaceEach, msg);
    assert.ok(holds(s, e.id, species).ok, msg);
    for (const b of s.state.buildings) if (BUILDINGS[b.def].place !== 'grounds') {
      for (const t of buildingTiles(w, b)) {
        assert.equal(s.d.exhibitAt[t], e.id, msg);
        assert.equal(s.d.buildingAt[t], b.id, msg);
        assert.equal(TERRAIN[TERRAIN_IDS[w.terrain[t]]].water, undefined, msg);
      }
    }
    assert.ok(forecast(s, e.id, sp.id, sp.groupMin).score >= 90, msg + ' with the smallest group');
    const fit = forecast(s, e.id, sp.id, starterGroup(sp));
    assert.ok(fit.score >= 90, msg + ' scores ' + fit.score);
    assert.ok(s.undo().ok);
    assert.ok(hash(s) === before, 'undo ' + msg);
  }
});

test('A planned fence still holds its adults after five points of ordinary wear', () => {
  const s = plot();
  for (const species of SPECIES_IDS) for (const style of ['box', 'natural', 'reserve'] as const) {
    const { fence } = habitatFor(s, { ...pattern, species, style });
    assert.ok(fence && BARRIERS[fence].strength * 0.95 >= SPECIES[species].force, species + ' ' + style);
  }
  ok(s, { ...pattern, species: 'spinosaurus', style: 'box' });
  s.state.world.barrierCond.fill(95);
  assert.ok(holds(s, s.state.exhibits[0].id, 'spinosaurus').ok);
});

test('Plans stay put when moved, can be shuffled, and support adoption and saving', () => {
  const s = plot();
  for (const species of ['zebra', 'dolphin', 'tyrannosaurus', 'elasmosaurus'] as const) {
    const cmd = { ...pattern, species }, d = habitatFor(s, cmd);
    assert.deepEqual(d.ground.map(t => t.soil), habitatFor(s, { ...cmd, x: cmd.x - 1 }).ground.map(t => t.soil));
    assert.notDeepEqual(d.plants, habitatFor(s, { ...cmd, variation: 4 }).plants);
  }
  ok(s, { ...pattern, species: 'dolphin' });
  ok(s, { type: 'buyAnimal', species: 'dolphin', x: 20.5, y: 20.5, sex: 'f' });
  const back = loadSim(hash(s));
  assert.equal(back.state.exhibits[0].tank, true);
  assert.equal(back.d.animalsIn(back.state.exhibits[0].id)[0].species, 'dolphin');
  assert.equal(back.state.props.length, s.state.props.length);
});

test('Refused habitats leave money, paths, neighbors, research and the undo stack alone', () => {
  const s = plot(), w = s.state.world;
  const decline = (cmd: HabitatCommand, why: RegExp) => {
    const before = hash(s), undo = s.canUndo(), o = s.apply(cmd);
    assert.equal(o.ok, false); assert.match(o.reason!, why);
    assert.ok(hash(s) === before); assert.equal(s.canUndo(), undo);
  };
  decline({ ...pattern, x: 0 }, /outside/);
  decline({ ...pattern, variation: NaN }, /Choose/);
  s.state.money = 1;
  decline(pattern, /cost|need|enough|afford/i);
  s.state.money = 50000;
  ok(s, { type: 'path', tiles: [idx(w, 19, 20)], path: 'brick' });
  decline(pattern, /paths/);
  s.undo();
  ok(s, pattern);
  decline({ ...pattern, x: 25 }, /fences|buildings/);
  s.undo();
  s.state.fossils.tyrannosaurus = 30;
  decline({ ...pattern, species: 'tyrannosaurus' }, /fossils/);
});

test('A group moves in on the previewed tiles at the quoted price, or nobody moves in', () => {
  for (const species of SPECIES_IDS) {
    const sp = SPECIES[species], n = starterGroup(sp);
    if (n < 2) continue;
    const s = plot(), command = { type: 'buyAnimal', species, x: 20.5, y: 20.5, sex: 'f', group: true } as const;
    ok(s, { ...pattern, species });
    const balance = s.state.money, before = hash(s), quote = s.preview(command);
    assert.ok(quote.ok && quote.spots?.length === n, species);
    assert.ok(hash(s) === before);
    assert.equal(quote.cost, sp.cost * n);
    s.state.money = quote.cost - 1;
    assert.equal(s.apply(command).ok, false);
    assert.equal(s.state.animals.length, 0);
    s.state.money = balance;
    const result = ok(s, command);
    assert.equal(result.created?.length, n);
    assert.equal(balance - s.state.money, quote.cost);
    assert.deepEqual(s.state.animals.map(a => ({ x: a.x, y: a.y })), quote.spots);
    assert.equal(new Set(s.state.animals.map(a => a.x + '/' + a.y)).size, n);
    assert.equal(new Set(s.state.animals.map(a => a.sex)).size, 2);
    assert.ok(s.state.animals.every(a => a.exhibit === s.state.exhibits[0].id), species);
    if (sp.groupMax < n * 2) assert.equal(s.preview(command).ok, false);
  }
});

test('Turning a plan moves the shelter footprints, hill, shoreline and vegetation together', () => {
  const s = plot(), w = s.state.world, before = hash(s);
  for (const species of ['ibex', 'elephant', 'red_panda', 'whale_shark', 'tyrannosaurus', 'zebra'] as const) {
    const plan = { ...pattern, species, style: 'reserve' as const, variation: 31 }, first = habitatFor(s, plan);
    if (species === 'ibex') assert.equal(Math.max(...first.hill.map(v => v.level)), 2 + SPECIES.ibex.relief);
    if (species === 'whale_shark') assert.deepEqual(first.hill, []);
    const amount = s.preview(plan).cost;
    for (const rot of [0, 1, 2, 3] as const) {
      const cmd = { ...plan, rot }, p = habitatFor(s, cmd);
      assert.equal(p.width, rot % 2 ? first.depth : first.width);
      assert.equal(p.depth, rot % 2 ? first.width : first.depth);
      assert.equal(ok(s, cmd).cost, amount);
      const e = s.state.exhibits[0], tiles = new Set(e.tiles);
      for (const { x, y, soil } of p.ground) {
        assert.ok(tiles.has(idx(w, x, y)));
        assert.equal(TERRAIN_IDS[w.terrain[idx(w, x, y)]], soil);
      }
      for (const v of p.hill) {
        assert.equal(w.heights[v.y * (w.w + 1) + v.x], v.level);
        for (const dx of [0, -1]) for (const dy of [0, -1]) assert.ok(tiles.has(idx(w, v.x + dx, v.y + dy)));
      }
      for (const a of p.plants) assert.ok(tiles.has(idx(w, Math.floor(a.x), Math.floor(a.y))));
      for (const b of p.structures) {
        assert.equal(b.rot, rot);
        for (const t of buildingTiles(w, b)) {
          assert.ok(tiles.has(t));
          assert.ok(s.d.buildingAt[t]);
          assert.ok(!TERRAIN[TERRAIN_IDS[w.terrain[t]]].water);
        }
      }
      assert.ok(s.undo().ok);
      assert.ok(hash(s) === before);
    }
  }
});

test('Planned tanks can install a water filter once, share it nearby and undo the whole purchase', () => {
  const s = plot(), w = s.state.world, before = hash(s);
  const cmd = { ...pattern, species: 'dolphin', filter: true } as const;
  const cost = s.preview({ ...cmd, filter: false }).cost;
  const p = habitatFor(s, cmd), pump = p.filter;
  assert.ok(typeof pump === 'object');
  assert.ok(hash(s) === before);
  assert.equal(s.preview(cmd).cost, cost + BUILDINGS.filtration_plant.cost);
  const o = ok(s, cmd);
  assert.equal(o.cost, cost + BUILDINGS.filtration_plant.cost);
  const pumps = () => s.state.buildings.filter(b => b.def === 'filtration_plant');
  assert.equal(pumps().length, 1);
  for (const t of buildingTiles(w, pump)) {
    assert.equal(s.d.exhibitAt[t], 0);
    assert.equal(s.d.buildingAt[t], pumps()[0].id);
  }
  const arrival = { type: 'buyAnimal', species: 'dolphin', group: true, x: 20.5, y: 20.5, sex: 'f' } as const;
  assert.equal(s.preview(arrival).reason, undefined);
  const adjoining = { ...cmd, x: cmd.x + p.width + 2 };
  assert.equal(habitatFor(s, adjoining).filter, 'shared');
  assert.equal(s.preview(adjoining).cost, s.preview({ ...adjoining, filter: false }).cost);
  ok(s, adjoining);
  assert.equal(pumps().length, 1);
  assert.ok(s.undo().ok);
  assert.ok(s.undo().ok);
  assert.ok(hash(s) === before);
  ok(s, { ...cmd, filter: false });
  assert.equal(pumps().length, 0);
  assert.match(s.preview(arrival).reason!, /water filter/);
});

test('A tank filter leaves existing paths untouched and is optional on a crowded site', () => {
  const s = plot(), w = s.state.world, cmd = { ...pattern, species: 'mosasaurus', filter: true } as const;
  const { width, depth } = habitatFor(s, cmd);
  const left = cmd.x - (width >> 1), top = cmd.y - (depth >> 1);
  const tiles: number[] = [];
  for (let x = left - 2; x <= left + width + 1; x++)
    for (let y = top - 2; y <= top + depth + 1; y++)
      if (x === left - 2 || x === left + width + 1 || y === top - 2 || y === top + depth + 1) tiles.push(idx(w, x, y));
  ok(s, { type: 'path', tiles, path: 'brick' });
  const crowded = hash(s);
  assert.equal(habitatFor(s, cmd).filter, 'blocked');
  assert.match(s.apply(cmd).reason!, /filter/);
  assert.ok(hash(s) === crowded);
  ok(s, { ...cmd, filter: false });
  assert.ok(tiles.every(t => w.path[t]));
});

test('adjustable boxes keep room for the whole family and work in every direction', () => {
  const s = plot();
  for (const species of ['brachiosaurus', 'megalodon', 'zebra', 'koala'] as const) {
    const sp = SPECIES[species];
    for (const boxWidth of [5, 8, 12, 19, 24]) for (const rot of [0, 1, 2, 3] as const) {
      const cmd = { ...pattern, species, style: 'box' as const, boxWidth, rot };
      const plan = habitatFor(s, cmd);
      assert.equal(rot % 2 ? plan.depth : plan.width, boxWidth);
      assert.ok(plan.ground.length >= sp.space + (starterGroup(sp) - 1) * sp.spaceEach);
      const p = s.preview(cmd);
      assert.ok(p.ok, species + ' ' + p.reason);
      const edit = s.apply(cmd);
      assert.ok(edit.ok && edit.cost === p.cost);
      assert.equal(s.state.exhibits[0].tiles.length, plan.ground.length);
      assert.ok(s.undo().ok);
    }
  }
  for (const boxWidth of [0, 4, 8.5, NaN, 25, 1000000]) {
    assert.equal(s.apply({ ...pattern, style: 'box', boxWidth }).ok, false);
  }
});

test('Every shelter in a planned habitat opens on free ground inside it, and the advice finds nothing wrong with the layout', () => {
  const s = plot(), w = s.state.world, wrong: string[] = [];
  // The biggest animals need several shelters, so more of their layouts are tried, and each of those is turned all four ways.
  for (const species of SPECIES_IDS) if (SPECIES[species].water !== 'aquatic') for (const style of ['box', 'natural', 'reserve'] as const) {
    const big = SPECIES[species].size > 1.9;
    for (let n = 0; n < (big ? 32 : 4); n++) {
      const variation = big ? n >> 2 : n, rot = (n % 4) as 0 | 1 | 2 | 3, name = [species, style, variation, rot].join(' ');
      ok(s, { ...pattern, species, style, variation, rot });
      const e = s.state.exhibits[0], inside = new Set(e.tiles), taken = new Set<number>();
      for (const b of s.state.buildings) if (b.def !== 'mud_wallow') for (const t of buildingTiles(w, b)) taken.add(t);
      for (const p of s.state.props) if (PROPS[p.def].kind === 'rock' && PROPS[p.def].size === 2) taken.add(idx(w, Math.floor(p.x), Math.floor(p.y)));
      const open = (t: number) => inside.has(t) && !taken.has(t) && !TERRAIN[TERRAIN_IDS[w.terrain[t]]].water;
      for (const b of s.state.buildings) if (BUILDINGS[b.def].shelter && !wallsOf(w, b).front.some(k => edgeTiles(w, k).some(open))) wrong.push(name + ': ' + b.def + ' is blocked');
      for (const f of layout(s, e.id)) if (f.key !== 'quiet') wrong.push(name + ': ' + f.text);
      s.undo();
    }
  }
  assert.deepEqual(wrong, []);
});

test('A planned habitat hardly ever leaves a nook that animals can only reach through a toy or a climbing pole', () => {
  const s = plot(), wrong: string[] = []; let n = 0;
  for (const species of ['siamang', 'spider_monkey', 'golden_lion_tamarin', 'crested_porcupine', 'chimpanzee', 'impala'] as const) for (const style of ['box', 'natural', 'reserve'] as const) for (let variation = 0; variation < 8; variation++) {
    ok(s, { ...pattern, species, style, variation }); n++; const { over } = groundOf(s);
    for (const b of s.state.buildings) if (BUILDINGS[b.def].enrich && buildingTiles(s.state.world, b).some(t => over[t])) wrong.push([species, style, variation, b.def].join(' '));
    s.undo();
  }
  assert.ok(wrong.length <= n * 0.05, `${wrong.length} of ${n}: ${wrong.join(', ')}`);
});
