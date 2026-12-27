// Compare natural activities and equipment in the standalone desktop game.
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
page.setDefaultTimeout(75000);
const button = name => page.getByRole('button', { name, exact: true });
const url = 'http://127.0.0.1/enrichment', body = readFileSync(html), errors = [];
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
  const tab=name=>designer.locator('.pz-tabs').getByText(name,{exact:true});
  const panel=designer.locator('.hp-nature');
  for(const [id,phrase] of [['elephant','Wallow in mud'],['hawksbill','Forage at'],['mallard','Feed by']]){
    await tab('Animals').click();
    await label('Habitat species').selectOption(id);
    await tab('Enrichment').click();
    const control=panel.getByRole('button',{name:'Nature first'});
    const initial=await designer.locator('.hp-toy[aria-pressed=true]').allTextContents();
    await control.click();
    await panel.getByText(/Removed /).waitFor({timeout:8000});
    assert.ok((await panel.innerText()).includes(phrase));
    assert.ok(initial.length>await designer.locator('.hp-toy[aria-pressed=true]').count());
    await designer.locator('.kit-board img').waitFor();
    await shot(id);
    await button('View suitability ratings').click();
    await designer.locator('.hp-nature-text').getByText(new RegExp(phrase)).first().waitFor({timeout:9000});
    if(id==='elephant')await shot('assessment');
    await tab('Enrichment').click();
    await panel.getByRole('button',{name:'Undo'}).click();
    assert.deepEqual(await designer.locator('.hp-toy[aria-pressed=true]').allTextContents(),initial);
    assert.equal(await panel.getByRole('button',{name:'Undo'}).count(),0);
  }
  assert.deepEqual(errors,[]);
  console.log('Tried natural enrichment for three habitats, checked the scores and restored the equipment.');
} catch (e) {
  console.error(errors);
  await shot('problem').catch(() => {});
  throw e;
} finally {
  await browser.close();
}
