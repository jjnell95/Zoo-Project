// CHROMIUM_PATH=/usr/bin/chromium node tools/attendance-check.mjs HTML FIXTURES RESULT [park ...]
// Optional SELECT=animal|exhibit|guest|staff|building keeps a selection
// in the middle of the view throughout the normal running sample.
// Whole game, real clock. Count actual display intervals and submitted draws,
// including slow frames. No synthetic interpolation or forced GL completion.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import { join } from 'node:path';
const { chromium } = createRequire(import.meta.url)('playwright');
const [path, fixtures, result, ...requested] = process.argv.slice(2);
if (!result) throw Error('Supply an HTML file, a fixture directory and a JSON destination');
const html = readFileSync(path);
const hash = x => createHash('sha256').update(x).digest('hex');
const env = process.env, hw = env.BENCH_GPU === '1';
const viewport = { width: Number(env.W || 1280), height: Number(env.H || 720) };
const select=env.SELECT;
const prefs = { quality: env.QUALITY || 'auto', music: 0, effects: 0, still: true };
const frames = Number(env.FRAMES || 90), warm = Number(env.WARM || 24);
const args = hw ? ['--enable-gpu','--enable-webgl'] : ['--use-gl=angle','--use-angle=swiftshader','--enable-webgl','--disable-gpu-compositing','--ignore-gpu-blocklist','--enable-unsafe-swiftshader'];
const browser = await chromium.launch({executablePath:env.CHROMIUM_PATH||undefined, args});
const errors = [], samples = [];
const report = { sha256:hash(html), browser:browser.version(), viewport, prefs, frames, warm, select, speed:1, args,
  cpu:os.cpus()[0].model, cpus:os.availableParallelism(), platform:os.platform(), release:os.release(), samples, errors };
const parks = requested.length ? requested : ['crowd-100','crowd-500','crowd-1000'];
const pct = (a,p) => a.slice().sort((a,b)=>a-b)[Math.ceil(a.length*p/100)-1];
try {
  const url = 'http://127.0.0.1/test';
  const page = await browser.newPage({offline:true, viewport, reducedMotion:'reduce'});
  page.setDefaultTimeout(240000);
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,160));});
  await page.route('**/*',r=>r.request().url()===url?r.fulfill({body:html,contentType:'text/html'}):r.abort());
  await page.addInitScript(p=>localStorage.setItem('mm-prefs',JSON.stringify(p)),prefs);
  await page.goto(url); await page.waitForSelector('html[data-ready]');
  report.renderer=await page.evaluate(()=>{
    const gl=window.menagerie.view.gl.getContext(), ext=gl.getExtension('WEBGL_debug_renderer_info');
    return gl.getParameter(ext?ext.UNMASKED_RENDERER_WEBGL:gl.RENDERER);
  });
  assert.equal(!hw, /swiftshader|llvmpipe|software/i.test(report.renderer),report.renderer);
  console.log(browser.version(),report.renderer);
  const cdp=await page.context().newCDPSession(page);
  const memory=async()=>{
    await cdp.send('HeapProfiler.collectGarbage');
    const heap=await cdp.send('Runtime.getHeapUsage');
    return {jsMiB:+(heap.usedSize/1048576).toFixed(2), ...await page.evaluate(()=>({...window.menagerie.view.gl.info.memory, nodes:document.getElementsByTagName('*').length}))};
  };
  report.atMenu=await memory();
  for (const park of parks) {
    const fixture=join(fixtures,park+'.zoo.txt'), code=readFileSync(fixture,'utf8');
    const at=Date.now();
    if(!samples.length) {
      await page.getByRole('button',{name:'Load game',exact:true}).click();
      await page.getByLabel('Choose a zoo file').setInputFiles(fixture);
      await page.locator('.bar').waitFor();
    } else assert.ok((await page.evaluate(c=>window.menagerie.importCode(c),code)).ok);
    await page.mouse.move(1,1);
    const loaded=Date.now()-at;
    const m=await page.evaluate(async ({frames,warm,select})=>{
      const game=window.menagerie,{view}=game, {gl}=view;
      const counts=()=>{ const s=game.sim.state;
        return {tick:s.tick,animals:s.animals.length,groups:s.guests.length,
          members:s.guests.reduce((n,g)=>n+g.members.length,0),parties:s.guests.reduce((n,g)=>n+(g.visit?.parties??1),0),
          visitors:s.guests.reduce((n,g)=>n+g.members.length*(g.visit?.parties??1),0),
          buildings:s.buildings.length,staff:s.staff.length,props:s.props.length,exhibits:s.exhibits.length}; };
      const frame=()=>new Promise(resolve=>requestAnimationFrame(()=>resolve(performance.now())));
      const opening=counts();
      let focus;
      if(select){
        const s=game.sim.state, camera=view.center();
        const candidates={animal:s.animals,guest:s.guests,staff:s.staff,building:s.buildings,exhibit:s.exhibits}[select];
        const distance=q=>Math.hypot((q.x??0)-camera.x,(q.y??0)-camera.y);
        const closest=candidates.slice().sort((a,b)=>distance(a)-distance(b))[0];
        focus={type:select,id:closest.id};
        view.select(focus);
      }
      for(let n=0;n<warm;n++)await frame();
      const start=counts(),camera=view.center(),size=[gl.domElement.width,gl.domElement.height];
      const series=[],callbacks=[]; let last=await frame(),lastCallback=last;
      game.setSpeed(1);
      // Unpainted callbacks count toward the next actual frame. A
      // responsive event loop alone is not an improvement to 3D FPS.
      while(series.length<frames){
        if(callbacks.length>frames*300)throw Error('The park stopped drawing');
        const now=await frame(), {triangles,calls}=gl.info.render;
        callbacks.push(Math.round(100*(now-lastCallback))/100);
        lastCallback=now;
        if(!calls)continue;
        series.push([Math.round(100*(now-last))/100,calls,triangles]);
        last=now;
      }
      const end=counts(),speed=game.speed();
      game.setSpeed(0);
      return {opening,start,end,camera,size,series,speed,callbacks,focus};
    },{frames,warm,select});
    const dt=m.series.map(i=>i[0]),calls=m.series.map(i=>i[1]),tri=m.series.map(i=>i[2]);
    const seconds=dt.reduce((a,b)=>a+b)/1000;
    const stats={park,loaded,medianMs:pct(dt,50),p95Ms:pct(dt,95),maxMs:pct(dt,100),over50:dt.filter(t=>t>50).length,
      over250:dt.filter(t=>t>250).length,fps:+(frames/seconds).toFixed(2),ticksPerSecond:+((m.end.tick-m.start.tick)/seconds).toFixed(2),
      medianCalls:pct(calls,50),medianTriangles:pct(tri,50),noDraw:m.callbacks.length-frames,
      callbackMedian:pct(m.callbacks,50),callbackP95:pct(m.callbacks,95),postGC:await memory()};
    console.log(JSON.stringify(stats));
    assert.ok(stats.medianCalls>0 && m.end.tick>m.start.tick && m.speed===1 && m.start.tick===m.opening.tick);
    samples.push({...stats,...m,fixture:hash(code)});
    writeFileSync(result,JSON.stringify(report,null,2)+'\n');
  }
  assert.deepEqual(errors,[]);
} finally {await browser.close();}
