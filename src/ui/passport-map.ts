import { SPECIES } from '../content/index.ts';
import type { Exhibit, Sim } from '../core/types.ts';
import type { WalkLayout } from '../sim/guest-walk.ts';
import { clamp, tx, ty } from '../core/grid.ts';
import { marker } from './trail-map.ts';
import { h } from './dom.ts';
import { columns, sheets, side } from './art/index.ts';
import { printed } from './printed.ts';
import type { TrailPassport } from './trail-passport.ts';

// A mixed habitat may list a companion before the named species.
export function passportAnimal(sim:Sim,e:Exhibit){
  const residents=sim.d.animalsIn(e.id),name=e.name.toLowerCase();
  return residents.find(a=>name.startsWith(SPECIES[a.species].name.toLowerCase()))??residents[0];
}
const W=860,H=720;
type Pin={x:number;y:number};
export function mapPins(points:Pin[]){
  const pins:Pin[]=[];
  for(const p of points){
    let choice=p;
    for(let i=0;i<=72;i++){
      const radius=Math.ceil(i/12)*62,angle=i*Math.PI/6;
      choice={x:clamp(p.x+radius*Math.cos(angle),58,W-58),y:clamp(p.y+radius*Math.sin(angle),58,H-58)};
      if(!pins.some(q=>Math.hypot(q.x-choice.x,q.y-choice.y)<100))break;
    }
    pins.push(choice);
  }
  return pins;
}

/** Use the same footpath as the first-person camera, including interior
 * spans. The framing starts at the first stop, just like the tour. */
export function passportMap(sim:Sim,base:HTMLCanvasElement,trip:WalkLayout,ink:string){
  const w=sim.state.world,stops=trip.stops;
  const canvas=h('canvas',{width:W,height:H,'aria-hidden':'true'}),g=canvas.getContext('2d')!;
  const tiles=trip.path.slice(stops[0].at,trip.length+1);
  const homes=stops.map(q=>marker(sim,q.e));
  let x0=w.w,y0=w.h,x1=0,y1=0;
  for(const t of [...tiles,...homes]){
    const x=tx(w,t)+.5,y=ty(w,t)+.5;
    x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);
  }
  const scale=Math.min((W-156)/(x1-x0+4),(H-156)/(y1-y0+4),42);
  const ox=clamp(W/2-(x0+x1)*scale/2,Math.min(W-scale*w.w,70-x0*scale),Math.max(0,W-70-x1*scale));
  const oy=clamp(H/2-(y0+y1)*scale/2,Math.min(H-scale*w.h,70-y0*scale),Math.max(0,H-70-y1*scale));
  const px=(x:number)=>ox+x*scale,py=(y:number)=>oy+y*scale;
  const project=(t:number)=>({x:px(tx(w,t)+.5),y:py(ty(w,t)+.5)});
  g.fillStyle='#33675c';g.fillRect(0,0,W,H);
  g.drawImage(base,ox,oy,scale*w.w,scale*w.h);
  g.fillStyle='#0d342c55';g.fillRect(0,0,W,H);
  g.fillStyle='#ffefab4a';
  for(const {e} of stops)for(const t of e.tiles)g.fillRect(px(tx(w,t)),py(ty(w,t)),scale+.3,scale+.3);
  g.lineJoin=g.lineCap='round';
  const line=new Path2D();
  for(const t of tiles){const q=project(t);line.lineTo(q.x,q.y);}
  const stroke=(path:Path2D,width:number,color:string)=>{
    g.lineWidth=width;g.strokeStyle=color;g.stroke(path);
  };
  stroke(line,23,'#112e29cf');stroke(line,16,'#fff7d8');stroke(line,10,ink);
  g.setLineDash([1,17]);stroke(line,5,'#ffe393');g.setLineDash([]);
  const pins=mapPins(homes.map(project));
  stops.forEach(({x,y},i)=>{
    const pin=pins[i],spur=new Path2D();
    spur.moveTo(pin.x,pin.y);spur.lineTo(px(x),py(y));
    stroke(spur,11,'#163f37');stroke(spur,5,'#fff2b9');
    g.beginPath();g.arc(px(x),py(y),11,0,Math.PI*2);g.fillStyle='#ffcc57';g.fill();
    g.lineWidth=5;g.strokeStyle='#193c32';g.stroke();
  });
  return {canvas,pins};
}

