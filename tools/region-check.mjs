// Test the same single-file desktop game a player downloads, offline.
// CHROMIUM_PATH=/usr/bin/chromium node tools/region-check.mjs dist/zoo-director.html [shots]
import { createRequire } from 'node:module';
import { readFileSync, mkdirSync } from 'node:fs';
import assert from 'node:assert/strict';
const { chromium }=createRequire(import.meta.url)('playwright');
const [,,html='dist/zoo-director.html',out]=process.argv;
if(out)mkdirSync(out,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,
  args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const page=await browser.newPage({viewport:{width:1366,height:768},offline:true,reducedMotion:'reduce'});
// Loading or capturing an entire forest can take longer on software WebGL.
page.setDefaultTimeout(90000);
const url='http://127.0.0.1/zoo',body=readFileSync(html),errors=[];
const button=name=>page.getByRole('button',{name,exact:true});
const search=page.getByLabel('Find animals',{exact:true});
const tab=key=>page.locator('.zd-tabs [data-tab="'+key+'"]').click();
const biome=id=>page.locator('.zd-biomes button[data-region="'+id+'"]');
const shot=async key=>{if(out)await page.screenshot({path:out+'/'+key+'.png'});};
const point=async(x,y)=>{
  const b=await page.locator('.sv-land canvas').boundingBox();
  return [b.x+(x+.5)*b.width/72,b.y+(y+.5)*b.height/72];
};
const paint=async(x,y,u=x,v=y)=>{
  await page.mouse.move(...await point(x,y));
  await page.mouse.down();await page.mouse.move(...await point(u,v),{steps:8});await page.mouse.up();
};
try {
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(/Shader Error|no valid shader|program not valid/i.test(m.text()))errors.push(m.text().slice(0,240));});
  await page.route('**/*',r=>r.request().url()===url?r.fulfill({body,contentType:'text/html'}):(errors.push('Unexpected network request'),r.abort()));
  await page.addInitScript(()=>localStorage.setItem('mm-prefs',JSON.stringify({quality:'high',music:0,effects:0,handTip:true})));
  await page.goto(url);await page.waitForSelector('html[data-ready]');
  const card=name=>page.locator('.tour-feature').filter({has:page.getByText(name,{exact:true})});
  const wildwood=card('Wildwood Reserve');
  const tours=async()=>{
    await page.getByText('Zoo tours',{exact:true}).filter({visible:true}).first().click();
    await page.locator('.tour-feature .tour-picture').evaluateAll(images=>Promise.all(images.map(img=>img.decode())));
    assert.equal(await page.locator('.tour-choice').count(),18);
  };
  const reload=async()=>{await page.reload();await page.waitForSelector('html[data-ready]');};
  await tours();await shot('tours');
  await card('Andean Gardens').getByText('Play Garden Festival').click();
  await page.locator('.brief-goals').waitFor();
  assert.deepEqual(await page.evaluate(()=>{
    const g=window.menagerie;
    return [g.sim.state.animals.length,g.sim.state.exhibits.length,g.sim.scenario.goals.map(t=>t.kind)];
  }),[31,6,['facilities','animal_happiness','attendance','guest_happiness']]);
  await shot('garden-festival');
  await reload();await tours();
  await wildwood.getByText('Build on this map').click();
  await page.waitForSelector('.zd-biomes');
  assert.equal(await page.getByLabel('Custom zoo name').inputValue(),'Wildwood Reserve');
  await button('Clear patches').waitFor();
  await shot('wildwood-map');
  await button('Build first').click();
  await page.waitForSelector('.pz-view',{timeout:90000});
  assert.deepEqual(await page.evaluate(()=>{
    const s=window.menagerie.sim.state;
    return [s.design.name,s.exhibits.length,s.animals.length,s.design.wishlist,s.planning,s.tick];
  }),['Wildwood Reserve',0,0,['moose','crested_porcupine','scottish_wildcat','bairds_tapir'],true,0]);
  const name=page.getByLabel('Habitat name',{exact:true}),species=page.getByLabel('Habitat species',{exact:true});
  const compare=async()=>{
    await button('Nature plans').click();
    await page.locator('.hp-wild-list').waitFor();
  };
  const planPic=()=>page.waitForFunction(()=>{
    const img=document.querySelector('.hp-wild .kit-board>img');
    return img?.complete&&img.naturalWidth>300;
  });
  await name.fill('My pond');
  await shot('draft');await compare();await planPic();await shot('taiga-plans');
  for(const [label,animal,count] of [['Whales','Southern right whale',4],['Predators','Sumatran tiger',5],['Islands','Quokka',12]]){
    await button(label).click();
    assert.ok(await page.locator('.hp-wild-list button').count()>=count);
    await button(animal).click();await planPic();
    assert.equal(await button(animal).getAttribute('aria-pressed'),'true');
    await shot('plans-'+label.toLowerCase());
  }
  await button('Rainforest').click();await button('Binturong').click();
  await button('Rotate plan left').click();await button('Golden hour preview').click();
  await planPic();await shot('rain-plans');
  await button('Back to draft').click();
  assert.equal(await name.inputValue(),'My pond');
  assert.equal(await species.inputValue(),'moose');
  await compare();await button('Desert').click();await button('African crested porcupine').click();
  await planPic();await shot('dry-plans');
  await button('Wetlands').click();await button('Black-necked swan').click();
  await planPic();await shot('wet-plans');
  await button('Coast').click();await button('Nēnē').click();
  await planPic();await shot('coast-plans');
  await button('Andes & Pacific').click();await button('Huemul').click();
  await planPic();await shot('andes-plans');
  await button('Deciduous').click();await button('Scottish wildcat').click();
  await planPic();await shot('wood-plans');
  await button('Edit this plan').click();
  assert.equal(await species.inputValue(),'scottish_wildcat');
  assert.equal(await name.inputValue(),'Bluebell Brae');
  assert.equal(await button('Test habitat').isEnabled(),true);
  await button('Enclosure').click();await page.getByLabel('Shape',{exact:true}).selectOption('box');
  await name.fill('My wildcat den');
  await shot('custom-wildcat');
  await button('Restore previous habitat draft').click();
  assert.equal(await species.inputValue(),'moose');
  assert.equal(await name.inputValue(),'My pond');
  const unchanged=await page.evaluate(()=>{const s=window.menagerie.sim.state;return [s.tick,s.animals.length,s.exhibits.length];});
  assert.deepEqual(unchanged,[0,0,0]);
  console.log('Previewed seven biomes, edited Bluebell Brae, restored an earlier draft and left the park untouched.');
  for(const edit of [true,false]){
    await reload();await tours();
    if(edit)await wildwood.getByText('Edit this zoo').click();
    else await wildwood.locator('.tour-choice').click();
    await page.waitForSelector('.bar',{timeout:90000});
    const detail=await page.evaluate(()=>{
      const g=window.menagerie,s=g.sim.state;
      return [s.zooName,s.exhibits.length,s.animals.length,!!s.planning,g.speed(),s.tick];
    });
    assert.deepEqual(detail.slice(0,4),['Wildwood Reserve',15,49,edit]);
    if(edit)assert.equal(detail[5],0);
    else assert.equal(detail[4],1);
    await shot(edit?'wildwood-edit':'wildwood-visit');
  }
  for(const [park,count,homes] of [['Whale Coast',21,9],['Emerald Isles',52,12],['Redwood Bay',68,30],['The Hidden Glen',8,4],['Millpond Gardens',70,16]]){
    await reload();await tours();
    await card(park).getByText('Edit this zoo').click();
    await page.waitForSelector('.bar',{timeout:90000});
    const state=await page.evaluate(()=>{
      const s=window.menagerie.sim.state;
      return [s.zooName,s.animals.length,s.exhibits.length,!!s.planning,s.tick];
    });
    assert.deepEqual(state,[park,count,homes,true,0]);
    await shot(park.toLowerCase().replaceAll(' ','-'));
  }
  await reload();
  console.log('Opened the empty map, the 49-resident building plan and the live tour.');
  await page.getByText('Custom zoo',{exact:true}).filter({visible:true}).first().click();
  await button('Lakes').click();
  for(const id of ['rainforest','deciduous','desert','redwoods','sierra','floodplain','headland','patagonia','andes','taiga']){
    await biome(id).click();
    assert.equal(await biome(id).getAttribute('aria-pressed'),'true');
  }
  await shot('land');
  await button('Mix all 10').click();
  await shot('mixed');
  await button('Clear patches').click();
  await button('Undo design edit').click();
  await button('Clear patches').click();
  await tab('draw');await button('9 × 9').click();
  for(const [region,x] of [['deciduous',16],['rainforest',36],['desert',56]]){
    await biome(region).click();await paint(x,12,x,44);
    await paint(x-10,28,x+10,28);
  }
  await button('Hill').click();await paint(56,18);
  await button('Pond').click();await paint(36,18);
  await button('Path').click();await paint(7,29,66,29);
  await biome('deciduous').click();await paint(36,21,36,30);
  await button('Restore biome').click();await paint(36,21);
  await button('Undo design edit').click();
  await button('Redo design edit').click();
  await shot('draw');await tab('land');
  await shot('districts');
  await button('Choose animals').click();
  const leading=await page.locator('.zda-browser .sample-tile').evaluateAll(a=>a.map(b=>b.getAttribute('aria-label')));
  console.log('Biome suggestions',leading);
  assert.equal(leading[0],'Moose');
  assert.ok(leading.includes('Scottish wildcat')&&leading.includes('African crested porcupine'));
  await page.waitForFunction(()=>document.querySelector('.zda-preview img')?.naturalWidth>300);
  await shot('animals');
  for(const [query,name] of [['taiga','Moose'],['Scottish wild cat','Scottish wildcat'],['African porcupine','African crested porcupine']]){
    await search.fill(query);await button(name).click();
    await button('Add to plan').click();
  }
  await shot('porcupines');await tab('land');
  await button('Save design').click();
  const [file]=await Promise.all([page.waitForEvent('download'),button('Export design').click()]);
  const buffer=readFileSync(await file.path()),d=JSON.parse(buffer.toString()).design;
  const at=(x,y)=>y*d.size+x;
  assert.equal(d.region,'taiga');
  assert.equal(d.patches[at(56,18)],'desert');
  assert.equal(d.marks[at(56,18)],'rise');
  assert.equal(d.marks[at(36,18)],'fresh');
  assert.equal(d.patches[at(36,21)],undefined);
  assert.equal(d.patches[at(36,29)],'deciduous');
  assert.ok(['path','bridge'].includes(d.marks[at(36,29)]));
  assert.deepEqual(d.wishlist,['moose','scottish_wildcat','crested_porcupine']);
  await tab('land');await button('Blank plot').click();
  await button('My designs').click();
  await page.locator('.zoo-design input[type=file]').setInputFiles({name:file.suggestedFilename(),buffer,mimeType:'application/json'});
  await biome('taiga').waitFor();assert.equal(await biome('taiga').getAttribute('aria-pressed'),'true');
  await button('Build first').click();
  await page.waitForSelector('.bar');await page.waitForSelector('.pz-view');
  const back=await page.evaluate(()=>{
    const s=window.menagerie.sim.state;
    return {plan:s.design,planning:s.planning,animals:s.animals.length,clock:s.tick,props:s.props.length};
  });
  assert.deepEqual(back.plan,d);assert.ok(back.planning&&back.props>0&&!back.animals&&!back.clock);
  await shot('building');assert.deepEqual(errors,[]);
  console.log('Mixed all ten biomes, restored one patch, kept water, hills and the path, and opened the plan in Build first.');
} catch(e){
  console.error(errors);
  await shot('problem').catch(error=>console.error(error.message));
  throw e;
} finally{await browser.close();}
