// Browser checks that use the same controls as a player. The world coordinate
// projection is read so the clicks work across camera positions.
import assert from 'node:assert/strict';
import {join} from 'node:path';

export function controls({page,press,btn,frame,out}){
  const map=page.locator('.lp');
  const point=(x,y,z=0)=>page.evaluate(([x,y,z])=>window.menagerie.view.project(x,y,z),[x,y,z]);
  const site=async (x,y,z=0)=>{
    const q=await point(x,y,z);
    await page.mouse.move(q.x,q.y);
    const hit=await page.evaluate(({x,y})=>document.elementFromPoint(x,y)?.matches('#c, #world, .world'),q);
    assert.equal(hit,true,'target behind panel '+[x,y,q.x,q.y]);
    await page.mouse.click(q.x,q.y);
  };
  const pan=async (x,y,px=806,py=355)=>{
    for(let i=0;i<6;i++){
      const q=await point(x,y);
      const dx=px-q.x,dy=py-q.y;
      if(Math.abs(dx)<16&&Math.abs(dy)<16)return;
      const ratio=Math.min(1,490/Math.abs(dx),260/Math.abs(dy));
      const sx=dx>0?595:1085,sy=dy>0?205:492;
      await page.mouse.move(sx,sy);
      await page.mouse.down({button:'middle'});
      await page.mouse.move(sx+ratio*dx,sy+ratio*dy,{steps:3});
      await page.mouse.up({button:'middle'});await frame(2);
    }
    throw Error('Cannot aim the camera');
  };
  const play=async(condition,data,speed=1)=>{
    if(!await map.isVisible())await press('Shift+u');
    await btn('Play at '+speed+'×',map).click();
    await page.waitForFunction(condition,data,{polling:30,timeout:60000});
    await btn('Pause',map).click();
    assert.equal(await page.evaluate(()=>window.menagerie.speed()),0);
    await press('Escape');
    await map.waitFor({state:'hidden'});
    await page.mouse.move(1,1);
    await frame(2);
  };
  const download=async name=>{
    const file=join(out,name+'.zoo.txt');
    await press('Control+s');
    const done=page.waitForEvent('download');
    await btn('Download zoo').click();await (await done).saveAs(file);
    await press('Escape');
    return file;
  };
  return {point,site,pan,play,download};
}
