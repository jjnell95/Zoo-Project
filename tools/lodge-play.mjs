// Use the optional tour, watch lunch, follow the actual rail and staff
// routes, then reopen the meal from its own downloaded zoo.
import {launch,harness} from './release-browser.mjs';
import {controls} from './visit-controls.mjs';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';

const browser=await launch();
try{
  const h=await harness({browser,width:1366,height:768,prefs:{quality:'low'}});
  const {page,frame,shot,press,btn,label,ready,load,out,finish}=h;
  const {site,pan,play,download}=controls(h);
  const read=()=>page.evaluate(()=>{
    const game=window.menagerie,s=game.sim.state,b=s.buildings.find(q=>q.def==='cedar_terrace');
    const dining=s.guests.filter(g=>g.goal.type==='building'&&g.goal.id===b.id&&g.state==='use');
    return {name:s.zooName,scenario:s.scenario,width:s.world.w,tick:s.tick,speed:game.speed(),rng:s.rng,
      district:s.districts?.[0].name,residents:s.animals.map(a=>[a.id,a.exhibit,a.hunger,a.health]),
      exhibits:s.exhibits.map(e=>[e.name,e.gate,e.foodAt,e.dirt]),
      keepers:s.staff.filter(k=>k.role==='keeper').map(k=>{
        const at=Math.floor(k.x)+s.world.w*Math.floor(k.y),e=s.exhibits.find(e=>e.tiles.includes(at));
        return {name:k.name,at,inside:e?.name,assigned:k.assigned,task:k.task.type};
      }),staff:s.staff.length,plants:s.props.length,
      door:[b.x,b.y,b.rot],used:b.used,income:b.income,guests:s.guests.length,
      parties:dining.map(g=>[g.id,g.visit.line??false,g.visit.slot,g.x,g.y,g.visit.seen])};
  });
  let evidence={};
  try{
    if(!process.argv[4]){
      await btn('Zoo tours').click();
      const card=page.locator('.tour-choice').filter({hasText:'Coast Redwood Lodge'});
      await card.scrollIntoViewIfNeeded();
      await shot('Choose-lodge');await card.click();await page.locator('.bar').waitFor();
      if(await page.evaluate(()=>window.menagerie.speed()))await press('Space');
      const start=evidence.open=await read();
      console.log('Open',start.name,start.tick,start.district,start.door);
      assert.equal(start.width,56);assert.equal(start.residents.length,9);assert.equal(start.staff,7);
      await frame(4);
      await shot('Lodge-welcome');
      await play(()=>window.menagerie.sim.state.tick>=515,null,3);
    }else await load(join(out,process.argv[4]+'.zoo.txt'));
    const lunch=evidence.lunch=await read();
    console.log('Lunch',lunch.tick,lunch.used,lunch.guests,lunch.parties.length);
    assert.equal(lunch.speed,0);assert(lunch.used&&lunch.income>0);
    const file=await download('lodge-visit');
    await pan(16,29,639,364);await site(16,29,1.08);
    const dining=page.locator('.terrace-status');
    await dining.waitFor({timeout:30000});
    await dining.scrollIntoViewIfNeeded();await frame(3);
    const meal=evidence.meal=await dining.innerText();
    console.log(meal);
    assert.match(meal,/Elk Meadow/);assert.match(meal,/[1-4] of 4 tables occupied/);
    assert.match(meal,/Door .* X \d+ .* Y \d+/);assert.match(meal,/spotted wildlife/);
    await shot('Lodge-lunch');
    await btn('View habitat').click();await frame(4);
    await btn('Show views').click();await frame(4);
    evidence.view=await page.locator('.inspect').innerText();
    await shot('Lodge-sightlines');
    await btn('Hide views').click();
    await page.locator('.inspect').getByRole('tab',{name:'Exhibit',exact:true}).click();
    await btn('Trace care').click();await label('Care task').selectOption({label:'Meal delivery'});
    await frame(4);
    const care=evidence.care=await page.locator('.cr-card').innerText();
    assert.match(care,/Elk Meadow/);
    assert.match(care,/2 eligible zookeepers/);
    assert.doesNotMatch(care,/No route found|Route changed|Ladder over|Over the fence|Gate side/);
    // A keeper may already be on the meadow. In that case a second
    // gate crossing to deliver the feed would be wrong.
    const keeper=lunch.keepers.find(k=>care.includes(k.name+' · '));
    assert(keeper,'Route belongs to a keeper on the roster');
    const direct=keeper.inside==='Elk Meadow';
    assert.match(care,direct?/route · (Ground|Gate) · \d+ steps?/i:/route · Gate · \d+ steps?/i);
    console.log('Meal route from',keeper.at,keeper.inside,'to',lunch.exhibits[0][2],care.match(/route · .+/i)[0]);
    await shot('Lodge-keeper');
    await press('Escape');await frame(2);
    await page.locator('[data-coach="overlay"]').click();
    await page.locator('.over[data-coach="over-barriers"]').click();await frame(4);
    assert.match(await page.locator('.legend').innerText(),/Fence repairs/);
    await shot('Lodge-fences');
    await page.reload();await ready();await load(file,true);
    assert.deepEqual(await read(),lunch);
    console.log('Matched keeper positions, seats, sightings, feeding spots, animals, receipts and plant count');
    writeFileSync(join(out,'lodge-ui.json'),JSON.stringify(evidence,null,2));
    await finish();
  }catch(e){
    console.log((await page.locator('body').innerText()).slice(-580));
    await shot('Lodge-issue');throw e;
  }
}finally{await browser.close();}
