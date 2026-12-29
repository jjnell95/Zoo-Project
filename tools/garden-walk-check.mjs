// CHROMIUM_PATH=/usr/bin/chromium node tools/garden-walk-check.mjs HTML OUT PARK
// Walk from the live map via Park office. Use UI for all edits, read the
// park to verify that the order and undo exactly match the quoted work.
import { launch,harness } from './release-browser.mjs';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import assert from 'node:assert/strict';
const browser=await launch();
try {
  const {page,btn,label,load,press,shot,out,finish}=await harness({browser,width:1366,height:810});
  const map=page.locator('.lp'),desk=page.locator('.guest-manager'),panel=desk.locator('.gw-walk');
  const state=()=>page.evaluate(()=>{
    const {world,props,buildings,money,tick}=window.menagerie.sim.state;
    return {tick,money,plants:props.length,facilities:buildings.length,
      borders:world.edging?.reduce((a,b)=>a+b,0)??0};
  });
  const width=async()=>{
    const [client,scroll]=await panel.evaluate(e=>[e.clientWidth,e.scrollWidth]);
    assert(scroll<=client+3,'Garden overflow '+[client,scroll].join('/'));
    const widths=await panel.locator('.gw-themes button').evaluateAll(buttons=>buttons.map(b=>{
      const p=b.querySelector('.portrait');
      return [p.offsetWidth,b.clientWidth,b.querySelector('b').offsetHeight,parseFloat(getComputedStyle(b.querySelector('b')).lineHeight)];
    }));
    assert(widths.length===4&&widths.every(([w,total,h,line])=>w>=24&&w<total*.4&&h<line*3.1),JSON.stringify(widths));
  };
  try{
    await load(process.argv[4],true);
    const before=await state();
    await btn('Park office',map).click();
    await btn('Garden walk',desk).click();
    await panel.waitFor();
    const dest=await label('Garden destination').inputValue();
    await shot('Garden-walk');
    await width();
    await btn('Lantern lagoon',panel).click();
    await panel.getByText('Replace old borders',{exact:true}).click();
    await label('Route choice').selectOption('rides');
    await label('Walk length').selectOption('0');
    await label('Walk length').selectOption('2');
    await label('Route choice').selectOption('foot');
    await btn('Redwood glade',panel).click();
    const selected=panel.locator('.gw-sections [aria-pressed=true]');
    const n=await selected.count();
    assert(n>0);
    const first=btn('Section 1',panel);
    await first.focus();await press('Space');
    assert.equal(await selected.count(),n-1);
    await first.click();
    assert.equal(await selected.count(),n);
    await shot('Garden-plan');
    await page.setViewportSize({width:390,height:755});
    await width();
    await btn('Build walk',panel).scrollIntoViewIfNeeded();
    await shot('Garden-small');
    assert.deepEqual(await state(),before);
    const quote=await panel.locator('.gw-bill').innerText();
    await btn('Build walk',panel).click();
    await btn('Undo walk',panel).waitFor();
    const after=await state();
    assert(after.plants>before.plants||after.facilities>before.facilities||after.borders!==before.borders);
    await page.setViewportSize({width:1366,height:810});
    await shot('Garden-built');
    await btn('Undo walk',panel).click();
    assert.deepEqual(await state(),before);
    await btn('Redo walk',panel).click();
    assert.deepEqual(await state(),after);
    await btn('Guest routes',panel).click();
    assert.equal(await label('Exhibit on route').inputValue(),dest);
    await btn('Garden walk',desk).click();
    assert.equal(await label('Garden destination').inputValue(),dest);
    await press('Escape');
    await map.waitFor();
    assert.deepEqual(await state(),after);
    writeFileSync(join(out,'garden.json'),JSON.stringify({before,after,dest,n,quote},null,2));
    console.log({before,after,dest,n,quote});
    await finish();
  }catch(e){console.log((await page.locator('body').innerText()).slice(-520));await shot('Garden-issue');throw e;}
}finally{await browser.close();}
