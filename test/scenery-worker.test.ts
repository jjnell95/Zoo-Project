// The plain copies of models are cut beside the game. What comes back has to be what the game would have cut itself.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { PROP_IDS } from '../src/content/ids.ts';
import { propShape } from '../src/render/view-objects.ts';
import { pack, unpack, type Cut, type Packet } from '../src/render/raster/model-wire.ts';
import { carve, carveInline, carvePark, plainer, version, wanted } from '../src/render/view-lite.ts';

const same = (a: THREE.BufferGeometry, b: THREE.BufferGeometry, what: string) => {
  assert.deepEqual(Object.keys(a.attributes).sort(), Object.keys(b.attributes).sort(), what);
  for (const k of Object.keys(a.attributes)) assert.deepEqual(a.attributes[k].array, b.attributes[k].array, `${what} ${k}`);
  assert.equal(a.userData.seen, b.userData.seen, what);
  assert.equal(a.userData.cast, b.userData.cast, what);
};
const cut = ({ input, cell, least }: Cut): Packet => pack(version(unpack(input), cell, least));

test('a model cut by the worker is the one the game would have cut', () => {
  for (const id of PROP_IDS.filter((_, i) => i % 9 === 0)) {
    const g = propShape(id, 0, 'summer'), sent = structuredClone({ input: pack(g), cell: 0.05, least: 0 });
    same(unpack(structuredClone(cut(sent)), g), version(g, 0.05), id);
  }
});

test('the ordinary view hands its models to the worker, and finishes them itself if the worker is lost', () => {
  const posts: Cut[][] = [];
  let worker!: { onmessage(e: { data: Packet[] }): void; onerror(e: { preventDefault(): void }): void };
  const globe = globalThis as unknown as Record<string, unknown>, was = { Worker: globe.Worker, make: URL.createObjectURL };
  globe.ZOO_MODEL_WORKER = ''; URL.createObjectURL = () => 'blob:test';
  globe.Worker = class { onmessage() {} onerror() {} constructor() { worker = this as never; } postMessage(list: Cut[]) { posts.push(structuredClone(list)); } addEventListener() {} removeEventListener() {} terminate() {} };
  try {
    while (carve(50));
    const [a, b, c] = [PROP_IDS[0], PROP_IDS[7], PROP_IDS[20]].map(id => propShape(id, 1, 'summer'));
    // A reference picture needs its copies on the same frame every time.
    carveInline(true); plainer(c, 0.05); carvePark(1000); assert.equal(posts.length, 0); assert.ok(plainer(c, 0.05)); carveInline(false);

    assert.equal(plainer(a, 0.05), null); carvePark(10);
    assert.equal(posts.length, 1); assert.equal(plainer(a, 0.05), null);
    assert.ok(wanted(), 'the picture is still waiting for a copy that is being cut');
    worker.onmessage({ data: posts[0].map(cut) });
    same(plainer(a, 0.05)!, version(a, 0.05), 'sent'); assert.ok(!wanted());

    assert.equal(plainer(b, 0.05), null); carvePark(10); assert.equal(posts.length, 2);
    worker.onerror({ preventDefault() {} }); assert.ok(wanted());
    carvePark(1000); same(plainer(b, 0.05)!, version(b, 0.05), 'lost'); assert.equal(posts.length, 2);
  } finally { carveInline(false); delete globe.ZOO_MODEL_WORKER; globe.Worker = was.Worker; URL.createObjectURL = was.make; }
});
