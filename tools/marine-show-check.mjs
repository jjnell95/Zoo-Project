// Verify the standalone editor, private preview, time controls and live show.
import { deflateRawSync } from 'node:zlib';
import { build } from 'esbuild';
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
const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, offline: true, reducedMotion: 'reduce' });
page.setDefaultTimeout(35000);
const button = name => page.getByRole('button', { name, exact: true });
const url = 'http://127.0.0.1/show', body = readFileSync(html), errors = [];
const shot = async name => { if (out) await page.screenshot({ path: out + '/' + name + '.png' }); };
try {
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (/Shader Error|no valid shader|program not valid/i.test(m.text())) errors.push(m.text().slice(0, 240)); });
  await page.route('**/*', r => r.request().url() === url ? r.fulfill({ body, contentType: 'text/html' }) :
    (errors.push('Unexpected network request'), r.abort()));
  await page.addInitScript(() => localStorage.setItem('mm-prefs', JSON.stringify({ quality: 'high', music: 0, effects: 0, handTip: true })));
  await page.goto(url);
  await page.waitForSelector('html[data-ready]');
  const result = await build({bundle:true,platform:'node',format:'esm',write:false,stdin:{
    resolveDir:process.cwd(),loader:'ts',contents:`
      import { cove } from './test/show-ground.ts';
      import { saveSim } from './src/sim/sim.ts';
      const {s}=cove();
      export const game=saveSim(s);`
  }});
  const {game}=await import('data:text/javascript;base64,'+Buffer.from(result.outputFiles[0].contents).toString('base64'));
  const data='MM1.'+deflateRawSync(game).toString('base64');
  await page.getByText('Load game',{exact:true}).filter({visible:true}).first().click();
  await button('Open a zoo code').click();
  await page.getByLabel('Zoo code',{exact:true}).fill(data);
  await button('Open this code').click();
  await page.waitForSelector('.bar');
  const [x,y]=await page.evaluate(()=>{
    const g=window.menagerie;
    const b=g.sim.state.buildings.find(b=>b.def==='show_stadium');
    return [b.x+2.5,b.y+1.5];
  });
  await page.evaluate(([x,y])=>window.menagerie.view.focus(x,y,10),[x,y]);
  async function frames(n=2) {
    await page.evaluate(async n=>{while(n-->0)await new Promise(requestAnimationFrame);},n);
  }
  await frames(4);
  const pt=await page.evaluate(([x,y])=>window.menagerie.view.project(x,y),[x,y]);
  await page.mouse.click(pt.x,pt.y);
  await button('Create show').click();
  await page.getByLabel('Show name').fill('Crescent Cove');
  await page.getByLabel('Show schedule').selectOption('0');
  await button('Cast Duke').click();
  await button('Cast Anemone').click();
  await button('Cast Sandy').click();
  await button('Add Twisting leap').click();
  await button('Move Twisting leap earlier').click();
  await shot('editor');
  const frozen=()=>page.evaluate(()=>JSON.stringify(window.menagerie.sim.state.animals));
  const before=await frozen();
  await button('Rehearse').click();
  const seek=async t=>{
    await page.getByLabel('Rehearsal time').evaluate((range,t)=>{
      range.value=String(t);range.dispatchEvent(new Event('input'));
    },t);
    await frames(3);
  };
  await seek(120);
  await shot('spyhop');
  await seek(192);
  await shot('splash');
  await button('Back to show').click();
  assert.equal(await frozen(),before);
  await button('Home tank').click();
  await button('Rehearse').click();
  await seek(190);
  await shot('tank');
  await button('Back to show').click();
  await button('Save show').click();
  await button('Call audience').click();
  const state=await page.evaluate(()=>{
    const s=window.menagerie.sim,b=s.state.buildings.find(b=>b.def==='show_stadium');
    for(let i=0;i<300;i++)s.step();
    return [b.program.title,b.program.stage,b.program.acts,b.show.performers.length,b.show.bill?.title];
  });
  assert.deepEqual(state,['Crescent Cove','tank',['parade','wave','look','twist','bow'],3,'Crescent Cove']);
  await frames(4);
  await shot('on-stage');
  assert.deepEqual(errors, []);
  console.log('Created, recast and rehearsed both stages in the offline build. The programmed cast and running order played to a live audience.');
} catch (e) {
  console.error(errors);
  await shot('problem').catch(() => {});
  throw e;
} finally {
  await browser.close();
}
