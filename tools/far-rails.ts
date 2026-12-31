// A way round the back for four exhibits that could be watched only from the front, where the far half was out of sight of every path.
// Opens each saved park as its building plan, adds the walks and windows with the ordinary tools and packs it again. Run it after
// tools/coast-redwood.ts, tools/wild-encounters.ts or tools/island-parks.ts:  node tools/run.mjs tools/far-rails.ts [directory]
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { PATH_IDS, SPECIES } from '../src/content/index.ts';
import { edgeTiles, idx, tileEdges } from '../src/core/grid.ts';
import type { BarrierId, Command, Sim } from '../src/core/types.ts';
import { openStore } from '../src/saves.ts';
import { sightings } from '../src/sim/exposure.ts';
import { editOpening, playOpening } from '../src/sim/opening.ts';
import { connected, NOTICE, viewSpotInfo } from '../src/sim/paths.ts';
import { loadSim, saveSim } from '../src/sim/sim.ts';
import { suitability } from '../src/sim/suitability.ts';
import { frontOpen } from '../src/ui/parts.ts';

type Point = [x: number, y: number];
interface Rail { name: string; walk?: Point[]; like?: Point; glass?: { barrier: BarrierId; sides: string; from: Point; to: Point }; benches?: Point[] }
const parks: Record<string, Rail[]> = {
  // Behind the bears, over the shoulder of the hill, with windows let into the rock.
  'coast-redwood': [{ name: 'Berry Hollow', walk: [[32, 30], [32, 16], [50, 16], [50, 31], [46, 31]], like: [44, 31],
    glass: { barrier: 'glass_wall', sides: 'NEW', from: [33, 17], to: [49, 25] }, benches: [[32, 22], [41, 16], [50, 24]] }],
  'wild-encounters': [{ name: 'Cretaceous Rise', walk: [[4, 20], [4, 7], [26, 7], [26, 20]], like: [4, 21], benches: [[4, 12], [15, 7], [26, 13]] }],
  // The walks on both sides ran past solid rock, and a short spur looks in from the back.
  'whale-coast': [{ name: 'Tiger Lagoon', walk: [[20, 50], [18, 50], [18, 49], [10, 49]], like: [21, 50], benches: [[16, 49]],
    glass: { barrier: 'reinforced_glass', sides: 'NEW', from: [5, 50], to: [19, 57] } },
    { name: 'Fossa Ridge', walk: [[41, 19], [41, 12]], like: [41, 20], benches: [[41, 14]] }],
};
/** Share of the time that somebody shows from some path, over the first part of a season. */
function shows(park: Sim, name: string): number {
  const s = loadSim(saveSim(park)), id = s.state.exhibits.find(e => e.name === name)!.id; let seen = 0, looks = 0;
  for (let t = 0; t < 2400; t++) {
    s.step(); if (t % 10) continue; looks++;
    if (viewSpotInfo(s, id).some(p => connected(s, p.tile) && sightings(s, p.x, p.y).some(q => q.animal.exhibit === id && q.clarity >= NOTICE))) seen++;
  }
  return seen / looks;
}

const dir = process.argv[2] ?? 'src/content', store = openStore();
for (const [file, rails] of Object.entries(parks)) {
  const at = join(dir, file + '.zoo.txt'), played = loadSim(await store.unpack(readFileSync(at, 'utf8'))), s = editOpening(played), w = s.state.world;
  const run = (cmd: Command) => { const o = s.apply(cmd); if (!o.ok) throw Error(JSON.stringify(cmd).slice(0, 160) + ' ' + o.reason); return o; };
  const before = new Map(rails.map(r => [r.name, shows(played, r.name)]));
  for (const { name, walk, like, glass, benches } of rails) {
    const e = s.state.exhibits.find(q => q.name === name); assert.ok(e, name);
    const gate = e.gate;
    if (walk) {
      const tiles: number[] = [];
      for (let i = 1; i < walk.length; i++) {
        const [ax, ay] = walk[i - 1], [bx, by] = walk[i], n = Math.max(Math.abs(bx - ax), Math.abs(by - ay));
        for (let k = 0; k <= n; k++) tiles.push(idx(w, ax + Math.sign(bx - ax) * k, ay + Math.sign(by - ay) * k));
      }
      const fresh = [...new Set(tiles)].filter(t => !w.path[t]);
      assert.ok(fresh.length, `${name} has its walk already`);
      run({ type: 'path', tiles: fresh, path: PATH_IDS[w.path[idx(w, ...like!)] - 1] });
      for (const t of tiles) assert.ok(connected(s, t), `${name}: no way to ${t % w.w}, ${Math.floor(t / w.w)}`);
    }
    if (glass) {
      const own = new Set(e.tiles), edges: number[] = [];
      for (const t of e.tiles) {
        const x = t % w.w, y = Math.floor(t / w.w); if (x < glass.from[0] || x > glass.to[0] || y < glass.from[1] || y > glass.to[1]) continue;
        tileEdges(w, x, y).forEach((edge, i) => { if (glass.sides.includes('NESW'[i]) && edgeTiles(w, edge).some(q => !own.has(q))) edges.push(edge); });
      }
      run({ type: 'barrier', barrier: glass.barrier, edges });
    }
    // Keepers go in where they did, on the near side.
    if (e.gate !== gate) run({ type: 'moveGate', exhibit: e.id, edge: gate });
    for (const [x, y] of benches ?? []) run({ type: 'building', def: 'bench', x, y, rot: 0 });
  }
  const text = await store.pack(saveSim(playOpening(s))), live = loadSim(await store.unpack(text));
  assert.equal(saveSim(editOpening(live)), saveSim(s));
  for (const a of live.state.animals) assert.ok(suitability(live, a).score >= 90, `${a.name} the ${SPECIES[a.species].name}: ${suitability(live, a).score}`);
  for (const b of live.state.buildings) assert.ok(frontOpen(live, b), b.def);
  for (const { name } of rails) {
    const now = shows(live, name); console.log(`${file}, ${name}: somebody shows ${(100 * before.get(name)!).toFixed(1)}% of the time before, ${(100 * now).toFixed(1)}% now`);
    assert.ok(now >= 0.97, name);
  }
  writeFileSync(at, text + '\n');
}
