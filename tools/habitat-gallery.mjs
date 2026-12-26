// Make an offline contact sheet in a complete habitat-review directory.
// Use SEQUENCE=4 to record three frames per activity. Only file names
// enter the index. The original WebP files remain untouched.
import assert from 'node:assert/strict';
import { readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const dir=process.argv[2]||'dist/habitat-review';
const names={tiger:'Tiger',pallas_cat:'Pallas’s cat',siamang:'Siamang',giraffe:'Giraffe',penguin:'Penguin',capybara:'Capybara'};
const actions={tiger:'Cave ledge',pallas_cat:'Rock perch',siamang:'Rope crossing',giraffe:'Tree browsing',penguin:'Dive',capybara:'Swimming'};
const notes={
  tiger:'The ledge and the bluff behind the cat share a stone palette. Follow the contact shadow under the paws.',
  pallas_cat:'Look at the curved fringe of the winter coat against snow, leaves and rocks. On a slope the meal tray leans with the ground.',
  siamang:'Follow each hand as it takes the rope. In the close view, unused strands in front of the animal can move out of sight.',
  giraffe:'Watch the muzzle approach the leaves. The wildlife camera moves to the side of the tree as the giraffe starts to browse.',
  capybara:'Notice how the nostrils, eyes and small cupped ears sit above the pond as the group swims. Compare the wet and dry coats.',
  penguin:'Watch the bill and the edge of the pool through the dive. The marked change in color comes from the depth of the water.',
};
const shots={},files=readdirSync(dir);
let count=0;
for(const id of Object.keys(names))for(const act of ['walk','rest','feed','interaction']){
  const key=id+'-'+act;
  let ticks;
  for(const camera of ['play','close'])for(const light of ['day','golden']){
    const match=new RegExp('^'+key+'-'+camera+'-'+light+'-(\\d{4,6})\\.webp$');
    const found=files.flatMap(f=>f.match(match)?.[1]??[]).sort((a,b)=>Number(a)-Number(b));
    ticks??=found;
    assert.deepEqual(found,ticks,key+' has unmatched lighting or camera samples');
    assert.ok(found.length===3||found.length===1,key+' needs a full sequence or a single capture');
    count+=found.length;
  }
  shots[key]=ticks;
}
const data=JSON.stringify({names,actions,notes,shots});
const html=`<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Zoo Director · Habitat studies</title>
<style>
:root{color-scheme:dark;--pine:#102822;--paper:#fff5de;--sun:#ffcd70;--line:#46645b;--fade:#c6d8cb}
*{box-sizing:border-box}
body{margin:0;padding:clamp(14px,2.5vw,46px);background:linear-gradient(135deg,#16362e 0%,#0b201c 62%);color:var(--paper);font:16px/1.5 system-ui,sans-serif;min-height:100vh}
main{max-width:1400px;margin:auto}
header,nav,.bar,.panel,.modes,footer,.frames,.title,.end{display:flex;align-items:center;gap:10px}
header,.bar,.title,footer{justify-content:space-between;flex-wrap:wrap}
h1,h2,p,figure{margin:0}
h1,h2{font:normal clamp(28px,3.5vw,48px)/1.1 Georgia,serif;letter-spacing:-.025em}
h2{font-size:clamp(24px,2vw,34px)}
.tag{color:var(--sun);font-size:.77rem;letter-spacing:.16em;font-weight:780;text-transform:uppercase;margin-bottom:6px}
.sub,footer{color:var(--fade);font-size:.86rem}
button{background:#173931;color:inherit;border:1px solid var(--line);border-radius:10px;cursor:pointer;font:inherit;font-weight:600;padding:8px 12px;min-height:42px;transition:background-color .13s}
button:focus-visible{outline:3px solid #ffdc90;outline-offset:3px}
button:hover{background:#295444}
button[aria-pressed=true]{background:var(--sun);border-color:var(--sun);color:#19342a}
button:disabled{opacity:.45;cursor:default}
nav{margin:1.5rem 0;gap:.6rem}
nav button,.panel button{display:flex;align-items:center;gap:.65rem;flex:1;min-width:0;text-align:left}
button img{object-fit:cover;display:block;width:3rem;height:3rem;border-radius:50%;background:var(--pine)}
.grid{display:grid;grid-template-columns:minmax(0,1fr) clamp(232px,23vw,307px);gap:clamp(18px,2.5vw,36px)}
article{min-width:0}
.bar{margin:0 0 14px;gap:8px}
.modes{gap:3px;padding:3px;border:1px solid var(--line);border-radius:13px;background:var(--pine)}
.modes button{font-size:.89rem;padding:5px 12px;border-color:transparent;min-height:36px}
figure{overflow:hidden;border-radius:15px;box-shadow:0 10px 26px #08171466}
figure img{width:100%;display:block;aspect-ratio:8/5;object-fit:contain;background:#0a1d19}
.title{margin:1.1rem 0 1rem}
#open{color:var(--sun);font-size:.9rem;text-underline-offset:4px}
.panel{align-items:stretch;flex-direction:column}
.panel button{padding:7px;gap:12px;font-size:.96rem}
.panel img{width:38%;height:auto;aspect-ratio:8/5;border-radius:6px}
.note{color:var(--fade);font-size:.94rem;margin-top:1.45rem}
.frames{gap:6px}
.frames button{font-size:.92rem;flex:1;display:flex;justify-content:center;gap:12px;align-items:center;padding:6px;min-width:0}
.frames img{width:76px;height:auto;aspect-ratio:8/5;border-radius:5px}
.frames[hidden]{display:none}
aside .tag{margin-top:.78rem;margin-bottom:1.18rem}
footer{border-top:1px solid var(--line);margin-top:1.55rem;padding-top:1rem;gap:5px}
@media(min-width:901px) and (max-width:1180px){
  nav button{gap:.4rem;font-size:.88rem;padding:7px}
  nav button img{width:2.3rem;height:2.3rem}
  .frames img{width:55px}
  .frames button{gap:7px}
}
@media(max-width:900px){
  nav button{flex-direction:column;font-size:.84rem;text-align:center;line-height:1.17;padding:10px 3px;align-self:stretch}
  .grid{grid-template-columns:minmax(0,1fr)}
  .panel{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px}
  .panel button{flex-direction:column;padding:7px;gap:5px;font-size:.89rem;text-align:center}
  .panel img{width:100%}
  .note{margin-top:12px}aside .tag{margin:0 0 .6rem}
}
@media(max-width:560px){
  body{padding:12px}nav{gap:4px;margin:14px 0}
  header .sub{display:none}nav button,.modes button,.panel button{font-size:.77rem}
  .modes{flex:auto}.modes button{flex:auto;padding:3px;white-space:nowrap}
  .frames button{flex-direction:column;gap:0;font-size:.8rem}
  .frames img{width:100%}
  button img{width:2.56rem;height:2.56rem}
  .panel button{padding:3px;line-height:1.3;justify-content:flex-start}
  .title{margin:.8rem 0}.bar{margin-bottom:9px}
}
</style>
<main>
<header><div><div class="tag">Zoo Director</div><h1>Habitat studies</h1></div>
<p class="sub">${Object.keys(names).length} species &nbsp; / &nbsp; ${Object.keys(shots).length} activities &nbsp; / &nbsp; ${count} game frames</p></header>
<nav id="animals" aria-label="Species"></nav>
<div class="grid"><article>
<div class="bar"><div class="modes" id="camera" role="group" aria-label="Camera"></div>
<div class="modes" id="light" role="group" aria-label="Lighting"></div></div>
<figure><img id="image" alt=""></figure>
<div class="title"><div><h2 id="caption" aria-live="polite"></h2><span class="sub" id="tick"></span></div>
<a id="open" target="_blank" rel="noopener">Open full size</a></div>
<div class="frames" id="frames" role="group" aria-label="Frames in sequence"></div>
</article>
<aside><div class="tag">Activity</div><div class="panel" id="panel" role="group" aria-label="Activity"></div>
<p class="note" id="note"></p></aside></div>
<footer><span>Each view shows the same simulation tick. One tick is 0.1 seconds.</span><span id="keys">← / → Step through the sequence</span></footer>
</main>
<script>
(${gallery.toString()})(${data})
</script>
</html>`;
writeFileSync(join(dir,'index.html'),html);
console.log('Gallery ready at',join(dir,'index.html'),count,'frames');

function gallery({names,actions,notes,shots}){
  const node=id=>document.getElementById(id);
  const state={animals:'tiger',panel:'interaction',camera:'close',light:'day',frames:'1'};
  const photo=(id,act,cam,light,frame=1)=>{
    const list=shots[id+'-'+act],tick=list[Math.min(list.length-1,frame)];
    return [id,act,cam,light,tick].join('-')+'.webp';
  };
  function row(key,choices,thumb){
    const box=node(key);
    for(const [id,label] of Object.entries(choices)){
      let button=[...box.children].find(b=>b.dataset.id===id);
      if(!button){
        button=document.createElement('button');
        button.dataset.id=id;
        button.onclick=()=>{state[key]=id;show();};
        if(thumb){const img=new Image();img.alt='';button.append(img);}
        button.append(document.createElement('span'));box.append(button);
      }
      button.lastElementChild.textContent=label;
      button.setAttribute('aria-pressed',String(id===state[key]));
      if(thumb&&button.firstChild.getAttribute('src')!==thumb(id))button.firstChild.src=thumb(id);
    }
  }
  function show(){
    const {animals:id,panel:act,camera,light}=state;
    const activities={walk:'Walking',rest:'Resting',feed:'Feeding',interaction:actions[id]};
    const ticks=shots[id+'-'+act],i=Math.min(+state.frames,ticks.length-1);
    const src=photo(id,act,camera,light,i);
    const caption=names[id]+' · '+activities[act];
    const cameraNames={close:'Wildlife',play:'Whole exhibit'},lighting={day:'Daylight',golden:'Golden hour'};
    node('image').alt=caption+', '+cameraNames[camera]+', '+lighting[light]+', tick '+Number(ticks[i]);
    node('image').src=src;node('open').href=src;
    node('caption').textContent=caption;
    node('tick').textContent='Tick '+Number(ticks[i])+' · '+cameraNames[camera]+' · '+lighting[light];
    node('note').textContent=notes[id];
    row('animals',names,s=>photo(s,s==='tiger'?'interaction':'walk','close','day'));
    row('camera',cameraNames);row('light',lighting);
    row('panel',activities,k=>photo(id,k,camera,light,i));
    node('frames').hidden=node('keys').hidden=ticks.length===1;
    if(ticks.length>1)row('frames',Object.fromEntries(ticks.map((tick,n)=>[n,'Tick '+Number(tick)])),n=>photo(id,act,camera,light,n));
  }
  document.addEventListener('keydown',e=>{
    if(e.ctrlKey||e.altKey||e.metaKey||!['ArrowLeft','ArrowRight'].includes(e.key))return;
    state.frames=String((Number(state.frames)+(e.key==='ArrowLeft'?2:1))%3);
    show();e.preventDefault();
  });
  show();
}
