// CHROMIUM_PATH=/usr/bin/chromium node tools/live-attendance.mjs HTML OUT SAVE [SAVE ...]
// Use real map controls on the production clock. Map paints, presentation
// callbacks and game steps have different cadences. Report them separately.
import {harness,launch} from './release-browser.mjs';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
import {basename,join} from 'node:path';
import assert from 'node:assert/strict';
import os from 'node:os';
const [path,out,...files]=process.argv.slice(2);
if(!files.length)throw Error('Supply game, destination directory and at least one zoo file');
const hash=file=>createHash('sha256').update(readFileSync(file)).digest('hex');
const browser=await launch(), viewport={width:1280,height:720};
const seconds=Number(process.env.WINDOW_S||10),speed=Number(process.env.SPEED||1);
const report={mode:'Live map',sha256:hash(path),browser:browser.version(),viewport,cpu:os.cpus()[0].model,
  cpus:os.availableParallelism(),platform:os.platform(),seconds,speed,samples:[]};
const pct=(xs,p)=>xs.length?xs.slice().sort((a,b)=>a-b)[Math.ceil(xs.length*p/100)-1]:null;
const metrics=xs=>({n:xs.length,medianMs:pct(xs,50),p95Ms:pct(xs,95),maxMs:pct(xs,100),over50:xs.filter(x=>x>50).length});
try{
  for(const file of files){
    const name=basename(file).replace(/\.zoo(\.txt)?$/,'');
    const {page,btn,load,frame,shot,finish}=await harness({path,out,browser,...viewport});
    const at=Date.now();
    await load(file,true);
    const map=page.locator('.lp');
    const read=()=>page.evaluate(()=>{
      const game=window.menagerie,s=game.sim.state;
      return {tick:s.tick,speed:game.speed(),animals:s.animals.length,groups:s.guests.length,
        visitors:s.guests.reduce((n,g)=>n+g.members.length*(g.visit?.parties??1),0),
        exhibits:s.exhibits.length,staff:s.staff.length,buildings:s.buildings.length,props:s.props.length,
        work:[...document.querySelectorAll('.lp-layers button')].map(q=>q.innerText.replaceAll('\n',' · ')),
        gate:document.querySelector('.lp-news')?.innerText};
    });
    const park={name,fixture:hash(file),loadedMs:Date.now()-at,opening:await read(),layers:[]};
    assert.equal(park.opening.speed,0);
    console.log(name,park.loadedMs+' ms',park.opening.visitors+' visitors',park.opening.groups+' groups');
    // Time canvas refreshes without changing the map's work, timing or clock.
    await page.evaluate(()=>{
      const surface=document.querySelector('.lp-chart canvas[role="img"]'),ctx=surface.getContext('2d');
      const clear=ctx.clearRect;
      ctx.clearRect=function(...args){
        if(window.mapLog)window.mapLog.draw.push(performance.now());
        return clear.apply(this,args);
      };
      document.querySelector('.lp-layers').addEventListener('click',e=>{
        const t=performance.now();
        requestAnimationFrame(()=>window.layerRaf=+(performance.now()-t).toFixed(2));
      },true);
    });
    await btn('Play at '+speed+'×',map).click();
    await page.waitForFunction(t=>window.menagerie.sim.state.tick>=t+10||!window.menagerie.speed(),park.opening.tick);
    for(const layer of ['Animal care','Maintenance','Guests']){
      await page.evaluate(()=>window.layerRaf=null);
      const button=btn(layer,map);
      await button.click();
      await frame(2);
      assert.equal(await button.getAttribute('aria-pressed'),'true');
      const timing=await page.evaluate(async seconds=>{
        const game=window.menagerie;
        const start=performance.now(),tick=game.sim.state.tick;
        const track=window.mapLog={draw:[],raf:[]};
        let now=start;
        while(now-start<seconds*1000 && game.speed()){
          await new Promise(requestAnimationFrame);
          const t=performance.now();track.raf.push(+(t-now).toFixed(2));now=t;
        }
        window.mapLog=null;
        const span=(now-start)/1000,steps=game.sim.state.tick-tick;
        return {span:+span.toFixed(3),steps,ticksPerSecond:+(steps/span).toFixed(2),toNextRafMs:window.layerRaf,
          raf:track.raf,draw:track.draw.slice(1).map((t,i)=>+(t-track.draw[i]).toFixed(2))};
      },seconds);
      const {raf,draw,...clock}=timing, current=await read();
      const row={layer,...clock,mapRedraws:metrics(draw),displayIntervals:metrics(raf),current};
      park.layers.push(row);
      console.log(layer,row.ticksPerSecond,'ticks/s',row.mapRedraws.medianMs,'ms between map paints',row.displayIntervals.p95Ms,'ms p95 presentation interval');
      if(layer==='Maintenance'||!current.speed||process.env.CAPTURE_ALL)await shot(name+'-'+layer.replace(' ','-'));
      if(!current.speed){park.stopped=await map.locator('.lp-alert').innerText();break;}
      assert(raf.length>1&&draw.length>1&&row.steps>0);
    }
    await btn('Pause',map).click();
    const final=await read();
    await frame(5);
    assert.equal(final.speed,0);
    assert.equal(final.tick,(await read()).tick);
    park.end=final;
    assert(final.tick>park.opening.tick);
    await finish();
    report.samples.push(park);
    writeFileSync(join(out,'map-'+speed+'x.json'),JSON.stringify(report,null,2)+'\n');
  }
}finally{await browser.close();}
