// Optional reproducible software WebGL run. Measures the actual single-file
// game, including UI, simulation and browser compositing, without a server.
//   node tools/benchmark.mjs [html]                 the parks as they open, on the real clock
//   BENCH_NEAR=1 node tools/benchmark.mjs [html]    and two close views at full quality
//   BENCH_ROUTE=1 node tools/benchmark.mjs [html]   a fixed camera route, for comparing two builds
//   BENCH_ROUTE=1 BENCH_GPU=1 node tools/benchmark.mjs [html]    full quality on a local GPU
// Set BENCH_JSON to a file to keep the report. Compare builds with the route:
// the other two modes time whatever the real clock lets the park get up to.
//
// The route steps the park and the camera by hand, a twentieth of a second a
// frame, so frame N shows the same thing on every machine and in every run:
// two runs of one build must agree on every count of triangles and calls, and
// the report carries a hash to prove it. Each park is driven twice round, once
// with the full picture and shadows and once as a machine without a graphics
// chip plays it. The first lap is the cold one (shapes cut, rigs built and
// shaders compiled on the way); the second is the one to compare. Frame time
// is taken from the call to the last dot drawn, without the wait for the
// screen. A park that stands still is drawn until its faces and fades have
// finished; `undrawn` counts the frames it was spared. BENCH_PARKS=suncrest or atlas and BENCH_PINS=high or plain narrow it
// down; BENCH_LAPS sets the laps. The load on the machine is written into the
// report, and with BENCH_STRICT=1 a busy machine is refused.
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import { loadavg } from 'node:os';

const { chromium } = createRequire(import.meta.url)('playwright');
const html = readFileSync(process.argv[2] ?? 'dist/zoo-director.html');
const report = { bytes: html.length, sha256: createHash('sha256').update(html).digest('hex'), samples: [] };
const close = Boolean(process.env.BENCH_NEAR);
const url = 'http://127.0.0.1/benchmark';
// Plain mode depends on the software renderer's scenery cache. Never
// silently substitute a software run for a requested hardware comparison.
const hardware = process.env.BENCH_GPU === '1';
assert.ok(!hardware || process.env.BENCH_ROUTE, 'BENCH_GPU=1 requires BENCH_ROUTE=1');
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || undefined,
  args: hardware ? ['--enable-gpu', '--enable-webgl'] : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'],
});
if (process.env.BENCH_ROUTE) {
  try { await route(); } finally { await browser.close(); }
  process.exit(0);
}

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
      // Thirty frames hold a handful that redraw kept scenery or ground; how many fall in decides the ninetieth percentile. Count them, and compare builds with the route.
      longFrames: stats.times.slice(8).filter(ms => ms > median(stats.times) * 1.8).length,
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
          const times = [], triangles = [], calls = [], centers = [], shadows = [];
          const gl = view.gl.getContext(), pixel = new Uint8Array(4);
          // The lamp's pass is counted apart. With the clock stopped it comes round every fourth frame, and a median of all frames never sees it.
          const lamp = view.gl.shadowMap.render; let dark = 0;
          view.gl.shadowMap.render = function () { const r = view.info.render, t = r.triangles; lamp.apply(this, arguments); dark += r.triangles - t; };
          view.focus(x,y,span);
          for (let i = 0; i < 40; i++) {
            await new Promise(requestAnimationFrame);
            // Plain copies and shadow copies are cut a few milliseconds a frame. Have them all done before the settled frames, or those time a picture that is still getting lighter.
            if (i === 24) { const at = performance.now(); performance.now = () => at; try { for (let k = 0; k < 8; k++) window.drawFrame(0, 1, false); } finally { delete performance.now; } gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel); }
            dark = 0;
            const start = performance.now();
            window.drawFrame(1 / 30, 1, false);
            // Wait for this frame's actual raster work. Exclude vsync and
            // idle time between frames from this synchronous microbenchmark.
            gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
            times.push(Math.round(performance.now()-start));
            triangles.push(view.info.render.triangles);
            calls.push(view.info.render.calls);
            centers.push(view.center());
            shadows.push(dark);
          }
          view.gl.shadowMap.render = lamp;
          return { times, triangles, calls, centers, shadows, tick:sim.state.tick, seed:sim.state.seed, error: gl.getError() };
        }, spot);
        assert.equal(near.error, 0);
        assert.equal(near.tick, 0);
        assert.equal(near.seed, 3612);
        for (const c of near.centers.slice(24)) {
          assert.equal(c.zoom, spot[3]);
          assert.deepEqual(c, near.centers[24], 'The camera should be at rest');
        }
        const lit = on => near.shadows.flatMap((n, i) => (i >= 24 && (n > 0) === on ? [i] : [])), mean = a => Math.round(a.reduce((x, y) => x + y, 0) / a.length);
        assert.ok(lit(true).length >= 3 && lit(false).length >= 3, 'Settled frames with and without the lamp\'s pass');
        record({ park: spot[0], camera:near.centers[24], seed:near.seed, tick:near.tick,
          firstFocusMs: near.times[0], approachMs: median(near.times.slice(0,16),0),
          ...await memory(), medianFrameMs: median(near.times,24), medianTriangles: median(near.triangles,24),
          medianCalls: median(near.calls,24), p90FrameMs:p90(near.times,24), frameMs:near.times,
          // What a player pays is the mean: frames with the lamp's pass and frames without, in the proportion they come.
          meanFrameMs: mean(near.times.slice(24)), plainFrameMs: median(lit(false).map(i => near.times[i]),0), shadowFrameMs: median(lit(true).map(i => near.times[i]),0),
          shadowFrames: lit(true).length, shadowTriangles: median(lit(true).map(i => near.shadows[i]),0), mainTriangles: median(lit(false).map(i => near.triangles[i]),0) });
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

