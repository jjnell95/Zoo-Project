// Compare plant forms and retain a planted group in the standalone desktop game.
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
const url = 'http://127.0.0.1/plant-forms', body = readFileSync(html), errors = [];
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

  const key=k=>page.keyboard.press(k);
  const forms=page.locator('.plant-forms:visible');
  async function check(name){
    await forms.locator('img').first().waitFor();
    await page.waitForFunction(()=>Array.from(document.querySelectorAll('.plant-forms img')).filter(b=>b.offsetWidth&&b.naturalWidth>100).length===3);
    assert.ok(await forms.evaluate(row=>{
      const r=row.getBoundingClientRect();
      return r.width>140&&r.top>=0&&r.bottom<=innerHeight&&[...row.querySelectorAll('button')].every(b=>b.offsetWidth>32&&b.scrollWidth<=b.clientWidth+1);
    }));
    const button=forms.locator('button').last();
    await button.click();
    await page.waitForFunction(()=>[...document.querySelectorAll('.plant-forms')].some(b=>b.offsetWidth&&b.lastElementChild.getAttribute('aria-pressed')==='true'));
    await shot(name);
  }
  await key('/');
  await page.getByLabel('Find something').fill('Sea fan');
  await page.getByText('Sea fan',{exact:true}).first().click();
  await check('catalog');
  await button('Scatter').click();
  assert.equal(await forms.locator('button').last().getAttribute('aria-pressed'),'true');
  await shot('scatter');
  await key('Escape');
  await key('Escape');
  await page.keyboard.press('Shift+l');
  const designer=page.locator('.habitat-designer');
  await designer.getByLabel('Habitat species',{exact:true}).selectOption('capybara');
  await page.evaluate(()=>{
    const v=window.menagerie.view,original=v.design;
    v.design=function(p,w,e,a,l,callback,...tail){
      return original.call(v,p,w,e,a,l,callback?proj=>{
        window.pondModel={p,proj};
        callback(proj);
      }:callback,...tail);
    };
  });
  await button('Enrichment').click();
  await button('Arrange in 3D').click();
  await button('Plants').click();
  await page.locator('.ha-shelf').getByRole('button',{name:'Common reed',exact:true}).click();
  await button('Group of 3').click();
  await check('designer');
  const water=await page.evaluate(()=>{
    const {p,proj}=window.pondModel,c=document.querySelector('.ha-grid'),r=c.getBoundingClientRect();
    const scale=Math.min(r.width/c.width,r.height/c.height);
    const tiles=p.soil.flatMap((s,t)=>s==='fresh'?[t]:[]);
    const t=tiles[Math.floor(tiles.length/2)];
    const [u,v]=proj.point(t%p.w+.5,Math.floor(t/p.w)+.5,0);
    return {x:r.left+r.width/2+(u-c.width/2)*scale,y:r.top+r.height/2+(v-c.height/2)*scale,t};
  });
  for(const form of [2,0]){
    await forms.locator('button').nth(form+1).click();
    await page.mouse.click(water.x,water.y);
    await page.waitForFunction(({t,form})=>{
      const p=window.pondModel.p,ps=p.plants.filter(q=>Math.floor(q.x)+p.w*Math.floor(q.y)===t);
      return ps.length===3&&ps.every(q=>q.form===form);
    },{t:water.t,form});
    await shot('reeds-'+form);
  }
  await button('Use layout').click();
  assert.deepEqual(errors,[]);
  console.log('Selected a violet fan, scattered matching forms and changed the shape of a planted reed clump.');
} catch (e) {
  console.error(errors);
  await shot('problem').catch(() => {});
  throw e;
} finally {
  await browser.close();
}
