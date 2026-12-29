// CHROMIUM_PATH=... node tools/deck-check.mjs dist/zoo-director.html .tmp/deck
import {launch,harness} from './release-browser.mjs';
import {join} from 'node:path';
import {readFileSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const browser=await launch();
try{
  const api=await harness({browser,width:1280,height:720,prefs:{quality:'high'}});
  const {page,btn,load,shot,finish,out}=api;
  function raw(file){return readFileSync(join(out,file+'.zoo.txt'),'utf8');}
  await page.evaluate(()=>{
    const g=window.menagerie,v=g.view;
    const set=g.setSpeed;g.setSpeed=()=>set(0);
    const go=v.frame.bind(v);v.frame=()=>{};
    window.deckView=(span,n=8,side=false)=>{
      if(side)v.rotate(1);
      if(side)v.focus(27.15,42.65,span);else v.focus(29.4,42.8,span);
      for(let i=0;i<n;i++)go(.19,1,false);
    };
    window.session=()=>{
      const t=g.sim.state,b=t.buildings.find(b=>b.def==='encounter'),f=b.feeding;
      return {tick:t.tick,mode:f?.deck?.phase,queue:f?.deck?.queue,guide:f?.guide,
        result:f?.deck?.last,offers:f?.deck?.total,guests:b.used,price:b.price,income:b.income,
        animal:f?.animal,health:t.animals[0].health,nutrition:t.animals[0].hunger,bite:t.animals[0].browsedAt};
    };
    window.runTo=end=>{
      while(g.sim.state.tick<end)g.sim.step();
      return window.session();
    };
  });
  async function throughSave(name){
    const before=await page.evaluate(()=>window.session());
    const data=await page.evaluate(()=>window.menagerie.exportCode());
    assert(data.startsWith('MM1.'));
    writeFileSync(join(out,name+'.zoo.txt'),data);
    assert(await page.evaluate(async s=>(await window.menagerie.importCode(s)).ok,data));
    const after=await page.evaluate(()=>window.session());
    assert.deepEqual(after,before,name+' failed to survive reopening');
    return after;
  }
  async function closeUp(file,name,span=6,n=6){
    const {image,session,gl}=await page.evaluate(async({code,span,n})=>{
      const g=window.menagerie,v=g.view;
      if(code){
        const r=await g.importCode(code);
        if(!r.ok)throw new Error(r.reason);
      }
      window.deckView(span,n,true);
      return {image:v.snapshot(),session:window.session(),gl:v.gl.getContext().getError()};
    },{code:file?raw(file):null,span,n});
    assert.equal(gl,0);
    writeFileSync(join(out,name+'.jpg'),Buffer.from(image.split(',')[1],'base64'));
    console.log(name,session);
    return session;
  }
  if(process.argv[4]){
    const span=+process.argv[5]||6;
    await closeUp(process.argv[4],'rail-test',span,10);
    for(const rotate of [-1,2,1]){
      const image=await page.evaluate(({span,rotate})=>{
        const v=window.menagerie.view;
        v.rotate(rotate);window.deckView(span,9,false);return v.snapshot();
      },{span,rotate});
      writeFileSync(join(out,'rail-'+rotate+'.jpg'),Buffer.from(image.split(',')[1],'base64'));
    }
  }else{
    await load(join(out,'talk.zoo.txt'));
    const p=await page.evaluate(()=>{window.deckView(12);return window.menagerie.view.project(28.25,44.43,.4);});
    await page.mouse.click(p.x,p.y);
    console.log('Station',await page.locator('body').innerText().then(t=>t.slice(-470)));
    const open=btn('Giraffe browse deck');
    await open.click();
    const waiting=await throughSave('opened');
    assert.equal(waiting.mode,'waiting');
    await page.evaluate(()=>window.deckView(12,3));
    await page.mouse.click(p.x,p.y);
    const first=await page.evaluate(()=>window.runTo(126));
    console.log('First',first);
    assert.equal(first.mode,'offering');
    const code=await page.evaluate(()=>window.menagerie.exportCode());
    writeFileSync(join(out,'handover.zoo.txt'),code);
    await page.mouse.move(1,1);
    await page.evaluate(()=>window.deckView(9,6,true));
    await btn('Cancel session').scrollIntoViewIfNeeded();
    await shot('Browse-session');
    await btn('Cancel session').click();
    const canceled=await page.evaluate(()=>window.runTo(184));
    assert.deepEqual([canceled.offers,canceled.income,canceled.result,canceled.guests],[0,0,'canceled',0]);
    await throughSave('canceled');
    const next=await closeUp('handover','Giraffe-handoff',5,10);
    assert.deepEqual(first,next);
    const end=await page.evaluate(()=>window.runTo(184));
    assert.equal(end.offers,1);assert.equal(end.income,0);assert.equal(end.result,'shared');assert(end.guests>0);
    await throughSave('complete');
    assert.deepEqual([end.animal,end.guide,end.queue.length],[0,0,0]);
    const female=await closeUp('female126','Giraffe-cow',5,9);
    assert.equal(female.mode,'offering');
    const refused=await closeUp('unavailable126','Diet-talk',7,9);
    assert.equal(refused.result,'declined');assert.equal(refused.offers,0);
    const ration=await closeUp('ration126','Out-of-browse',7,4);
    assert.equal(ration.result,'ration');assert.equal(ration.offers,0);
    const absent=await closeUp('absent126','Guide-absent',7,4);
    assert.equal(absent.result,'staff');
    assert.deepEqual([absent.queue.length,absent.guide,absent.animal,absent.income,absent.guests,absent.offers],[0,0,0,0,0,0]);
    writeFileSync(join(out,'program-test.json'),JSON.stringify({waiting,first,next,canceled,end,female,refused,ration,absent},null,2));
  }
  await finish();
}finally{await browser.close();}
