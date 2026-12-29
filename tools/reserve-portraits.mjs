// Original in-engine geometry, material and lighting on a neutral field.
// Usage: CHROMIUM_PATH=/path/to/chromium node tools/reserve-portraits.mjs path
import { embeddedModels } from './embedded-models.mjs';
import { build } from 'esbuild';
import { launch } from './release-browser.mjs';
import { mkdirSync,writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const dest=process.argv[2]||'.tmp/reserve';
const src=await build({stdin:{loader:'ts',resolveDir:'.',contents:`
  import * as THREE from 'three';
  import { materials } from './src/render/load-surfaces.ts';
  import { Studio } from './src/render/view-portrait.ts';
  import { RESERVE_ANIMALS } from './src/content/ids.ts';
  import { SPECIES } from './src/content/index.ts';
  import { rigOf } from './src/render/animals.ts';
  import { RIGS } from './src/render/animals-species.ts';
  const gl=new THREE.WebGLRenderer({alpha:true,antialias:true});
  gl.shadowMap.enabled=true;
  const studio=new Studio(gl);
  window.draw=async()=>{
    await materials();
    const atlas=document.createElement('canvas'), ids=RESERVE_ANIMALS.filter(id=>RIGS[id]);
    const cols=['Male','Female','Young'],px=320;
    atlas.width=px*3;atlas.height=ids.length*(px+46)+58;
    const g=atlas.getContext('2d');
    g.fillStyle='#1a4038';g.fillRect(0,0,atlas.width,atlas.height);
    g.font='600 21px sans-serif';g.textAlign='center';g.fillStyle='#fcf6dd';
    cols.forEach((name,i)=>g.fillText(name,(i+.5)*px,37));
    const variants=[];
    for(const [i,id] of ids.entries()){
      const y=i*(px+46)+58,a=SPECIES[id];
      g.fillStyle=i%2?'#eedfbe':'#e1e6cd';g.fillRect(0,y,3*px,px+46);
      g.fillStyle='#213f36';g.font='bold 24px Georgia, serif';
      g.fillText(a.name,1.5*px,y+33);
      for(const [j,t] of [':m',':f',':f:young'].entries()){
        const who=id+t;
        const image=new Image();image.src=studio.take('species',who,465);await image.decode();
        const rig=rigOf(id,j===0,j===2);
        const count=rig.geo.reduce((n,geo)=>n+geo.attributes.position.count/3,0);
        variants.push({who,count,parts:rig.parts.length});
        g.drawImage(image,j*px+6,y+47,px-12,px-12);
      }
    }
    if(gl.getContext().getError())throw Error('GL error');
    return {src:atlas.toDataURL(),variants};
  };
`},loader:{'.webp':'dataurl'},plugins:[embeddedModels],bundle:true,write:false,format:'iife',logLevel:'silent'});
mkdirSync(dest,{recursive:true});
const browser=await launch(),page=await browser.newPage({offline:true});
const errors=[];
page.on('pageerror',e=>errors.push(e.message));
try{
  await page.addScriptTag({content:src.outputFiles[0].text});
  const {src:data,variants}=await page.evaluate(()=>window.draw());
  writeFileSync(dest+'/wildlife-portraits.png',Buffer.from(data.split(',')[1],'base64'));
  writeFileSync(dest+'/wildlife-geometry.json',JSON.stringify(variants,null,2));
  assert.deepEqual(errors,[]);
  assert.equal(variants.length,18);
  console.log(variants.length,'variants');
}finally{await browser.close()}
