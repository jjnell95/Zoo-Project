// Generate nursery.zoo.txt using tools/wild-encounters.ts OUT --nursery.
// All interactions go through visible controls. Read back the camera and
// the resulting model so the checks survive changes to panel dimensions.
import {launch,harness} from './release-browser.mjs';
import {join} from 'node:path';
import {writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const browser=await launch();
const h=await harness({browser,prefs:{quality:'low'},width:1366,height:768});
const {page,press,shot,load,btn,frame,finish,out}=h;
const p=(x,y)=>page.evaluate(([x,y])=>window.menagerie.view.project(x,y),[x,y]);
const roster=()=>page.evaluate(()=>{
  const s=window.menagerie.sim.state;
  return {tick:s.tick,deaths:s.counters.deaths,escapes:s.counters.escapes,animals:s.animals.map(a=>[a.id,a.species,a.exhibit,a.sex,a.ateAt??0,a.happiness,a.act]),
    care:s.exhibits.map(e=>[e.name,e.id,e.intended,e.food,e.foodAt,e.quality,e.dirt,s.staff.filter(w=>w.assigned.includes(e.id)).map(w=>w.role)])};
});
const entries=[
  ['humboldt_penguin','Humboldt penguin',5,46.5,49.5],
  ['lowland_tapir','Lowland tapir',2,52.5,15.5],
  ['black_howler','Black howler monkey',3,35.5,15.5],
  ['quetzalcoatlus','Quetzalcoatlus',2,15.5,14.5],
  ['tufted_capuchin','Tufted capuchin',5,11.5,35.5],
  ['atlantic_horseshoe_crab','Atlantic horseshoe crab',2,16.5,50.5]
];
async function aim(x,y){
  const mx=897,my=350;
  for(let i=0;i<9;i++){
    const point=await p(x,y);
    if(point.x>=540&&point.x<1180&&point.y>=156&&point.y<567)return point;
    const dx=mx-point.x,dy=my-point.y;
    const ratio=Math.min(1,510/Math.abs(dx),278/Math.abs(dy));
    const startX=dx>0?675:1070,startY=dy>0?262:501;
    await page.mouse.move(startX,startY);
    await page.mouse.down({button:'middle'});
    await page.mouse.move(startX+ratio*dx,startY+ratio*dy,{steps:2});
    await page.mouse.up({button:'middle'});await frame(3);
  }
  throw Error('Camera could not find '+x+', '+y);
}
try{
  await load(join(out,'nursery.zoo.txt'));
  const start=await roster();
  assert.equal(start.tick,0);
  assert.equal(start.care.length,8);
  console.log('Opening residents',start.animals.length);
  await press('/');
  for(const [id,name,n,x,y] of entries){
    console.log('Adopt',name);
    const search=page.locator('.panel .find input[type=search]');
    await search.fill(name);
    await page.locator('.panel .it:visible').filter({hasText:name}).first().click();
    await page.getByText(n===2?'Pair':'Group of '+n,{exact:true}).last().click();
    await frame(2);
    const spot=await aim(x,y);
    await page.mouse.move(spot.x,spot.y);await frame();
    const el=await page.evaluate(({x,y})=>document.elementsFromPoint(x,y).slice(0,4).map(el=>el.id||el.className||el.tagName),spot);
    console.log(spot,el);
    await page.mouse.click(spot.x,spot.y);
    const state=await roster(),family=state.animals.filter(a=>a[1]===id);
    assert.equal(family.length,n,id);
    assert.ok(family.every(a=>state.care.some(row=>row[1]===a[2]&&row[2]===id&&row[7].length)));
    assert.equal(state.tick,0);await frame(2);
    await shot('Arrival-'+id);
    await page.mouse.move(400,180);
  }
  await press('Escape');await press('Escape');await frame(3);
  const placed=await roster();
  assert.equal(placed.animals.length,25);
  await press('3');
  await page.waitForFunction(()=>window.menagerie.sim.state.tick>=700,null,{timeout:420000,polling:500});
  await press('Space');await frame(3);
  const after=await roster();
  console.log('Care',after.tick,after.deaths,after.escapes,after.care.map(row=>[row[0],row[3].toFixed(1),row[5].toFixed(1)]));
  assert.equal(after.deaths+after.escapes,0);
  for(const [id] of entries){
    const herd=after.animals.filter(a=>a[1]===id);
    assert.ok(herd.some(a=>a[4]),id+' meals');
    assert.ok(after.care.some(q=>q[2]===id&&q[3]>0&&q[4]>=0),id+' stock');
  }
  await shot('Arrivals-cared-for');
  await press('Control+s');
  const dl=page.waitForEvent('download');
  await btn('Download zoo').click();
  await (await dl).saveAs(join(out,'adopted.zoo.txt'));
  writeFileSync(join(out,'adoption.json'),JSON.stringify({start,placed,after},null,2));
  await finish();
}catch(e){
  console.error(e.message.slice(0,550),h.errors);
  await shot('Adoption-issue').catch(()=>{});throw e;
}finally{await browser.close();}

