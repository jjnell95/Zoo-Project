// Summarise an interleaved set of extended benchmarks. Keep the observations
// from every run alongside this file to make variation and outliers visible.
// node tools/compare-runs.mjs measurements [comparison.json]
// Reports of the camera route (BENCH_ROUTE=1) are named route-<build><round>.json,
// for any builds: route-base1.json, route-new1.json, route-new2.json, route-base2.json ...
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import assert from 'node:assert/strict';

const [, , directory, output] = process.argv;
assert.ok(directory,'Supply a directory with timing-base1.json, timing-proc1.json, timing-live1.json and subsequent rounds');
const files = readdirSync(directory);
const result = {};
const median = values => {
  assert.ok(values.every(Number.isFinite) && values.length);
  const sorted = values.slice().sort((a,b) => a-b);
  return (sorted[(sorted.length-1)>>1] + sorted[sorted.length>>1])/2;
};
if (files.some(name => /^route-.*\d+\.json$/.test(name))) {
  routes();
  process.exit(0);
}

for (const cohort of ['base','proc','live']) {
  const prefix = 'timing-'+cohort;
  const trials = files.filter(name => name.startsWith(prefix) && /^\d+\.json$/.test(name.slice(prefix.length)));
  assert.ok(trials.length, 'Missing runs for '+cohort);
  const reports = Array.from({length:trials.length},(_,i) => JSON.parse(readFileSync(join(directory,prefix+(i+1)+'.json'),'utf8')));
  const { sha256, bytes, browser, renderer, samples } = reports[0];
  if (result.base) {
    assert.equal(result.base.runs,reports.length);
    assert.equal(result.base.browser,browser);
    assert.equal(result.base.renderer,renderer);
  }
  for (const trial of reports) {
    assert.deepEqual([trial.sha256,trial.bytes,trial.browser,trial.renderer],[sha256,bytes,browser,renderer]);
    assert.deepEqual(trial.samples.map(s => s.park),['Creative zoo','Savanna','Cafe','Atlas Gardens']);
    for (const [i,s] of trial.samples.entries()) {
      if (i === 1 || i === 2) {
        assert.equal(s.tick,0);
        assert.equal(s.seed,3612);
        assert.deepEqual(s.camera,samples[i].camera);
        assert.equal(s.frameMs.length,40);
        if (result.base) assert.deepEqual(result.base.samples[i].camera,s.camera);
      } else {
        assert.equal(s.frameMs.length,38);
        assert.deepEqual(s.models.map(m=>m.id).sort(),cohort==='live'?['giraffe','rainforest_cafe']:[]);
        assert.ok(Number(s.meanChannelError) < 4 && s.fast < s.full*.7);
      }
      if (result.base) assert.deepEqual([s.width,s.height],[result.base.samples[i].width,result.base.samples[i].height]);
    }
  }
  const summary = samples.map((entry,i) => {
    const group = reports.map(r => r.samples[i]);
    const sample = { park:entry.park, camera:entry.camera, range:{} };
    for (const key of ['width','height','readyMs','openMs','heapBytes','backingBytes','geometries','textures',
      'programs','firstFocusMs','approachMs','medianFrameMs','p90FrameMs','medianTriangles','medianCalls','fast','full','meanChannelError']) {
      if (entry[key] === undefined) continue;
      const values = group.map(s => Number(s[key]));
      sample[key] = median(values);
      if (['readyMs','openMs','medianFrameMs','approachMs','heapBytes','backingBytes'].includes(key)) {
        sample.range[key] = [Math.min(...values),Math.max(...values)];
      }
    }
    if (entry.models?.length) {
      // The two jobs overlap, so their durations cannot be added to give a
      // menu delay. Compare readyMs across the two new builds for that.
      sample.models = entry.models.map(m => ({ ...m,
        durationMs:median(group.map(s=>s.models.find(v=>v.id===m.id).durationMs)) }));
    }
    return sample;
  });
  result[cohort] = { sha256,bytes,browser,renderer,runs:reports.length,samples:summary };
}

writeFileSync(output ?? join(directory,'comparison.json'),JSON.stringify(result,null,2)+'\n');
for (const [name,group] of Object.entries(result)) {
  console.log(name,group.bytes,'bytes',group.runs,'runs');
  console.table(group.samples.map(({park,readyMs,openMs,approachMs,medianFrameMs,medianTriangles,medianCalls,heapBytes,backingBytes}) =>
    ({park,readyMs,openMs,approachMs,medianFrameMs,medianTriangles,medianCalls,
      heapMiB:+(heapBytes/1048576).toFixed(2),backingMiB:+(backingBytes/1048576).toFixed(2)})));
}

