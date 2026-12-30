// Verify a standalone copy with all network access disabled. Set FILE_URL=1
// on systems that allow direct file:// navigation. Set WEBKIT=1 for Playwright WebKit.
// CHROMIUM_PATH=/usr/bin/chromium node tools/pack-check.mjs GAME.html OUTPUT
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {inflateRawSync} from 'node:zlib';
import {createRequire} from 'node:module';
import {launch} from './release-browser.mjs';
import assert from 'node:assert/strict';
const [file,out]=process.argv.slice(2);
mkdirSync(out,{recursive:true});
const browser=process.env.WEBKIT==='1'
  ?await createRequire(import.meta.url)('playwright').webkit.launch()
  :await launch();
try{
  const page=await browser.newPage({viewport:{width:1366,height:768},offline:process.env.FILE_URL!=='1',reducedMotion:'reduce'});
  page.setDefaultTimeout(120000);
  const errors=[],requests=[];
  page.on('pageerror',e=>errors.push(e.message));
  const url=process.env.FILE_URL==='1'?pathToFileURL(resolve(file)).href:'http://127.0.0.1/pack';
  const game=readFileSync(file);
  // WebKit handles local files itself. Intercept only network requests.
  await page.route(/^https?:\/\//,r=>{
    if(r.request().url()===url)return r.fulfill({body:game,contentType:'text/html'});
    requests.push(r.request().url().slice(0,110));return r.abort();
  });
  const ready=async()=>{await page.waitForSelector('html[data-ready]');await page.evaluate(()=>document.fonts.ready.then(()=>true));};
  const shot=async name=>{await page.screenshot({path:join(out,name+'.png'),animations:'disabled'});console.log('Captured',name);};
  const btn=(name,host=page)=>host.getByRole('button',{name,exact:true});
  const play=page.locator('.planks .again .plank');
  const state=()=>page.evaluate(()=>{
    const game=window.menagerie,s=game.sim.state;
    return {name:s.zooName,tick:s.tick,speed:game.speed(),n:s.guests.reduce((n,g)=>n+g.members.length*(g.visit?.parties??1),0),
      target:s.growth?.target,maps:s.explorerMaps,standby:s.reliefPosts,tables:s.buildings.filter(b=>b.def==='picnic_table').length};
  });
  const digest=async()=>createHash('sha256').update(inflateRawSync(Buffer.from((await page.evaluate(()=>window.menagerie.exportCode())).slice(4),'base64'))).digest('hex');
  const pack=JSON.parse(game.toString().split('<script id="included-parks" type="application/json">')[1].split('</script>')[0]);
  const map=page.locator('.lp'),bar=page.locator('.bar'),results=[];
  const waitFor3D=async()=>{
    await bar.waitFor();
    await page.waitForFunction(()=>{
      const v=window.menagerie.view;
      return v.parkStats?.()?.draws>0||v.gl.info.render.calls>0;
    });
    assert(!await map.isVisible());
  };
  try{
    await page.goto(url);await ready();
    await play.waitFor();await shot('Start');
    assert.equal(await play.locator('b').textContent(),'Play '+pack[0].zooName);
    await page.setViewportSize({width:390,height:782});await shot('Start-small');
    assert(await btn('Options').isVisible());
    await page.setViewportSize({width:1366,height:768});
    const start=Date.now();
    await play.click();await waitFor3D();
    const elapsed=Date.now()-start;
    const first=await state(),original=await digest();
    console.log('Ready in 3D',elapsed,first);
    assert.equal(first.speed,0);
    await shot('Opened');
    // Run the player's actual opening in 3D before checking the optional
    // overhead view. A menu or a live clock cannot stand in for a picture.
    await page.keyboard.press('Space');
    await page.waitForFunction(t=>{
      const g=window.menagerie;
      return g.sim.state.tick>=t+30 && g.view.frameRate()?.fps>0;
    },first.tick);
    assert(!await map.isVisible());
    const reading=await page.evaluate(()=>window.menagerie.view.frameRate());
    if(first.n>=4500)assert(reading.crowd);
    await page.keyboard.press('Space');
    await btn('Options').click();
    await btn('Settings').click();
    const meter=await page.locator('.recent-fps').textContent();
    assert.match(meter,reading.crowd?/Crowds 3D.+FPS/:/Standard 3D.+FPS/);
    await shot('Settings');
    await page.keyboard.press('Escape');
    if(await btn('Back to the zoo').isVisible())await btn('Back to the zoo').click();
    // Keep the whole opening, save and reload in 3D. The second
    // included slot separately checks the optional map-first setting.
    const played=await state(),prior=await digest();
    assert.notEqual(prior,original);
    assert.equal(played.speed,0);
    assert(!await map.isVisible());
    await btn('Options').click();
    await btn('Save').click();
    await page.locator('.slot-none').first().click();
    await page.getByText('Saved in slot 1.').waitFor();
    const dl=page.waitForEvent('download');
    await btn('Download zoo').click();
    const download=await dl;
    const bytes=readFileSync(await download.path(),'utf8');
    assert.equal(createHash('sha256').update(inflateRawSync(Buffer.from(bytes.slice(4),'base64'))).digest('hex'),prior);
    await page.keyboard.press('Escape');
    await page.reload();await ready();
    await play.waitFor();await shot('Continue');
    assert.equal(await play.locator('b').textContent(),'Continue');
    await play.click();await waitFor3D();
    assert.deepEqual(await state(),played);
    assert.equal(await digest(),prior);
    for(const [i,p] of pack.entries()){
      await page.reload();await ready();
      await btn('Load game').click();
      const choices=page.locator('.included .slot');
      await choices.first().waitFor();
      assert.equal(await choices.count(),pack.length);
      assert(!await page.getByLabel('Start on live map').isChecked());
      if(!i){
        await shot('Choices');
        await page.setViewportSize({width:390,height:756});
        await shot('Choices-small');
        assert(await page.locator('.included').evaluate(el=>el.scrollWidth<=el.clientWidth+2));
        await page.setViewportSize({width:1366,height:768});
      }
      if(i===1)await page.getByLabel('Start on live map').check();
      await choices.nth(i).click();
      if(i===1)await map.waitFor();
      else await waitFor3D();
      const result=await state();
      const expected=JSON.parse(inflateRawSync(Buffer.from(p.code.slice(4),'base64'))).rest;
      assert.equal(result.tick,expected.tick);
      assert.equal(result.name,expected.zooName);
      assert.equal(result.target,expected.growth?.target);
      assert.equal(result.maps,expected.explorerMaps);
      assert.equal(result.standby,expected.reliefPosts);
      if(!i)assert.equal(await digest(),original);
      results.push(result);
      console.log('Opened',p.label,result.tables);
    }
    assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);
    writeFileSync(join(out,'results.json'),JSON.stringify({fileURL:url.startsWith('file:'),elapsed,first,reading,played,original,prior,results,errors,requests},null,2));
    console.log('Finished');
  }catch(e){console.log(errors,requests,(await page.locator('body').innerText()).slice(-350));await shot('Pack-issue');throw e;}
}finally{await browser.close();}
