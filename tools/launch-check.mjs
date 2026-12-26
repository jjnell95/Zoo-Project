// Five independent cold starts of the actual file. CHECK_COATS=1 checks
// WebGL storage and release across quality changes instead of timing loads.
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
const { chromium } = createRequire(import.meta.url)('playwright');
const [file='dist/zoo-director.html'] = process.argv.slice(2);
const html=readFileSync(file), park=readFileSync('docs/Wildlife-Gardens.zoo.txt','utf8');
const gpu=process.env.CHECK_GPU==='1', probe=process.env.CHECK_COATS==='1';
const quality=probe?'auto':process.env.CHECK_DETAIL||'auto';
const opts=process.env.CHECK_TOUCH==='1'
  ? {viewport:{width:844,height:390},hasTouch:true,isMobile:true,deviceScaleFactor:2}
  : {viewport:{width:1152,height:720}};
const report={sha256:createHash('sha256').update(html).digest('hex'),bytes:html.length,quality,opts,samples:[]};
const url='http://localhost/cold';
for(let i=0;i<(probe?1:5);i++){
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,
    args:gpu?['--enable-gpu','--enable-webgl']:['--use-gl=angle','--use-angle=swiftshader','--enable-webgl',
      '--ignore-gpu-blocklist','--enable-unsafe-swiftshader']});
  try{
    const page=await browser.newPage({offline:true,reducedMotion:'reduce',...opts}),errors=[];
    page.setDefaultTimeout(85000);
    page.on('pageerror',err=>errors.push(String(err)));
    page.on('console',e=>{if(e.type()==='error')errors.push(e.text().slice(0,150));});
    await page.route('**/*',r=>r.request().url()===url?r.fulfill({body:html,contentType:'text/html'}):r.abort());
    await page.addInitScript(instrument,{quality,probe});
    await page.goto(url);
    await page.waitForSelector('html[data-ready]');
    const result=await page.evaluate(async code=>{
      const g=window.menagerie,v=g.view,gl=v.gl.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info');
      g.front?.show(false);v.hold(0);
      const frame=v.frame.bind(v);v.frame=()=>{};
      const t=performance.now(),r=await g.importCode(code);
      if(!r.ok)throw Error(r.reason);
      window.draw=()=>{
        frame(1/20,1,false);
        gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));
      };
      draw();
      return {readyMs:Math.round(tready),loadAndDrawMs:Math.round(performance.now()-t),
        renderer:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):'Unidentified',images,uploads,
        stats:v.gl.info.render,size:[gl.drawingBufferWidth,gl.drawingBufferHeight],error:gl.getError()};
    },park);
    if(gpu)assert.doesNotMatch(result.renderer,/unidentified|swiftshader|software|llvmpipe|lavapipe|warp\b|basic render driver|softpipe/i);
    assert.equal(result.error,0);
    console.log(i+1,result.readyMs,result.loadAndDrawMs,result.uploads,result.images.find(([w,h])=>6*w===5*h));
    if(probe)result.changes=await checkCoats(page);
    assert.deepEqual(errors,[]);
    report.samples.push(result);
    if(process.env.CHECK_JSON)writeFileSync(process.env.CHECK_JSON,JSON.stringify(report,null,2)+'\n');
  }finally{await browser.close();}
}

function instrument({quality,probe}){
  let seed=84127;
  Math.random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  localStorage.setItem('mm-prefs',JSON.stringify({quality,music:0,effects:0,handTip:true,still:true}));
  window.uploads=[];window.images=[];
  const api=WebGL2RenderingContext.prototype,storage=api.texStorage2D;
  const active=new Map();
  api.texStorage2D=function(t,l,f,w,h){
    if(w*6===h*5&&w>800){
      uploads.push([w,h,Math.trunc(l)]);
      if(probe)active.set(this.getParameter(this.TEXTURE_BINDING_2D),w);
    }
    return storage.apply(this,arguments);
  };
  if(probe){
    window.activeSheets=()=>[...active.values()];
    const release=api.deleteTexture;
    api.deleteTexture=function(texture){
      active.delete(texture);
      return release.apply(this,arguments);
    };
  }
  const decode=HTMLImageElement.prototype.decode;
  HTMLImageElement.prototype.decode=async function(){
    const start=performance.now();
    await decode.apply(this,arguments);
    if(this.width>800)images.push([this.width,this.height,Math.round(performance.now()-start)]);
  };
  new MutationObserver((_,o)=>{
    if(document.documentElement?.dataset.ready){window.tready=performance.now();o.disconnect();}
  }).observe(document,{subtree:true,attributes:true,attributeFilter:['data-ready']});
}

async function checkCoats(page){
  const steps=[];
  async function inspect(label,width){
    const step=await page.evaluate(label=>{
      draw();
      const gl=window.menagerie.view.gl.getContext();
      return {label,active:activeSheets(),uploads:uploads.length,error:gl.getError()};
    },label);
    console.log(step);
    assert.equal(step.error,0);
    assert.deepEqual(step.active,[width]);
    steps.push(step);
  }
  const decoded=async count=>page.waitForFunction(n=>images.filter(([w,h])=>6*w===5*h).length>=n,count);
  await inspect('New park',1280);
  await page.evaluate(()=>{
    const g=window.menagerie;
    window.zebra={type:'animal',id:g.sim.state.animals.find(a=>a.species==='zebra').id};
    g.view.follow(zebra,true);
  });
  await decoded(2);
  await inspect('Automatic wildlife camera',2560);
  await page.evaluate(()=>menagerie.view.follow(null));
  await inspect('Return to park',2560);
  await page.evaluate(()=>menagerie.view.quality('low'));
  await decoded(3);
  await page.evaluate(()=>menagerie.view.follow(zebra,true));
  await inspect('Low wildlife camera',1280);
  await page.evaluate(()=>{
    const v=menagerie.view;
    v.quality('high');v.quality('low');
  });
  await decoded(4);
  await inspect('Low wins a rapid change',1280);
  await page.evaluate(()=>{
    const v=menagerie.view;
    v.follow(null);v.quality('auto');
    window.enlarged=false;
    v.study({species:'tiger',stage:'adult',sex:'m'},0,960,'day',()=>window.enlarged=true);
  });
  await page.waitForFunction(()=>window.enlarged);
  await inspect('Large preview',2560);
  await page.evaluate(()=>{
    const trial=menagerie.view.borrow();
    trial.setSim(menagerie.sim);
    trial.follow(zebra,true);trial.frame(.05,1,false);trial.release();
  });
  await inspect('Return from shared trial view',2560);
  await page.evaluate(()=>menagerie.view.setSim(menagerie.sim));
  await decoded(6);
  await inspect('Reopen park',1280);
  assert.equal(steps.at(-1).uploads,5);
  return steps;
}
