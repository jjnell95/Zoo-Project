// Check planting a working aquarium in an offline game.
import { deflateRawSync } from 'node:zlib';
import { build } from 'esbuild';
import { createRequire } from 'node:module';
import { readFileSync, mkdirSync } from 'node:fs';
import assert from 'node:assert/strict';
const { chromium } = createRequire(import.meta.url)('playwright');
const [, , html = 'dist/zoo-director.html', out] = process.argv;
const edit=process.argv.includes('--style');
if (out) mkdirSync(out, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const page = await browser.newPage({ viewport: { width: 1366, height: 820 }, offline: true, reducedMotion: 'reduce' });
page.setDefaultTimeout(35000);
const button = name => page.getByRole('button', { name, exact: true });
const url = 'http://127.0.0.1/garden', body = readFileSync(html), errors = [];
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
      import { field } from './test/fixture-people.ts';
      import { saveSim } from './src/sim/sim.ts';
      import { habitatPrint,newEnclosure } from './src/sim/habitat-print.ts';
      import { tryExhibit } from './src/sim/exhibit-trial.ts';
      const park=field({freeBuild:true});
      const {print}=habitatPrint(park,{...newEnclosure(park,'hawksbill'),width:12,depth:9,foliage:0,rocks:.34});
      const trial=tryExhibit(park,print);
      const s=trial.sim;
      if(${edit}){
        const w=s.state.world,e=s.state.exhibits[0];
        let n=0;
        for(const t of e.tiles){
          if(s.d.propsAt.get(t)?.length||Math.abs(t%w.w-w.w/2)>4)continue;
          const out=s.apply({type:'prop',items:[.25,.75].map(u=>({
            x:t%w.w+u,y:Math.floor(t/w.w)+.25,def:'sea_fan',scale:1,form:0,rot:.17
          }))});
          n+=out.created?.length??0;
          if(n===8)break;
        }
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
  const position=await page.evaluate(()=>{
    const {view,sim}=window.menagerie,w=sim.state.world;
    const site=sim.state.exhibits[0].tiles.find(q=>!sim.d.buildingAt[q]&&!sim.d.propsAt.get(q)&&
      !sim.state.animals.some(a=>Math.hypot(a.x-q%w.w-.5,a.y-Math.floor(q/w.w)-.5)<2)&&
      Math.hypot(q%w.w+.5-w.w/2,Math.floor(q/w.w)+.5-w.h/2)<3);
    view.focus(w.w/2,w.h/2,26);
    return {x:site%w.w+.5,y:Math.floor(site/w.w)+.5};
  });
  await frames();
  const at=await page.evaluate(({x,y})=>window.menagerie.view.project(x,y),position);
  await page.mouse.click(at.x,at.y);await frames();
  await shot('tank');
  const action=button('Plant exhibit').first();
  if(!await action.isVisible())await page.getByText('Habitat',{exact:true}).filter({visible:true}).first().click();
  await action.click();
  if(edit){
    const fans=()=>page.evaluate(()=>window.menagerie.sim.state.props.filter(p=>p.def==='sea_fan'));
    const old=await fans();assert.equal(old.length,8);
    await page.evaluate(()=>{
      const v=window.menagerie.view,original=v.design;
      v.design=function(p,w,e,a,l,callback,...tail){
        return original.call(v,p,w,e,a,l,callback?proj=>{
          window.lastModel={p,proj};callback(proj);
        }:callback,...tail);
      };
    });
    await button('Edit existing').click();
    const sheet=page.locator('.habitat-designer:has(.gs-body)');
    const press=name=>sheet.getByRole('button',{name,exact:true}).click();
    const image=sheet.locator('.ha-table>img');
    const ready=async()=>{await frames();await image.evaluate(el=>el.decode());};
    await sheet.getByLabel('Planted scenery').selectOption('sea_fan');await ready();
    await shot('editor');
    const coords=await page.evaluate(()=>{
      const {p,proj}=window.lastModel,c=document.querySelector('.gs-body .ha-grid'),r=c.getBoundingClientRect();
      const scale=Math.min(r.width/c.width,r.height/c.height),q=p.plants.filter(p=>p.def==='sea_fan').at(-1);
      const [u,v]=proj.point(Math.floor(q.x)+.5,Math.floor(q.y)+.5,0);
      return [r.left+r.width/2+(u-c.width/2)*scale,r.top+r.height/2+(v-c.height/2)*scale];
    });
    await page.mouse.click(...coords);
    const place=()=>sheet.locator('.gs-step b').textContent();
    assert.notEqual(await place(),'1 / 8');
    await page.mouse.click(...coords);await ready();
    await press('Tile · 2');await press('Violet fan');await ready();
    await shot('pair');assert.deepEqual(await fans(),old);
    await press('Undo change');
    assert.ok(await sheet.getByRole('button',{name:'Apply changes'}).isDisabled());
    await press('Redo change');await ready();await press('All · 8');
    await press('Violet fan');await press('Vary angle');
    await sheet.getByLabel('Plant size').press('End');
    await press('Golden hour preview');await ready();
    await shot('new');
    await press('Close-up');await ready();
    await shot('detail');
    await press('Turn exhibit right');await ready();
    await shot('turned');
    await press('Before');await ready();
    await shot('old');
    await press('After');
    await page.setViewportSize({width:1280,height:720});await ready();
    await shot('compact');
    const sizes=await sheet.locator('.gs-right').evaluate(el=>[el.scrollWidth-el.clientWidth,el.scrollHeight-el.clientHeight]);
    assert.deepEqual(sizes,[0,0]);
    await press('Apply changes');await frames();
    const next=await fans();
    assert.ok(next.every((p,i)=>p.form===2&&p.id===old[i].id&&p.x===old[i].x&&p.y===old[i].y&&p.scale===1.15));
    assert.ok(new Set(next.map(p=>p.rot)).size>=6);
    assert.equal(await open.count(),0);await shot('applied');
    await page.keyboard.press('Control+z');await frames();
    assert.deepEqual(await fans(),old);
    await page.keyboard.press('Control+y');await frames();
    assert.deepEqual(await fans(),next);
    console.log('Selected a pair under glass, adjusted eight sea fans, compared the evening view and checked undo and redo.');
  }else{
    const img=open.locator('.eg-stage img');
    // modelTable draws on its next animation frame. Wait for that
    // actual image before asking the browser to decode it.
    await open.locator('.eg-stage img[src]').waitFor({state:'visible'});
    await img.evaluate(el=>el.decode());
    await shot('after');
    const imgKey=()=>img.evaluate(el=>el.src.length);
    const full=await imgKey();
    await button('Before').click();await frames();
    assert.notEqual(full,await imgKey());
    await shot('before');
    await button('After').click();
    await label('Planting pattern').selectOption('forage');
    await label('Plant selection').selectOption('vase_sponge');
    await button('Paint beds').click();
    await button('Clear beds').click();
    assert.equal(await button('Add plants').isDisabled(),true);
    await button('3 × 3').click();
    const rect=await label('Exhibit planting grid').boundingBox();
    const reach=(u,v)=>page.mouse.move(rect.x+rect.width*u,rect.y+rect.height*v,{steps:5});
    await reach(.2,.3);await page.mouse.down();await reach(.8,.48);await page.mouse.up();
    assert.equal(await button('Add plants').isEnabled(),true);
    await button('Undo planting stroke').click();
    assert.equal(await button('Add plants').isDisabled(),true);
    await button('Redo planting stroke').click();
    await button('Keep open').click();
    await page.mouse.click(rect.x+rect.width*.5,rect.y+rect.height*.4);
    await shot('map');
    await button('3D preview').click();
    await button('Golden hour preview').click();
    await button('Turn exhibit right').click();await frames();
    await shot('beds');
    const total=parseInt(await open.locator('.pz-footer b').first().textContent());
    const props=()=>page.evaluate(()=>window.menagerie.sim.state.props.map(p=>p.def));
    const old=await props();await button('Add plants').click();await frames();
    assert.deepEqual(await props(),[...old,...Array(total).fill('vase_sponge')]);
    await shot('done');
    await page.keyboard.press('Control+z');await frames();
    assert.deepEqual(await props(),old);
    assert.deepEqual(errors,[]);
    console.log('Compared planting, painted two sponge beds, rotated and lit the preview. Built',total,'sponges and undid the entire change.');
  }
  assert.deepEqual(errors,[]);
} catch (e) {
  console.error(errors);
  await shot('problem').catch(() => {});
  throw e;
} finally {
  await browser.close();
}
