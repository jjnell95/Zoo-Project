// Optional reproducible software WebGL run. Measures the actual single-file
// game, including UI, simulation and browser compositing, without a server.
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';

const { chromium } = createRequire(import.meta.url)('playwright');
const html = readFileSync(process.argv[2] ?? 'dist/zoo-director.html');
const report = { bytes: html.length, samples: [] };
const close = Boolean(process.env.BENCH_NEAR);
const url = 'http://127.0.0.1/benchmark';
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || undefined,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'],
});

try {
  for (const park of ['Creative zoo', 'Atlas Gardens']) {
    const page = await browser.newPage({ offline: true, viewport: { width: 1152, height: 720 } });
    page.setDefaultTimeout(120000);
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text().slice(0, 140));
    });
    await page.route('**/*', (route) => {
      if (route.request().url() === url) return route.fulfill({ contentType: 'text/html', body: html });
      errors.push('Unexpected network request');
      return route.abort();
    });
    const click = (name) => page.getByText(name, { exact: true }).filter({ visible: true }).first().click();
    const loading = Date.now();
    await page.goto(url);
    await page.waitForSelector('html[data-ready]');
    const readyMs = Date.now() - loading;
    const models = await page.evaluate(() =>
      performance.getEntriesByType('measure').filter(m => m.name.startsWith('zoo-model/'))
        .map(m => ({id:m.name.slice(10),durationMs:Math.round(m.duration),...m.detail})));
    if (process.env.EXPECT_MODELS) assert.equal(models.length, Number(process.env.EXPECT_MODELS));
    if (park === 'Atlas Gardens') await click('Load game');
    const start = Date.now();
    await click(park);
    await page.waitForSelector('.bar');
    const openMs = Date.now() - start;
    await page.evaluate(() => {
      const { view, setSpeed } = window.menagerie,
        { gl } = view,
        scene = view.scene();
      const draw = gl.render,
        frame = view.frame,
        chip = gl.getContext();
      const stats = (window.results = { times: [], triangles: [], calls: [] });
      let last = performance.now(),
        camera,
        cached = 0;
      setSpeed(1);
      // Compare two views of one simulation instant. Draw all the geometry
      // in the second pass, holding matrices, animation and lighting constant.
      const pixels = () => {
        const { width, height } = gl.domElement;
        const a = new Uint8Array(width * height * 4);
        chip.readPixels(0, 0, width, height, chip.RGBA, chip.UNSIGNED_BYTE, a);
        return a;
      };
      gl.render = function (s, c) {
        const result = draw.apply(this, arguments);
        if (s === scene && !gl.getRenderTarget()) {
          camera = c;
          if (s.children.some((o) => o.visible && o.material?.uniforms?.distanceMap)) cached++;
        }
        return result;
      };
      view.frame = function (...args) {
        const now = performance.now();
        const result = frame.apply(this, args);
        if (cached === 2 && stats.rgbError === undefined) {
          const fast = pixels();
          stats.fast = gl.info.render.triangles;
          gl.info.reset();
          draw.call(gl, scene, camera);
          const reference = pixels();
          stats.full = gl.info.render.triangles;
          let delta = 0;
          for (let i = 0; i < fast.length; i++) if (i % 4 !== 3) delta += Math.abs(fast[i] - reference[i]);
          stats.rgbError = (delta * 4) / (fast.length * 3);
          stats.glError = chip.getError();
        }
        stats.times.push(now - last);
        last = now;
        stats.calls.push(gl.info.render.calls);
        stats.triangles.push(gl.info.render.triangles);
        if (stats.times.length === 38) {
          view.frame = frame;
          gl.render = draw;
        }
        return result;
      };
    });
    await page.waitForFunction(() => window.results.times.length >= 38);
    const stats = await page.evaluate(() => window.results);
    // Sample after timing the run. Collecting otherwise changes frame pacing.
    // heap and array backing stores are separate CDP counters, not GPU bytes.
    const cdp = await page.context().newCDPSession(page);
    const memory = async () => {
      await cdp.send('HeapProfiler.collectGarbage');
      const { usedSize, backingStorageSize } = await cdp.send('Runtime.getHeapUsage');
      const gpu = await page.evaluate(() => {
        const { gl } = window.menagerie.view;
        return { ...gl.info.memory, programs: gl.info.programs.length, width: gl.domElement.width, height: gl.domElement.height };
      });
      return { heapBytes: usedSize, backingBytes: backingStorageSize, ...gpu };
    };
    const median = (a) => {
      const sorted = a.slice(8).sort((x, y) => x - y);
      return Math.round(sorted[Math.floor(sorted.length / 2)]);
    };
    const record = sample => { console.log(sample.park, sample); report.samples.push(sample); };
    record({
      park, readyMs, openMs, models, ...await memory(), medianCalls: median(stats.calls),
      medianFrameMs: median(stats.times),
      medianTriangles: median(stats.triangles),
      fast: stats.fast,
      full: stats.full,
      meanChannelError: stats.rgbError?.toFixed(2),
    });
    assert.deepEqual(errors, []);
    assert.equal(stats.glError, 0, 'The software renderer did not complete both passes');
    assert.ok(stats.fast < stats.full * 0.7, 'Static surfaces should cut the work in a steady frame');
    assert.ok(stats.rgbError < 4, 'Compare cached and direct drawing at the same instant');
    if (close && park === 'Creative zoo') {
      // Freeze the park after the adaptive pass and pin high quality. Include
      // the cost of the first focus and 16 settled frames at each subject.
      for (const spot of [['Savanna',39,61,7], ['Cafe',45.5,79.5,7.7]]) {
        const near = await page.evaluate(async ([, x, y, span]) => {
          const { view, setSpeed } = window.menagerie;
          setSpeed(0);
          view.hold(0);
          const frame = view.frame;
          view.frame = () => {};
          const times = [], triangles = [], calls = [];
          const gl = view.gl.getContext();
          let last = performance.now();
          view.focus(x,y,span);
          for (let i = 0; i < 24; i++) {
            await new Promise(requestAnimationFrame);
            frame.call(view, 1 / 30, 1, false);
            gl.finish();
            const now = performance.now();
            times.push(now - last); last = now;
            triangles.push(view.info.render.triangles);
            calls.push(view.info.render.calls);
          }
          view.frame = frame;
          return { times, triangles, calls, error: gl.getError() };
        }, spot);
        assert.equal(near.error, 0);
        record({ park: spot[0], firstFocusMs: Math.round(near.times[0]), ...await memory(),
          medianFrameMs: median(near.times), medianTriangles: median(near.triangles), medianCalls: median(near.calls) });
      }
    }
    assert.deepEqual(errors, []);
    await page.close();
  }
  if (process.env.BENCH_JSON) writeFileSync(process.env.BENCH_JSON, JSON.stringify({
    ...report, browser: browser.version(),
  }, null, 2) + '\n');
} finally {
  await browser.close();
}
