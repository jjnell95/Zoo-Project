// CHROMIUM_PATH=/usr/bin/chromium node tools/picnic-check.mjs HTML OUT PARK
import { launch,harness } from './release-browser.mjs';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import assert from 'node:assert/strict';
const browser=await launch();
try{
  const {page,btn,label,load,press,shot,out,finish}=await harness({browser,width:1366,height:810});
  const map=page.locator('.lp'),desk=page.locator('.guest-manager'),panel=desk.locator('.gm-plan');
  const state=()=>page.evaluate(()=>{
    const {world,props,buildings,money,tick}=window.menagerie.sim.state;
    return {tick,money,plants:props.length,tables:buildings.filter(b=>b.def==='picnic_table').length,
      paths:world.path.reduce((a,b)=>a+b,0)};
  });
  const width=async()=>{
    const [client,scroll]=await panel.evaluate(e=>[e.clientWidth,e.scrollWidth]);
    assert(scroll<=client+3,'Overflow '+[client,scroll].join('/'));
  };
  try{
    await load(process.argv[4],true);
    const before=await state();
    await btn('Park office',map).click();
    await btn('Guest queues',desk).click();
    await btn('Picnic tables',desk).click();
    await label('Takeout counter').waitFor();
    const head=panel.locator('.gm-side>.gm-detail').first();
    const report=await head.innerText();
    await label('Maximum picnic tables').fill('16');await press('Tab');
    await width();await shot('Picnic');
    await label('Takeout counter').selectOption({index:1});
    await shot('Counter-walk');
    const selected=panel.locator('.gp-sites [aria-pressed=true]');
    const n=await selected.count();
    assert(n>1);
    const first=btn('Picnic site 1',panel);
    await first.focus();await press('Space');
    assert.equal(await selected.count(),n-1);
    await first.click();
    assert.equal(await selected.count(),n);
    const quote=await panel.locator('.gp-review').innerText();
    await page.setViewportSize({width:390,height:755});
    await width();
    const build=panel.getByRole('button',{name:/^Build \d+ table/});
    await build.scrollIntoViewIfNeeded();
    await shot('Picnic-small');
    assert.deepEqual(await state(),before);
    await build.click();
    await btn('Undo tables',panel).waitFor();
    const after=await state();
    assert.deepEqual(after,{...before,tables:before.tables+n,money:after.money});
    await page.setViewportSize({width:1366,height:810});
    await shot('Picnic-built');
    const revised=await head.innerText();
    assert.notEqual(revised,report);
    await btn('Undo tables',panel).click();
    assert.deepEqual(await state(),before);
    assert.equal(await head.innerText(),report);
    await press('Escape');await map.waitFor();
    writeFileSync(join(out,'picnic.json'),JSON.stringify({report,revised,before,after,n,quote},null,2));
    console.log({report,revised,before,after,n,quote});
    await finish();
  }catch(e){console.log((await page.locator('body').innerText()).slice(-530));await shot('Picnic-issue');throw e;}
}finally{await browser.close();}

