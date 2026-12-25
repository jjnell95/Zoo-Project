// Treetop Walk: four homes on ropes along the north shore of Lakeside Wildlife Park. Opens the saved park, builds them with the
// ordinary tools and packs it again. Run after tools/lakeside.ts:  node tools/run.mjs tools/treetop-walk.ts
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { SPECIES } from '../src/content/index.ts';
import { idx } from '../src/core/grid.ts';
import { hash2 } from '../src/core/rng.ts';
import type { BuildingId, Command, PropId, Rot, SpeciesId, StaffRole } from '../src/core/types.ts';
import { openStore } from '../src/saves.ts';
import { starterGroup } from '../src/sim/habitats.ts';
import { connected, viewSpots } from '../src/sim/paths.ts';
import { loadSim, saveSim } from '../src/sim/sim.ts';
import { suitability } from '../src/sim/suitability.ts';
import { groves } from '../src/sim/treetops.ts';
import { frontOpen } from '../src/ui/parts.ts';

const FILE = process.argv[2] || 'src/content/lakeside.zoo.txt';
const s = loadSim(await openStore().unpack(readFileSync(FILE, 'utf8'))), w = s.state.world, at = (x: number, y: number) => idx(w, x, y);
const run = (cmd: Command) => { const o = s.apply(cmd); if (!o.ok) throw Error(JSON.stringify(cmd).slice(0, 144) + ' ' + o.reason); };
assert.ok(!s.state.animals.some(a => a.species === 'siamang'), 'The walk is there already');

// A boardwalk along the shore, from one avenue to the other on each side of the middle.
for (const [x0, x1] of [[38, 63], [66, 88]]) run({ type: 'path', path: 'boardwalk', tiles: Array.from({ length: x1 - x0 + 1 }, (_, i) => at(x0 + i, 48)).filter(t => !w.path[t]) });
const homes: [SpeciesId, number, string][] = [['siamang', 44, 'Siamang Ropes'], ['golden_lion_tamarin', 56, 'Tamarin Lookout'], ['two_toed_sloth', 71, 'Slow Lane'], ['spider_monkey', 82, 'Spider Monkey Heights']];
for (const [species, middle, name] of homes) {
  const sp = SPECIES[species]; let done = false, x = middle;
  for (let n = 0; n < 240 && !done; n++) for (const y of [44, 43]) {
    const variation = n >> 2; x = middle + [0, -1, 1, -2][n & 3];
    const cmd: Command = { type: 'habitat', species, style: 'reserve', x, y, rot: 2, variation }; if (!s.preview(cmd).ok) continue;
    run(cmd); const e = s.d.byId.exhibit(s.d.exhibitAt[at(x, y)])!;
    if (viewSpots(s, e.id).filter(t => connected(s, t)).length >= 6 && groves(s, e.id)[0].length >= 4) { run({ type: 'rename', ref: { type: 'exhibit', id: e.id }, name }); run({ type: 'buyAnimal', species, x: x + 0.5, y: y + 0.5, sex: 'f', group: true }); done = true; break; }
    s.undo();
  }
  assert.ok(done, `No room for ${species}`); const e = s.d.byId.exhibit(s.state.animals.at(-1)!.exhibit)!, kin = s.d.animalsIn(e.id); assert.ok(kin.length >= starterGroup(sp));
  const spots = viewSpots(s, e.id).filter(t => connected(s, t)), t = spots[spots.length >> 1];
  run({ type: 'hire', role: 'keeper' as StaffRole, x: t % w.w + 0.5, y: Math.floor(t / w.w) + 0.5 }); run({ type: 'assign', staff: s.state.staff.at(-1)!.id, exhibits: [e.id] });
}
const free = (x: number, y: number) => { const t = at(x, y); return !w.path[t] && !s.d.exhibitAt[t] && !s.d.buildingAt[t] && !s.d.propsAt.get(t)?.length; };
const mix: PropId[] = ['heliconia', 'elephant_ear', 'maidenhair', 'hibiscus', 'caladium', 'rain_orchid', 'traveller_palm'];
for (let y = 40; y < 50; y++) for (let x = 38; x < 89; x++) if (free(x, y) && hash2(x, y, 77) < 0.42) { const cmd: Command = { type: 'prop', items: [{ def: mix[Math.floor(hash2(x, y, 78) * mix.length)], x: x + 0.5, y: y + 0.5 }] }; if (s.preview(cmd).ok) run(cmd); }
for (const [i, x] of [41, 47, 53, 59, 69, 75, 80, 85].entries()) { const cmd: Command = { type: 'building', def: (['bench', 'trail_sign', 'bench', 'bin'] as BuildingId[])[i % 4], x, y: 48, rot: (i % 4) as Rot }; if (s.preview(cmd).ok) run(cmd); }

const saved = saveSim(s), park = loadSim(saved);
park.state.world.path.forEach((p, t) => { if (p) assert.ok(connected(park, t), String(t)); });
for (const a of park.state.animals) assert.ok(suitability(park, a).score >= 90, a.species + ' ' + suitability(park, a).score);
for (const b of park.state.buildings) assert.ok(frontOpen(park, b), b.def);
for (const e of park.state.exhibits) assert.ok(viewSpots(park, e.id).length >= 3, e.name);
console.log(park.state.animals.length, 'animals in', park.state.exhibits.length, 'habitats with', park.state.staff.length, 'staff');
writeFileSync(FILE, (await openStore().pack(saved)) + '\n');
