// A top-down survey of the actual starting tiles. The ink is decorative.
// Shorelines, paving, slopes and the separate tree symbols come from the
// same generated world that will be passed to the simulation.
import { traceTrack } from '../core/track.ts';
import { adjoining } from '../core/transport.ts';
import { hash2 } from '../core/rng.ts';
import { tx,ty } from '../core/grid.ts';
import type { World } from '../core/types.ts';
import { PATH_IDS } from '../content/ids.ts';
import { EDGING_IDS } from '../content/edgings.ts';
import { mapColors } from './map-colors.ts';
import { PATHS } from '../content/paths.ts';
import { PAINTS } from '../content/paints.ts';
import type { ZooDesign } from '../content/zoo-design.ts';
import { seedFrom, starterLines } from '../content/zoo-design.ts';
import { PROPS } from '../content/props.ts';
import { MAX_LEVEL, BASE_LEVEL, corners, plantSite, waterAt, type FreshLand } from '../sim/world.ts';

export const PAPER=1024;
type Pen=CanvasRenderingContext2D;
function ellipse(g:Pen,x:number,y:number,rx:number,ry:number,color:string) {
  g.beginPath();g.ellipse(x,y,rx,ry,0,0,2*Math.PI);g.fillStyle=color;g.fill();
}
function stroke(g:Pen,shape:Path2D,ink:string,thick:number) {
  g.strokeStyle=ink;g.lineWidth=thick;g.stroke(shape);
}
/** Halfway between neighbouring tile centres. Turn a corner diagonally
 * when a contour comes back out of the square on an adjacent edge. */
function contours(n:number,test:(i:number)=>boolean) {
  const p=new Path2D();
  for(let y=0;y<n-1;y++)for(let x=0;x<n-1;x++){
    const i=y*n+x;
    const a=test(i),b=test(i+1),c=test(i+n+1),d=test(i+n);
    if(a===b && b===c && c===d)continue;
    const vec:number[]=[];
    if(a!==b)vec.push(x+1,y+.5);
    if(b!==c)vec.push(x+1.5,y+1);
    if(c!==d)vec.push(x+1,y+1.5);
    if(d!==a)vec.push(x+.5,y+1);
    for(let j=0;j<vec.length;j+=4){
      p.moveTo(vec[j],vec[j+1]);
      p.lineTo(vec[j+2],vec[j+3]);
    }
  }
  return p;
}
function distances(w:World) {
  const n=w.w,out=new Uint8Array(n*n);
  for(let i=0;i<n*n;i++)if(waterAt(w,i))out[i]=Math.min(12,(i%n===0?12:out[i-1])+1,(i<n?12:out[i-n])+1);
  for(let i=n*n-1;i>=0;i--)if(out[i])out[i]=Math.min(out[i],(i%n===n-1?12:out[i+1])+1,(i>=n*(n-1)?12:out[i+n])+1);
  return out;
}

function ground(g:Pen,w:World,seed:number) {
  const n=w.w, water=distances(w);
  const small=document.createElement('canvas');
  small.width=small.height=n*3;
  const ctx=small.getContext('2d')!, paper=ctx.createImageData(small.width,small.height);
  const mean=new Float32Array(n*n);
  let dry=0;
  for(let i=0;i<n*n;i++){
    const x=i%n,y=Math.floor(i/n);
    const [a,b,c,d]=corners(w,i).map(v=>w.heights[v]);
    mean[i]=(a+b+c+d)/4;
    const tilt=(a-c)*.105+(b-d)*.026;
    const shine=water[i]?0:(mean[i]-BASE_LEVEL)*.03-tilt;
    const [sun,shadow]=mapColors[w.terrain[i]];
    if(w.owned[i]&&!water[i]&&!w.path[i])dry++;
    for(let dy=0;dy<3;dy++) for(let dx=0;dx<3;dx++){
      const u=3*x+dx,v=3*y+dy;
      const fuzz=hash2(u,v,seed);
      const mix=water[i]?Math.min(.9,(water[i]-1)*.193+fuzz*.134):.18+.25*fuzz;
      const dot=(v*n*3+u)*4;
      for(let k=0;k<3;k++){
        const tone=sun[k]+(shadow[k]-sun[k])*mix;
        const tint=water[i]?[0,10,7][k]:[12,6,4][k];
        paper.data[dot+k]=Math.round(tone*(1+shine)+tint);
      }
      paper.data[dot+3]=255;
    }
  }
  ctx.putImageData(paper,0,0);g.drawImage(small,0,0,n,n);
  g.lineCap='round';g.lineJoin='round';
  const shore=contours(n,i=>water[i]!==0);
  stroke(g,shore,'#fdeab244',.92);
  stroke(g,shore,'#50613e47',.56);stroke(g,shore,'#fbdf9d',.28);stroke(g,shore,'#fffae1',.112);
  for(let r=BASE_LEVEL+.5;r<=MAX_LEVEL;r++){
    const contour=contours(n,i=>mean[i]>=r);
    stroke(g,contour,'#28512b48',.103);
    g.save();g.translate(-.044,-.097);stroke(g,contour,'#ffffcf52',.069);g.restore();
  }
  const glints=new Path2D(), herbs=new Path2D();
  for(let i=0;i<n*n;i++){
    const rnd=hash2(i,7,seed),x=i%n+.14+rnd*.69,y=Math.floor(i/n)+.16+hash2(i,4,seed)*.68;
    if(water[i]>0) {
      if(rnd<.24) {
        glints.moveTo(x-.34,y);glints.lineTo(x+.28,y);
        glints.moveTo(x+.06,y+.17);glints.lineTo(x+.45,y+.17);
      }
    } else if(rnd<.23 && !w.path[i]){
      herbs.moveTo(x-.12,y-.115);herbs.lineTo(x,y);herbs.lineTo(x+.08,y-.18);
      if(rnd<.045)ellipse(g,x-.07,y-.17,.075,.068,'#ffefb2db');
    }
  }
  stroke(g,glints,'#dffffc8e',.067);stroke(g,herbs,'#3e61384c',.052);
  return dry;
}

