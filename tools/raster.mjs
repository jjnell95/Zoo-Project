// Compile once per game build. The offline game needs no separate file
// requests, shared memory, worker permissions or WebAssembly runtime.
export async function raster() {
  const { default: asc } = await import('assemblyscript/asc');
  let binary;
  const result = await asc.main(['assembly/park.ts', '--optimize', '--noAssert', '--runtime', 'stub', '-o', 'park.wasm'], {
    writeFile(name, data) { if (name === 'park.wasm') binary = Buffer.from(data); },
  });
  if (result.error || !binary) throw new Error(String(result.stderr) || 'Missing park pass');
  const module = await WebAssembly.compile(binary);
  if (WebAssembly.Module.imports(module).length) throw new Error('Park pass must have no host dependencies');
  const { build } = await import('esbuild');
  const worker = await build({ entryPoints:['src/render/raster/model-worker.ts'],minify:true,bundle:true,format:'iife',target:'es2022',write:false,legalComments:'none' });
  const ZOO_RASTER=JSON.stringify(binary.toString('base64'));
  const motion=await build({ entryPoints:['src/render/raster/motion-worker.ts'],define:{ZOO_RASTER},minify:true,bundle:true,format:'iife',target:'es2022',write:false,legalComments:'none' });
  return {ZOO_MOTION:JSON.stringify(motion.outputFiles[0].text),ZOO_MODEL_WORKER:JSON.stringify(worker.outputFiles[0].text),ZOO_RASTER};
}
