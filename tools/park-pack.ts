// Build a personal, offline copy. Never write private parks into src,
// the public build directory or a web release.
// node tools/run.mjs tools/park-pack.ts dist/zoo-director.html parks.json private.html
import {readFileSync,writeFileSync} from 'node:fs';
import {dirname,resolve,relative,sep} from 'node:path';
import {openStore,readZooFile} from '../src/saves.ts';
import {loadSim} from '../src/sim/sim.ts';
import type { IncludedPark } from '../src/ui/included-parks.ts';
const [html,manifest,output]=process.argv.slice(2);
if(!output||!output.endsWith('.html')||resolve(html)===resolve(output))throw Error('Supply a standalone game, a park list and a new .html file.');
for(const name of ['dist','src','public']){
  if(!relative(resolve(name),resolve(output)).startsWith('..'+sep))throw Error('Write the private copy outside release and source directories.');
}
const page=readFileSync(html,'utf8'),files=JSON.parse(readFileSync(manifest,'utf8'));
if(!page.includes('</head>')||page.includes('<script id="included-parks"'))throw Error('Use an ordinary standalone build.');
if(!Array.isArray(files)||!files.length||files.length>6)throw Error('Include one to six parks.');
const pack:IncludedPark[]=[],store=openStore();
for(const p of files){
  if(typeof p?.label!=='string'||!p.label||p.label.length>64||
    typeof p.description!=='string'||p.description.length>150)throw Error('Each park needs a label and a short description.');
  const file=readFileSync(resolve(dirname(manifest),p.file),'utf8');
  const code=await readZooFile({size:Buffer.byteLength(file),text:async()=>file});
  const sim=loadSim(await store.unpack(code));
  if(sim.state.planning)throw Error('Only playable parks can start on the live map.');
  let photo:string|undefined;
  if(p.photo){
    const bytes=readFileSync(resolve(dirname(manifest),p.photo));
    if(bytes.subarray(0,4).toString()!=='RIFF'||bytes.subarray(8,12).toString()!=='WEBP'||bytes.length>350000)throw Error('Supply a small WebP thumbnail.');
    photo='data:image/webp;base64,'+bytes.toString('base64');
  }
  pack.push({zooName:sim.state.zooName,label:p.label,description:p.description,code,photo});
}
const safe=JSON.stringify(pack).replaceAll('<','\\u003c');
writeFileSync(output,page.replace('</head>',()=>'<script id="included-parks" type="application/json">'+safe+'</script>\n</head>'),{flag:'wx',mode:0o600});
console.log('Personal copy includes '+pack.length+' starting parks. Keep this file private.');
