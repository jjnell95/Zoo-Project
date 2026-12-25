// Counters, not clocks: what the renderer draws in fixed views of the real
// offline game, for comparing two builds on a shared or noisy machine.
// Frames are stepped by hand with the clock frozen, so one build always gives
// the same numbers and the same pixels.
//   node tools/frame-counters.mjs [html] [directory]
//   node tools/frame-counters.mjs --compare [directory before] [directory after]
// FRESH=1 has three.js send every changed buffer in the frame that changed it, as the game
// itself does since it learnt to: set it for an older build, or its moving frames differ.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';

if (process.argv[2] === '--compare') {
  const [, , , a, b] = process.argv, A = JSON.parse(readFileSync(join(a, 'counters.json'))), B = JSON.parse(readFileSync(join(b, 'counters.json')));
  const row = (name, x, y) => console.log(name.padEnd(44), String(x).padStart(10), String(y).padStart(10), x && typeof x === 'number' ? ((y / x - 1) * 100).toFixed(1).padStart(7) + '%' : '');
  for (const s of A.steady) {
    const t = B.steady.find(o => o.name === s.name); if (!t) continue;
    for (const k of ['mainTriangles', 'mainCalls', 'shadowTriangles', 'shadowCalls']) row(`${s.name} ${k}`, s[k], t[k]);
    const p = readFileSync(join(a, s.pixels)), q = readFileSync(join(b, t.pixels)); let sum = 0, most = 0, differ = 0;
    for (let i = 0; i < p.length; i += 4) { const d = Math.abs(p[i] - q[i]) + Math.abs(p[i + 1] - q[i + 1]) + Math.abs(p[i + 2] - q[i + 2]); sum += d; if (d) differ++; most = Math.max(most, Math.abs(p[i] - q[i]), Math.abs(p[i + 1] - q[i + 1]), Math.abs(p[i + 2] - q[i + 2])); }
    console.log(`${s.name} pixels`.padEnd(44), `mean ${(sum / (p.length / 4 * 3)).toFixed(4)}/255, largest ${most}, ${differ} of ${p.length / 4} differ`);
  }
  for (const k of Object.keys(A.cadence)) row(`shadow maps a second, ${k}`, A.cadence[k], B.cadence[k]);
  if (A.moving && B.moving) {
    const differ = A.moving.frames.flatMap((f, i) => (f[0] === B.moving.frames[i][0] ? [] : [i]));
    console.log('moving camera pixels'.padEnd(44), differ.length ? `frames ${differ.join(', ')} of ${A.moving.frames.length} differ` : `all ${A.moving.frames.length} frames the same`);
    for (const k of ['mainTriangles', 'shadowTriangles', 'maps']) row(`moving camera ${k}`, A.moving[k], B.moving[k]);
  }
  for (const k of ['frames', 'redraws', 'triangles', 'medianTriangles', 'p90Triangles', 'mostTriangles', 'worstError', 'meanError']) row(`running park ${k}`, A.running[k], B.running[k]);
  process.exit(0);
}

const { chromium } = createRequire(import.meta.url)('playwright');
const [, , file = 'dist/zoo-director.html', out = '.shots/counters'] = process.argv;
const html = readFileSync(file), url = 'http://127.0.0.1/counters';
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || undefined,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'],
});
const report = { bytes: html.length, steady: [], cadence: {}, moving: {}, running: {} };

