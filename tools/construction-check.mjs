// Actual menu, keyboard, drag and shortcut test. Only read the camera,
// grid, ledger and inhabitants. The game runs its own ordinary frame loop.
import {launch,harness} from './release-browser.mjs';
import assert from 'node:assert/strict';
import {join} from 'node:path';
import {writeFileSync} from 'node:fs';
const browser=await launch();
const results=[];
const h=await harness({browser,prefs:{quality:'low'},width:1280,height:720});
const {page,btn,press,shot,frame,load,finish,out}=h;
try{
  await load(join(out,'meadow.zoo.txt'));
  page.setDefaultTimeout(23000);
  const snapshot=()=>page.evaluate(()=>{
    const game=window.menagerie,t=game.sim.state,w=t.world;
    return {cash:t.money,ledger:t.ledger,n:t.exhibits.length,tick:t.tick,rot:game.view.center().rot,
      fences:w.barrier.reduce((n,k)=>n+!!k,0),paved:w.path.reduce((n,k)=>n+!!k,0),
      height:w.heights.reduce((n,h)=>n+h,0),x:t.entrance.x,y:t.entrance.y};
  });
  const start=await snapshot(),x=start.x,y=start.y-7;
  console.log('Initial',start);
  async function pick(name){
    await press('/');
    const find=page.locator('.panel .find input[type=search]');
    await find.fill(name);
    await page.locator('.panel .it').filter({hasText:new RegExp(name,'i')}).first().click();
    await page.mouse.move(688,396);
    await frame(2);
  }
  async function panTo(x,y){
    const point=await page.evaluate(([x,y])=>window.menagerie.view.project(x+.5,y+.5),[x,y]);
    const mx=824,my=351;
    if(Math.abs(mx-point.x)+Math.abs(my-point.y)<40)return;
    await page.mouse.move(mx,my);
    await page.mouse.down({button:'middle'});
    await page.mouse.move(2*mx-point.x,2*my-point.y,{steps:2});
    await page.mouse.up({button:'middle'});await frame(3);
  }
  async function drag(from,to,cancel=false){
    const [a,b]=await page.evaluate(pts=>pts.map(([x,y])=>{
      const v=window.menagerie.view,r=v.project(x+.5,y+.5);
      const el=document.elementFromPoint(r.x,r.y);
      return {...r,el:el?.className?.toString().slice(0,60),tile:v.pick(r.x,r.y)?.tile};
    }),[from,to]);
    console.log('Drag',a,b);
    assert(a.el==='world'&&b.el==='world');
    await page.mouse.move(a.x,a.y);
    await page.mouse.down();
    await page.mouse.move(b.x,b.y,{steps:4});
    await frame(2);
    const label=await page.locator('.ws-toggle').textContent();
    if(cancel)await press('Escape');
    else if(label.includes('Estimate')&&results.length===0)await shot('Stroke');
    await page.mouse.up();
    await frame();
    return label;
  }
  const expect=async(data,amount)=>{
    const after=await snapshot();
    const charge=(data.cash-after.cash)*10,match=amount.match(/\$([\d,]+\.?\d*)/);
    console.log('Charge',amount,charge,after);
    assert(match);assert(Math.abs(Number(match[1].replaceAll(',',''))-charge)<.01&&charge>0);
    assert.equal(after.tick,start.tick);
    results.push({label:amount,before:data,after});
    return after;
  };
  const undo=async before=>{await press('Control+z');await frame();assert.deepEqual(await snapshot(),before);};
  await pick('asphalt path');
  const line=[[x-2,y],[x+2,y]];
  await drag(...line,true);
  assert.deepEqual(await snapshot(),start);
  const cost=await drag(...line);
  const after=await expect(start,cost);
  assert.equal(after.paved-start.paved,3);
  await btn('Construction details').click();
  await shot('Order');
  const blocked=page.locator('.ws-locate');
  assert.equal(await blocked.count(),2);
  await blocked.last().click();
  await frame(4);
  await shot('Blocked-tile');
  await btn('Construction details').click();
  await undo(start);
  await press('Control+Shift+z');await frame();
  assert.deepEqual(await snapshot(),after);
  await undo(start);
  await press('Escape');await press('Escape');
  for(let i=0;i<4;i++){
    if(i)await press('e');
    await frame(4);
    const before=await snapshot();
    console.log('Rotation',before.rot);
    await pick('Raise land');
    await panTo(x,y-3);
    const sculpt=await drag([x-1,y-3],[x+1,y-3]);
    const bed=await expect(before,sculpt);
    assert(bed.height>before.height);
    await undo(before);
    await press('Escape');await press('Escape');
    await pick('Glass panel');
    await panTo(x,y-3);
    await page.getByText('Box',{exact:true}).last().click();
    const fence=await drag([x-1,y-4],[x+2,y-2]);
    const enclosed=await expect(before,fence);
    assert.equal(enclosed.n,1);
    assert.equal(enclosed.fences-before.fences,14);
    await btn('Later').click();
    await shot('Enclosure-'+before.rot);
    await undo(before);
    await press('Escape');await press('Escape');
  }
  assert.equal(new Set(results.map(r=>r.after.rot)).size,4);
  writeFileSync(join(out,'construction.json'),JSON.stringify(results,null,2));
  await finish();
}catch(e){
  await shot('construction-problem').catch(()=>{});
  console.log((await page.locator('body').innerText()).slice(-660));throw e;
}finally{await browser.close();}
