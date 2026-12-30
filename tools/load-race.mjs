// Slow disk and deflate completions must not replace a newer selection,
// including when the player cancels the picker before a large park opens.
import {harness,launch} from './release-browser.mjs';
import {join} from 'node:path';
import assert from 'node:assert/strict';

const browser=await launch();
try{
  const {page,btn,label,press,finish,out}=await harness({browser,prefs:{quality:'low'}});
  const picker=label('Choose a zoo file'), park=()=>page.evaluate(()=>window.menagerie.sim?.state.zooName??null);
  const open=async()=>{
    await btn('Load game').click();
    await label('Start on live map').check();
  };
  const file=name=>picker.setInputFiles(join(out,name+'.zoo.txt'));
  // Control only the order of asynchronous reads. Do not replace any
  // contents, commands, renderer or simulation ticks.
  const waitRead=async kind=>{
    await page.evaluate(kind=>{
      const proto=kind==='file'?Blob.prototype:ReadableStreamDefaultReader.prototype;
      const name=kind==='file'?'text':'read', read=proto[name];
      window.waiting=false;
      proto[name]=async function(...args){
        proto[name]=read;
        const result=await read.apply(this,args);
        await new Promise(resolve=>{window.proceed=resolve;window.waiting=true;});
        return result;
      };
      if(!window.observing){
        const game=window.menagerie,old=game.importCode.bind(game);
        game.importCode=(...args)=>{
          const p=old(...args);
          window.tasks.push(p);return p;
        };
        window.observing=true;
      }
      window.tasks=[];
    },kind);
    await file('southern');
    await page.waitForFunction(()=>window.waiting);
  };
  const release=()=>page.evaluate(async()=>{
    window.proceed();
    await new Promise(r=>setTimeout(r,0));
    await Promise.allSettled(window.tasks);
    return window.tasks.length;
  });
  await open();
  await waitRead('deflate');
  await press('Escape');
  await release();
  assert.equal(await park(),null,'closing a busy load dialog should keep the title open');
  console.log('Escape kept the title open');
  for(const kind of ['deflate','file']){
    await open();
    await waitRead(kind);
    await file('red_ink');
    await page.locator('.lp').waitFor();
    const newer=await park();
    assert.equal(newer,'Zoo in Debt');
    await release();
    assert.equal(await park(),newer,'delayed '+kind+' superseded a more recent park');
    console.log('Latest park survives a delayed '+kind);
    await page.reload();await page.waitForSelector('html[data-ready]');
  }
  await finish();
}finally{await browser.close();}