export async function savePassport(sim:Sim,name:string,book:TrailPassport,trip:WalkLayout,map:ReturnType<typeof passportMap>,ink:string){
  const c=h('canvas',{width:1560,height:1020}),g=c.getContext('2d')!;
  const dark='#123e37',cream='#fff0c6',gold='#f4bf56',paper='#fff6db';
  const sheet=await printed('species');
  const rect=(x:number,y:number,w:number,h:number,color:string,r=0)=>{
    g.fillStyle=color;g.beginPath();g.roundRect(x,y,w,h,r);g.fill();
  };
  const label=(text:string,x:number,y:number,size:number,color:string,width:number,center=false)=>{
    g.font='700 '+size+'px Signika, sans-serif';g.textAlign=center?'center':'left';
    g.textBaseline='middle';g.fillStyle=color;g.fillText(text,x,y,width);
  };
  rect(0,0,c.width,c.height,dark);rect(21,21,1518,978,gold,31);rect(25,25,1510,970,dark,28);
  rect(43,185,1474,792,cream,19);
  label('Z O O   D I R E C T O R      /      T R A I L   P A S S P O R T',73,66,22,gold,882);
  label(name,70,127,64,paper,969);
  label(sim.state.zooName,1274,78,38,paper,426,true);
  const count=trip.stops.filter(q=>book.has(q.e.id)).length;
  label(count===trip.stops.length?'ALL STOPS VISITED':count+' OF '+trip.stops.length+' STOPS VISITED',1274,135,26,gold,408,true);
  g.save();g.beginPath();g.roundRect(78,220,W,H,16);g.clip();g.drawImage(map.canvas,78,220);g.restore();
  map.pins.forEach((p,i)=>{
    const x=78+p.x,y=220+p.y;
    for(const [r,color] of [[42,dark],[37,paper],[32,ink]] as const){
      g.fillStyle=color;g.beginPath();g.arc(x,y,r,0,2*Math.PI);g.fill();
    }
    label(String(i+1),x,y+1,40,paper,52,true);
  });
  const row=Math.min(164,724/trip.stops.length),r=Math.min(62,row*.4);
  trip.stops.forEach(({e},i)=>{
    const y=580+(i-(trip.stops.length-1)*.5)*row,seen=book.has(e.id);
    const j=sheets.species.ids.indexOf(passportAnimal(sim,e)?.species);
    rect(970,y-row*.45,513,.9*row,seen?'#e3ecc9':paper,12);
    const x=994+r;
    rect(x-r,y-r,r*2,r*2,paper,r);
    if(j>=0)g.drawImage(sheet,j%columns*side,Math.floor(j/columns)*side,side,side,x-r,y-r,r*2,r*2);
    const text=(i+1)+'. '+e.name,space=373-2*r,size=Math.min(31,.34*row);
    g.font='700 '+size+'px Signika, sans-serif';
    if(text.split(' ').length>2&&row>92&&g.measureText(text).width>space){
      const words=text.split(' ');
      const split=words.slice(2).reduce((n,_,k)=>Math.abs(words.slice(0,k+2).join(' ').length-text.length/2)<Math.abs(words.slice(0,n).join(' ').length-text.length/2)?k+2:n,2);
      label(words.slice(0,split).join(' '),x+r+19,y-17,size,dark,space);
      label(words.slice(split).join(' '),x+r+19,y+17,size,dark,space);
    }else label(text,x+r+19,y,size,dark,space);
    if(seen){
      g.save();g.translate(1435,y);g.rotate(-.26);
      g.lineWidth=4;g.strokeStyle=ink;g.beginPath();g.arc(0,0,27,0,Math.PI*2);g.stroke();
      g.lineWidth=7;g.lineCap='round';g.beginPath();g.moveTo(-11,-2);g.lineTo(-3,8);g.lineTo(14,-8);g.stroke();g.restore();
    }
  });
  h('a',{href:c.toDataURL('image/png'),download:(name.replace(/[^a-z0-9 -]/gi,'').trim()||'Zoo')+' - Trail passport.png'}).click();
}
