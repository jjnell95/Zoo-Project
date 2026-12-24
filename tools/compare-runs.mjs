// Summarise an interleaved set of extended benchmarks. Keep the observations
// from every run alongside this file to make variation and outliers visible.
// node tools/compare-runs.mjs measurements [comparison.json]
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
