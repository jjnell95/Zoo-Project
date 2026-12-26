// Build a separate, self-contained field test from a shipping HTML file.
// node tools/device-check.mjs [game.html] [device-check.html]
// CHROMIUM_PATH=/usr/bin/chromium CHECK_JSON=run.json node tools/device-check.mjs
// Test on the device itself by opening device-check.html and choosing Run test.
// The regular build never imports this file.
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';

const [file='dist/zoo-director.html',out='dist/device-check.html']=process.argv.slice(2);
assert.notEqual(file,out);
const source=readFileSync(file);
const game={sha256:createHash('sha256').update(source).digest('hex'),bytes:source.length};
const parks=['docs/Wildlife-Gardens.zoo.txt','src/content/atlas-gardens.zoo.txt','src/content/willow.zoo.txt','docs/Three-Gardens.zoo.txt']
  .map(f=>readFileSync(f,'utf8').trim());
assert.ok(parks.every(text=>/^MM1\.[a-zA-Z0-9+/=._-]+$/.test(text)));
const script='<script>('+fieldTest.toString()+')('+JSON.stringify(game)+','+JSON.stringify(parks)+')</script>';
const page=source.toString().replace('<head>','<head>'+script);
assert.ok(page.includes(script));
writeFileSync(out,page);
console.log(out,game);
if(process.env.CHECK_JSON)await automatic();

