// Player controls from an empty site to an occupied district. Only the
// projection and resulting state are read, using an isolated offline profile.
import {harness,restart} from './release-browser.mjs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {mkdtempSync,readFileSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const profile=mkdtempSync(join(tmpdir(),'reserve-district-'));
const out=process.argv[3],file=join(out,'linked.zoo.txt');
let result={},expected;
const read=async page=>page.evaluate(()=>{
  const game=window.menagerie,z=game.sim.state;
  return {park:z.zooName,tick:z.tick,money:z.money,ledger:z.ledger,rng:z.rng,
    buildings:z.buildings.map(({id,def,price,open,condition,x,y,rot,paint,facade})=>({id,def,price,open,condition,x,y,rot,paint,facade})),
    paths:Array.from(z.world.path).flatMap((v,t)=>v?[[t,v]]:[]),
    districts:z.districts,staff:z.staff.map(p=>[p.id,p.role]),animals:z.animals.map(a=>[a.id,a.x,a.y])};
});
async function run(name,act){
  console.log(name);
  const context=await restart(profile);
  const api=await harness({context,prefs:{quality:'low'}});
  api.page.setDefaultTimeout(45000);
  try{
    await act(api);await api.finish();
  }catch(e){
    console.error(name,e.message.slice(0,675),api.errors);
    await api.shot(name+'-issue').catch(()=>{});throw e;
  }finally{await context.close();}
}
const line=async l=>l.innerText({timeout:5000});
const turn=async(h,key)=>{await h.press(key);await h.frame(2);return read(h.page);};
await run('Build',async h=>{
  const {press,label,btn,page,shot,load,frame}=h;
  await load(join(out,'court.zoo.txt'));
  const start=await read(page);
  await press('Shift+h');
  await btn('Redwood lodge').click();
  await page.locator('.kit-shelf summary').click();
  await label('Style name').fill('Creekside timber');
  await btn('Save style').click();
  assert.match(await line(page.locator('.kit-shelf')),/Creekside timber/);
  await press('Escape');await press('Shift+j');
  await btn('Waterside terrace').click();
  await label('Review district links after placement').check();
  await btn('Rotate plaza right').click();
  await btn('Rotate plaza left').click();
  await btn('Mirror plaza').click();
  await frame(5);await shot('Terrace-blueprint');
  await btn('Save blueprint').click();
  assert.match(await line(page.locator('.pz-notice')),/Saved/);
  await btn('Place plaza').click();
  await frame(3);
  const p=await page.evaluate(()=>{
    const v=window.menagerie.view,p=v.project(28.5,45.5);
    return {...p,camera:v.center(),el:document.elementFromPoint(p.x,p.y)?.className};
  });
  console.log(p);assert.equal(p.el,'world');
  await page.mouse.move(p.x,p.y);await frame(2);await page.mouse.click(p.x,p.y);
  await page.locator('.districts').waitFor();
  const built=await read(page);assert.equal(built.buildings.length,15);
  result.bill=+(start.money-built.money).toFixed(2);
  const hold=built.buildings.find(b=>b.def==='coffee'),wc=built.buildings.find(b=>b.def==='restroom');
  await label('Preview a building').selectOption(String(hold.id));await btn('Keep my design').click();
  await label('District name').fill('Alder Landing');
  await label('District planting mix').selectOption({label:'Coast redwood forest'});
  await btn('Link district').click();
  const first=await read(page);
  assert.equal(first.districts[0].buildings.length,13);
  assert.equal(first.districts[0].paths.length,33);
  assert.deepEqual(first.districts[0].held,[hold.id]);
  assert.deepEqual(await turn(h,'Control+z'),built);
  assert.deepEqual(await turn(h,'Control+y'),first);
  console.log('Placed. Changing district');
  await press('Shift+j');await btn('District palettes').click();
  await label('District').selectOption({label:'Alder Landing'});
  await label('Linked style').selectOption({label:'Seaside'});
  await label('Paving finish').selectOption('hardwood');
  await label('Preview a building').selectOption(String(wc.id));
  await frame(6);
  const info=await line(page.locator('.ds-bar'));
  assert.match(info,/12 designs changing/);await shot('Terrace-compare');
  await btn('Apply changes').click();
  expected=await read(page);assert.deepEqual(expected.buildings.find(b=>b.id===hold.id),hold);
  const clean=({paint,facade,...b})=>b;
  assert.deepEqual(first.buildings.map(clean),expected.buildings.map(clean));
  assert.deepEqual(first.paths,expected.paths);
  assert.equal(first.money,expected.money);
  assert.equal(expected.buildings.find(b=>b.id===wc.id).facade.sign,wc.facade.sign);
  assert.deepEqual(await turn(h,'Control+z'),first);
  assert.deepEqual(await turn(h,'Control+y'),expected);
  result.district=expected.districts[0];
  console.log('Undo, redo matched. Saving');
  await press('Control+s');
  await page.locator('.slot-none').first().click();
  await page.getByText('Saved in slot 1.').waitFor();
  const download=page.waitForEvent('download');
  await btn('Download zoo').click();await (await download).saveAs(file);
  assert(readFileSync(file,'utf8').trim().startsWith('MM1.'));
  result.export=true;await press('Escape');
});
await run('Restart',async({page,btn,label,press,frame,shot})=>{
  await btn('Load game').click();
  await page.locator('.slot-row .slot').filter({hasText:'Room by the water'}).last().click();
  await page.locator('.bar').waitFor();
  assert.deepEqual(await read(page),expected);result.restart=true;
  await press('Shift+j');
  await btn('Waterside terrace').click();
  assert.match(await line(page.locator('.plaza')),/Creekside timber/);
  await btn('District palettes').click();
  await label('District').selectOption({label:'Alder Landing'});
  await label('Linked style').selectOption({label:'Creekside timber · Saved'});
  await label('Preview a building').selectOption(String(expected.buildings.find(b=>b.def==='restroom').id));
  await frame(5);await shot('Terrace-reopen');
  const sizes=[];
  for(const [width,height] of [[1366,768],[640,360],[390,780],[320,584]]){
    await page.setViewportSize({width,height});await frame(3);
    const gap=await page.locator('.districts').evaluate(el=>Math.max(...[el,...el.querySelectorAll('.ds-body,.ds-controls,.ds-bar,.modal-body')].map(n=>n.scrollWidth-n.clientWidth)));
    assert(gap<2,'Overflow '+gap+' at '+width);
    await btn('Apply changes').scrollIntoViewIfNeeded();
    if(width===390)await shot('Terrace-narrow');
    sizes.push({width,height,gap});
  }
  await press('Escape');
  assert.deepEqual(await read(page),expected);
  result.sizes=sizes;
  await page.setViewportSize({width:1366,height:768});
  await press('Shift+j');await btn('Place plaza').click();await frame(3);
  await page.locator('.panel .it:visible').filter({hasText:'Waterside terrace'}).first().waitFor();
  assert(await page.evaluate(()=>JSON.parse(localStorage.getItem('zd-blueprints-v1')).length>0));
  result.workshop=true;result.blueprint=true;
});
await run('Import',async h=>{
  await h.load(file);
  assert.deepEqual(await read(h.page),expected);result.import=true;
  await h.shot('Terrace-return');
});
writeFileSync(join(out,'district.json'),JSON.stringify(result,null,2));
console.log('Matched after browser restart and file import.');