function trees(g:Pen,land:Pick<FreshLand,'world'|'plants'>,seed:number) {
  const n=land.world.w;
  for(const p of land.plants){
    const a=hash2(p.tile,1,seed),b=hash2(p.tile,9,seed);
    const {x,y}=plantSite(p,n), def=PROPS[p.def];
    if(def.kind!=='tree'&&(def.size===1 || def.height<.89&&def.kind!=='rock')){
      const r=def.size===1?.174:.31;
      const color=def.kind==='rock'?['#706556','#d9cba7']:def.kind==='aquatic'?['#2f6a42','#a6ce7a']:['#386633','#9dac42'];
      ellipse(g,x+.046,y+.02,r*1.16,r*.86,'#2536206e');
      ellipse(g,x,y-.048,r,r*.82,color[0]);
      ellipse(g,x-.02,y-.116,r*.71,r*.57,color[1]);
      if(def.appeal>=4&&def.kind!=='rock')ellipse(g,x-.046,y-.15,.06,.047,'#ffe4c5');
      continue;
    }
    const r=.33+b*.135;
    ellipse(g,x+r*.42,y+.11,r*1.01,r*.62,'#223f26a0');
    if(p.def==='boulder'){
      ellipse(g,x,y,r,.26,'#766f5f');ellipse(g,x-.061,y-.08,r*.78,.216,'#ded2ba');continue;
    }
    g.fillStyle='#563c23';g.fillRect(x-.055,y-.41,.11,.57);
    if(p.def==='spruce'||p.def==='larch'||p.def==='balsam_fir') {
      for(let i=0;i<3;i++) {
        const top=y-.18-i*.278, width=r*(1-i*.16);
        g.beginPath();g.moveTo(x-width,top+.17);g.lineTo(x,top-.49);g.lineTo(x+width,top+.17);
        g.fillStyle=['#163e35','#286441','#4b8c4a'][i];g.fill();
      }
    }else if(p.def==='date_palm'||p.def==='banana'||p.def==='tree_fern') {
      g.save();g.translate(x,y-.52);g.rotate(a);
      for(let j=0;j<7;j++){
        g.rotate(2*Math.PI/7);ellipse(g,.24,0,.33,.099,j%2?'#20663a':'#378849');
      }
      ellipse(g,0,0,.14,.14,'#bdd253');g.restore();
    }else if(p.def==='saguaro'){
      g.beginPath();g.moveTo(x,y+.08);g.lineTo(x,y-.97);
      g.moveTo(x-.23,y-.69);g.lineTo(x-.23,y-.36);g.lineTo(x+.24,y-.36);g.lineTo(x+.24,y-.78);
      g.lineWidth=.14;g.strokeStyle='#41683a';g.stroke();
    }else{
      const bush=p.def==='berry_bush'||p.def==='agave'||p.def==='juniper'||p.def==='philodendron';
      const yy=y-(bush?.136:.41),q=bush?r*.806:r*1.08;
      ellipse(g,x,yy+.052,q,q,'#225730');
      ellipse(g,x+q*.38,yy-.042,q*.8,q*.81,'#35692f');
      ellipse(g,x-q*.15,yy-q*.21,q*.9,q*.82,a<.26?'#6c9f2d':'#41833b');
      ellipse(g,x-q*.38,yy-q*.52,q*.52,q*.46,a<.26?'#abd13c':'#80b442');
    }
  }
}

