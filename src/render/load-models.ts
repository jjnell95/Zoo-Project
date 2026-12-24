import giraffe from './assets/giraffe.glb';
import cafe from './assets/rainforest_cafe.glb';
import { art } from './asset-registry.ts';
import { readModel, type ModelSource } from './import-model.ts';

const pack: (ModelSource & { bytes: Uint8Array<ArrayBuffer> })[] = [
  { kind:'building', id:'rainforest_cafe', scale:1, bytes:cafe },
  { kind:'species', id:'giraffe', scale:1, enter:122, leave:104, bytes:giraffe },
];

export async function loadModels() {
  await Promise.all(pack.map(async source => {
    const start = performance.now();
    try {
      const decoded = new Blob([source.bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
      const file = await new Response(decoded).arrayBuffer();
      const asset = await readModel(source,file);
      art.register(asset);
      performance.measure('zoo-model/' + source.id,{start, detail:{ packed:source.bytes.byteLength, raw:file.byteLength }});
    } catch (error) {
      console.warn('Using procedural model for ' + source.id,error);
    }
  }));
}
