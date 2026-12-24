// esbuild plug-in for every browser entry point. Models stay part of the
// single file. The procedural control excludes the reader as well as its data.
import { readFile } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';

export const embeddedModels = {
  name: 'embed-models',
  setup(build) {
    if (process.env.ZOO_PROCEDURAL === '1') {
      build.onLoad({ filter: /[/\\]load-models\.ts$/ }, () => ({
        contents: 'export async function loadModels() {}',
      }));
    }
    build.onLoad({ filter: /\.(glb|gltf)$/ }, async ({ path }) => {
      const file = await readFile(path);
      // Both glTF JSON and binary glTF must carry their buffers and images.
      const json = JSON.parse((path.endsWith('.glb') ? file.subarray(20,20 + file.readUInt32LE(12)) : file).toString());
      for (const ref of [...json.buffers ?? [], ...json.images ?? []]) {
        if (ref.uri !== undefined && !ref.uri.startsWith('data:')) throw new Error('Embed dependencies before exporting ' + path);
      }
      return { contents: gzipSync(file,{ level:9 }), loader:'binary' };
    });
  },
};
