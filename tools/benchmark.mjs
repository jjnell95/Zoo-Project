// Optional reproducible software WebGL run. Measures the actual single-file
// game, including UI, simulation and browser compositing, without a server.
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';

const { chromium } = createRequire(import.meta.url)('playwright');
const html = readFileSync(process.argv[2] ?? 'dist/zoo-director.html');
const report = { bytes: html.length, sha256: createHash('sha256').update(html).digest('hex'), samples: [] };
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
    await page.addInitScript(() => {
      // Use the same cloud and effect sequence on warm starts and reloads.
      let seed = 84127;
      Math.random = () => ((seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 0x100000000);
    });
    const loading = Date.now();
    await page.goto(url);
    await page.waitForSelector('html[data-ready]');
    const readyMs = Date.now() - loading;
    const models = await page.evaluate(() =>
      performance.getEntriesByType('measure').filter(m => m.name.startsWith('zoo-model/'))
        .map(m => ({id:m.name.slice(10),durationMs:Math.round(m.duration),...m.detail})));
    if (process.env.EXPECT_MODELS) assert.equal(models.length, Number(process.env.EXPECT_MODELS));
    const renderer = await page.evaluate(() => {
      const chip = window.menagerie.view.gl.getContext();
      const ext = chip.getExtension('WEBGL_debug_renderer_info');
      return chip.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : chip.RENDERER);
    });
    report.renderer ??= renderer;
    assert.equal(renderer, report.renderer);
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
    const median = (a, start = 8) => {
      const sorted = a.slice(start).sort((x, y) => x - y);
      return Math.round((sorted[(sorted.length - 1) >> 1] + sorted[sorted.length >> 1]) / 2);
    };
    const p90 = (times, from) => {
      const values = times.slice(from).sort((x,y) => x-y);
      return Math.round(values[Math.ceil(values.length*.9)-1]);
    };
    const record = sample => {
      const { frameMs, ...summary } = sample;
      console.log(sample.park, summary);
      report.samples.push(sample);
    };
    record({
      park, readyMs, openMs, models, ...await memory(), medianCalls: median(stats.calls),
      medianFrameMs: median(stats.times), p90FrameMs: p90(stats.times,8),
      frameMs: stats.times.map(ms => +ms.toFixed(2)),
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
      // Restart at tick zero so a faster machine cannot move the animals out
      // of shot. High quality is explicit. On software GL the first adaptive
      // step alone would give full resolution without the high-quality shadows.
      await page.addInitScript(() => {
        localStorage.setItem('mm-prefs', JSON.stringify({quality:'high',music:0,effects:0,handTip:true}));
      });
      await page.reload();
      await page.waitForSelector('html[data-ready]');
      await page.evaluate(() => {
        const game = window.menagerie, { view, setSpeed } = game;
        game.setSpeed = () => setSpeed(0);
        view.quality('high');
        view.hold(0);
        window.drawFrame = view.frame.bind(view);
        view.frame = () => {};
      });
      await click(park);
      await page.waitForSelector('.bar');
      await page.mouse.move(-20,-20);
      await page.evaluate(() => {
        for (let i=0;i<6;i++) window.drawFrame(.1,1,false);
        const gl = window.menagerie.view.gl.getContext();
        gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));
      });
      for (const spot of [['Savanna',39,61,7], ['Cafe',45.5,79.5,7.7]]) {
        const near = await page.evaluate(async ([, x, y, span]) => {
          const { view, sim } = window.menagerie;
          const times = [], triangles = [], calls = [], centers = [];
          const gl = view.gl.getContext(), pixel = new Uint8Array(4);
          view.focus(x,y,span);
          for (let i = 0; i < 40; i++) {
            await new Promise(requestAnimationFrame);
            const start = performance.now();
            window.drawFrame(1 / 30, 1, false);
            // Wait for this frame's actual raster work. Exclude vsync and
            // idle time between frames from this synchronous microbenchmark.
            gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
            times.push(Math.round(performance.now()-start));
            triangles.push(view.info.render.triangles);
            calls.push(view.info.render.calls);
            centers.push(view.center());
          }
          return { times, triangles, calls, centers, tick:sim.state.tick, seed:sim.state.seed, error: gl.getError() };
        }, spot);
        assert.equal(near.error, 0);
        assert.equal(near.tick, 0);
        assert.equal(near.seed, 3612);
        for (const c of near.centers.slice(24)) {
          assert.equal(c.zoom, spot[3]);
          assert.deepEqual(c, near.centers[24], 'The camera should be at rest');
        }
        record({ park: spot[0], camera:near.centers[24], seed:near.seed, tick:near.tick,
          firstFocusMs: near.times[0], approachMs: median(near.times.slice(0,16),0),
          ...await memory(), medianFrameMs: median(near.times,24), medianTriangles: median(near.triangles,24),
          medianCalls: median(near.calls,24), p90FrameMs:p90(near.times,24), frameMs:near.times });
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
