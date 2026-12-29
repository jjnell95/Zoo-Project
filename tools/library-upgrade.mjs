// Exercise actual libraries made by the previous release. The build and
// its replacement run offline on the same origin and temporary profile.
// Args: current HTML, output dir, old HTML, old empty Freeform export.
import {harness,restart} from './release-browser.mjs';
import {controls} from './visit-controls.mjs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import assert from 'node:assert/strict';

const profile=mkdtempSync(join(tmpdir(),'reserve-library-'));
const [current,out,old,park]=process.argv.slice(2);
let legacy,updated;
const shelf=page=>page.evaluate(()=>['mm-workshop','zd-blueprints-v1','zd-planting-v1'].map(k=>JSON.parse(localStorage.getItem(k)??'[]')));
const openMix=async({page,press,btn,label},name)=>{
  await press('/');
  await page.locator('.panel .find input[type=search]').fill('Young coast redwood');
  await page.locator('.panel .it').first().click();
  await btn('Custom',page.locator('.plant-mode')).click();
  await label('Mix library').selectOption({label:name});
};
const saveMix=async({page,label,btn},name)=>{
  const editor=page.locator('.mix-editor');
  await label('Mix name').fill(name);
  await btn('Save',editor).click();
  assert.match(await editor.innerText(),/Saved in this browser/);
};
const run=async(step,act)=>{
  console.log('Starting',step);
  const first=step==='Legacy',context=await restart(profile);
  try{
    const h=await harness({context,path:first?old:current,out,prefs:first?{quality:'low'}:null});
    try{await h.load(park);await act(h);await h.finish();}
    catch(e){
      console.log((await h.page.locator('body').innerText()).slice(-510));
      await h.shot(step+'-library-trouble');throw e;
    }
  }finally{await context.close();}
};
try{
  await run('Legacy',async h=>{
    const {page,label,btn,press}=h;
    await press('Shift+h');
    await page.locator('.kit-styles button').first().click();
    await page.locator('.kit-shelf summary').click();
    await label('Style name').fill('Willow timber');
    await btn('Save style').click();await press('Escape');
    await press('Shift+j');
    await label('Plaza name').fill('Willow court');
    await btn('Save blueprint').click();await press('Escape');
    await openMix(h,'Coast redwood forest');
    await saveMix(h,'Old creek bank');
    legacy=await shelf(page);
    assert(legacy.every(l=>l.length===1));
    assert(legacy[1][0].code.startsWith('ZB1.'));
    console.log('Previous release stored all three');
  });
  await run('Upgrade',async h=>{
    const {page,label,press,btn,shot,frame}=h;
    assert.deepEqual(await shelf(page),legacy);
    await press('Shift+h');
    await page.locator('.kit-shelf summary').click();
    await label('My styles').selectOption({label:'Willow timber'});
    assert.equal(await label('Roof').inputValue(),legacy[0][0].facade.roof);
    assert.equal(await label('Walls').inputValue(),legacy[0][0].facade.walls);
    await shot('Earlier-style');
    await press('Escape');
    await openMix(h,'Old creek bank');
    const editor=page.locator('.mix-editor');
    await btn('Balance',editor).click();
    assert.equal(await label('Drift breadth').inputValue(),'100');
    await label('Old-growth coast redwood weight').press('End');
    await label('Drift breadth').selectOption('150');
    await saveMix(h,'Ridge grove');
    updated=await shelf(page);
    assert.equal(updated[2].length,2);
    assert.deepEqual(updated[2][1],legacy[2][0]);
    await press('Escape');await press('Escape');await press('Escape');
    const state=()=>page.evaluate(()=>{
      const s=window.menagerie.sim.state;
      return [s.money,s.buildings.length,s.world.path.reduce((n,q)=>n+!!q,0),s.props.length];
    });
    const before=await state();
    await press('Shift+j');await btn('Place plaza').click();
    const item=page.locator('.panel .it').filter({hasText:'Willow court'}).first();
    await item.click();await frame(3);
    const {site}=controls(h);
    await site(28.5,40.5);await frame(3);
    const after=await state();
    console.log('Old plaza',before,after);
    await shot('Earlier-blueprint');
    assert(after[1]>before[1]&&after[2]>before[2]&&after[0]<before[0]);
    await press('Control+z');await frame(2);
    assert.deepEqual(await state(),before);
    await press('Control+y');await frame(2);
    assert.deepEqual(await state(),after);
  });
  await run('Reopen',async h=>{
    const {page,label,btn,shot}=h;
    assert.deepEqual(await shelf(page),updated);
    await openMix(h,'Ridge grove');
    await btn('Balance',page.locator('.mix-editor')).click();
    assert.equal(await label('Drift breadth').inputValue(),'150');
    assert.equal(await label('Old-growth coast redwood weight').inputValue(),'9');
    await shot('Saved-redwood-mix');
    writeFileSync(join(out,'libraries.json'),JSON.stringify({legacy,updated},null,2));
    console.log('Restarted. Both mixes and the old style and blueprint survived.');
  });
}finally{rmSync(profile,{recursive:true,force:true});}
