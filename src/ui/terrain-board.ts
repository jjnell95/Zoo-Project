import type { Blueprint } from '../core/blueprint.ts';
import { BUILDINGS, PROPS, TERRAIN, TERRAIN_IDS } from '../content/index.ts';
import { footprint } from '../core/grid.ts';
import { hash2 } from '../core/rng.ts';
import type { Drawing } from '../sim/footprint.ts';

/** Top-down editing view, using the same ground colours as the 3D model.
 * Symbols for the roof, toys, trees and rocks follow the generated layout. */
export function terrainBoard(canvas:HTMLCanvasElement,d:Drawing,base:Uint8Array,
  print:Pick<Blueprint,'stands'|'plants'>,offset:{x:number;y:number},tip:number,radius:number,
  markers?:{animals:{x:number;y:number}[];food?:number;route?:number[];gate?:number;protected?:(i:number)=>boolean},
  patch?:Map<number,number>){
  const g=canvas.getContext('2d')!,{w,h}=d,side=canvas.width/w;
  const tile=(x:number,y:number)=>x>=0&&x<w&&y>=0&&y<h?base[x+y*w]:0;
  const line=(x:number,y:number,u:number,v:number,color:string,size:number)=>{
    g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.strokeStyle=color;g.lineWidth=size;g.stroke();
  };
  const circle=(x:number,y:number,r:number,color:string)=>{
    g.beginPath();g.arc(x,y,r,0,2*Math.PI);g.fillStyle=color;g.fill();
  };
  g.setTransform(side,0,0,side,0,0);
  g.fillStyle='#c9b07a';g.fillRect(0,0,w,h);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const k=x+y*w,t=base[k];
    if(!t){
      for(let i=0;i<3;i++)line(x+i/3,y,x,y+i/3,'#9e824c77',.026);
      for(let i=0;i<3;i++)line(x+i/3,y+1,x+1,y+i/3,'#9e824c77',.026);
      continue;
    }
    const soil=TERRAIN[TERRAIN_IDS[(patch?.get(k)||d.tiles[k]||t)-1]];
    const color=g.createLinearGradient(x,y,x+.45,y+1.2);
    color.addColorStop(0,soil.color);color.addColorStop(1,soil.colorB);
    g.fillStyle=color;g.fillRect(x,y,1,1);
    const random=(i:number)=>hash2(k,61,i);
    if(soil.water){
      for(let i=0;i<3;i++){
        const a=x+.09+random(i)*.37,b=y+.15+.3*i;
        g.beginPath();g.moveTo(a,b);g.quadraticCurveTo(a+.1,b+.09,a+.2,b);
        g.quadraticCurveTo(a+.31,b-.08,a+.42,b);g.strokeStyle='#d8ffffa8';g.lineWidth=.035;g.stroke();
      }
    }else for(let i=0;i<9;i++){
      const a=x+.08+random(i)*.84,b=y+.08+random(i+15)*.84;
      line(a,b,a+.05,b-.04,i%3?'#49231121':'#fffeca63',.025);
    }
    g.lineWidth=.022;g.strokeStyle='#452a2337';g.strokeRect(x,y,1,1);
    if(d.tiles[k]){circle(x+.15,y+.15,.08,'#2643289e');circle(x+.15,y+.15,.049,'#fff4bb');}
  }
  for(const b of print.stands){
    const x=b.x-offset.x,y=b.y-offset.y,def=BUILDINGS[b.def];
    if(!tile(x,y))continue;
    const [width,depth]=footprint(def,b.rot);
    if(def.shelter){
      const rw=def.w-.16,rh=def.d-.16,a=x+.08,t=y+.08;
      g.save();
      g.translate(x+width*.5,y+depth*.5);
      g.rotate(b.rot*Math.PI/2);
      g.translate(-x-def.w*.5,-y-def.d*.5);
      g.fillStyle='#52331a70';g.fillRect(a+.07,t+.09,rw,rh);
      g.fillStyle='#e6924e';g.fillRect(a,t,rw,rh);
      g.fillStyle='#af502b';g.fillRect(a,t+rh/2,rw,rh/2);
      g.strokeStyle='#663820';g.lineWidth=.05;g.strokeRect(a,t,rw,rh);
      line(a,t+rh/2,a+rw,t+rh/2,'#ffcb76',.081);
      line(a+rw*.35,t+rh,a+rw*.65,t+rh,'#4a3118',.12);
      g.restore();
    }else if(def.enrich){
      const a=x+width/2,t=y+depth/2;
      circle(a+.055,t+.085,.294,'#52311d6b');circle(a,t,.29,'#6a401e');
      circle(a,t,.246,'#ffb927');circle(a-.052,t-.073,.077,'#fff2b1');
    }
  }
  for(const p of print.plants){
    const x=p.x-offset.x,y=p.y-offset.y,def=PROPS[p.def];
    if(!tile(Math.floor(x),Math.floor(y)))continue;
    if(def.kind==='rock'){
      circle(x+.035,y+.049,.176,'#5d493bd9');circle(x,y,.16,'#897a68');circle(x-.06,y-.08,.083,'#cbb9a2');
    }else if(def.kind==='aquatic'){
      const r=def.size===2?.237:def.height>.72?.163:.126;
      circle(x+r*.25,y+r*.24,r*1.13,'#12363448');
      if(def.flexible||def.salinity==='fresh'){
        // Three splayed fronds remain readable when a whole bed is
        // painted together. Keep them distinct from tree crowns.
        for(const t of [-1,1,0]){
          const u=x+t*r*.87,v=y-r*(t?.45:1.25);
          line(x,y+r,u,v,'#0b4944',r*.86);
          line(x,y+r*.57,u,v,t?'#5bc09d':'#b5ea7f',r*.408);
        }
      }else{
        // A low, lobed orange cluster marks rigid reef colonies.
        circle(x,y+r*.13,r*1.08,'#68333c');
        for(const t of [-1,1,0]){
          const u=x+t*r*.65,v=y+r*(t?.24:-.53);
          circle(u,v,r*.59,'#e47741');
          circle(u-r*.107,v-r*.185,r*.33,'#ffd999');
        }
      }
    }else{
      const r=def.kind==='tree'?.236:.129;
      circle(x+r*.24,y+r*.33,r*1.04,'#233b1c52');
      circle(x,y,r,'#164732');circle(x-r*.06,y-r*.15,r*.84,'#43833c');circle(x-r*.34,y-r*.4,r*.42,'#9fc94c');
    }
  }
  // The main viewing path is along the bottom edge in the unturned plan.
  for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(tile(x,y)){
    if(!tile(x-1,y))line(x,y,x,y+1,'#714d29',.11);
    if(!tile(x+1,y))line(x+1,y,x+1,y+1,'#236367',.11);
    if(!tile(x,y-1))line(x,y,x+1,y,'#714d29',.11);
    if(!tile(x,y+1))line(x,y+1,x+1,y+1,'#236367',.11);
  }
  if(markers){
    if(markers.protected){
      for(let i=0;i<base.length;i++)if(base[i]&&markers.protected(i)){
        const x=i%w,y=Math.floor(i/w);
        g.fillStyle='#61422446';g.fillRect(x,y,1,1);
        line(x+.13,y+.86,x+.86,y+.13,'#fff5db99',.052);
      }
    }
    if(markers.route?.length){
      const route=markers.route;
      g.lineCap='round';
      for(const [color,size] of [['#fff9dc',.22],['#156242',.121]] as const){
        for(let j=1;j<route.length;j++){
          const t=route[j-1],u=route[j];
          line(t%w+.5,Math.floor(t/w)+.5,u%w+.5,Math.floor(u/w)+.5,color,size);
        }
      }
      g.lineCap='butt';
    }
    if(markers.gate!==undefined){
      const x=markers.gate%w+.5,y=Math.floor(markers.gate/w)+.5;
      g.fillStyle='#12503b';g.fillRect(x-.31,y-.31,.62,.62);
      for(const k of [-.16,0,.16])line(x+k,y-.21,x+k,y+.21,'#ffe59d',.064);
      line(x-.22,y-.12,x+.22,y-.12,'#ffe59d',.07);
    }
    if(markers.food!==undefined){
      const i=markers.food,x=i%w+.5,y=Math.floor(i/w)+.52;
      circle(x,y,.29,'#74391d');circle(x,y,.225,'#ffca51');
      line(x-.105,y,x+.105,y,'#632b15',.09);line(x,y-.105,x,y+.105,'#632b15',.09);
    }
    for(const a of markers.animals){
      let x=a.x-offset.x,y=a.y-offset.y;
      if(Math.floor(x)+Math.floor(y)*w===markers.food){x+=.3;y-=.27;}
      circle(x+.025,y+.052,.394,'#462e2277');circle(x,y,.388,'#fff6cf');circle(x,y,.338,'#113f33');
      circle(x,y+.09,.135,'#fff5cb');
      for(const k of [-1,0,1])circle(x+k*.148,y-.126+Math.abs(k)*.04,.063,'#fff5cb');
    }
  }
  if(markers?.route&&markers.food!==undefined){
    const x=markers.food%w+.5,y=Math.floor(markers.food/w)+.5;
    circle(x,y,.46,'#60391c');circle(x,y,.399,'#ffcd54');
    line(x-.19,y,x+.19,y,'#733905',.107);line(x,y-.19,x,y+.19,'#733905',.107);
  }
  if(patch){
    for(const k of patch.keys()){
      const x=k%w,y=Math.floor(k/w);
      const side=(a:number,b:number,c:number,e:number)=>{
        line(a,b,c,e,'#173d31',.112);
        line(a,b,c,e,'#fff5ba',.055);
      };
      if(!patch.has(k-w))side(x,y,x+1,y);
      if(x===w-1||!patch.has(k+1))side(x+1,y,x+1,y+1);
      if(!patch.has(k+w))side(x,y+1,x+1,y+1);
      if(x===0||!patch.has(k-1))side(x,y,x,y+1);
    }
  }else if(tip>=0){
    const x=tip%w-radius,y=Math.floor(tip/w)-radius,n=2*radius+1;
    g.fillStyle='#fff7bd52';g.fillRect(x,y,n,n);
    g.lineWidth=.13;g.strokeStyle='#153927';g.strokeRect(x+.05,y+.05,n-.1,n-.1);
    g.lineWidth=.074;g.strokeStyle='#fff8ad';g.strokeRect(x+.05,y+.05,n-.1,n-.1);
  }
}
