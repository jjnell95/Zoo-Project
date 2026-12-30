import assert from 'node:assert/strict';
import {join} from 'node:path';

// A player builds the glass enclosure and walk on the empty site.
// The same controls are used for the clocked visit and fine timing test.
export async function buildWalk({page,press,btn,shot,load,out},position){
  const game=fn=>page.evaluate(fn);
  async function site(x,y){
    const p=await page.evaluate(([x,y])=>window.menagerie.view.project(x,y),[x,y]);
    await page.mouse.click(p.x,p.y);
  }
  async function pick(name){
    await page.locator('.panel .find input[type=search]').fill(name);
    await page.locator('.panel .it').click();
  }
  await load(join(out,'clearing.zoo.txt'));
  await position();
  const start=await game(()=>window.menagerie.sim.state.exhibits.length);
  assert.equal(start,0);
  await press('/');await pick('glass panel');
  await page.getByText('Box',{exact:true}).last().click();
  const [a,b]=await game(()=>[[23.5,45.5],[32.5,36.5]].map(p=>window.menagerie.view.project(...p)));
  await page.mouse.move(a.x,a.y);await page.mouse.down();
  await page.mouse.move(b.x,b.y,{steps:4});await page.mouse.up();
  assert.equal(await game(()=>window.menagerie.sim.state.exhibits[0].tiles.length),100);
  await btn('Later').click();
  await pick('lorikeet');
  await page.getByText('Group of 4',{exact:true}).last().click();
  await site(26.5,39.5);
  assert.equal(await game(()=>window.menagerie.sim.state.animals.filter(a=>a.species==='lorikeet').length),4);
  await press('Escape');await press('Escape');await site(28.5,42.5);
  await btn('Walk-through aviary').click();
  const map=page.locator('.pg-plan canvas');
  await map.focus();
  for(let n=0;n<10;n++){
    if((await page.locator('.pg-position b').textContent()).startsWith('Row 6 '))break;
    await press('ArrowDown');
  }
  assert.equal(await page.locator('.pg-open').count(),2);
  await shot('Aviary-plan');
  await btn('Build walk').click();
  await press('Escape');await page.mouse.move(1,1);
}