// Put all browser code in this function. No network, file picker or device ID.
function fieldTest(build,parks) {
  // The test must never rotate real autosaves, even on a shared origin.
  const memory=new Map([['mm-prefs',JSON.stringify({music:0,effects:0,still:true,coachDone:true,handTip:true})]]);
  Object.defineProperties(window,{
    localStorage:{value:{getItem:key=>memory.get(key)??null,setItem:(k,v)=>memory.set(k,v),removeItem:k=>memory.delete(k)}},
    indexedDB:{value:undefined},claude:{value:undefined},
  });
  let seed=84127;
  Math.random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  const now=()=>performance.now(),ms=t=>Math.round(t*10)/10;
  const report={build,images:[],sheets:[],runs:[],opens:[],errors:[]};
  const decode=HTMLImageElement.prototype.decode;
  HTMLImageElement.prototype.decode=async function(){
    const from=now();
    await decode.call(this);
    if(this.width*6===this.height*5&&this.width>=800)report.images.push({width:this.width,height:this.height,ms:ms(now()-from)});
  };
  const context=window.WebGL2RenderingContext?.prototype,store=context?.texStorage2D;
  if(store)context.texStorage2D=function(target,levels,format,w,h){
    if(w*6===h*5&&w>=800)report.sheets.push({width:w,height:h,levels:Math.trunc(levels),format});
    return store.apply(this,arguments);
  };
  let panel,status;
  function fail(reason){
    report.errors.push(String(reason?.message||reason).slice(0,500));
    if(status){status.textContent='Stopped. '+report.errors.at(-1);panel.classList.remove('running');}
    document.documentElement.dataset.check='failed';
  }
  addEventListener('error',e=>fail(e.error||e.message));
  addEventListener('unhandledrejection',e=>fail(e.reason));
  const observer=new MutationObserver(()=>{
    if(document.documentElement.dataset.failed){observer.disconnect();return fail('WebGL 2 is unavailable.');}
    if(!document.documentElement.dataset.ready)return;
    observer.disconnect();
    report.readyMs=ms(now());
    const g=window.menagerie;
    const gl=g.view.gl.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info');
    const renderer=ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):'Unidentified';
    report.device={renderer,software:/swiftshader|llvmpipe|softpipe|software rasterizer|lavapipe|warp\b|basic render driver/i.test(renderer),
      viewport:[innerWidth,innerHeight],dpr:devicePixelRatio,coarse:matchMedia('(pointer:coarse)').matches,
      maxTexture:gl.getParameter(gl.MAX_TEXTURE_SIZE),browser:navigator.userAgent};
    g.front?.show(false);
    document.querySelector('#ui').hidden=true;
    panel=document.createElement('section');
    panel.id='device-run';
    panel.innerHTML=`<style>
      #device-run{position:fixed;z-index:999999;inset:0;overflow:auto;display:grid;align-content:safe center;
        justify-items:center;background:#123828ee;color:#fff9e4;font:17px/1.4 system-ui;padding:1rem}
      #device-run article{max-width:40rem;width:100%} #device-run h1{font:bold 1.7rem Georgia,serif;margin:0}
      #device-run button,#device-run select{border:0;font:inherit;font-weight:650;background:#ffcd62;color:#163528;padding:.7rem 1rem;border-radius:.6rem;margin:.4rem .35rem .4rem 0}
      #device-run select{background:#fff9e4} #device-run small{display:block;overflow-wrap:anywhere;color:#c6ead4}
      #device-run.running{inset:auto 0 0;padding:.4rem 1rem;font-size:.94rem} #device-run.running article{display:none}
      #device-run output{white-space:pre-line;font-variant-numeric:tabular-nums;max-width:40rem;width:100%}
      #device-run textarea{width:100%;height:5rem;box-sizing:border-box}
    </style><article><h1>Zoo Director field test</h1>
    <p>Open four zoos, visit a mixed herd, paint a pond, switch between saved designs and explore a wooded river. Keep this tab visible until the results appear.</p>
    <small></small><p>Uses temporary copies. Results stay on your device.</p>
    <label>Detail <select><option value="auto">Automatic</option><option value="high" selected>High</option><option value="low">Low</option></select></label>
    <button>Run test</button></article><output role="status"></output>`;
    document.body.append(panel);
    panel.querySelector('small').textContent=renderer+' · '+innerWidth+' × '+innerHeight;
    status=panel.querySelector('output');
    panel.querySelector('button').onclick=()=>{
      panel.classList.add('running');
      measure(g,gl,panel.querySelector('select').value).catch(fail);
    };
  });
  observer.observe(document,{subtree:true,attributes:true,attributeFilter:['data-ready','data-failed']});

  async function measure(g,gl,quality){
    const v=g.view,renderer=v.gl,draw=v.frame.bind(v),dot=new Uint8Array(4);
    v.frame=()=>{}; // own the clock and measure a fixed number of simulation ticks
    v.quality(quality);
    report.quality=quality;
    report.step=v.hold(0);
    const render=renderer.render;
    let mirrors=0;
    renderer.render=function(scene){
      const dst=this.getRenderTarget();
      if(scene===v.scene()&&dst?.width===512&&dst.height===384)mirrors++;
      return render.apply(this,arguments);
    };
    const show=async text=>{
      status.textContent=text;
      await new Promise(requestAnimationFrame);
      if(document.hidden)throw Error('The test lost focus. Reload to run again.');
    };
    const finish=()=>{
      gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,dot);
      const err=gl.getError();
      if(err||gl.isContextLost())throw Error('WebGL error '+err);
      return now();
    };
    const memory=()=>({...renderer.info.memory,programs:renderer.info.programs.length});
    const open=async(index,action)=>{
      const name=['Wildlife Gardens','Atlas Gardens','Willow Bend','Three Gardens','Atlas Gardens'][index]+
        (action==='edit'?' design':action==='play'?' opening':'');
      await show('Opening '+name+'…');
      const t=now();
      const result=await g.importCode(parks[index],action);
      if(!result.ok)throw Error(result.reason);
      const s=g.sim.state;
      v.light(index===2?'evening':index===3?'golden':'day',true);
      if(index===1||index===4)v.focus(62,113,25);
      if(index===2)v.focus(53,75,20);
      if(index===3)v.focus(43,57,28);
      draw(.05,1,false);
      report.opens.push({name,ms:ms(finish()-t),animals:s.animals.length,parties:s.guests.length,
        props:s.props.length,buildings:s.buildings.length,exhibits:s.exhibits.length,planning:!!s.planning,memory:memory()});
    };
    async function sample(name,step,count=30){
      await show(name);
      const samples=[],cpu=[],calls=[],triangles=[];
      for(let i=-6;i<count;i++){
        await show(name+' · '+Math.max(0,i+1)+' / '+count);
        if(i===0)mirrors=0;
        const start=now();
        if(i>=0&&step)step(i);
        if(!g.sim.state.planning)g.sim.step();
        draw(.05,1,false);
        const submit=now(),end=finish();
        if(i<0)continue;
        samples.push(ms(end-start));cpu.push(ms(submit-start));
        calls.push(renderer.info.render.calls);triangles.push(renderer.info.render.triangles);
      }
      const quantile=(a,q)=>[...a].sort((x,y)=>x-y)[Math.ceil(a.length*q)-1];
      report.runs.push({name,count,medianMs:quantile(samples,.5),p95Ms:quantile(samples,.95),submissionMs:quantile(cpu,.5),
        calls:quantile(calls,.5),triangles:quantile(triangles,.5),mirrors,
        size:[gl.drawingBufferWidth,gl.drawingBufferHeight],camera:v.center(),memory:memory(),samples});
    }
    await open(0);
    await sample('Small zoo');
    const herd=g.sim.state.animals.find(a=>a.species==='zebra');
    v.follow({type:'animal',id:herd.id},true);
    await sample('Acacia Plains wildlife camera');
    v.follow(null);
    const s=g.sim,w=s.state.world;
    const apply=cmd=>{const q=s.apply(cmd);if(!q.ok)throw Error(q.reason);};
    let patch;
    for(let y=4;y<w.h-5&&!patch;y++)for(let x=4;x<w.w-5&&!patch;x++){
      const tiles=Array.from({length:12},(_,i)=>x+i%4+(y+(i>>2))*w.w);
      const cmd={type:'terrain',terrain:'fresh',tiles};
      if(tiles.some(t=>!w.owned[t]||w.path[t]||s.d.exhibitAt[t]||s.d.propsAt.has(t)))continue;
      const q=s.preview(cmd);
      if(q.ok&&!q.bad?.length)patch={cmd,x,y};
    }
    if(!patch)throw Error('No open ground for the edit test.');
    v.focus(patch.x+2,patch.y+1.5,12);v.showGrid(true);
    const root={type:'prop',items:patch.cmd.tiles.map(t=>({def:'reeds',x:t%w.w+.25,y:Math.floor(t/w.w)+.25}))};
    await sample('Paint a pond, plant reeds and undo',i=>{
      if(i%4<2)apply(i%4?root:patch.cmd);
      else if(!s.undo().ok)throw Error('Could not undo the last stroke.');
    },32);
    v.showGrid(false);
    await open(1);await sample('Atlas Gardens');
    await open(2);await sample('Willow Bend at dusk');
    for(let i=0;i<2;i++){await open(0,'edit');await open(1);await open(2);}
    // Build a real large saved design with the same commands as the
    // scenario editor. The store above is memory-only and lasts one run.
    await open(1);
    await show('Saving an editable copy of Atlas Gardens…');
    const t=now(),source=g.sim.state;
    const copy=await g.saveScenario({name:'Atlas Gardens',animals:true,staff:true});
    if(!copy.slot)throw Error(copy.reason);
    const code=await g.exportPlan(copy.slot);
    report.scenario={ms:ms(now()-t),bytes:code.length};
    const saved=parks.push(code)-1;
    for(const [index,action] of ['edit','play','edit'].entries()){
      if(index)await open(2);
      await open(saved,action);
      const loaded=g.sim.state;
      if(!!loaded.planning!==(action==='edit')||loaded.animals.length!==source.animals.length||
         loaded.exhibits.length!==source.exhibits.length||loaded.props.length!==source.props.length)
        throw Error('Incomplete Atlas Gardens copy.');
    }
    await open(3);
    await sample('Three Gardens wooded valley');
    v.light('day',true);
    v.focus(49,73.5,8);
    await sample('Iris Bend lily pond');
    if(report.errors.length)throw Error('Check the browser error log.');
    const article=panel.querySelector('article');
    article.replaceChildren();
    const heading=document.createElement('h1');heading.textContent='Field test complete';
    const summary=document.createElement('p');summary.textContent=report.device.renderer+' · '+quality+' detail';
    const save=document.createElement('button');save.textContent='Download results';
    const data=document.createElement('textarea');data.readOnly=true;data.value=JSON.stringify(report,null,2);
    data.setAttribute('aria-label','Test results as JSON');
    save.onclick=()=>{
      const a=document.createElement('a');
      a.href=URL.createObjectURL(new Blob([data.value],{type:'application/json'}));
      a.download='zoo-'+quality+'-'+build.sha256.slice(0,7)+'.json';a.click();
      setTimeout(()=>URL.revokeObjectURL(a.href),3000);
    };
    const again=document.createElement('button');again.textContent='Start over';again.onclick=()=>location.reload();
    article.append(heading,summary,save,again,data);
    status.textContent='Menu ready in '+report.readyMs+' ms. First park draw in '+report.opens[0].ms+' ms.\n'+
      'Frame time in ms, median and 95th percentile\n'+report.runs.map(r=>r.name+'   '+r.medianMs+' / '+r.p95Ms).join('\n')+
      '\nAtlas design saved in '+report.scenario.ms+' ms. Reopened in '+
      report.opens.filter(r=>r.name==='Atlas Gardens design').map(r=>r.ms+' ms').join(' and ')+'.';
    panel.classList.remove('running');
    window.fieldResults=report;
    document.documentElement.dataset.check='done';
  }
}

