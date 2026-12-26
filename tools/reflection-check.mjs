// WebGL regression. Toggle *reflection eligibility*, leaving each actual
// marker, the camera and the water unchanged in the main view.
import { createRequire } from 'node:module';
import { mkdirSync,writeFileSync } from 'node:fs';
import { build } from 'esbuild';
import { embeddedModels } from './embedded-models.mjs';
import assert from 'node:assert/strict';

const out=process.argv[2]||'dist/reflections';
const {chromium}=createRequire(import.meta.url)('playwright');
const script=await build({stdin:{resolveDir:process.cwd(),contents:`
import * as THREE from 'three';
import { materials } from './src/render/load-surfaces.ts';
import { createView } from './src/render/view.ts';
import { TERRAIN_IDS } from './src/content/ids.ts';
import { field } from './test/fixture-people.ts';
const canvas=document.querySelector('canvas');
const view=createView(canvas);
view.gl.debug.checkShaderErrors=true;
view.quality('high');
view.hold(0);
export async function check(second) {
  await materials();
  const s=field({freeBuild:true}),w=s.state.world;
  w.heights.fill(4);
  w.terrain.fill(TERRAIN_IDS.indexOf('sand'));
  for(let z=0;z<=w.h;z++)for(let x=0;x<=w.w;x++){
    w.heights[z*(w.w+1)+x]=x<=23?4:x===24?3:2;
    if(z>=19&&z<24&&((x>=18&&x<23)||(second&&x>=25&&x<29)))w.terrain[z*w.w+x]=TERRAIN_IDS.indexOf('fresh');
  }
  view.setSim(s,{x:22.5,y:21.5,span:12});
  const scene=view.scene(), geometry=new THREE.BoxGeometry(.58,.14,.58);
  function marker(x,y,z,color) {
    const box=new THREE.Mesh(geometry,new THREE.MeshBasicMaterial({color}));
    box.position.set(x,y,z);scene.add(box);
    return box;
  }
  // Surface 1.9, bed 1.56. The magenta block is fully submerged.
  const submerged=marker(20.8,1.66,21.8,0xff00ff);
  const high=marker(19.8,2.47,21.1,0x20ff44);
  const low=marker(26.5,1.56,21.5,0xff5601);
  const ctx=document.createElement('canvas').getContext('2d',{willReadFrequently:true});
  const draw=()=>{
    view.frame(0,1);
    const x=canvas.width,y=canvas.height;
    ctx.canvas.width=x;ctx.canvas.height=y;ctx.drawImage(canvas,0,0);
    return ctx.getImageData(0,0,x,y).data;
  };
  for(let i=0;i<3;i++)draw();
  const clear=draw(), normal=canvas.toDataURL('image/png');
  function difference(object) {
    object.material.userData.byWater=true;
    const a=draw();
    object.material.userData.byWater=false;
    let changed=0;
    for(let i=0;i<a.length;i+=4)if(Math.max(...[0,1,2].map(k=>Math.abs(a[i+k]-clear[i+k])))>25)changed++;
    return changed;
  }
  const under=difference(submerged),ghost=canvas.toDataURL('image/png');
  const upper=difference(high),lower=second?difference(low):0;
  for(const m of [submerged,high,low]){scene.remove(m);m.material.dispose();}
  geometry.dispose();
  return {normal,ghost,under,upper,lower};
}
`},plugins:[embeddedModels],bundle:true,write:false,globalName:'pond',format:'iife',loader:{'.webp':'dataurl'}});
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,
  args:['--use-gl=angle','--use-angle=swiftshader','--enable-webgl','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
try{
  mkdirSync(out,{recursive:true});
  const page=await browser.newPage({offline:true,reducedMotion:'reduce',viewport:{width:900,height:560}});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  await page.setContent('<style>canvas{width:900px;height:560px}</style><canvas></canvas>');
  await page.addScriptTag({content:script.outputFiles[0].text});
  for(const second of [false,true]){
    const {normal,ghost,...result}=await page.evaluate(on=>pond.check(on),second);
    const name=second?'both':'single';
    for(const [suffix,url] of Object.entries({normal,ghost}))
      writeFileSync(out+'/'+name+'-'+suffix+'.png',Buffer.from(url.split(',')[1],'base64'));
    console.log(name,result);
    assert.equal(errors.length,0,errors.join('\n').slice(0,1200));
    assert.equal(result.under,0,'the submerged marker was reflected');
    assert.ok(result.upper>30 && (!second || result.lower>30),'both banks should still reflect');
  }
}finally{await browser.close();}