async function open(prefs) {
  const page = await browser.newPage({ offline: true, viewport: { width: 1152, height: 720 }, });
  page.setDefaultTimeout(600000);
  page.on('pageerror', e => { throw e; });
  await page.route('**/*', r => (r.request().url() === url ? r.fulfill({ contentType: 'text/html', body: html }) : r.abort()));
  await page.addInitScript(prefs => {
    let seed = 84127;
    Math.random = () => ((seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 0x100000000);
    if (prefs) localStorage.setItem('mm-prefs', JSON.stringify(prefs));
  }, prefs);
  await page.goto(url);
  await page.waitForSelector('html[data-ready]');
  // The page keeps its own loop for the interface. Every picture is asked for from here.
  await page.evaluate(([high, fresh]) => {
    const game = window.menagerie, { view } = game, { gl } = view, set = game.setSpeed;
    game.setSpeed = () => set(0);
    if (high) { view.quality('high'); view.hold(0); }
    const frame = view.frame.bind(view), draw = gl.render, lamp = gl.shadowMap.render, tally = () => ({ main: 0, mainCalls: 0, shadow: 0, shadowCalls: 0, maps: 0, redraws: 0, kept: false, other: 0 });
    view.frame = () => {};
    let now = tally();
    gl.shadowMap.render = function () { const r = gl.info.render, t = r.triangles, c = r.calls; lamp.apply(this, arguments); now.shadow += r.triangles - t; now.shadowCalls += r.calls - c; if (r.triangles > t) now.maps++; };
    gl.render = function (scene) {
      const r = gl.info.render, own = scene === view.scene(), kept = !!gl.getRenderTarget(), t = r.triangles, c = r.calls, s = now.shadow, sc = now.shadowCalls;
      draw.apply(this, arguments);
      const tri = r.triangles - t - (now.shadow - s), calls = r.calls - c - (now.shadowCalls - sc);
      if (!own) now.other += tri; else { now.main += tri; now.mainCalls += calls; if (kept) now.redraws++; else if (scene.children.some(o => o.visible && o.material?.uniforms?.distanceMap)) now.kept = true; }
    };
    // The game's clock stands still within a frame and moves on by the frame's own length, so that its pacing sees the same on every machine.
    let clock = performance.now();
    const still = fn => (...args) => { const at = clock; performance.now = () => at; try { return fn(...args); } finally { delete performance.now; } };
    view.setSim = still(view.setSim.bind(view));
    /** One frame, and what went into it. `tick` moves the park on first. */
    window.step = still((dt, tick = false, alpha = 1) => { if (tick) game.sim.step(); now = tally(); clock += dt * 1000; if (fresh) gl.info.render.frame++; frame(dt, alpha, false); return now; });
    window.pixels = () => {
      const chip = gl.getContext(), { width, height } = gl.domElement, a = new Uint8Array(width * height * 4);
      chip.readPixels(0, 0, width, height, chip.RGBA, chip.UNSIGNED_BYTE, a); return a;
    };
    window.direct = camera => { now = tally(); gl.info.reset(); draw.call(gl, view.scene(), camera); };
  }, [prefs?.quality === 'high', !!process.env.FRESH]);
  const click = name => page.getByText(name, { exact: true }).filter({ visible: true }).first().click();
  return { page, click, start: async (...names) => { for (const n of names) await click(n); await page.waitForSelector('.bar'); await page.mouse.move(-20, -20); } };
}
const HIGH = { quality: 'high', music: 0, effects: 0, handTip: true };

try {
  // 1. Full quality with shadows, clock stopped: the two passes apart, and the picture itself.
  for (const [park, spots] of [[['Creative zoo'], [['savanna', 39, 61, 7], ['cafe', 45.5, 79.5, 7.7]]], [['Load game', 'Atlas Gardens'], [['atlas', 0, 0, 0]]]]) {
    const { page, start } = await open(HIGH);
    await start(...park);
    for (const [name, x, y, span] of spots) {
      const s = await page.evaluate(([x, y, span]) => {
        const { view } = window.menagerie;
        if (span) view.focus(x, y, span);
        for (let i = 0; i < 16; i++) window.step(0.1);
        // The clock is stopped, so the lamp takes every fourth frame. Keep one of each kind.
        let plain, lit;
        for (let i = 0; i < 8; i++) { const f = window.step(0.1); if (f.maps) lit = f; else plain = f; }
        const bytes = window.pixels(); let text = '';
        for (let i = 0; i < bytes.length; i += 32768) text += String.fromCharCode(...bytes.subarray(i, i + 32768));
        return { camera: view.center(), size: [view.gl.domElement.width, view.gl.domElement.height], mainTriangles: plain.main, mainCalls: plain.mainCalls, shadowTriangles: lit.shadow, shadowCalls: lit.shadowCalls, other: plain.other + lit.other, error: view.gl.getContext().getError(), data: btoa(text) };
      }, [x, y, span]);
      const { data, ...rest } = s; writeFileSync(join(out, name + '.rgba'), Buffer.from(data, 'base64'));
      report.steady.push({ name, ...rest, pixels: name + '.rgba' }); console.log(name, rest);
    }
    if (park[0] === 'Creative zoo') {
      // 2. How often the shadow map is drawn afresh in one second of play, by the speed of the screen. Nothing is drawn: only the lamp's wish is counted.
      report.cadence = await page.evaluate(() => {
        const { view } = window.menagerie, { gl } = view, draw = gl.render, out = {}; let lamp = null;
        view.scene().traverse(o => { if (o.isDirectionalLight && o.castShadow) lamp = o; });
        let maps = 0; gl.render = () => { if (lamp.shadow.needsUpdate) { maps++; lamp.shadow.needsUpdate = false; } };
        for (const [zoom, span] of [['near', 7], ['middle', 22], ['far', 40]]) for (const busy of [true, false]) for (const fps of [30, 60, 120, 144]) {
          view.focus(39, 61, span); let owed = 0;
          const run = n => { for (let i = 0; i < n; i++) { owed += 10 / fps; const tick = busy && owed >= 1; if (tick) owed -= 1; window.step(1 / fps, tick, busy ? Math.min(1, owed) : 1); } };
          run(fps); maps = 0; run(fps * 2); out[`${zoom} ${busy ? 'playing' : 'paused'} at ${fps}`] = maps / 2;
        }
        gl.render = draw; return out;
      });
      console.log(report.cadence);
      // 3. The camera on the move with shadows on: pans, a zoom in, a turn and a zoom out, with the park stepping. Two builds that draw the same must agree on every frame.
      report.moving = await page.evaluate(() => {
        const { view } = window.menagerie, frames = [], moves = [], add = (n, fn) => { for (let i = 0; i < n; i++) moves.push(fn); };
        view.focus(39, 61, 12); for (let i = 0; i < 14; i++) window.step(0.1);
        add(14, () => view.pan(-43, 17)); add(10, () => view.pan(61, -38)); add(1, () => view.zoomBy(1.5)); add(5, () => view.pan(0, 55));
        add(1, () => view.rotate(1)); add(7, () => view.pan(-90, 0)); add(1, () => view.zoomBy(0.45)); add(6, () => view.pan(120, 80));
        for (const [i, move] of moves.entries()) {
          move(); const f = window.step(0.1, i % 3 === 0), a = window.pixels(); let h = 2166136261;
          for (let j = 0; j < a.length; j++) h = Math.imul(h ^ a[j], 16777619);
          frames.push([(h >>> 0).toString(16), f.main, f.shadow]);
        }
        return { frames, mainTriangles: frames.reduce((n, f) => n + f[1], 0), shadowTriangles: frames.reduce((n, f) => n + f[2], 0), maps: frames.filter(f => f[2]).length };
      });
      console.log('moving camera', { ...report.moving, frames: report.moving.frames.length });
    }
    await page.close();
  }
  // 4. A large park as a machine without a graphics chip plays it: scenery kept from frame to frame, the park running at ten frames a second.
  {
    const { page, start } = await open(null);
    await start('Load game', 'Atlas Gardens');
    report.running = await page.evaluate(() => {
      const { view } = window.menagerie, { gl } = view, log = [], errors = [], draw = gl.render; let camera = null;
      gl.render = function (scene, c) { if (scene === view.scene() && !gl.getRenderTarget()) camera = c; return draw.apply(this, arguments); };
      const differ = () => { const a = window.pixels(); window.direct(camera); const b = window.pixels(); let d = 0; for (let i = 0; i < a.length; i++) if (i % 4 !== 3) d += Math.abs(a[i] - b[i]); return d * 4 / (a.length * 3); };
      for (let i = 0; i < 12; i++) window.step(0.1, true);
      for (let i = 0; i < 150; i++) {
        const f = window.step(0.1, true);
        log.push({ triangles: f.main + f.other, redraw: f.redraws, sheet: f.other });
        // Kept scenery is at its oldest just before it is drawn again. Compare with drawing everything at that instant.
        if (f.kept && !f.redraws && i >= 40 && i % 2) errors.push({ frame: i, error: differ() });
      }
      const tri = log.map(f => f.triangles).sort((a, b) => a - b), since = []; let last = -1;
      log.forEach((f, i) => { if (f.redraw) { last = i; } since.push(last < 0 ? -1 : i - last); });
      for (const e of errors) e.age = since[e.frame];
      return { size: [gl.domElement.width, gl.domElement.height], step: view.hold(-1), frames: log.length, redraws: log.filter(f => f.redraw).length, redrawAt: log.flatMap((f, i) => (f.redraw ? [i] : [])),
        triangles: tri.reduce((a, b) => a + b, 0), medianTriangles: tri[tri.length >> 1], p90Triangles: tri[Math.ceil(tri.length * 0.9) - 1], mostTriangles: tri[tri.length - 1],
        log: log.map(f => [f.triangles, f.redraw, f.sheet]), worstError: +Math.max(...errors.map(e => e.error)).toFixed(3), meanError: +(errors.reduce((a, e) => a + e.error, 0) / errors.length).toFixed(3), errors: errors.map(e => [e.frame, e.age, +e.error.toFixed(3)]), glError: gl.getContext().getError() };
    });
    const { errors, log, ...rest } = report.running; console.log(rest); console.log('kept scenery against direct drawing [frame, age in frames, mean channel error]', JSON.stringify(errors));
    await page.close();
  }
  writeFileSync(join(out, 'counters.json'), JSON.stringify(report, null, 1) + '\n');
} finally {
  await browser.close();
}
