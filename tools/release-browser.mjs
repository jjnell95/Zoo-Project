// Shared browser harness. Load an actual HTML export, with no network,
// storage shared with a player, or modifications to game logic.
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createRequire } from 'node:module';
import { readFileSync, mkdirSync, mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import assert from 'node:assert/strict';
const { chromium } = createRequire(import.meta.url)('playwright');
const flags={executablePath:process.env.CHROMIUM_PATH||undefined,
  args:['--use-gl=angle','--use-angle=swiftshader','--enable-webgl','--disable-gpu-compositing','--ignore-gpu-blocklist','--enable-unsafe-swiftshader']};
export const launch = (extra={})=>chromium.launch({...flags,...extra});
/** A disposable offline profile for actual shutdown, restart and storage tests. */
export const restart=(profile,width=1366,height=768)=>chromium.launchPersistentContext(profile,{
  ...flags,headless:true,viewport:{width,height},reducedMotion:'reduce',offline:true,
});
// A real Chromium 200% default zoom, with no viewport or density
// emulation. This temporary profile is never used for personal browsing.
export async function atDoubleZoom(run){
  const profile=mkdtempSync(join(tmpdir(),'zoo-zoom-'));
  let context;
  try{
    mkdirSync(join(profile,'Default'));
    const level=Math.log(2)/Math.log(1.2);
    writeFileSync(join(profile,'Default','Preferences'),JSON.stringify({
      partition:{default_zoom_level:{x:level}},browser:{default_zoom_level:level}
    }));
    context=await chromium.launchPersistentContext(profile,{
      ...flags,headless:true,offline:true,reducedMotion:'reduce',viewport:null,args:[...flags.args,'--window-size=1280,720'],
    });
    return await run(context);
  }finally{
    try{await context?.close();}finally{rmSync(profile,{recursive:true,force:true});}
  }
}
// Start an isolated local headless browser without focus emulation. A
// standard automated page stays "visible" even when another tab is active.
// The endpoint is chosen by this child and belongs only to this test run.
export async function tabSwitch(profile,run){
  const child=spawn(flags.executablePath||chromium.executablePath(),[
    '--headless','--no-first-run','--no-default-browser-check','--no-sandbox','--disable-dev-shm-usage',
    '--disable-background-networking','--force-prefers-reduced-motion','--window-size=1366,768',
    '--user-data-dir='+profile,'--remote-debugging-address=127.0.0.1','--remote-debugging-port=0',...flags.args,'about:blank',
  ],{stdio:['ignore','ignore','pipe']});
  const exit=once(child,'exit');
  let browser;
  try{
    const endpoint=await new Promise((resolve,reject)=>{
      const timer=setTimeout(()=>reject(Error('Temporary test browser did not start')),30000);
      let data='';
      child.stderr.on('data',chunk=>{
        data=(data+chunk).slice(-4096);
        const ws=data.match(/DevTools listening on (ws:\/\/127\.0\.0\.1:\d+\/devtools\/browser\/[\da-f-]+)\s/);
        if(ws){clearTimeout(timer);resolve(ws[1]);}
      });
      exit.then(()=>{clearTimeout(timer);reject(Error('Browser exited'));},reject);
    });
    browser=await chromium.connectOverCDP(endpoint,{noDefaults:true,isLocal:true});
    const context=browser.contexts()[0];
    await context.setOffline(true);
    return await run(context);
  }finally{
    if(browser)await browser.close();
    if(child.exitCode===null)child.kill('SIGTERM');
    await exit;
  }
}
export async function harness({path=process.argv[2]||'dist/zoo-director.html', out=process.argv[3]||'.tmp/evidence',
  browser, context, init, prefs={}, width=1280, height=720, density=1, touch=false}={}) {
  mkdirSync(out,{recursive:true});
  const url='http://127.0.0.1/game',html=readFileSync(path);
  const options={offline:true,viewport:{width,height},deviceScaleFactor:density,hasTouch:touch,isMobile:touch,reducedMotion:'reduce'};
  const page=context?await context.newPage():await browser.newPage(options);
  const log=[], errors=[];
  page.on('pageerror',e=>{console.log(e.message.slice(0,240));errors.push(e.message);});
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,175));});
  page.setDefaultTimeout(90000);
  await page.route('**/*',r=>{if(r.request().url()===url)return r.fulfill({body:html,contentType:'text/html'});errors.push('Unrequested network access');return r.abort();});
  if(prefs!==null)await page.addInitScript(p=>{try {localStorage.setItem('mm-prefs',JSON.stringify(p));} catch {}},
    {quality:'auto',music:0,effects:0,still:true,handTip:true,coachDone:true,...prefs});
  if(init)await page.addInitScript(init);
  const ready=async()=>{await page.waitForSelector('html[data-ready]');await page.evaluate(()=>document.fonts.ready.then(()=>true));};
  await page.goto(url);await ready();
  const btn=(name,root=page)=>root.getByRole('button',{name,exact:true});
  const press=key=>page.keyboard.press(key);
  const label=name=>page.getByLabel(name,{exact:true});
  const frame=(n=1)=>page.evaluate(async count=>{for(let i=0;i<count;i++)await new Promise(requestAnimationFrame);},n);
  const shot=async name=>{
    await page.screenshot({path:join(out,name+'.png'),animations:'disabled'});
    log.push(name);
    console.log('Captured',name);
  };
  const load=async (file,live=false)=>{
    await btn('Load game').click();
    if(live)await page.getByRole('checkbox',{name:'Start on live map'}).check();
    await label('Choose a zoo file').setInputFiles(file);
    await page.locator(live?'.lp':'.bar').waitFor();
    await page.mouse.move(2,2);
  };
  const finish=async()=>{assert.deepEqual(errors,[]);await page.close();};
  return {page,btn,press,label,frame,shot,load,finish,ready,log,errors,out};
}
