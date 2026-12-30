// Build through the menus. Prices, locations and filter state are read from
// the visible dialog, the browser's mix library and the actual sim.
import {launch,harness} from './release-browser.mjs';
import assert from 'node:assert/strict';
import {join} from 'node:path';
import {writeFileSync} from 'node:fs';
const browser=await launch();
const {page,btn,label,press,frame,shot,load,finish,out}=await harness({browser,prefs:{quality:'low'}});
try{
  await load(join(out,'meadow.zoo.txt'));
  page.setDefaultTimeout(24000);
  const snap=()=>page.evaluate(()=>{
    const s=window.menagerie.sim.state;
    return {money:s.money,plants:s.props.map(({id,...p})=>p),ledger:s.ledger,tick:s.tick};
  });
  const shelf=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('zd-planting-v1')??'[]'));
  const before=await snap();
  await press('/');
  await page.locator('.panel .find input[type=search]').fill('Young coast redwood');
  await page.locator('.panel .it').first().click();
  const mode=page.locator('.plant-mode');
  const editor=page.locator('.mix-editor');
  await btn('Custom',mode).click();
  await label('Mix library').selectOption({label:'Coast redwood forest'});
  await btn('Balance',editor).click();
  const tree=label('Old-growth coast redwood weight'),fern=label('Western sword fern weight');
  await tree.press('End');await fern.press('ArrowRight');await fern.press('ArrowRight');
  await label('Drift breadth').selectOption('150');
  await label('Mix name').fill('Raven bluff');
  await btn('Save',editor).click();
  console.log('Stored',await shelf());
  assert.deepEqual((await shelf())[0].blend,{v:1,breadth:150,weights:{coast_redwood:9,sword_fern:5}});
  const views=[];
  for(const [width,height] of [[1280,720],[390,844],[640,360],[1366,768]]){
    await page.setViewportSize({width,height});await frame(2);
    const notes=await editor.evaluate(el=>{
      const q=selector=>el.querySelector(selector);
      const body=el.closest('.modal-body');
      const overflow=Array.from(el.querySelectorAll('.mix-tuning, .mix-weights, .mix-weight, .mix-brush, .mix-footer, .mix-storage')).filter(x=>x.scrollWidth>x.clientWidth+3);
      return {width:body.clientWidth,scroll:body.scrollWidth,h:q('.mix-tuning').clientHeight,issues:overflow.map(x=>x.className)};
    });
    views.push({width,height,notes});console.log('Balance',width,notes);
    if(width!==1366)await shot('Balance-'+width);
    assert(notes.width+4>=notes.scroll&&notes.h>50&&!notes.issues.length);
  }
  await btn('Reset',editor).click();
  await label('Mix library').selectOption({label:'Oak woodland'});
  await label('Mix library').selectOption({label:'Raven bluff'});
  assert.equal(await tree.inputValue(),'9');assert.equal(await fern.inputValue(),'5');
  assert.equal(await label('Drift breadth').inputValue(),'150');
  await btn('Use mix',editor).click();await frame(3);
  await page.mouse.move(735,315);await page.mouse.down();await page.mouse.move(990,490,{steps:7});
  await frame(2);
  const price=await page.locator('.ws-toggle').innerText();
  const preview=await page.locator('.tag-top').innerText();
  const proposed=Number(preview.match(/Raven bluff\s*·\s*(\d+)/)?.[1]);
  console.log('Work order',price,preview);
  await shot('Redwood-quote');
  await page.mouse.up();await frame(2);
  const planted=await snap();
  const added=planted.plants.length-before.plants.length;
  console.log('Plants before / after / added, cost',before.plants.length,planted.plants.length,added,10*(before.money-planted.money));
  assert(added>4);
  assert.equal(added,proposed);
  assert.deepEqual(planted.plants.slice(0,before.plants.length),before.plants);
  assert(Math.abs(Number(price.match(/\$([\d,]+\.?\d*)/)[1].replaceAll(',',''))-10*(before.money-planted.money))<.01);
  await page.mouse.move(2,2);await shot('Redwood-drift');
  await press('Control+z');await frame(2);
  assert.deepEqual(await snap(),before);
  await press('Control+y');await frame(2);
  assert.deepEqual(await snap(),planted);
  writeFileSync(join(out,'balance.json'),JSON.stringify({before,planted,price,views,preview,added,saved:await shelf()},null,2));
  await finish();
}catch(e){
  console.log((await page.locator('body').innerText()).slice(-710));await shot('Mix-error');throw e;
}finally{await browser.close();}
