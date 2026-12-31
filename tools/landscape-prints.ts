// Regenerate the portable pieces from the same parks and habitat trials
// used for the pictures. Run after alder-bend.ts and district-walk.ts.
// With --islands, export the 21 island plans from the habitat designer.
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Area, Blueprint } from '../src/core/blueprint.ts';
import type { Sim, SpeciesId } from '../src/core/types.ts';
import { ISLAND_ANIMALS, type IslandAnimal } from '../src/content/ids.ts';
import { naturePlan } from '../src/sim/nature-plans.ts';
import { SANDBOX, SPECIES, TERRAIN_IDS } from '../src/content/index.ts';
import { blankPlot } from '../src/content/creative.ts';
import { openStore } from '../src/saves.ts';
import { createSim, loadSim } from '../src/sim/sim.ts';
import { takeArea, turnPrint } from '../src/sim/blueprint.ts';
import { printCode, readPrintCode } from '../src/sim/blueprint-code.ts';
import { habitatPrint, newEnclosure } from '../src/sim/habitat-print.ts';
import { tryExhibit } from '../src/sim/exhibit-trial.ts';
import { printFile, starters } from '../src/ui/blueprints.ts';

const islands = process.argv.includes('--islands');
const out = process.argv.slice(2).find(s=>s!=='--islands') || (islands?'dist/island-prints':'dist/nature-prints');
const store = openStore();
async function open(name: string) {
  return loadSim(await store.unpack(readFileSync('docs/' + name + '.zoo.txt', 'utf8').trim()));
}
function garden(park: Sim, area: Area, name: string, plantingOnly = false): Blueprint {
  // Preserve the empty channel too. The most common ground in a river
  // cutout can be water, which a garden copy would treat as background.
  const piece = takeArea(park, area, plantingOnly ? 'garden' : 'all');
  assert.ok(typeof piece !== 'string', name + ' ' + piece);
  assert.ok(piece.print.plants.length > 0);
  assert.equal(piece.print.fence.length + piece.print.stands.length + piece.print.rooms.length, 0);
  if (!plantingOnly) {
    assert.ok(piece.print.rise?.some(level => level > 0));
    assert.equal(piece.print.soil.length, area.w * area.h);
    assert.ok(piece.print.soil.every(Boolean));
  }
  return { ...piece.print, name };
}
const land = () => createSim({ scenario: blankPlot(SANDBOX), zooName: 'Glade', size: [56,56], freeBuild: true, allResearch: true });
const sample = createSim({ scenario: { ...SANDBOX, setup: undefined }, zooName: 'Garden', allResearch: true, freeBuild: true, size: [56,56] });
function trial(id: SpeciesId, name: string): Blueprint {
  const result = habitatPrint(sample, newEnclosure(sample, id));
  assert.ok(result, id);
  return { ...result.print, name };
}
const district = (name: string) => starters().find(s => s.print.name === name)!.print;
function island(id:IslandAnimal):Blueprint {
  const result = habitatPrint(sample,naturePlan(sample,id));
  assert.ok(result,id);
  return {...result.print,name:SPECIES[id].name};
}
const river = !islands && await open('Alder-Bend'), gardens = !islands && await open('Three-Gardens');
const pieces = river && gardens ? [
  garden(river, { x:15, y:28, w:24, h:22 }, 'Alder Bend'),
  district('Sunbird Square'),
  garden(gardens, { x:29, y:49, w:28, h:16 }, 'Wooded Creek'),
  district('Iris Bend'),
  garden(gardens, { x:37, y:66, w:8, h:8 }, 'Willow Grove', true),
  district('Tiger Hollow'),
  trial('tiger', 'Tiger Ledge'),
  trial('pallas_cat', 'Snowy Outcrop'),
  trial('siamang', 'Siamang Crossing'),
  trial('giraffe', 'Giraffe Browse'),
  trial('penguin', 'Penguin Pool'),
  trial('capybara', 'Capybara Pond'),
] : ISLAND_ANIMALS.map(island);

mkdirSync(out, { recursive:true });
const catalog = pieces.map(p => {
  const file = printFile(p.name);
  const print = readPrintCode(printCode(p));
  assert.ok(typeof print !== 'string', p.name + ' ' + print);
  // The decoder orders the props by tile, which also fixes the order of the palette.
  const code = printCode(print);
  assert.deepEqual(readPrintCode(code), print);
  assert.deepEqual(print.soil, p.soil);
  assert.equal(print.plants.length, p.plants.length);
  for (const flip of [false,true]) for (const rot of [0,1,2,3] as const) {
    const s = land();
    const cmd = { type:'stamp', print, rot, flip, x:14, y:14 } as const;
    const seen = s.preview(cmd);
    assert.ok(seen.ok, p.name + ' ' + seen.reason);
    const turned = turnPrint(print, rot, flip);
    if (print.rooms.length) {
      const test = tryExhibit(s, turned);
      assert.ok(typeof test !== 'string', p.name + ' ' + test);
      assert.ok(test.sim.state.animals.length > 0);
      if (islands) {
        assert.ok(test.sim.state.animals.every(a=>SPECIES[a.species].name===p.name&&a.suitability>=98),p.name);
        assert.equal(test.sim.state.exhibits[0].tankLight,p.rooms[0].tankLight);
      }
    }
    const n = s.state.props.length;
    const made = s.apply(cmd);
    assert.ok(made.ok, p.name + ' ' + made.reason);
    assert.equal(s.state.props.length - n, print.plants.length);
    assert.equal(s.state.exhibits.length, print.rooms.length);
    assert.equal(s.state.animals.length, 0);
    if (islands) assert.equal(s.state.exhibits[0].tankLight,p.rooms[0].tankLight);
    if (!print.rooms.length) {
      const w = s.state.world;
      turned.soil.forEach((soil,i) => {
        const tile = cmd.x + i % turned.w + (cmd.y + Math.floor(i / turned.w)) * w.w;
        if (soil) assert.equal(TERRAIN_IDS[w.terrain[tile]], soil);
      });
    }
  }
  writeFileSync(join(out,file), code + '\n');
  return { file, name:p.name, w:p.w, h:p.h, props:p.plants.length, home:!!p.rooms.length };
});
assert.equal(new Set(catalog.map(p => p.file)).size, pieces.length);
writeFileSync(join(out,'index.json'), JSON.stringify(catalog,null,2) + '\n');
console.table(catalog);
