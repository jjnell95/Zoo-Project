// Use visible tools in an offline game. No simulation commands or time warps.
import {launch,harness} from './release-browser.mjs';
import assert from 'node:assert/strict';
import {join} from 'node:path';
import {writeFileSync} from 'node:fs';
const browser=await launch();
const evidence={};
const mode=process.argv[4];
const start=async file=>{
  const ctx=await harness({browser,width:1366,height:768,prefs:{quality:'low'}});
  await ctx.load(join(ctx.out,file+'.zoo.txt'));
  ctx.page.setDefaultTimeout(24000);
  return ctx;
};
const play=async()=>{
  const {page,btn,label,press,frame,shot,finish}=await start('clinic');
  const text=async s=>page.locator(s).last().innerText({timeout:3000});
  const snapshot=()=>page.evaluate(()=>{
    const g=window.menagerie,z=g.sim.state,a=z.animals.find(a=>a.name==='Clover'),b=z.animals.find(a=>a.name==='Rowan');
    const site=name=>z.exhibits.find(e=>e.name===name);
    return {tick:z.tick,staff:z.staff.map(p=>[p.role,p.done,p.task.type]),cash:z.money,
      vet:[a.sick,a.health],food:site('West Meadow').food,full:b.hunger,dirt:site('West Meadow').dirt,
      water:site('Reef Nursery').waterQuality,served:z.buildings.find(b=>b.def==='snack_kiosk').used,
      path:Array.from(z.world.path.slice(48*56+30,48*56+32)),cam:g.view.center()};
  });
  const point=async(x,y)=>{
    const xy=await page.evaluate(([x,y])=>{
      const v=window.menagerie.view,p=v.project(x+.5,y+.5);
      return {...p,el:document.elementFromPoint(p.x,p.y)?.className,t:v.pick(p.x,p.y)?.tile};
    },[x,y]);
    console.log('Target',x,y,xy);
    assert.equal(xy.el,'world');assert.deepEqual([xy.t.x,xy.t.y],[x,y]);return xy;
  };
  const close=async()=>{await press('Escape');await press('Escape');await frame(2);};
  try{
    evidence.start=await snapshot();
    const fix=async(name,reason,x,y,role)=>{
      await press('Shift+n');await frame(3);
      const details=await text('.inspect');
      console.log(details.slice(0,190));
      assert(details.includes(name));assert.match(details,reason);
      await btn('Pin live card').click();
      if(role==='aquarist')await shot('Reef-issue');
      await page.locator('.inspect .alarm button').first().click();await frame(2);
      if(!role)return;
      const at=await point(x,y);
      await page.mouse.click(at.x,at.y);
      await close();
      assert.equal((await snapshot()).staff.at(-1)?.[0],role);
    };
    await fix('Clover',/a cold/,25,41,'vet');
    await fix('West Meadow',/24% full/,25,42,'keeper');
    await fix('Reef Nursery',/quality 43%/,31,44,'aquarist');
    await fix('Hot dog stand',/needs a path/);
    await page.locator('.panel .it').filter({hasText:'Dirt path'}).first().click();
    const p=await point(30,48),q=await point(31,48);
    await page.mouse.move(p.x,p.y);await page.mouse.down();await page.mouse.move(q.x,q.y,{steps:4});
    await page.mouse.up();await close();await frame(2);
    evidence.hired=await snapshot();
    assert(evidence.hired.path.every(Boolean));
    assert.equal(evidence.hired.tick,0);
    assert.equal(evidence.hired.vet[0],'a cold');
    assert.equal(evidence.hired.water,43);
    assert.doesNotMatch(await text('.lc-list'),/No access/);
    await btn('Inspect West Meadow').click();await frame(2);
    const view=(await snapshot()).cam;
    await btn('Trace care').click();
    await label('Filter exhibits by need').selectOption({index:2});
    await label('Care task').selectOption({label:'Meal delivery'});
    const task=await label('Care task').inputValue();
    evidence.care=await text('.cr-card');
    assert.match(evidence.care,/Dashed.*Possible route.*Gate/);
    await shot('Care-route');
    await page.locator('.cr-card .gm-list-link').first().click();await frame(2);
    assert.match(await text('.inspect'),/Zookeeper/);
    await page.locator('.back-b').click();await frame(2);
    assert.equal(await label('Care task').inputValue(),task);
    assert.equal(await label('Filter exhibits by need').inputValue(),'2');
    const back=(await snapshot()).cam;
    console.log('Camera',view,back);
    for(const k of Object.keys(view))assert(Math.abs(view[k]-back[k])<.001,k);
    await press('Escape');await frame(2);
    assert.match(await text('.inspect'),/West Meadow/);
    await press('3');
    await page.waitForFunction(()=>window.menagerie.sim.state.tick>=285,null,{timeout:135000});
    await press('Space');await frame(3);
    const end=evidence.end=await snapshot();
    console.log('After',end,await text('.lc-list'));
    assert.equal(end.vet[0],null);
    assert(end.dirt<45&&end.water>55&&end.full>35&&end.food>0);
    assert(end.staff.every(([,done])=>done>0));
    await shot('Recovered');
    await btn('Inspect Clover').click();await frame(2);
    assert.doesNotMatch(await text('.inspect'),/a cold/);
    await btn('Unpin live card').click();
    assert.equal(await page.locator('.lc-show').count(),3);
    await finish();
  }catch(e){
    console.log((await text('body')).slice(-850));await shot('Clinic-error');throw e;
  }
};
async function reports(){
  const {page,btn,label,press,frame,shot,finish}=await start('reports');
  const text=async s=>page.locator(s).last().innerText({timeout:3500});
  const tab=name=>btn(name,page.locator('.gm-tabs')).click();
  try{
    await press('Shift+p');await tab('Facilities');
    await label('Facility report period').selectOption('last');
    await label('Order facilities').selectOption('out');
    console.log('Lost visits',await page.locator('.gm-list button').first().innerText());
    await page.locator('.gm-loss').first().click();
    await frame(2);
    const choice=await label('Show facilities').inputValue();
    assert(['full','left','price'].includes(choice));
    const selected=()=>text('.gm-list button[aria-pressed=true]');
    const detail=await selected();
    evidence.facilities=[choice,detail,await text('.gm-facility')];
    console.log('Counter',choice,detail,await text('.gm-lossmap'));
    assert.match(await text('.gm-lossmap'),/Last month.*today/);
    await shot('Facility-losses');
    await btn('Go there',page.locator('.gm-facility')).click();await frame(2);
    assert((await text('.inspect')).includes(detail.split('\n')[0]));
    await page.locator('.back-b').click();
    assert.equal(await label('Show facilities').inputValue(),choice);
    assert.equal(await label('Facility report period').inputValue(),'last');
    assert.equal(await label('Order facilities').inputValue(),'out');
    assert.equal(await selected(),detail);
    await tab('Trails');
    await label('Your trails').selectOption({label:'Across the Ages'});
    await btn('Last month',page.locator('.gt-month')).click();
    await page.locator('.gt-stats tr').nth(2).locator('button').click();
    evidence.trail=await text('.gt-exits');
    console.log('Reopened trail',evidence.trail);
    assert.match(evidence.trail,/last month/);
    await shot('Trail-losses');
    await page.locator('.gt-loss').first().click();await frame(2);
    await page.locator('.back-b').click();await frame(2);
    assert.equal(await text('.gt-exits'),evidence.trail);
    assert.equal(await text('.gt-month button[aria-pressed=true]'),'Last month');
    assert.equal(await text('select[aria-label="Your trails"] option:checked'),'Across the Ages');
    await finish();
  }catch(e){
    console.log((await text('body')).slice(-820));await shot('Reports-error');throw e;
  }
}
try{
  if(mode!=='reports')await play();
  if(mode!=='clinic')await reports();
  writeFileSync(join(process.argv[3],mode?mode+'.json':'rounds.json'),JSON.stringify(evidence,null,2));
}finally{await browser.close();}
