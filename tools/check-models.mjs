// Exercise the exact distributable, plus in-memory copies with one change.
// Run after a normal build, using the Playwright setup in README.md.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { gzipSync } from 'node:zlib';
import assert from 'node:assert/strict';

const { chromium } = createRequire(import.meta.url)('playwright');
const file = resolve(process.argv[2] || 'dist/zoo-director.html');
const html = readFileSync(file,'utf8');
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || undefined,
  args: ['--use-gl=angle','--use-angle=swiftshader','--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader'],
});
const payload = bytes => gzipSync(bytes,{level:9}).toString('base64');
function change(id, modify, page = html) {
  const bytes = readFileSync(`src/render/assets/${id}.glb`);
  const source = payload(bytes);
  assert.ok(page.includes(source),'Rebuild with this version of Node and the current models');
  const end = 20+bytes.readUInt32LE(12);
  const gltf = JSON.parse(bytes.subarray(20,end).toString());
  const content = bytes.subarray(end+8);
  return page.replace(source,payload(modify(gltf,content,bytes)));
}

async function read(label, code, expected, fallback = [], gzip = true) {
  const page = await browser.newPage({offline:true, reducedMotion:'reduce', viewport:{width:800,height:600}});
  const errors=[], warnings=[];
  page.setDefaultTimeout(90000);
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{
    const text=m.text();
    if (text.startsWith('Using procedural model for ')) warnings.push(text.split(' ')[4]);
    // Only the deliberately damaged coat is expected to produce a decode error.
    if (m.type()==='error' && !(label==='damaged coat image' && text.includes("Couldn't load texture")))
      errors.push(text.slice(0,180));
  });
  const url='http://127.0.0.1/check-art';
  await page.route('**/*',route=>{
    if (route.request().url()===url)
      return route.fulfill({contentType:'text/html',body:code});
    errors.push('Unexpected request '+route.request().url().slice(0,180));
    return route.abort();
  });
  if (!gzip) await page.addInitScript(()=>{ window.DecompressionStream = undefined; });
  try {
    await page.goto(url);
    await page.waitForSelector('html[data-ready]');
    const result=await page.evaluate(()=>{
      const view=window.menagerie.view;
      const loaded=performance.getEntriesByType('measure')
        .filter(e=>e.name.startsWith('zoo-model/')).map(e=>e.name.slice(10)).sort();
      const length=(kind,id)=>view.portrait(kind,id,192).length;
      return { loaded, animal:length('species','giraffe'), building:length('building','rainforest_cafe'),
        glError:view.gl.getContext().getError() };
    });
    assert.deepEqual(errors,[],label);
    assert.deepEqual(warnings.sort(),fallback,label);
    assert.deepEqual(result.loaded,expected,label);
    assert.equal(result.glError,0,label);
    assert.ok(result.animal>1700 && result.building>1700,label);
    console.log(label,'loaded',result.loaded.join(', ')||'procedural art','and rendered both portraits');
    return result;
  } finally { await page.close(); }
}
try {
  const both=['giraffe','rainforest_cafe'];
  const reference=await read('offline HTML',html,both);
  // The coat stays a WebP buffer view in both containers.
  const inline=(gltf,bin)=>{
    gltf.buffers[0].uri='data:application/octet-stream;base64,'+bin.toString('base64');
    return Buffer.from(JSON.stringify(gltf));
  };
  const json=await read('JSON glTF',change('giraffe',inline,change('rainforest_cafe',inline)),both);
  assert.equal(reference.building,json.building,'JSON and GLB have the same cafe');
  assert.equal(reference.animal,json.animal,'JSON and GLB have the same giraffe');
  const damaged=await read('damaged coat image',change('giraffe',(gltf,bin,bytes)=>{
    assert.equal(gltf.images[0].mimeType,'image/webp');
    const image=gltf.bufferViews[gltf.images[0].bufferView];
    bin.fill(0,image.byteOffset,image.byteOffset+image.byteLength);
    return bytes;
  }),['rainforest_cafe'],['giraffe']);
  const missing=await read('no gzip decoder',html,[],both,false);
  assert.equal(missing.animal,damaged.animal);
  assert.equal(reference.building,damaged.building);
  assert.notEqual(reference.animal,damaged.animal);
  assert.notEqual(reference.building,missing.building);
} finally { await browser.close(); }
