// Render a matched play and wildlife review from the real habitat designer.
// CHROMIUM_PATH=/usr/bin/chromium node tools/habitat-review.mjs [tiger ...]
// SEQUENCE=3 captures the ticks on either side of each sample, three ticks apart.
// Optional single sequence: SHOT=cave:45,46,47 ORBIT=0,0,1 CAMERAS=close LIGHTS=day
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { build } from 'esbuild';
import { embeddedModels } from './embedded-models.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
// WILDWOOD=1 follows the actual inhabitants of the portable exhibits.
const reserve=process.env.WILDWOOD==='1';
const out=process.env.SCENES_DIR||(reserve?'dist/wildwood':'dist/habitat-review');
const wildwood={
  moose:['pondLeaves:111',1,[-39,31,1.48]],
  scottish_wildcat:['cave:137',0,[57,19,1.46]],
  crested_porcupine:['dig:66',1,[-33,20,1.32]],
  binturong:['climb:107',1,[2,21,1.29]],
  great_grey_owl:['flight:13',1,[-104,13,1.33]],
  fallow_deer:['graze:72',1,[-49,19,1.48]],
  canada_lynx:['cave:71',1,[26,17,1.42]],
  addax:['graze:71',1,[-21,30,1.55]],
  bairds_tapir:['browse:82',1,[34,14,1.27]],
  european_badger:['dig:54',1,[9,23,1.34]],
  brush_tailed_porcupine:['call:18',1,[-47,15,1.31]],
  cape_porcupine:['call:33',1,[-15,15,1.27]],
  sand_cat:['family:58',0,[22,12,1.25]],
  roadrunner:['call:49',1,[-8,13,1.24]],
  sable:['cave:113',0,[-5,9,1.35]],
};
const width=Number(process.env.WIDTH||832), height=Math.round(width*5/8);
const settings={
  tiger:{walk:85,rest:565,feed:62,interaction:'cave:46'},
  pallas_cat:{walk:110,rest:560,feed:58,interaction:'cave:73'},
  siamang:{walk:83,rest:868,feed:63,interaction:'.:405'},
  giraffe:{walk:68,rest:1200,feed:69,interaction:'.:126'},
  penguin:{walk:173,rest:1360,feed:50,interaction:'dive:63'},
  capybara:{walk:306,rest:1835,feed:63,interaction:'.:46'},
};
const verify={
  walk:['walk'],rest:['sit','sleep'],feed:['eat'],
  interaction:['sit','swing','eat','swim'],
};
const names=process.argv.slice(2);
const cameras=(process.env.CAMERAS||'play,close').split(',');
const lights=(process.env.LIGHTS||'day,golden').split(',');
const orbit=(process.env.ORBIT||'0,0,1').split(',').map(Number);
const code=(await build({entryPoints:['tools/habitat-review.ts'],plugins:[embeddedModels],bundle:true,write:false,
  globalName:'shots',format:'iife',loader:{'.webp':'dataurl'}})).outputFiles[0].text;
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,
  args:['--use-gl=angle','--use-angle=swiftshader','--enable-webgl','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const failures=[];
try{
  mkdirSync(out,{recursive:true});
  const page=await browser.newPage({viewport:{width,height},offline:true,reducedMotion:'reduce'});
  page.on('pageerror',e=>failures.push(e.message));
  page.on('console',e=>{if(e.type()==='error')failures.push(e.text());});
  await page.setContent('<canvas></canvas>');
  await page.addScriptTag({content:code});
  await page.evaluate(high=>shots.init(high),process.env.DETAIL!=='low');
  for(const species of (names.length?names:Object.keys(reserve?wildwood:settings))){
    const [scene,animal,angle]=reserve?wildwood[species]:[];
    const blueprint=reserve?readFileSync('docs/wildwood/'+species.replaceAll('_','-')+'.blueprint.txt','utf8').trim():undefined;
    const plan=process.env.SHOT?{sample:process.env.SHOT}:reserve?{reserve:scene}:settings[species];
    for(const [label,pattern] of Object.entries(plan)){
      if(process.env.ACT&&label!==process.env.ACT) continue;
      const [key,times]=typeof pattern==='string'?pattern.split(':'):[label==='feed'?'feed':'',String(pattern)];
      const action=key==='.'?'':key;
      const delta=Number(process.env.SEQUENCE||0), ticks=times.split(',').map(Number);
      if(delta&&ticks.length===1)ticks.splice(0,1,ticks[0]-delta,ticks[0],ticks[0]+delta);
      if(!ticks.every(t=>Number.isInteger(t)&&t>=0&&t<=100000))throw Error('Check the requested ticks.');
      for(const camera of cameras){
        const close=camera==='close';
        await page.evaluate(opts=>shots.open(opts),{species,action,start:ticks[0],close,orbit:process.env.ORBIT?orbit:angle??orbit,width,height,light:lights[0],code:blueprint,scape:process.env.SCAPE,nature:process.env.NATURE==='1',animal:process.env.RESIDENT===undefined?animal:Number(process.env.RESIDENT)});
        for(const tick of ticks)for(const light of lights){
          const {image,...meta}=await page.evaluate(([t,l])=>shots.frame(t,l),[tick,light]);
          if(failures.length)throw Error(failures.join('\n'));
          if(verify[label]&&!verify[label].includes(meta.act))
            throw Error(species+' '+label+' at '+tick+' is now '+meta.act);
          if(label==='feed'&&meta.plan!=='feed')throw Error('The animal has left its meal.');
          const name=[species,label,camera,light,String(tick).padStart(4,'0')].join('-');
          writeFileSync(out+'/'+name+'.webp',Buffer.from(image.split(',')[1],'base64'));
          console.log(name,meta.act,meta.plan,meta.detail);
        }
      }
    }
  }
}finally{await browser.close();}
