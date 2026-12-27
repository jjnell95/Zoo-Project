// Draw a river and reef by hand in the standalone desktop game.
import { createRequire } from 'node:module';
import { readFileSync, mkdirSync } from 'node:fs';
import assert from 'node:assert/strict';
const { chromium } = createRequire(import.meta.url)('playwright');
const [, , html = 'dist/zoo-director.html', out] = process.argv;
if (out) mkdirSync(out, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const page = await browser.newPage({ viewport: { width: 1366, height: 820 }, offline: true, reducedMotion: 'reduce' });
page.setDefaultTimeout(30000);
const button = name => page.getByRole('button', { name, exact: true });
const url = 'http://127.0.0.1/landscape', body = readFileSync(html), errors = [];
const shot = async name => { if (out) await page.screenshot({ path: out + '/' + name + '.png' }); };
try {
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (/Shader Error|no valid shader|program not valid/i.test(m.text())) errors.push(m.text().slice(0, 240)); });
  await page.route('**/*', r => r.request().url() === url ? r.fulfill({ body, contentType: 'text/html' }) :
    (errors.push('Unexpected network request'), r.abort()));
  await page.addInitScript(() => localStorage.setItem('mm-prefs', JSON.stringify({ quality: 'low', music: 0, effects: 0, handTip: true })));
  await page.goto(url);
  await page.waitForSelector('html[data-ready]');
  await page.getByText('Zoo tours', { exact: true }).filter({ visible: true }).first().click();
  await page.locator('.tour-feature').filter({ hasText: 'Redwood Bay' }).getByText('Edit this zoo').click();
  await page.waitForSelector('.bar');

  await page.keyboard.press('Shift+l');
  const designer=page.locator('.habitat-designer'),label=name=>designer.getByLabel(name,{exact:true});
  const move=async(u,v,steps=1)=>{
    const g=await designer.locator('.sk-board canvas').boundingBox();
    await page.mouse.move(g.x+g.width*u,g.y+g.height*v,{steps});
  };
  for(const [id,brush,tag] of [
    ['capybara','River bend','river'],['clownfish','Reef channel','reef'],
    ['blue_ring','Coral lagoon','lagoon'],['octopus','Lava shelf','lava'],
    ['axolotl','Silt channel','silt'],['arowana','Forest pool','pool'],
  ]){
    await label('Habitat species').selectOption(id);
    await button('Enclosure').click();
    await label('Shape').selectOption('box');
    await label('Width').fill('16');await label('Depth').fill('12');
    await designer.locator('.pz-tabs').getByText('Terrain',{ exact:true }).click();
    await button('Paint terrain').click();
    await designer.locator('.sk-model img').waitFor();
    if(tag!=='river'){
      const palette=designer.locator('.hp-brush-palette button');
      assert.equal(await palette.count(),5);
      assert.equal(await palette.getByText('Lawn',{exact:true}).count(),0);
    }
    await button('Landscapes').click();
    if(tag!=='river'){
      const first=await label('Landscape brush').locator('option').first().innerText();
      assert.equal(first,tag==='silt'||tag==='pool'?'Sandy run':'Oyster bed');
    }
    await label('Landscape brush').selectOption({label:brush});
    if(tag==='river'){
      await label('Automatic pool').uncheck();
      await label('Plant painted banks').check();
    }
    await button('Medium').click();
    const count=async()=>parseInt(await designer.locator('.sk-footer b').innerText());
    const initial=await count();
    await move(.21,.34);
    await page.mouse.down();
    await move(.43,.59,3);
    await move(.69,.40,4);
    await move(.80,.59,2);
    await page.mouse.up();
    await page.mouse.move(10,10);
    const n=await count();
    assert.ok(n>initial+25);
    await button('Undo terrain stroke').click();
    assert.equal(await count(),initial);
    await button('Redo terrain stroke').click();
    assert.equal(await count(),n);
    await shot(tag);
    await button('Use terrain').click();
    await designer.locator('.kit-board img').waitFor();
    await shot(tag+'-built');
    if(tag==='river'){
      assert.equal(await label('Pool size').inputValue(),'0');
      await button('Paint terrain').click();
      assert.equal(await label('Automatic pool').isChecked(),false);
      assert.equal(await label('Plant painted banks').isChecked(),true);
      await label('Automatic pool').check();
      await button('Cancel').click();
      assert.equal(await label('Pool size').inputValue(),'0');
    }
  }
  assert.deepEqual(errors,[]);
  console.log('Hand-painted six layered habitats, checked the palettes, undid and reapplied each stroke, then rendered all six models.');
} catch (e) {
  console.error(errors);
  await shot('problem').catch(() => {});
  throw e;
} finally {
  await browser.close();
}
