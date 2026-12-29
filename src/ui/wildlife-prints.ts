import type { Building, GameState, SpeciesId } from '../core/types.ts';
import { SPECIES } from '../content/index.ts';
import type { App } from './app.ts';
import { fill, h } from './dom.ts';
import { btn } from './parts.ts';
import { dayDate } from './text.ts';
import { columns, sheets, side } from './art/index.ts';

type Print = NonNullable<Building['gallery']>[number];
function colors(id: SpeciesId) {
  const {biome,group}=SPECIES[id];
  if(group==='marine'||['coast','reef','wetland','polar'].includes(biome))return ['#15455B','#28738C','#80C6BD','#C3E5DC','#FAAB67'];
  if(['desert','savanna','prairie'].includes(biome))return ['#543437','#A95934','#E99756','#FFDC97','#FFF3C4'];
  return ['#183E3A','#31624D','#85AC74','#D2DCAC','#FBB857'];
}

/** Full resolution when live models are available. The same subject in
 * the offline catalog is a fallback after a graphics context loss. */
async function drawPrint(app:App, canvas:HTMLCanvasElement, p:Print) {
  const c=canvas.getContext('2d')!;
  const {species:id}=p, sp=SPECIES[id], state=app.sim().state;
  const [ink,mid,far,sky,sun]=colors(id),paper='#FFF2D5';
  const rect=(x:number,y:number,w:number,h:number,color:string)=>{c.fillStyle=color;c.fillRect(x,y,w,h);};
  const disk=(x:number,y:number,r:number,color:string)=>{
    c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();
  };
  const words=(t:string,y:number,font:string,color=ink,max=756)=>{
    c.textAlign='center';c.font=font;c.fillStyle=color;c.fillText(t,450,y,max);
  };
  const image=new Image();
  let live=false;
  try{
    image.src=app.game.view.portrait('species',id,720);
    await image.decode();
    live=true;
  }catch{
    image.src=sheets.species.src;
    await image.decode();
  }
  rect(0,0,900,1120,ink);
  rect(13,13,874,1094,paper);
  rect(26,26,848,1068,ink);
  rect(30,30,840,1060,paper);
  words(state.zooName,106,'bold 58px Georgia, serif');
  rect(59,149,782,634,ink);
  c.save();
  c.beginPath();
  c.rect(66,156,768,620);c.clip();
  rect(66,156,768,620,sky);
  disk(650,304,106,sun);
  // The three ridges share a horizon. Their shapes depend only on the subject.
  const n=sheets.species.ids.indexOf(id);
  for(const [j,color] of [far,mid,ink].entries()){
    c.beginPath();c.moveTo(50,790);
    for(let x=50;x<=890;x+=28){
      const t=x*.009+j*2+n;
      c.lineTo(x,430+j*128+(76-18*j)*Math.cos(t)+18*Math.sin(t*3.1));
    }
    c.lineTo(890,790);c.fillStyle=color;c.fill();
  }
  c.shadowColor='rgba(38,24,18,.26)';c.shadowBlur=18;c.shadowOffsetY=13;
  if(live)c.drawImage(image,147,173,606,606);
  else c.drawImage(image,(n%columns)*side,Math.floor(n/columns)*side,side,side,147,173,606,606);
  c.restore();
  words(sp.name,869,'bold 76px Georgia, serif');
  words(sp.latin,915,'italic 35px Georgia, serif',mid);
  for(const x of [65,535])rect(x,965,300,3,mid);
  for(const x of [400,450,500]){
    c.save();c.translate(x,966);c.rotate(Math.PI/4);const edge=x===450?20:11;
    rect(-edge/2,-edge/2,edge,edge,x===450?ink:mid);c.restore();
  }
  words('W I L D L I F E   S T U D I O     /     '+dayDate(state,p.tick).toUpperCase(),1035,'bold 24px sans-serif');
}

function caption(state:GameState,p:Print) {
  return (p.favorite?'A favorite of ':'Chosen by ')+p.name+' · '+dayDate(state,p.tick);
}
export function wildlifePrints(app:App, b:Building) {
  const wall=b.gallery??[],state=app.sim().state;
  if(!wall.length)return h('p',null,'The first print will appear here when a family buys one. Put the studio on a path guests follow after seeing an exhibit.');
  const canvas=h('canvas',{width:900,height:1120,role:'img'});
  const label=h('p',{class:'wp-label',role:'status'});
  let chosen:Print;
  const save=btn('Save print',()=>{
    const name=SPECIES[chosen.species].name.replace(/[^\p{L}\p{N} .-]/gu,'');
    h('a',{href:canvas.toDataURL('image/png'),download:name+' - Wildlife Studio.png'}).click();
  },{icon:'save',kind:'main'});
  const buttons=wall.map(p=>h('button',{onclick:()=>void choose(p),'aria-label':SPECIES[p.species].name},
    app.portrait('species',p.species),h('span',null,SPECIES[p.species].name)));
  async function choose(p:Print, retry=false) {
    if(chosen===p && !retry)return;
    chosen=p;
    buttons.forEach((btn,i)=>btn.setAttribute('aria-pressed',String(wall[i]===p)));
    save.disabled=true;
    label.textContent='Printing…';
    canvas.style.visibility='hidden';
    // A quick second choice must never save the first picture under a new name.
    const next=h('canvas',{width:900,height:1120});
    try {
      await drawPrint(app,next,p);
      if(chosen!==p)return;
      canvas.getContext('2d')!.drawImage(next,0,0);
      canvas.style.visibility='visible';
      canvas.setAttribute('aria-label',SPECIES[p.species].name+' at '+state.zooName);
      label.textContent=caption(state,p);
      save.disabled=false;
    } catch {
      if(chosen===p)fill(label,'The print could not be drawn. ',btn('Try again',()=>{void choose(p,true);}));
    }
  }
  void choose(wall[0]);
  return h('div',{class:'wp-wall'},h('div',{class:'wp-poster'},canvas),
    h('div',{class:'wp-picks'},h('h3',null,'Guest gallery'),
      h('p',null,'The last six species guests chose. Pick a print to keep.'),
      h('div',{class:'wp-grid'},buttons),label,save));
}
