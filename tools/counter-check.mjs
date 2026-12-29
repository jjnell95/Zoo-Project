// CHROMIUM_PATH=/usr/bin/chromium node tools/counter-check.mjs HTML OUT PARK
// Time event handlers including layout. These are not full frame times.
import { launch,harness } from './release-browser.mjs';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import assert from 'node:assert/strict';
const browser=await launch();
try{
  const {page,btn,label,load,press,shot,out,finish}=await harness({browser,width:1280,height:720});
  const live=page.locator('.lp'),desk=page.locator('.guest-manager');
  await load(process.argv[4],true);
  await btn('Park office',live).click();
  const tick=await page.evaluate(()=>window.menagerie.sim.state.tick);
  const snapshots=[];
  await page.evaluate(()=>{
    const a=window.counterSamples=[];
    for(const type of ['click','input'])document.addEventListener(type,e=>{
      const start=performance.now();
      const tag=e.target.closest('.gm-list button')?'row':e.target.type==='search'?'search':'open';
      setTimeout(()=>{
        document.body.getBoundingClientRect();
        a.push({tag,ms:performance.now()-start,rows:document.querySelectorAll('.gm-list button').length});
      },0);
    },true);
  });
  await btn('Facilities',desk).click();
  const rows=desk.locator('.gm-list button'),next=btn('Next facilities',desk);
  await rows.first().waitFor();
  await shot('Facility-list');
  const read=async tag=>{
    const selected=desk.locator('.gm-list [aria-pressed=true]');
    const row=await selected.innerText();
    const name=await desk.locator('.gm-facility h3').innerText();
    assert(row.includes(name));
    snapshots.push({tag,row,visible:await rows.count()});
  };
  await read('open');
  if(await next.isVisible()){
    await next.click();await read('next');
    assert.notEqual(snapshots[1].row,snapshots[0].row);
    await btn('Previous facilities',desk).click();await read('back');
    assert.equal(snapshots[0].row,snapshots[2].row);
  }
  for(let j=0;j<18;j++){
    const item=rows.nth(1+j%4);
    await item.click();
    assert.equal(await item.getAttribute('aria-pressed'),'true');
  }
  const query=label('Find a facility');
  for(let j=0;j<3;j++){
    await query.pressSequentially('bench');
    await read('search');
    assert(snapshots.at(-1).row.toLowerCase().includes('bench'));
    await query.fill('');
  }
  await label('Order facilities').selectOption('name');
  await rows.nth(3).click();await read('sorted');
  if(await next.isVisible()){
    await next.click();await rows.nth(3).click();await read('second');
    await page.setViewportSize({width:400,height:760});
    await shot('Facility-small');
    const [a,b]=await desk.locator('.gm-facilities').evaluate(e=>[e.clientWidth,e.scrollWidth]);
    assert(b<=a+2,'Small layout overflow '+a+' '+b);
  }
  const samples=await page.evaluate(()=>window.counterSamples);
  await press('Escape');await live.waitFor();
  assert.equal(await page.evaluate(()=>window.menagerie.sim.state.tick),tick);
  const metrics=['row','search'].map(tag=>{
    const times=samples.filter(a=>a.tag===tag).map(a=>a.ms).sort((a,b)=>a-b);
    return {tag,count:times.length,median:times[Math.floor(times.length/2)],p95:times[Math.floor(times.length*.95)]};
  });
  console.log(metrics,snapshots[0]);
  writeFileSync(join(out,'facilities.json'),JSON.stringify({metrics,snapshots,samples},null,2));
  await finish();
}finally{await browser.close();}