/** The camera route: one row for every park, picture and lap, one column group for every build. Times are the median over the rounds with the least and the most; counts must be the same in every round of a build, or the route was not the same route. */
function routes() {
  const builds = new Map();
  for (const name of files.sort()) { const m = /^route-(.*?)(\d+)\.json$/.exec(name); if (!m) continue; const r = JSON.parse(readFileSync(join(directory, name), 'utf8')); assert.ok(r.route, name + ' is not a route report'); if (!builds.has(m[1])) builds.set(m[1], []); builds.get(m[1]).push(r); }
  const spread = (values, digits = 0) => `${median(values).toFixed(digits)} (${Math.min(...values).toFixed(digits)}-${Math.max(...values).toFixed(digits)})`, key = s => `${s.park} ${s.pin} ${s.lap}`, rows = {}, parts = {}, out = {};
  for (const [build, reports] of builds) {
    const first = reports[0], uneven = [];
    for (const r of reports) assert.deepEqual([r.sha256, r.bytes, r.browser], [first.sha256, first.bytes, first.browser], 'Every round of ' + build + ' must be the same file in the same browser');
    out[build] = { sha256: first.sha256, bytes: first.bytes, browser: first.browser, runs: reports.length, load: reports.map(r => [r.load.before[0], r.load.after[0]]), samples: [] };
    for (const s of first.samples) {
      const group = reports.map(r => r.samples.find(o => key(o) === key(s))).filter(Boolean), of = k => group.map(o => Number(o[k]));
      if (group.some(o => o.counts !== s.counts)) uneven.push(key(s));
      const row = rows[key(s)] ??= {}, tag = k => `${build} ${k}`;
      row[tag('median ms')] = spread(of('medianMs')); row[tag('p90 ms')] = spread(of('p90Ms')); row[tag('lap s')] = spread(of('seconds'), 1);
      row[tag('triangles')] = s.triangles; row[tag('calls')] = s.calls; row[tag('maps')] = s.maps; row[tag('redraws')] = s.redraws;
      const sample = { park: s.park, pin: s.pin, lap: s.lap, counts: s.counts, steady: group.every(o => o.counts === s.counts), range: {} };
      for (const k of ['readyMs', 'openMs', 'medianMs', 'p90Ms', 'p99Ms', 'worstMs', 'seconds', 'cpuMs', 'hitches', 'heapBytes', 'backingBytes', 'geometries', 'textures', 'programs']) { sample[k] = median(of(k)); sample.range[k] = [Math.min(...of(k)), Math.max(...of(k))]; }
      for (const k of ['frames', 'triangles', 'mainTriangles', 'shadowTriangles', 'sheetTriangles', 'calls', 'maps', 'redraws']) sample[k] = s[k];
      sample.segments = s.segments.map((part, i) => { const g = group.map(o => o.segments[i]).filter(o => o.frames); return g.length ? { name: part.name, frames: part.frames, medianMs: median(g.map(o => o.medianMs)), range: [Math.min(...g.map(o => o.medianMs)), Math.max(...g.map(o => o.medianMs))], triangles: part.triangles, calls: part.calls } : { name: part.name, frames: 0 }; });
      if (s.lap === 'warm') for (const part of sample.segments) if (part.frames) { const row = parts[`${s.park} ${s.pin} ${part.name}`] ??= {}; row[build + ' ms'] = `${part.medianMs.toFixed(0)} (${part.range[0].toFixed(0)}-${part.range[1].toFixed(0)})`; row[build + ' triangles'] = part.triangles; row[build + ' calls'] = part.calls; }
      out[build].samples.push(sample);
    }
    const opening = first.samples.filter(s => s.lap === 'cold').map(s => { const g = reports.map(r => r.samples.find(o => key(o) === key(s))); return { park: s.park, pin: s.pin, 'page ready ms': spread(g.map(o => o.readyMs)), 'park open ms': spread(g.map(o => o.openMs)), 'heap MiB': spread(g.map(o => o.heapBytes / 1048576), 1), 'buffers MiB': spread(g.map(o => o.backingBytes / 1048576), 1), geometries: s.geometries, textures: s.textures, programs: s.programs }; });
    console.log(`\n${build}: ${first.bytes} bytes, ${reports.length} rounds, load at the start and end of each ${out[build].load.map(l => l.map(v => v.toFixed(1)).join('>')).join(', ')}`);
    console.table(opening);
    if (uneven.length) console.log(`  NOT THE SAME ROUTE in every round of ${build}: ${uneven.join(', ')}`);
  }
  console.log('\nWhole laps: frame time as median over the rounds (least-most)');
  console.table(rows);
  console.log('\nWarm lap by stretch of the route: median frame ms over the rounds (least-most), median triangles and calls a frame');
  console.table(parts);
  writeFileSync(output ?? join(directory, 'comparison.json'), JSON.stringify(out, null, 2) + '\n');
}
