// Exercise the boundary editor in the standalone desktop game.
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
const page = await browser.newPage({ viewport: { width: 1366, height: 820 }, offline: true, reducedMotion: 'reduce' });
page.setDefaultTimeout(35000);
const button = name => page.getByRole('button', { name, exact: true });
const url = 'http://127.0.0.1/compact', body = readFileSync(html), errors = [];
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
      import { field,yard,pave,herd,must } from './test/fixture-people.ts';
      import { saveSim } from './src/sim/sim.ts';
      const s=field();
      const a=yard(s,10,14,10,10,'steel_mesh','pasture');
      const b=yard(s,20,14,10,10,'steel_mesh','tall_grass');
      a.name='Acacia Hollow';b.name='Orchid Meadow';
      a.intended='zebra';b.intended='peafowl';
      a.groups={zebra:{females:11,males:1,youngMales:0,youngFemales:0}};
      if(${process.argv.includes('--divide')}){
        a.groups.zebra.females=2;
        herd(s,'zebra',12,18,3);
      }
      herd(s,'peafowl',27,19,3);
      pave(s,9,12,22,1);pave(s,8,12,1,13);
      pave(s,9,24,22,1);pave(s,s.state.entrance.x,25,1,s.state.entrance.y-24);
      for(const [x,y] of [[11,15],[12,15],[11,21],[18,16],[22,17],[23,18],[24,18],[24,21],[28,22],[28,21]]){
        must(s,{type:'prop',items:[{def:'acacia',x:x+.5,y:y+.5}]});
      }
      export const game=saveSim(s);`
  }});
  const {game}=await import('data:text/javascript;base64,'+Buffer.from(result.outputFiles[0].contents).toString('base64'));
  const data='MM1.'+deflateRawSync(game).toString('base64');
  await page.getByText('Load game',{exact:true}).filter({visible:true}).first().click();
  await button('Open a zoo code').click();
  await page.getByLabel('Zoo code',{exact:true}).fill(data);
  await button('Open this code').click();
  await page.waitForSelector('.bar');
  const frames=()=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
  const open=page.locator('.habitat-designer'),label=name=>open.getByLabel(name,{exact:true});
  await page.evaluate(()=>window.menagerie.view.focus(16,18,32));
  await frames();
  const before=await page.evaluate(()=>window.menagerie.view.project(14.5,18.5));
  await page.mouse.click(before.x,before.y);await frames();
  const sizes=()=>page.evaluate(()=>window.menagerie.sim.state.exhibits.map(e=>e.tiles.length));
  await button('Resize exhibit').click();
  await open.waitFor();
  await frames();
  const control=name=>open.getByRole('button',{name,exact:true});
  await shot('wall');
  if(process.argv.includes('--divide')){
    await control('Divide').click();
    await frames();await shot('divide');
    assert.match(await open.locator('.sz-meters').innerText(),/50 tiles/);
    await control('Clear').click();
    assert.ok(await control('Build divider').isDisabled());
    await control('Undo divider stroke').click();
    await control('Corner').click();
    await frames();await shot('corner');
    assert.ok(await control('Build divider').isEnabled());
    await control('South').click();
    await frames();await shot('south');
    await control('East').click();
    await control('Narrow new side').click();
    assert.match(await open.locator('.sz-meters').innerText(),/40 tiles/);
    await control('Widen new side').click();
    await label('Plan new residents').selectOption('peafowl');
    await label('Planned adults').selectOption('3');
    await label('Divider material').selectOption('steel_mesh');
    await frames();await shot('preview');
    await control('Build divider').click();
    await frames();await shot('new');
    assert.deepEqual((await sizes()).sort((a,b)=>a-b),[50,50,100]);
    assert.equal(await page.evaluate(()=>window.menagerie.sim.state.animals.some(a=>a.escaped)),false);
    assert.equal(await page.evaluate(()=>window.menagerie.sim.state.exhibits.at(-1).groups.peafowl.females),2);
    await page.keyboard.press('Control+z');await frames();
    assert.deepEqual(await sizes(),[100,100]);
    assert.deepEqual(errors,[]);
    console.log('Previewed a split, switched sides and panels, built and undid a new exhibit.');
  }else{
  await control('Extend east side').click();
  assert.match(await open.locator('.sz-meters').innerText(),/110/);
  await shot('extend');
  await control('Undo last change').click();
  await control('Redo last change').click();
  await control('Reset').click();
  await control('Fit adult group').click();
  assert.match(await open.locator('.sz-meters').innerText(),/101 →|→ 101/);
  await shot('fit');
  await control('Balance room').click();
  assert.match(await open.locator('.sz-meters').innerText(),/150/);
  await shot('balance');
  assert.deepEqual(await sizes(),[100,100]);
  await label('Other side of the fence').selectOption('0');
  await control('Fill gaps').click();
  await shot('gap');
  await control('Reset').click();
  const canvas=open.locator('canvas');
  await canvas.focus();
  for(let i=0;i<6;i++)await page.keyboard.press('ArrowUp');
  await page.keyboard.press('Shift+ArrowRight');await page.keyboard.press('Space');
  assert.match(await open.locator('.sz-meters').innerText(),/102/);
  await control('Undo last change').click();
  await control('Fill gaps').click();
  await control('Move fence').click();
  await frames();
  assert.deepEqual(await sizes(),[121,100]);
  await button('Resize exhibit').click();
  await control('Extend east side').click();
  await control('Move fence').click();
  await frames();
  assert.deepEqual(await sizes(),[131,90]);
  assert.equal(await page.evaluate(()=>window.menagerie.sim.state.animals.filter(a=>a.escaped).length),0);
  await shot('after');
  assert.deepEqual(errors,[]);
  console.log('Balanced room, used keyboard and undo, filled 21 gap tiles and traded a strip of 10 tiles.');
  }
} catch (e) {
  console.error(errors);
  await shot('problem').catch(() => {});
  throw e;
} finally {
  await browser.close();
}
