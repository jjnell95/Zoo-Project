// Import, manual slot, automatic copy and real file download. Close the
// Chromium process, start it on the same disposable profile and open all
// three copies. UI actions only. Read back the full serialized park each time.
import {harness,restart} from './release-browser.mjs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {mkdirSync,mkdtempSync,readFileSync,writeFileSync,rmSync} from 'node:fs';
import {isDeepStrictEqual} from 'node:util';
import {inflateRawSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';

const base=process.argv[3], out=join(base,'restart');
mkdirSync(out,{recursive:true});
const parks=process.argv.length>4?process.argv.slice(4):[
  'fixtures/southern','fixtures/red_ink','fixtures/blueprint-map','fixtures/riverwood',
  'wild/wild-encounters','aviary/occupied','redwoods/coast-redwood','redwoods/lunch',
  'deck/opened','deck/handover','deck/complete','deck/canceled',
];
const unpack=code=>JSON.parse(inflateRawSync(Buffer.from(code.trim().slice(4),'base64')));
const read=file=>unpack(readFileSync(file,'utf8'));
const digest=raw=>createHash('sha256').update(JSON.stringify(raw)).digest('hex');
const sample=async page=>unpack(await page.evaluate(()=>window.menagerie.exportCode()));
const same=(expected,actual,where)=>{
  if(isDeepStrictEqual(expected,actual))return;
  const diff=(a,b,path)=>{
    if(!a||!b||typeof a!=='object'||typeof b!=='object')return [path,...[a,b].map(x=>JSON.stringify(x)?.slice(0,120))];
    for(const k of new Set([...Object.keys(a),...Object.keys(b)]))
      if(!isDeepStrictEqual(a[k],b[k]))return diff(a[k],b[k],path+'.'+k);
    return [path];
  };
  throw Error(where+' differs at '+JSON.stringify(diff(expected,actual,'save')));
};
const auto='Saved automatically', manual='Saved by you';
const names=['auto','slot','file'];
for(const park of parks){
  const file=park.startsWith('fixtures/')&&process.env.BENCH_FIXTURES
    ?join(process.env.BENCH_FIXTURES,park.slice('fixtures/'.length)+'.zoo.txt')
    :join(base,park+'.zoo.txt');
  const id=park.replaceAll('/','-');
  const original=read(file), live=!original.rest.planning;
  const profile=mkdtempSync(join(tmpdir(),'reserve-session-'));
  let saved;
  const copy=join(out,id+'.zoo.txt'), report={park,from:original.v,reopened:[]};
  const run=async(first,fn)=>{
    const context=await restart(profile);
    try{
      const h=await harness({context,out,prefs:first?{quality:'low'}:null});
      h.page.setDefaultTimeout(80000);
      try{await fn(h);await h.finish();}
      catch(e){await h.shot('Restart-interrupted').catch(()=>{});throw e;}
    }finally{await context.close();}
  };
  console.log('Import',park);
  try{
    await run(true,async({page,load,btn,press})=>{
      await load(file,live);
      saved=await sample(page);
      report.to=saved.v;report.digest=digest(saved);
      for(const k of ['scenario','zooName','tick','money','rng','freeBuild','planning','loan','design','research','goalsDone','history','ledger'])
        same(original.rest[k],saved.rest[k],k);
      assert.equal(saved.v,2);
      if(live)await btn('Save game',page.locator('.lp')).click();
      else await press('Control+s');
      await page.locator('.slot-none').first().click();
      await page.getByText('Saved in slot 1.').waitFor();
      const download=page.waitForEvent('download');
      await btn('Download zoo').click();
      await (await download).saveAs(copy);
      same(saved,read(copy),'download');
      await press('Escape');
      await page.waitForFunction(async()=> (await window.menagerie.saves()).some(m=>m.auto&&m.where==='browser'));
      console.log('Stored',id,report.digest.slice(0,12));
    });
    await run(false,async({page,ready,btn,load,label})=>{
      for(const [i,method] of names.entries()){
        if(i){await page.reload();await ready();}
        if(method==='file')await load(copy,live);
        else{
          await btn('Load game').click();
          if(live)await label('Start on live map').check();
          const header=page.getByRole('heading',{name:method==='auto'?auto:manual,exact:true});
          await header.locator('xpath=following-sibling::div[contains(@class,"slot-row")][1]/button[1]').click();
          await page.locator(live?'.lp':'.bar').waitFor();
        }
        same(saved,await sample(page),park+' '+method);
        report.reopened.push(method);
      }
    });
    writeFileSync(join(out,id+'.json'),JSON.stringify(report,null,2)+'\n');
    console.log('Restored',park,report.reopened,report.from,'to',report.to);
  } finally {rmSync(profile,{recursive:true,force:true});}
}
