import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';

// Exercise the report reader on a tiny route without running WebGL under node:test.
test('route comparisons pair warm laps by tick and refuse unmatched cameras, devices or frame lists', () => {
  const dir = mkdtempSync(join(tmpdir(), 'zoo-route-'));
  const sample = (tick: number, ms: number) => ({
    park: 'suncrest', pin: 'high', lap: tick === 52 ? 'cold' : 'warm', tick, seed: 3612,
    star: 'giraffe', at: { x: 42, y: 62 }, step: { dots: 1, shadows: true }, size: [1152,720],
    counts: 'same', frames: 1, undrawn: 0, readyMs: 10, openMs: 20,
    medianMs: ms, p90Ms: ms, p99Ms: ms, worstMs: ms, seconds: ms/1000, cpuMs: 2, hitches: 0,
    heapBytes: 16, backingBytes: 8, geometries: 5, textures: 2, programs: 3,
    triangles: 42, mainTriangles: 40, shadowTriangles: 2, sheetTriangles: 0, calls: 5, maps: 1, redraws: 0,
    segments: [{ name: 'overview', frames: 1, medianMs: ms, triangles: 42, calls: 5 }],
    log: [[0, ms, 2, 40, 2, 0, 5, 1, 0]],
  });
  const trial = (sha256: string, ms: number) => ({
    route: 1, sha256, bytes: 123, browser: '1', renderer: 'device', models: ['giraffe'],
    load: { before: [1], after: [1] }, samples: [sample(52, 10), sample(104, ms), sample(156, 12)],
  });
  const put = (name: string, data: ReturnType<typeof trial>) =>
    writeFileSync(join(dir, 'route-' + name + '.json'), JSON.stringify(data));
  const run = () => spawnSync(process.execPath, ['tools/compare-runs.mjs', dir], { encoding: 'utf8' });
  try {
    put('earlier1', trial('first', 31));
    put('later1', trial('second', 20));
    put('later2', trial('second', 24));
    const good = run();
    assert.equal(good.status, 0, good.stderr);
    const report = JSON.parse(readFileSync(join(dir, 'comparison.json'), 'utf8'));
    assert.deepEqual(report.later.samples.map((s: { medianMs: number }) => s.medianMs), [10, 22, 12]);
    for (const change of [
      (r: ReturnType<typeof trial>) => { r.renderer = 'other'; },
      (r: ReturnType<typeof trial>) => { r.samples.pop(); },
      (r: ReturnType<typeof trial>) => { r.samples[1].seed++; },
      (r: ReturnType<typeof trial>) => { r.samples[1].at.x++; },
      (r: ReturnType<typeof trial>) => { r.samples[1].size[0]++; },
      (r: ReturnType<typeof trial>) => { r.samples[1].step.dots = .75; },
      (r: ReturnType<typeof trial>) => { r.samples[1].log[0][0]++; },
    ]) {
      const bad = trial('second', 24);
      change(bad);
      put('later2', bad);
      const result = run();
      assert.notEqual(result.status, 0);
      assert.match(result.stderr, /Mixed camera routes|Missing or extra|Mismatched camera/);
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
