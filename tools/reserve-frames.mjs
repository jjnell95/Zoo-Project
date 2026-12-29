// CHROMIUM_PATH=... node tools/reserve-frames.mjs dist/zoo-director.html .tmp/actions
import {launch,harness} from './release-browser.mjs';
import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import assert from 'node:assert/strict';
const dir=process.argv[3]||'.tmp/actions';
const cases=JSON.parse(readFileSync(join(dir,'index.json'),'utf8'));
const browser=await launch(), report=[];
try{
  const {page,finish}=await harness({browser,width:960,height:600,prefs:{quality:'high'}});
  await page.evaluate(()=>{
    const game=window.menagerie,v=game.view;
    v.hold(0);
    const set=game.setSpeed;
    game.setSpeed=()=>set(0);
    // Render a fixed number of camera frames, with the game clock paused.
    // Only the benchmark uses real time and the automatic drawing loop.
    window.advanceFrame=v.frame.bind(v);v.frame=()=>{};
  });
  for(const item of cases){
    if(process.argv[4]&&!RegExp(process.argv[4]).test(item.name))continue;
    const raw=readFileSync(join(dir,item.name+'.zoo.txt'),'utf8');
    const {image,...info}=await page.evaluate(async({item,raw})=>{
      const game=window.menagerie,v=game.view;
      const result=await game.importCode(raw);
      if(!result.ok)throw new Error(result.reason);
      const a=game.sim.d.byId.animal(item.id);
      const draw=(n)=>{for(let i=0;i<n;++i)window.advanceFrame(.115,1,false);};
      v.follow({type:'animal',id:a.id},true);
      draw(2);v.orbit(...item.orbit);v.zoomBy(item.zoom);draw(4);
      const image=v.snapshot();
      return {tick:game.sim.state.tick,species:a.species,act:a.act,position:[a.x,a.y,a.z],heading:a.heading,
        camera:v.center(),bounds:v.animalBounds(item.id),error:v.gl.getContext().getError(),image};
    },{item,raw});
    for(const k of ['tick','species','act'])assert.equal(info[k],item[k],item.name+' '+k);
    assert.equal(info.error,0);assert(image?.startsWith('data:image/jpeg;base64,'));
    writeFileSync(join(dir,item.name+'.jpg'),Buffer.from(image.split(',')[1],'base64'));
    console.log(item.name,info.bounds);
    report.push({...item,...info});
  }
  writeFileSync(join(dir,process.argv[4]?'retakes.json':'frames.json'),JSON.stringify(report,null,2));
  await finish();
}finally{await browser.close();}

