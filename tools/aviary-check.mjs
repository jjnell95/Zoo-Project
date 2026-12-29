// Run tools/aviary-fixture.ts first. The park has no fence, exhibit,
// resident or bird walk. Use the ordinary tools to create all four.
import {launch,harness} from './release-browser.mjs';
import {join} from 'node:path';
import {writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const browser=await launch();
try{
  const h=await harness({browser,width:1366,height:768});
  const {page,press,btn,shot,load,out,finish}=h;
  const game=fn=>page.evaluate(fn);
  // Pause on import and only render on demand while testing dialogs.
  // Clock advances below are whole, unmodified simulation ticks.
  await game(()=>{
    const g=window.menagerie,v=g.view,set=g.setSpeed;
    g.setSpeed=()=>set(0);
    const go=v.frame.bind(v);
    v.frame=()=>{};
    window.pose=(span,n=9)=>{
      const e=g.sim.state.entrance;
      v.focus(e.x,e.y-12,span);
      for(let i=0;i<n;i++)go(.16,1,false);
    };
  });
  async function site(x,y){
    const p=await page.evaluate(([x,y])=>window.menagerie.view.project(x,y),[x,y]);
    await page.mouse.click(p.x,p.y);
  }
  async function pick(name){
    await page.locator('.panel .find input[type=search]').fill(name);
    await page.locator('.panel .it').click();
  }
  await load(join(out,'clearing.zoo.txt'));
  const start=await game(()=>{window.pose(21);return window.menagerie.sim.state.exhibits.length;});
  assert.equal(start,0);
  await press('/');await pick('glass panel');
  await page.getByText('Box',{exact:true}).last().click();
  const [a,b]=await game(()=>[[23.5,45.5],[32.5,36.5]].map(p=>window.menagerie.view.project(...p)));
  await page.mouse.move(a.x,a.y);await page.mouse.down();
  await page.mouse.move(b.x,b.y,{steps:4});await page.mouse.up();
  assert.equal(await game(()=>window.menagerie.sim.state.exhibits[0].tiles.length),100);
  await btn('Later').click();
  await pick('lorikeet');
  await page.getByText('Group of 4',{exact:true}).last().click();
  await site(26.5,39.5);
  assert.equal(await game(()=>window.menagerie.sim.state.animals.filter(a=>a.species==='lorikeet').length),4);
  await press('Escape');await press('Escape');await site(28.5,42.5);
  await btn('Walk-through aviary').click();
  const map=page.locator('.pg-plan canvas');
  await map.focus();
  for(let n=0;n<10;n++){
    if((await page.locator('.pg-position b').textContent()).startsWith('Row 6 '))break;
    await press('ArrowDown');
  }
  assert.equal(await page.locator('.pg-open').count(),2);
  await shot('Aviary-plan');
  await btn('Build walk').click();
  await press('Escape');await page.mouse.move(1,1);
  const report=await game(()=>{
    const {sim:s}=window.menagerie,t=s.state,e=t.exhibits[0];
    if(e.aviary.from!==2319)throw new Error('Wrong landing');
    for(let i=0;i<1800;i++){
      s.step();
      if(t.guests.some(p=>p.visit?.aviary==='watch'&&p.visit.best>0))break;
    }
    window.pose(14);
    return {tick:t.tick,at:e.aviary,record:e.watching?.gallery,
      parties:t.guests.filter(p=>p.visit?.aviary).map(p=>[p.id,p.visit.aviary,p.visit.passage,p.visit.best,p.x,p.y]),
      warning:s.preview({type:'buyAnimal',species:'penguin',sex:'m',x:27.5,y:39.5}).reason};
  });
  assert(report.parties.some(p=>p[1]==='watch'&&p[3]>0));
  assert.match(report.warning,/ineligible/);
  console.log(report);
  await shot('Aviary-visitors');
  const saved=await game(()=>window.menagerie.exportCode());
  writeFileSync(join(out,'occupied.zoo.txt'),saved);
  const result=await page.evaluate(code=>window.menagerie.importCode(code),saved);
  assert(result.ok);
  const loaded=await game(()=>{
    const {sim:s}=window.menagerie,t=s.state;
    return {tick:t.tick,record:t.exhibits[0].watching.gallery,
      parties:t.guests.filter(p=>p.visit?.aviary).map(p=>[p.id,p.visit.aviary,p.visit.passage,p.visit.best,p.x,p.y])};
  });
  for(const k of ['tick','parties','record'])assert.deepEqual(loaded[k],report[k]);
  const test=await game(()=>{
    const s=window.menagerie.sim,t=s.state,e=t.exhibits[0],r=e.aviary;
    const walking=()=>t.guests.filter(p=>p.visit?.aviary);
    const visitors=walking(),f=visitors.find(p=>p.visit.aviary==='watch');
    const [exit,entry]=f.visit.passage>0?[r.to+1,r.from-1]:[r.from-1,r.to+1];
    const cut=s.apply({type:'path',tiles:[exit],path:null});
    const undo=s.undo(),restored=t.world.path[exit]&&walking().length===visitors.length;
    const redo=s.redo();
    let escapedTo=-1,other=false;
    for(let i=0;i<245;i++){
      s.step();if(walking().some(p=>!visitors.includes(p)))other=true;
      if(escapedTo<0&&!f.visit.aviary)escapedTo=f.visit.at;
    }
    const empty=walking().length===0;
    const open=s.undo();
    for(let i=0;i<580&&!walking().length;i++)s.step();
    return {cut:cut.ok,undo:undo.ok,restored:!!restored,redo:redo.ok,empty,other,
      returned:escapedTo===entry,reopened:open.ok&&walking().length>0};
  });
  console.log(test);
  assert.deepEqual(test,{cut:true,undo:true,restored:true,redo:true,empty:true,other:false,returned:true,reopened:true});
  const landed=await game(()=>window.menagerie.view.gl.getContext().getError());
  assert.equal(landed,0);
  writeFileSync(join(out,'walk-test.json'),JSON.stringify({report,test,loaded,landed},null,2));
  await finish();
}finally{await browser.close();}

