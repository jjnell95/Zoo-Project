// Export one empty valley in two forms. The design keeps all map controls
// editable. The building plan opens at the stream with the clock stopped.
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { newDesign, type ZooDesign } from '../src/content/zoo-design.ts';
import { openStore } from '../src/saves.ts';
import { customGame } from '../src/sim/designer.ts';
import { setOpeningRules } from '../src/sim/opening.ts';
import { createSim, loadSim, saveSim } from '../src/sim/sim.ts';
import { designFile, readDesignFile } from '../src/ui/design-file.ts';

const dir = process.argv[2] || 'docs';
const valley: ZooDesign = {
  ...newDesign(), name: 'Alder Bend', seed: 'Alder Bend', terrain: 'ridge', size: 72,
  hills: 64, clearing: 12, trees: 39, water: 39, banks: 'wooded',
};
const map = designFile(valley);
const design = readDesignFile(map);
assert.deepEqual(design, valley);
const plan = createSim(customGame(design, true));
setOpeningRules(plan, { ...design, openingView: {x: 27, y: 39, span: 26, rot: 0} });
const store = openStore();
const code = await store.pack(saveSim(plan));
const saved = loadSim(await store.unpack(code));
assert.ok(saved.state.planning);
assert.equal(saved.state.animals.length + saved.state.exhibits.length, 0);
assert.deepEqual(saved.state.openingView, plan.state.openingView);
assert.deepEqual(saved.state.design, design);
assert.deepEqual(saved.state.world, plan.state.world);
assert.deepEqual(saved.state.props, plan.state.props);
writeFileSync(join(dir, 'Alder-Bend.zoodesign.json'), map + '\n');
writeFileSync(join(dir, 'Alder-Bend.zoo.txt'), code + '\n');
console.log('Alder Bend', saved.state.props.length, 'plants and rocks, ready to build.');