async function automatic(){
  const {chromium}=createRequire(import.meta.url)('playwright');
  const gpu=process.env.CHECK_GPU==='1',touch=process.env.CHECK_TOUCH==='1';
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,
    args:gpu?['--enable-gpu','--enable-webgl']:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  try{
    const url='http://127.0.0.1/check';
    const tab=await browser.newPage({offline:true,viewport:touch?{width:844,height:390}:{width:1152,height:720},
      hasTouch:touch,isMobile:touch,deviceScaleFactor:touch?2:1});
    const errors=[];
    tab.on('pageerror',e=>errors.push(e.message));
    tab.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text().slice(0,160));});
    await tab.route('**/*',r=>{
      if(r.request().url()===url)return r.fulfill({contentType:'text/html',body:page});
      errors.push('Unexpected network request');return r.abort();
    });
    tab.setDefaultTimeout(120000);
    await tab.goto(url);
    const panel=tab.locator('#device-run');
    await panel.locator('select').selectOption(process.env.CHECK_DETAIL||'high');
    const device=await panel.locator('small').textContent();
    console.log(device);
    if(gpu)assert.doesNotMatch(device,/unidentified|swiftshader|software|llvmpipe|lavapipe|warp\b|basic render driver|softpipe/i);
    if(touch)await panel.locator('button').tap();else await panel.locator('button').click();
    await tab.waitForFunction(()=>!!document.documentElement.dataset.check,null,{timeout:1200000});
    console.log(await panel.locator('output').textContent());
    assert.deepEqual(errors,[]);
    const report=await tab.evaluate(()=>window.fieldResults);
    assert.ok(report&&report.runs.length===7&&report.opens.length===16&&report.scenario.bytes>0);
    assert.deepEqual(report.errors,[]);
    if(report.quality==='high'){
      for(const r of report.runs.filter(r=>/Willow Bend|wooded valley|lily pond/.test(r.name)))
        assert.ok(r.mirrors>0,'Missing reflections in '+r.name);
    }
    assert.ok(report.runs.every(r=>r.calls>0&&r.triangles>0));
    writeFileSync(process.env.CHECK_JSON,JSON.stringify(report,null,2)+'\n');
  }finally{await browser.close();}
}
