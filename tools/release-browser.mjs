// Shared browser harness. Load an actual HTML export, with no network,
// storage shared with a player, or modifications to game logic.
import { createRequire } from 'node:module';
import { readFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import assert from 'node:assert/strict';
const { chromium } = createRequire(import.meta.url)('playwright');
const flags={executablePath:process.env.CHROMIUM_PATH||undefined,
  args:['--use-gl=angle','--use-angle=swiftshader','--enable-webgl','--disable-gpu-compositing','--ignore-gpu-blocklist','--enable-unsafe-swiftshader']};
export const launch = (extra={})=>chromium.launch({...flags,...extra});
/** A disposable offline profile for actual shutdown, restart and storage tests. */
export const restart=(profile,width=1366,height=768)=>chromium.launchPersistentContext(profile,{
  ...flags,headless:true,viewport:{width,height},reducedMotion:'reduce',offline:true,
});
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
