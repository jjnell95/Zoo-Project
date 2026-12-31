// Exercise a large zoo in a fresh local browser profile. Pass a game
// file and a portable zoo with 200+ animals, 200+ parties or 4,000+ props.
// WEBKIT=1 uses Playwright WebKit. Set CHECK_INTERRUPTION=1 to also test
// cancelling the in-flight worker and the synchronous failure path.
import {launch} from './release-browser.mjs';
import {createRequire} from 'node:module';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {inflateRawSync} from 'node:zlib';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';

const [path,fixture]=process.argv.slice(2);
if(!fixture)throw Error('Supply an HTML file and a large zoo');
const code=readFileSync(fixture,'utf8').trim();
const wk=process.env.WEBKIT==='1',extra=process.env.CHECK_INTERRUPTION==='1';
const local=wk||process.env.FILE_URL==='1';
const url=local?pathToFileURL(resolve(path)).href:'http://127.0.0.1/game';
const html=readFileSync(path);
const browser=wk?await createRequire(import.meta.url)('playwright').webkit.launch():await launch();
try {
  for (const mode of extra?['write','supersede','blocked','quit']:['write']) {
    const page=await browser.newPage({offline:!local,viewport:{width:1280,height:720},reducedMotion:'reduce'});
    const errors=[];
    page.setDefaultTimeout(150000);
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,100));});
    await page.route(/^https?:/,r=>r.request().url()===url ? r.fulfill({body:html,contentType:'text/html'}) : r.abort());
    await page.addInitScript(mode=>{
      const W=window.Worker;
      window.capture={};
      window.Worker=class extends W{
        constructor(url,opt) {
          const recording=opt?.name==='Zoo autosave';
          if(recording&&mode==='blocked'){
            window.capture.blocked=true;
            throw new Error('Test unavailable worker');
          }
          super(url,opt);
          this.recording=recording;
          if(recording)this.addEventListener('message',e=>{window.capture.text=e.data;});
        }
        postMessage(data,...rest){
          const mark=window.capture;
          if(!this.recording)return super.postMessage(data,...rest);
          mark.tick=data.tick;
          if(mode==='write'){
            const t=performance.now();
            super.postMessage(data,...rest);
            mark.cost=performance.now()-t;
            mark.expected=window.menagerie.exportCode();
          }
          // Otherwise hold the response until a manual action intervenes.
        }
        terminate(){
          if(this.recording)window.capture.cancelled=true;
          super.terminate();
        }
      };
    },mode);
    await page.goto(url);
    await page.waitForSelector('html[data-ready]');
    const first=await page.evaluate(async code=>{
      const g=window.menagerie;
      const result=await g.importCode(code);
      if(!result.ok)throw Error(result.reason);
      g.setSpeed(1);
      return g.sim.state.tick;
    },code);
    await page.waitForFunction(()=>window.capture.tick!==undefined||window.capture.blocked);
    if (mode==='write') {
      await page.waitForFunction(()=>!!window.capture.text);
      const [tick,expected,text,cost]=await page.evaluate(async()=>{
        const m=window.capture;
        return [m.tick,await m.expected,m.text,m.cost];
      });
      const normal=inflateRawSync(Buffer.from(expected.slice(4),'base64')).toString();
      assert.ok(tick>first);
      assert.ok(normal===text,'worker and explicit save of the same tick must be byte identical');
      console.log('Capture',tick,'queued in',Math.round(cost),'ms');
    }
    const expected=await page.evaluate(async mode=>{
      const g=window.menagerie,c=window.capture;
      g.setSpeed(0);
      if(mode==='write')return c.tick;
      if(mode==='blocked')return null;
      if(c.cancelled)throw Error('Already terminated');
      g.sim.step();
      const now=g.sim.state.tick;
      if(mode==='quit')g.quitToTitle();
      else if(!(await g.save()).ok)throw Error('Save failed');
      if(!c.cancelled)throw Error('Stale capture still active');
      return now;
    },mode);
    await page.waitForFunction(async()=> (await window.menagerie.saves()).some(m=>m.auto));
    const loaded=await page.evaluate(async()=>{
      const g=window.menagerie;
      const m=(await g.saves()).find(m=>m.auto);
      const result=await g.load(m.slot);
      if(!result.ok)throw Error(result.reason);
      g.setSpeed(0);
      return g.sim.state.tick;
    });
    if(expected!==null)assert.equal(loaded,expected);
    else assert.ok(loaded>first);
    assert.deepEqual(errors,[]);
    console.log(mode,'reloaded tick',loaded);
    await page.close();
  }
} finally {await browser.close();}