function paving(g:Pen,w:World) {
  const n=w.w;
  // The pale rim marks the exact boundary for player construction.
  g.save();g.beginPath();g.rect(0,0,n,n);g.rect(2,2,n-4,n-3);
  g.fillStyle='#072d3057';g.fill('evenodd');
  g.setLineDash([.41,.26]);g.lineWidth=.129;g.strokeStyle='#fff9dc';
  g.strokeRect(2,2,n-4,n-3);g.restore();
  for(let i=0;i<n*n;i++){
    if(!w.path[i])continue;
    const path=PATH_IDS[w.path[i]-1],x=i%n,y=Math.floor(i/n);
    g.fillStyle='#826247';g.fillRect(x,y,1,1);
    g.fillStyle=PATHS[path].color;g.fillRect(x+.026,y+.026,.948,.948);
    if(path==='seaglass'||path==='sunburst'||path==='terrazzo'){
      ellipse(g,x+.5,y+.5,.26,.26,path==='sunburst'?'#bb5036':path==='seaglass'?'#199488':'#4b838d');
      ellipse(g,x+.5,y+.5,.12,.12,'#fff2c2');
    }else if(path==='paw_stones'){
      ellipse(g,x+.5,y+.6,.21,.169,'#955038');
      for(let j=-1;j<=1;j++)ellipse(g,x+.5+j*.19,y+.33+j*j*.055,.073,.078,'#955038');
    }
    const border=EDGING_IDS[(w.edging?.[i]??0)-1];
    if(border){
      const side=(a:number,b:number,dx:number,dy:number)=>{
        g.fillStyle=border==='hedge'||border==='flowers'?'#265536':border==='stone'?'#fff1d6':'#684329';
        g.fillRect(x+a-.087,y+b-.087,dx+.174,dy+.174);
        if(border==='lanterns'||border==='flowers'||border==='flags'){
          const color=border==='lanterns'?'#ffe06a':border==='flowers'?'#ff725a':'#379ca3';
          ellipse(g,x+a+dx*.5,y+b+dy*.5,.138,.138,color);
        }
      };
      if(!w.path[i-n])side(0,0,1,0);
      if(!w.path[i+n])side(0,1,1,0);
      if(!w.path[i-1])side(0,0,0,1);
      if(!w.path[i+1])side(1,0,0,1);
    }
    if(path==='boardwalk') {
      g.fillStyle='#977548';g.fillRect(x+.066,y+.43,.86,.053);
    }
  }
}

/** Reuse the hand-drawn terrain and paving on the in-game network map. */
export function drawGround(g:Pen,land:Pick<FreshLand,'world'|'plants'>,seed:number) {
  const dry=ground(g,land.world,seed);
  trees(g,land,seed);
  paving(g,land.world);
  return dry;
}

function roads(g:Pen,w:World,d:ZooDesign,active?:number) {
  const n=w.w,x=n/2+.5,y=n-1.55;
  g.fillStyle='#59331b'; g.fillRect(x-1.53,y-.65,3.06,1);
  g.fillStyle='#ffe4b6';g.fillRect(x-.7,y-.55,1.4,.9);
  g.fillStyle='#903919';g.fillRect(x-1.76,y-1.15,3.52,.77);
  g.fillStyle='#e78c39';g.fillRect(x-1.76,y-1.15,3.52,.34);
  const lines=starterLines(d), chosen=active===undefined?undefined:lines[active];
  // Draw the editable line last. Other services stay visible as context.
  if(active!==undefined && lines[active])lines.push(...lines.splice(active,1));
  for(const l of lines)if(l.stops.length){
    g.save();
    const editing=active===undefined || chosen===l;
    if(!editing)g.globalAlpha=.69;
    const service=new Path2D(), hue=PAINTS[l.color].hex;
    traceTrack(w,l,(x,y)=>service.lineTo(x,y));
    if(l.loop && l.stops.length>=3)service.closePath();
    stroke(g,service,'#173126',.531);stroke(g,service,'#fff3bf',.429);stroke(g,service,hue,.312);
    for(const [i,p] of l.stops.entries()){
      const u=tx(w,p.tile)+.5,v=ty(w,p.tile)+.5,r=Math.max(.79,n/52)*(editing?1:.68);
      const others=editing?adjoining(n,lines,l,p.tile):[];
      if(others.length) {
        ellipse(g,u,v+.08,r*1.62,r*1.62,'#152f25');
        ellipse(g,u,v,r*1.51,r*1.51,'#fff9cf');
        g.lineWidth=.29*r;
        for(const [j,other] of others.entries()) {
          const angle=2*Math.PI/others.length;
          g.beginPath();g.arc(u,v,1.28*r,j*angle,(j+1)*angle);
          g.strokeStyle=PAINTS[other.color].hex;g.stroke();
        }
      } else ellipse(g,u,v+.08,r*1.18,r*1.18,'#152f25');
      ellipse(g,u,v,r,r,'#fff9cf');
      ellipse(g,u,v,r*.85,r*.85,hue);
      if(!editing)continue;
      g.font='900 '+(1.1*r)+'px Arial'; g.fillStyle='#fff';g.textAlign='center';g.textBaseline='middle';
      g.strokeStyle='#153c315e';g.lineWidth=.16;
      g.strokeText(String(i+1),u,v+r*.08);g.fillText(String(i+1),u,v+r*.08);
    }
    g.restore();
  }
}

export function drawSurvey(canvas:HTMLCanvasElement,d:ZooDesign,land:FreshLand,active?:number) {
  const seed=seedFrom(d.seed),w=land.world,n=w.w,g=canvas.getContext('2d')!;
  const unit=canvas.width/n;g.save();g.setTransform(unit,0,0,unit,0,0);
  const dry=drawGround(g,land,seed);
  roads(g,w,d,active);
  g.restore();
  return dry;
}
