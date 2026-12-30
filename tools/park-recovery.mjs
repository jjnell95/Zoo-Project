// Real import, pause, manual download, restart and alternate storage paths.
// Use the fixed baseline fixtures from release-replay.ts as argument 3.
import {harness,launch,tabSwitch} from './release-browser.mjs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {mkdtempSync,readFileSync,writeFileSync,rmSync} from 'node:fs';
import {inflateRawSync,deflateRawSync} from 'node:zlib';
import assert from 'node:assert/strict';

const home=process.argv[3],out=join(home,'recovery'), file=k=>join(home,k+'.zoo.txt');
const only=process.argv.slice(4), folder=mkdtempSync(join(tmpdir(),'reserve-storage-'));
const unpack=txt=>JSON.parse(inflateRawSync(Buffer.from(txt.trim().slice(4),'base64')));
const sample=page=>page.evaluate(()=>window.menagerie.exportCode()).then(unpack);
const browser=await launch();
const run=async(name,job,init)=>{
  if(only.length&&!only.includes(name))return;
  console.log(name);
  if(name==='lifecycle')return tabSwitch(join(folder,'browser'),async context=>{
    const h=await harness({context,out,prefs:{quality:'low'}});
    try{await job(h);await h.finish();}
    catch(e){await h.shot('clock-failure').catch(()=>{});throw e;}
  });
  const h=await harness({browser,out,init,prefs:{quality:'low'}});
  try{await job(h);await h.finish();}
  catch(e){
    await h.shot(name+'-trouble').catch(()=>{});
    console.error(h.errors.slice(0,3));
    throw e;
  }
};
const save=async({page,btn})=>btn('Save game',page.locator('.lp')).click();
const download=async({page,btn},name)=>{
  const done=page.waitForEvent('download');
  await btn('Download zoo').click();
  const path=join(folder,name+'.zoo.txt');
  await (await done).saveAs(path);
  assert.deepEqual(unpack(readFileSync(path,'utf8')),await sample(page));
  return path;
};
async function unavailable(h,quota=false){
  const {page,load,ready,shot}=h;
  await load(file('red_ink'),true);
  if(quota){
    const session=await page.context().newCDPSession(page);
    await session.send('Storage.overrideQuotaForOrigin',{origin:new URL(page.url()).origin,quotaSize:1});
  }
  const before=await sample(page);
  await save(h);
  await page.locator('.slot-none').first().click();
  const note=page.locator('.modal.wide .form-note');
  await note.filter({hasText:/only until this page closes/i}).waitFor({timeout:20000});
  const reason=await note.innerText(), name=quota?'Quota':'Denied';
  assert.match(reason,/Download zoo/);
  await page.locator('.slot-temp').first().waitFor();
  assert.equal(await page.locator('.slot-temp').first().innerText(),'This tab only');
  await shot(name);
  const copy=await download(h,name);
  await page.reload();await ready();await load(copy,true);
  assert.deepEqual(await sample(page),before);
  console.log(name,reason,'Downloaded file reopened');
}
try{
  await run('denied',h=>unavailable(h),()=>{
    for(const prop of ['indexedDB','localStorage'])Object.defineProperty(window,prop,{
      get(){throw new DOMException('Site storage blocked','SecurityError');},
    });
  });
  await run('quota',h=>unavailable(h,true));
  await run('invalid',async({page,load,label,press,btn,shot})=>{
    await load(file('the_pit'));
    const original=await sample(page);
    await press('Escape');await btn('Load').click();
    const note=page.locator('.modal.wide .form-note');
    const code=readFileSync(file('southern'),'utf8');
    const samples=[
      ['other','An unrelated file',/Choose a .*zoo/i],
      ['truncated',code.slice(0,Math.floor(code.length*.72)),/damaged|incomplete|unreadable/i],
      ['oversize','MM1.'+'x'.repeat(24_000_000),/far too large/i],
      ['expanded','MM1.'+deflateRawSync('x'.repeat(24_000_001)).toString('base64'),/damaged|incomplete|unreadable/i],
    ];
    for(const [reason,text,expected] of samples){
      const path=join(folder,reason+'.zoo.txt');writeFileSync(path,text);
      await label('Choose a zoo file').setInputFiles(path);
      await note.filter({hasText:expected}).waitFor({timeout:30000});
      assert.deepEqual(await sample(page),original);
      console.log(reason,await note.innerText(),'Current park intact');
    }
    await shot('Invalid-file');
    await press('Escape');await btn('Back to the zoo').click();
    assert.deepEqual(await sample(page),original);
  });
  await run('lifecycle',async h=>{
    const {page,load,btn,press,ready,label}=h;
    await load(file('the_pit'),true);
    const map=page.locator('.lp');
    const clock=()=>page.evaluate(()=>[window.menagerie.sim.state.tick,window.menagerie.speed()]);
    const run=()=>btn('Play at 1×',map).click(),pause=()=>btn('Pause',map).click();
    const [start]=await clock();
    const past=t=>page.waitForFunction(a=>window.menagerie.sim.state.tick>a,t);
    await run();await past(start+5);
    await save(h);
    const [at,stopped]=await clock();
    assert.equal(stopped,0);
    await page.locator('.slot-none').first().click();
    await page.getByText('Saved in slot 1.').waitFor();
    assert.deepEqual(await clock(),[at,0]);
    const manual=await sample(page);
    await press('Escape');
    await past(at+6);
    assert.equal((await clock())[1],1);
    await page.evaluate(()=>{
      window.log=[];
      for(const key of ['visibilitychange','freeze','resume'])document.addEventListener(key,()=>{
        window.log.push([key,document.visibilityState,window.menagerie.sim.state.tick]);
      });
    });
    const front=await page.context().newPage();
    await front.bringToFront();
    // Stay in the background for longer than the simulation's stall limit.
    await new Promise(resolve=>setTimeout(resolve,1250));
    await front.close();
    await page.bringToFront();
    await page.waitForFunction(()=>document.visibilityState==='visible');
    const log=await page.evaluate(()=>window.log);
    console.log('Lifecycle',log);
    const hide=log.find(i=>i[1]==='hidden'),back=log.find(i=>i[0]==='visibilitychange'&&i[1]==='visible');
    assert(hide&&back&&back[2]-hide[2]<=1);
    await past(back[2]+6);
    await pause();
    const current=await sample(page);
    assert.equal((await clock())[1],0);
    // Force pagehide while the last write may still be in flight.
    await page.reload();await ready();
    await btn('Load game').click();await label('Start on live map').check();
    await page.getByRole('heading',{name:'Saved automatically'}).waitFor();
    await page.locator('.slot-row .slot').first().click();
    await map.waitFor();
    assert.deepEqual(await sample(page),current);
    await page.reload();await ready();
    await btn('Load game').click();await label('Start on live map').check();
    await page.locator('.slot-row .slot').last().click();await map.waitFor();
    assert.deepEqual(await sample(page),manual);
    console.log('Verified manual save at',at,'and pagehide copy at',current.rest.tick);
  });
}finally{await browser.close();rmSync(folder,{recursive:true,force:true});}
