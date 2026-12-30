// Run from the repository root after npm run build. No personal parks.
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';

const [out='.tmp/reserve',...requested]=process.argv.slice(2);
const html=process.env.RESERVE_HTML||'dist/zoo-director.html',hash=createHash('sha256').update(readFileSync(html)).digest('hex');
const dir=key=>join(out,key);
const zoo=name=>dir(name+'.zoo.txt');
const fixtures=process.env.BENCH_FIXTURES||dir('fixtures');
const logs=dir('checks');
mkdirSync(logs,{recursive:true});
const run=(name,...args)=>{
  console.log('Running',name);
  const start=Date.now(),log=join(logs,name+'.log');
  const job=spawnSync(process.execPath,args,{maxBuffer:24*1024*1024,encoding:'utf8'});
  const text=(job.stdout??'')+(job.stderr??'');
  writeFileSync(log,text);
  writeFileSync(join(logs,name+'.json'),JSON.stringify({html,sha256:hash,args,status:job.status,elapsedMs:Date.now()-start},null,2));
  if(job.error)throw job.error;
  if(job.status!==0)throw Error(name+' failed. See '+log+'\n'+text.slice(-900));
  console.log('Passed',name);
};
const generate=(tool,key,...args)=>run(tool,'tools/run.mjs','tools/'+tool+'.ts',dir(key),...args);
const test=(tool,key,...args)=>run(tool,'tools/'+tool+'.mjs',html,dir(key),...args);
const steps={
  fixtures(){
    generate('release-replay','fixtures');
    generate('coast-redwood','redwoods');
    generate('lodge-run','redwoods',zoo('redwoods/coast-redwood'));
    generate('wild-encounters','wild');
    run('nursery','tools/run.mjs','tools/wild-encounters.ts',dir('wild'),'--nursery');
    generate('encounters-run','wild');
    generate('construction-fixture','construction');
    generate('aviary-fixture','aviary');
    generate('deck-fixture','deck');
    generate('terrace-fixture','lunch');
    generate('rounds-fixture','rounds');
    generate('reserve-actions','motion');
  },
  catalog(){
    test('catalog-check','catalog');
    test('catalog-layout','catalog');
  },
  zoom(){
    const previous=process.env.NATIVE_ZOOM;
    process.env.NATIVE_ZOOM='1';
    try{run('catalog-zoom','tools/catalog-layout.mjs',html,dir('native'));}finally{
      if(previous===undefined)delete process.env.NATIVE_ZOOM;
      else process.env.NATIVE_ZOOM=previous;
    }
  },
  visits(){
    test('construction-check','construction');
    test('adoption-check','wild');
    test('aviary-check','aviary');
    test('deck-check','deck');
  },
  care(){
    test('rounds-check','rounds');
    test('planting-check','construction');
    test('district-check','lunch');
  },
  storage(){
    test('park-restart','');
    test('park-recovery','fixtures');
  },
  pictures(){
    test('reserve-frames','motion');
    run('reserve-contact','tools/reserve-contact.mjs',dir('motion'));
    run('before-gardens','tools/park-photographs.mjs',html,dir('before-gardens'),zoo('redwoods/before'),'19','28.4','22,11','0,1,2,3','day,golden,evening');
    test('park-photographs','redwood-pictures',zoo('redwoods/coast-redwood'),'19','28.4','22,11','0,1,2,3','day,golden,evening');
    run('southern-pictures','tools/park-photographs.mjs',html,dir('southern-pictures'),join(fixtures,'crowd-500.zoo.txt'),'29','32','40,19,8','0,1,2,3','day');
  },
  performance(){
    // A separate, unchanged copy of the original benchmark saves can be
    // supplied for like-for-like measurements across different releases.
    run('attendance','tools/attendance-check.mjs',html,fixtures,dir('attendance.json'),'crowd-100','crowd-500','crowd-1000','crowd-100');
    for(const [folder,park] of [['wild','encounters-1000'],['redwoods','lodge-1000']])
      run(park,'tools/attendance-check.mjs',html,dir(folder),dir(park+'.json'),park);
  },
};
for(const name of requested.length?requested:Object.keys(steps)){
  if(!Object.hasOwn(steps,name))throw Error('Unknown check '+name);
  steps[name]();
}
