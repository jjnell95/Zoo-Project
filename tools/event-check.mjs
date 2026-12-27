// Test calendar dates and local guide assignments in the standalone desktop game.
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
page.setDefaultTimeout(90000);
const button = name => page.getByRole('button', { name, exact: true });
const url = 'http://127.0.0.1/guests', body = readFileSync(html), errors = [];
const shot = async name => { if (out) await page.screenshot({ path: out + '/' + name + '.png' }); };
try {
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (/Shader Error|no valid shader|program not valid/i.test(m.text())) errors.push(m.text().slice(0, 240)); });
  await page.route('**/*', r => r.request().url() === url ? r.fulfill({ body, contentType: 'text/html' }) :
    (errors.push('Unexpected network request'), r.abort()));
  await page.addInitScript(() => localStorage.setItem('mm-prefs', JSON.stringify({ quality: 'low', music: 0, effects: 0, handTip: true })));
  await page.goto(url);
  await page.waitForSelector('html[data-ready]');
  const calendar=page.getByRole('dialog',{name:'Guest management'});
  const control=name=>calendar.getByRole('button',{name,exact:true});
  const label=name=>calendar.getByLabel(name,{exact:true});
  const fromTour=async name=>{
    await page.getByText('Zoo tours',{exact:true}).filter({visible:true}).first().click();
    await page.locator('.tour-feature').filter({hasText:name}).getByText('Edit this zoo').click();
    await page.waitForSelector('.bar');
    await page.keyboard.press('Shift+g');
    await button('Manage guests').first().click();
    await control('Events').click();
    await calendar.locator('.ge-event').first().waitFor();
  };
  await fromTour('Millpond Gardens');
  const dates=()=>page.evaluate(()=>window.menagerie.sim.state.buildings.filter(b=>b.def==='encounter').map(b=>b.feeding.next));
  const start=await dates();
  assert.equal(start.length,4);
  assert.equal(new Set(start).size,4);
  await shot('pond');
  for(const name of ['Swan Reach','Minnow Pool','Windward Lake']){
    await control(name).click();
    await label('Next event date').selectOption('110');
  }
  assert.deepEqual(await dates(),start);
  await control('Apply dates').click();
  assert.deepEqual(await dates(),[110,110,110,110]);
  await shot('overlap');
  await control('Spread talks').click();
  assert.match(await calendar.locator('.ge-total').innerText(),/0 overlaps/);
  await shot('proposal');
  await control('Discard').click();
  assert.deepEqual(await dates(),[110,110,110,110]);
  await control('Spread talks').click();
  await control('Apply dates').click();
  assert.equal(new Set(await dates()).size,4);
  await control('Minnow Pool').click();
  await label('Repeat feeding talk').selectOption('7');
  assert.equal(await label('Repeat feeding talk').inputValue(),'7');
  await label('Tour guide').selectOption('0');
  const count=()=>page.evaluate(()=>window.menagerie.sim.state.staff.length);
  const staff=await count();
  await control('Hire').click();
  assert.equal(await count(),staff+1);
  await shot('guides');
  await page.reload();await page.waitForSelector('html[data-ready]');
  await fromTour('Tidewater Gardens');
  await label('Events to show').selectOption('featured');
  assert.equal(await calendar.locator('.ge-event').count(),4);
  await label('Events to show').selectOption('show');
  const guide=page.getByRole('checkbox',{name:/Feature in park guide/});
  assert.equal(await guide.isChecked(),true);
  await guide.uncheck();
  assert.equal(await guide.isChecked(),false);
  await guide.check();
  assert.equal(await guide.isChecked(),true);
  const checkListing=async()=>{
    const size=await guide.evaluate(box=>{
      const label=box.parentElement,panel=label.closest('.ge-detail');
      return {width:box.getBoundingClientRect().width,over:Math.max(panel.scrollWidth-panel.clientWidth,label.scrollWidth-label.clientWidth)};
    });
    assert.ok(size.width<32&&size.width>10,JSON.stringify(size));
    assert.ok(size.over<=1,JSON.stringify(size));
  };
  await checkListing();
  await shot('listing');
  await label('Events to show').selectOption('talk');
  await checkListing();
  await shot('talk');
  await label('Events to show').selectOption('show');
  await label('Next event date').selectOption('280');
  await control('Apply dates').click();
  assert.equal(await label('Next event date').inputValue(),'280');
  await shot('marine');
  await control('Edit show').click();
  assert.equal(await page.getByLabel('Show name',{exact:true}).inputValue(),'Spirals in the sound');
  assert.equal(await page.getByLabel('Show schedule',{exact:true}).inputValue(),'monthly');
  await shot('editor');
  assert.deepEqual(errors,[]);
  console.log('Spread feeding talks, assigned a new guide, rescheduled the marine show and opened its editor.');
} catch (e) {
  console.error(errors);
  await shot('problem').catch(() => {});
  throw e;
} finally {
  await browser.close();
}
