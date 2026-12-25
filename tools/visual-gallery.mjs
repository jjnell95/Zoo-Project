// Pair and embed review sets without modifying the source evidence.
// node tools/visual-gallery.mjs before/ after/ gallery.html [comparison.json ...]
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
const { chromium } = createRequire(import.meta.url)('playwright');

const [, , before, after, output, ...timings] = process.argv;
assert.ok(output, 'Provide two visual-review directories and an output HTML path');
const load = path => JSON.parse(readFileSync(path, 'utf8'));
const manifests = [before, after].map(dir => load(join(dir, 'shots.json')));
const [a,b] = manifests;
for (const key of ['browser', 'quality', 'effectSeed']) assert.equal(a[key], b[key], key);
assert.ok(a.shots.length);
assert.equal(new Set(a.shots.map(s => s.name)).size, a.shots.length, 'Duplicate view');
assert.deepEqual(a.shots.map(row => row.name), b.shots.map(row => row.name));
const data = { shots: [], builds: manifests.map(({bytes,sha256,browser}) => ({bytes,sha256,browser})) };
if (timings.length) {
  const reports = timings.map(load);
  if (reports[0].base && !reports[0].base.samples[0]?.lap) {
    assert.equal(timings.length, 1);
    data.timing = reports[0];
    assert.equal(data.timing.base.sha256, a.sha256);
    assert.equal(data.timing.live.sha256, b.sha256);
  } else {
    // A route may be recorded one park and quality at a time. Pair by
    // the fingerprint of the offline build, independent of file order.
    const rows = [];
    let device;
    for (const report of reports) {
      const [left, right] = manifests.map(m => {
        const builds = Object.values(report).filter(t => t.sha256 === m.sha256);
        assert.equal(builds.length, 1, 'Expected one route for HTML ' + m.sha256);
        const t = builds[0];
        device ??= [t.browser, t.renderer];
        assert.deepEqual([t.browser, t.renderer], device, 'Mixed browsers or graphics devices');
        return t;
      });
      for (const s of left.samples.filter(s => s.lap === 'warm')) {
        const match = t => t.park === s.park && t.pin === s.pin && t.tick === s.tick;
        const t = right.samples.find(t => t.lap === 'warm' && match(t));
        assert.ok(t && !rows.some(match), 'Missing or duplicate warm route');
        for (const k of ['seed', 'star', 'at', 'step', 'size']) assert.deepEqual(t[k], s[k], k);
        rows.push({park:s.park, pin:s.pin, tick:s.tick, runs:[left.runs,right.runs],
          steady:s.steady && t.steady, seconds:[s.seconds,t.seconds], medians:[s.medianMs,t.medianMs],
          ranges:[s.range.seconds,t.range.seconds]});
      }
    }
    assert.ok(rows.length, 'Record at least one warm lap per build');
    data.route = { renderer: device[1], rows };
  }
}

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
try {
  const page = await browser.newPage({ offline: true });
  async function encode(dir, shot, thumb = false) {
    const bytes = readFileSync(join(dir, shot.name + '.png'));
    assert.equal(createHash('sha256').update(bytes).digest('hex'), shot.hash, shot.name);
    return page.evaluate(async ({src, thumb, width, height}) => {
      const image = new Image();
      image.src = src;
      await image.decode();
      if (width !== image.width || height !== image.height) throw new Error('Incorrect frame dimensions');
      const canvas = document.createElement('canvas');
      canvas.width = thumb ? 160 : width;
      canvas.height = thumb ? Math.round(160*height/width) : height;
      const ctx = canvas.getContext('2d', {alpha:false});
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(image,0,0,canvas.width,canvas.height);
      return canvas.toDataURL('image/webp',thumb ? .8 : .94);
    }, { src:'data:image/png;base64,' + bytes.toString('base64'), thumb, width:shot.width, height:shot.height });
  }
  for (const [i, right] of b.shots.entries()) {
    const left = a.shots[i];
    assert.match(right.name,/^\d\d-[a-z-]+$/);
    for (const key of ['tick','month','zoo','seed','width','height','stageStepMs','stageFrames']) assert.equal(left[key],right[key],key);
    const { name, width, height, seed, tick, zoo, camera } = right;
    // The inspector deliberately clears the panel. The wildlife camera
    // also uses live body bounds. For those portraits, verify the exact
    // animal, pose, position and input instead of forcing a fixed crop.
    if (left.subject || right.subject) {
      assert.deepEqual(left.subject, right.subject, name);
      assert.deepEqual(left.orbit, right.orbit, name);
      assert.equal(left.zoom, right.zoom, name);
      assert.equal(left.hold, right.hold, name);
    } else if (camera && !['06-wildlife','08-inspector','23-silverback','24-reef'].includes(name)) {
      assert.equal(left.camera.rot,camera.rot,name);
      for (const key of ['x','y','zoom']) {
        assert.ok(Math.abs(left.camera[key]-camera[key]) < .001,'Check the camera in '+name);
      }
    }
    data.shots.push({name,width,height,seed,tick,zoo,camera,
      before:await encode(before,left), after:await encode(after,right), thumb:await encode(after,right,true)});
  }
} finally {
  await browser.close();
}

let html = readFileSync(new URL('visual-gallery.html',import.meta.url),'utf8');
for (const name of ['signika','roboto-slab']) {
  const dir = 'node_modules/@fontsource-variable/'+name;
  const font = readFileSync(join(dir,'files',name+'-latin-wght-normal.woff2')).toString('base64');
  const license = readFileSync(join(dir,'LICENSE'),'utf8');
  html = html.replace('@'+name+'@',font).replace('</head>',()=>'<!--\n'+license+'\n-->\n</head>');
}
html = html.replace('/* EVIDENCE */',() => JSON.stringify(data).replaceAll('<','\\u003c'));
writeFileSync(output,html);
console.log(output, data.shots.length, 'pairs,', Buffer.byteLength(html), 'bytes');
