// Run against a finished offline build. The two titles open in separate
// profiles so both are also first launches. Keep 3D and simulation live.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { harness, launch } from './release-browser.mjs';

const browser=await launch();
try {
  for(const touch of [true,false]){
    const park=touch?'Emerald Isles':'Whale Coast', coast=!touch;
    const {page,btn,press,label,shot,frame,finish}=await harness({
      browser,touch,width:touch?390:1280,height:touch?844:720,
      out:process.argv[3]||'.tmp/island-check',
    });
    page.setDefaultTimeout(180000);
    const hit=control=>touch?control.tap():control.click();
    const current=()=>page.locator('.wild-label small').textContent();
    const route=label('Camera route'),count=page.locator('.wild-route span');
    const expectVisible=async selector=>{
      const hidden=await page.locator(selector).evaluateAll(buttons=>buttons.filter(b=>{
        const r=b.getBoundingClientRect();
        return !r.width||!r.height||r.left<0||r.right>innerWidth+1||r.top<0||r.bottom>innerHeight+1||
          !b.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));
      }).map(b=>b.outerHTML.slice(0,100)));
      assert.deepEqual(hidden,[]);
    };
    console.log('Visiting',park);
    await hit(btn('Visit '+park));
    await page.locator('.mm.playing').waitFor();
    assert.equal(await page.evaluate(()=>window.menagerie.sim.state.zooName),park);
    await page.evaluate(()=>window.menagerie.setSpeed(0));
    await frame(2);
    await shot(coast?'bay':'isles');
    await expectVisible('.view-wildlife');
    await hit(btn('Watch must-see animals (Shift V)'));
    await page.locator('.wildlife').waitFor();
    await frame(2);
    assert.equal(await route.inputValue(),'Must-see animals');
    assert.equal(await count.textContent(),coast?'1 / 9':'1 / 12');
    assert.equal(await current(),coast?'Southern right whale':'Irrawaddy dolphin');
    const controls='.wild-title + button,.wild-route :is(select,button),.wild-label button,.wild-activities :is(select,button)';
    await expectVisible(controls);
    if(coast){
      const action=page.locator('.wild-activities select');
      assert.equal(await action.inputValue(),'breach');
      await hit(page.locator('.wild-activities button'));
      await shot('whale');
      await press('ArrowRight');
      assert.equal(await current(),'Sumatran tiger');
      assert.equal(await action.inputValue(),'observe');
      await press('f');
    }else{
      await hit(btn('Next animal'));
      assert.equal(await current(),'Quokka');
      await hit(btn('Field notes'));
    }
    await page.locator('.wild-notes').waitFor();
    assert.equal(await page.locator('.wild-notes b').textContent(),await current());
    const stops=page.locator('.wild-stops button');
    assert.equal(await stops.count(),coast?9:12);
    assert.match(await stops.nth(1).getAttribute('title'),coast?/Sumatran tiger/:/Quokka/);
    assert.equal(await stops.nth(1).getAttribute('aria-current'),'true');
    await frame(2);
    await expectVisible('.wild-notes .wild-try,.wild-notes .ib,.wild-stops button');
    await shot(coast?'tiger':'quokka');
    if(coast){
      await press('Escape');
      await route.selectOption('Predators');
      assert.equal(await current(),'Sumatran tiger');
      await press('ArrowRight');
      assert.equal(await current(),'Great hammerhead');
      await route.selectOption('Whales');
      assert.equal(await count.textContent(),'1 / 4');
      await hit(btn('Play automatic tour'));
      assert.equal(await page.evaluate(()=>window.menagerie.speed()),1);
      console.log('Watching the automatic tour');
      await page.waitForFunction(()=>document.querySelector('.wild-route span')?.textContent==='2 / 4');
      assert.equal(await current(),'Fin whale');
      await hit(btn('Stop automatic tour'));
      console.log('Whales tour reached the fin whale.');
      await press('Escape');
      await page.locator('.view-wildlife').waitFor();
      await press('Shift+v');
      await route.waitFor();
      assert.equal(await route.inputValue(),'Must-see animals');
    }else{
      await hit(stops.nth(2));
      assert.match(await current(),/tree-kangaroo/i);
      await hit(btn('Field notes'));
      await hit(btn('Close field notes'));
      await hit(btn('Previous animal'));
      assert.equal(await current(),'Quokka');
      await page.setViewportSize({width:812,height:375});
      await frame(2);
      await expectVisible(controls);
      await shot('landscape');
      await hit(btn('Previous animal'));
      assert.equal(await current(),'Irrawaddy dolphin');
    }
    await hit(btn('Back to zoo'));
    await page.locator('.view-wildlife').waitFor();
    await finish();
  }
  // Open directly into an animal's field notes, then return to the
  // album in a new page. Do not seed progress or advance the clock.
  const {page,btn,frame,ready,shot,finish,press,out}=await harness({
    browser,width:1280,height:720,out:process.argv[3]||'.tmp/island-check',
  });
  page.setDefaultTimeout(480000);
  const openBook=async()=>{
    await btn('Zoo tours').click();
    await btn('Must-see animals').click();
    await page.locator('.field-album').waitFor();
    assert.equal(await page.locator('.field-stop').count(),28);
  };
  await openBook();
  await shot('album');
  await btn('Watch Sumatran tiger').click();
  await page.locator('.wild-notes').waitFor();
  assert.equal(await page.locator('.wild-facts b').innerText(),'Sumatran tiger');
  // She may start roaring between the pointer arriving and the click,
  // or stalk on her own. Wait for the invitation to come back in place.
  const goal=page.locator('.wild-try:not(.waiting),.wild-goal.earned').first();
  for(let attempt=0;attempt<3;attempt++){
    await goal.waitFor();
    if(await goal.evaluate(e=>e.classList.contains('earned')))break;
    await goal.click();
    if(await page.locator('.wild-notes').isHidden())break;
  }
  await page.locator('.wild-book.starred').waitFor();
  console.log('Earned the tiger star.');
  await frame(2);
  await press('p');
  const seal=page.getByLabel('Field stamp'),plain=page.getByLabel('Photo only');
  const save=btn('Save picture');
  await save.and(page.locator('button:enabled')).waitFor();
  const inFrame=()=>page.locator('.keepsake .modal-body').evaluate(e=>{
    const rect=e.getBoundingClientRect(),save=e.querySelector('.btn-main').getBoundingClientRect();
    return e.scrollWidth<=e.clientWidth+1&&save.width>0&&save.top>=rect.top&&save.bottom<=rect.bottom+1;
  });
  assert.ok(await inFrame(),'The Save picture button should be in view.');
  const print=()=>page.locator('.keepsake canvas').evaluate(c=>[c.width,c.height,c.toDataURL().length]);
  const stamped=await print();
  assert.ok(await seal.isChecked());
  await seal.uncheck();
  const usual=await print();
  assert.equal(usual[0],stamped[0]);
  assert.notEqual(usual[2],stamped[2]);
  await seal.check();
  await plain.check();
  assert.ok(await seal.isDisabled());
  assert.ok((await print())[0]<stamped[0]);
  await plain.uncheck();
  assert.deepEqual(await print(),stamped);
  await shot('stamp');
  const downloading=page.waitForEvent('download');
  await save.click();
  const jpg=await downloading,file=join(out,'postcard.jpg');
  assert.match(jpg.suggestedFilename(),/\.jpg$/);
  await jpg.saveAs(file);
  const bytes=readFileSync(file);
  assert.equal(bytes.readUInt16BE(),0xffd8);
  assert.equal(bytes.readUInt16BE(bytes.length-2),0xffd9);
  console.log('Saved a stamped postcard.');
  for (const [width,height] of [[1152,648],[390,844],[568,320],[320,568]]) {
    await page.setViewportSize({width,height});await frame(2);
    assert.ok(await inFrame(),'Postcard controls at '+width+' × '+height);
  }
  await page.setViewportSize({width:1280,height:720});
  await page.reload();await ready();
  await openBook();
  await btn('Watch Sumatran tiger · Star collected').waitFor();
  assert.equal(await page.locator('.field-stop.earned').count(),1);
  await finish();
  console.log('Both parks and the field album passed.');
}finally{await browser.close();}