/** The fixed route. See the top of the file. */
async function route() {
  const only = (name, all) => (process.env[name] ? all.filter(v => process.env[name].split(',').includes(v[0])) : all);
  const parks = only('BENCH_PARKS', [['suncrest', 'Creative zoo'], ['atlas', 'Load game', 'Atlas Gardens']]), pins = only('BENCH_PINS', hardware ? [['high']] : [['high'], ['plain']]), laps = Number(process.env.BENCH_LAPS ?? 2);
  assert.ok(parks.length && pins.length && Number.isSafeInteger(laps) && laps >= 1, 'Select a valid route, quality and positive lap count');
  assert.ok(!hardware || !process.env.BENCH_PINS || process.env.BENCH_PINS === 'high', 'Hardware routes support the high setting only');
  const software = /swiftshader|llvmpipe|softpipe|software rasterizer|lavapipe|warp\b|basic render driver/i;
  if (hardware) {
    // Detect a missing graphics device before waiting for the game to boot.
    const probe = await browser.newPage({ offline: true });
    const name = await probe.evaluate(() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      const ext = gl?.getExtension('WEBGL_debug_renderer_info');
      return ext && gl.getParameter(ext.UNMASKED_RENDERER_WEBGL);
    });
    await probe.close();
    assert.ok(name && !software.test(name), 'Hardware WebGL2 unavailable. Renderer was ' + (name || 'unidentified'));
  }
  const before = loadavg();
  if (process.env.BENCH_STRICT) assert.ok(before[0] < 1.5, `The machine is busy (load ${before[0].toFixed(2)}): timings would say more about that than about the build`);
  const out = { route: 1, bytes: html.length, sha256: createHash('sha256').update(html).digest('hex'), browser: browser.version(), load: { before }, samples: [] };
  const median = a => { const s = a.slice().sort((x, y) => x - y); return (s[(s.length - 1) >> 1] + s[s.length >> 1]) / 2; };
  const tile = (a, q) => { const s = a.slice().sort((x, y) => x - y); return s[Math.max(0, Math.ceil(s.length * q) - 1)]; };
  const r1 = v => +v.toFixed(1);
  for (const [id, ...menu] of parks) for (const [pin] of pins) {
    const page = await browser.newPage({ offline: true, viewport: { width: 1152, height: 720 }, deviceScaleFactor: 1, locale: 'en-US' });
    page.setDefaultTimeout(900000);
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text().slice(0, 140)); });
    await page.route('**/*', r => {
      if (r.request().url() === url) return r.fulfill({ contentType: 'text/html', body: html });
      errors.push('Unexpected network request');
      return r.abort();
    });
    await page.addInitScript(high => {
      let seed = 84127;
      Math.random = () => ((seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 0x100000000);
      // The interface draws from the same well on its own clock. Every frame of the route starts from a number of its own, so that what the page did in between changes nothing.
      window.reseed = n => { seed = 84127 + n * 7919; };
      if (high) localStorage.setItem('mm-prefs', JSON.stringify({ quality: 'high', music: 0, effects: 0, handTip: true }));
    }, pin === 'high');
    const loading = Date.now();
    await page.goto(url);
    await page.waitForSelector('html[data-ready]');
    const readyMs = Date.now() - loading;
    const device = await page.evaluate(() => {
      const chip = window.menagerie.view.gl.getContext(), info = chip.getExtension('WEBGL_debug_renderer_info');
      const models = performance.getEntriesByType('measure').filter(m => m.name.startsWith('zoo-model/')).map(m => m.name.slice(10)).sort();
      return { renderer: info && chip.getParameter(info.UNMASKED_RENDERER_WEBGL), models };
    });
    assert.ok(device.renderer, 'Cannot identify WebGL renderer');
    assert.equal(software.test(device.renderer), !hardware, 'Unexpected WebGL device: ' + device.renderer);
    out.renderer ??= device.renderer;
    out.models ??= device.models;
    assert.equal(out.renderer, device.renderer);
    assert.deepEqual(out.models, device.models);
    if (process.env.EXPECT_MODELS) assert.equal(device.models.length, Number(process.env.EXPECT_MODELS));
    await page.evaluate(high => {
      const game = window.menagerie, { view } = game, { gl } = view, set = game.setSpeed, chip = gl.getContext(), dot = new Uint8Array(4);
      game.setSpeed = () => set(0);
      // The full picture is held at its first step. The plain one is whatever a machine without a chip begins on: holding it would switch off the kept scenery that such a machine plays with.
      if (high) view.quality('high');
      // hold(-1) releases the lock. Querying that at the end of the cold
      // lap lets the quality governor change the very lap being measured.
      window.routeStep = high ? view.hold(0) : null;
      const frame = view.frame.bind(view), draw = gl.render, lamp = gl.shadowMap.render, real = performance.now.bind(performance);
      const tally = () => ({ main: 0, shadow: 0, other: 0, calls: 0, maps: 0, redraws: 0 });
      let now = tally();
      view.frame = () => {};
      gl.shadowMap.render = function () { const r = gl.info.render, t = r.triangles; lamp.apply(this, arguments); now.shadow += r.triangles - t; if (r.triangles > t) now.maps++; };
      gl.render = function (scene) {
        const r = gl.info.render, own = scene === view.scene(), kept = !!gl.getRenderTarget(), t = r.triangles, s = now.shadow;
        draw.apply(this, arguments);
        const tri = r.triangles - t - (now.shadow - s);
        if (!own) now.other += tri; else { now.main += tri; if (kept) now.redraws++; }
      };
      // The game's own clock stands still within a frame and moves on by the frame's length, so that pacing and the cutting of plain copies go the same way on every machine. It runs hours ahead of the real one: whatever the game times against the real clock comes out as no time at all, and cannot change the picture.
      let clock = real() + 1e7;
      const still = fn => (...args) => { const at = clock; performance.now = () => at; try { return fn(...args); } finally { delete performance.now; } };
      view.setSim = still(view.setSim.bind(view));
      const one = still((dt, alpha, paused) => frame(dt, alpha, paused));
      /** One frame: what went into it, and how long until the last dot was drawn. */
      let count = 0;
      window.step = (dt, tick, paused) => {
        window.reseed(++count);
        if (tick) game.sim.step();
        now = tally(); clock += dt * 1000;
        const from = real(); one(dt, 1, paused); const cpu = real() - from;
        chip.readPixels(0, 0, 1, 1, chip.RGBA, chip.UNSIGNED_BYTE, dot);
        return { ...now, calls: gl.info.render.calls, ms: real() - from, cpu };
      };
      /** A lap: every segment is [name, frames, what to do before each frame, park stands still]. */
      window.lap = async segments => {
        const frames = []; let n = 0;
        for (const [s, [, count, act, paused]] of segments.entries()) for (let i = 0; i < count; i++, n++) {
          await new Promise(requestAnimationFrame);
          act?.(i);
          const f = window.step(1 / 20, !paused && n % 2 === 0, !!paused);
          frames.push([s, +f.ms.toFixed(2), +f.cpu.toFixed(2), f.main, f.shadow, f.other, f.calls, f.maps, f.redraws]);
        }
        return frames;
      };
    }, pin === 'high');
    const click = name => page.getByText(name, { exact: true }).filter({ visible: true }).first().click();
    const opening = Date.now();
    for (const name of menu) await click(name);
    await page.waitForSelector('.bar');
    const openMs = Date.now() - opening;
    await page.mouse.move(-20, -20);
    const cdp = await page.context().newCDPSession(page);
    for (let lap = 0; lap < laps; lap++) {
      const run = await page.evaluate(async () => {
        const { view, sim } = window.menagerie, home = view.center(), star = sim.state.animals.find(a => a.species === 'giraffe') ?? sim.state.animals[0], at = { x: Math.round(star.x), y: Math.round(star.y) };
        const px = 1152 / 12, names = [], segments = [
          ['overview', 20],
          ['glide in', 12, i => i || view.focus(at.x, at.y, 7)],
          ['close', 12],
          ['pan', 12, i => { if (!i) view.zoomBy(7 / 12); view.pan(-px * 0.8, px * 0.6); }],
          ['turn', 12, i => i || view.rotate(1)],
          ['zoom out', 12, i => i || view.zoomBy(12 / 45)],
          ['wildlife', 14, i => { if (!i) view.follow({ type: 'animal', id: star.id }, true); else if (i > 5) view.orbit(36, 0); }],
          ['asleep', 24, i => i || view.follow(null), true],
          ['back', 10, i => { if (!i) { view.rotate(-1); view.focus(home.x, home.y, home.zoom); } }],
        ];
        for (const s of segments) names.push(s[0]);
        const frames = await window.lap(segments);
        return { names, frames, star: star.species, at, tick: sim.state.tick, seed: sim.state.seed, step: window.routeStep ?? view.hold(-1), size: [view.gl.domElement.width, view.gl.domElement.height], error: view.gl.getContext().getError() };
      });
      assert.equal(run.error, 0);
      assert.deepEqual(run.size, pin === 'high' ? [1152,720] : [864,540], 'Unexpected drawing buffer');
      assert.deepEqual(errors, []);
      const of = name => run.frames.filter(f => run.names[f[0]] === name), asleep = of('asleep');
      const awake = run.frames.filter(f => f[6] > 0), ms = awake.map(f => f[1]), mid = median(ms);
      const counts = createHash('sha256').update(JSON.stringify(run.frames.map(f => f.slice(3)))).digest('hex').slice(0, 16);
      await cdp.send('HeapProfiler.collectGarbage');
      const { usedSize, backingStorageSize } = await cdp.send('Runtime.getHeapUsage');
      const gpu = await page.evaluate(() => { const { gl } = window.menagerie.view; return { ...gl.info.memory, programs: gl.info.programs.length }; });
      const sample = {
        park: id, pin, lap: lap ? 'warm' : 'cold', readyMs, openMs, undrawn: asleep.filter(f => f[6] === 0).length, star: run.star, at: run.at, tick: run.tick, seed: run.seed, step: run.step, size: run.size, counts,
        frames: awake.length, seconds: r1(ms.reduce((a, b) => a + b, 0) / 1000), medianMs: r1(mid), p90Ms: r1(tile(ms, 0.9)), p99Ms: r1(tile(ms, 0.99)), worstMs: r1(Math.max(...ms)), hitches: ms.filter(v => v > mid * 2).length,
        cpuMs: r1(median(awake.map(f => f[2]))),
        triangles: awake.reduce((n, f) => n + f[3] + f[4] + f[5], 0), mainTriangles: awake.reduce((n, f) => n + f[3], 0), shadowTriangles: awake.reduce((n, f) => n + f[4], 0), sheetTriangles: awake.reduce((n, f) => n + f[5], 0),
        calls: awake.reduce((n, f) => n + f[6], 0), maps: awake.reduce((n, f) => n + f[7], 0), redraws: awake.reduce((n, f) => n + f[8], 0),
        heapBytes: usedSize, backingBytes: backingStorageSize, ...gpu,
        segments: run.names.map(name => { const f = of(name).filter(f => f[6] > 0), t = f.map(f => f[1]); return f.length ? { name, frames: f.length, medianMs: r1(median(t)), p90Ms: r1(tile(t, 0.9)), worstMs: r1(Math.max(...t)), triangles: Math.round(median(f.map(f => f[3] + f[4] + f[5]))), calls: Math.round(median(f.map(f => f[6]))) } : { name, frames: 0 }; }),
        log: run.frames,
      };
      const { log, segments, step, ...brief } = sample;
      console.log(brief);
      console.table(segments);
      out.samples.push(sample);
    }
    await page.close();
  }
  out.load.after = loadavg();
  console.log('load before and after', out.load.before.map(v => +v.toFixed(2)), out.load.after.map(v => +v.toFixed(2)));
  if (process.env.BENCH_JSON) writeFileSync(process.env.BENCH_JSON, JSON.stringify(out) + '\n');
}
