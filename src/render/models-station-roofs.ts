// Alternative structures sit on the same eaves with the same clearance
// for the vehicle, ropes, signs and lamps as the standard station.
import type { StationRoof } from '../core/types.ts';
import type { Kit } from './kit.ts';
import { deeper, roof } from './models-parts.ts';
import { pipe, rod, type V3 } from './models-util.ts';

const brass='#dd9d39',gold='#ffdf81',bone='#fff4d7',beam='#633d29',steel='#293c43';
const both=[-1,1];

function pavilion(k:Kit,y:number,coat:string){
  // Two tiers of curved tiles with brass finials on the eaves.
  for(let i=0;i<2;i++){
    const w=i?1.32:2.09,d=i?1.04:1.67,h=i?.25:.305,base=y+.26*i;
    roof(k,{w,d,y:base,h,ridge:w-d,tones:[coat,deeper(coat,.83),deeper(coat,.71),coat],round:50,curve:1.81,
      n:24,courses:4,lip:.019,jag:.004,edge:gold,under:beam});
    for(const a of both)for(const b of both) {
      const tip:V3=[a*(w/2+.065),base+.167,b*(d/2+.049)];
      k.add(pipe([[a*w*.31,base+.095,b*d*.31],[a*w*.48,base+.037,b*d*.48],tip],[.015,.037,.008]),brass);
      k.ball(.028,gold,{p:tip,detail:0});
      if(!i){
        // Small lanterns tucked away from the two cabin lanes.
        k.cyl(.012,.012,.136,beam,{p:[a*.836,base-.11,b*.809]});
        k.cyl(.059,.045,.118,'#e24728',{p:[a*.836,base-.226,b*.809],seg:6});
        k.cyl(.034,.06,.047,gold,{p:[a*.836,base-.115,b*.809]});
        k.ball(.023,gold,{p:[a*.836,base-.243,b*.809],detail:0});
      }
    }
    if(!i)k.box(.89,.19,.63,beam,{p:[0,y+.197,0]});
  }
  k.box(.41,.05,.082,gold,{p:[0,y+.525,0]});
  k.cyl(.018,.065,.118,brass,{p:[0,y+.543,0]});
  k.ball(.049,gold,{p:[0,y+.687,0],detail:0});
}

function lodge(k:Kit,y:number,coat:string){
  const tones=['#b66a28','#db9d40','#daa84b','#efc063','#edb546','#b97d33'];
  roof(k,{w:2.18,d:1.82,y,h:.531,ridge:.8,tones,edge:'#885322',round:12,n:40,courses:7,jag:.043,lip:.036,curve:1.23});
  for(const s of both){
    k.box(1.96,.098,.044,coat,{p:[0,y-.046,s*.788]});
    for(const j of both) {
      const x=j*.72,z=s*.788;
      k.add(rod([x,y-.216,z],[x,y+.022,z],.039,7),beam);
      for(const h of [.112,.144,.176])k.cyl(.044,.044,.021,gold,{p:[x,y-h,z]});
    }
    k.add(rod([s*.52,y+.484,0],[-s*.52,y+.515,0],.043,8),beam);
    for(const t of both)k.add(rod([s*.376,y+.439,t*.16],[s*.376,y+.602,-t*.137],.024,6),beam);
  }
}

function glass(k:Kit,y:number,coat:string){
  const at=(u:number,v:number):V3=>[u*2.09-1.045,y+.494*Math.sin(Math.PI*v),-.836*Math.cos(Math.PI*v)];
  const sky=['#5ea5af','#82c3c9','#72afb9','#448c9d'];
  for(let j=0;j<12;j++)for(let i=0;i<8;i++){
    k.sheet([[at(i/8,j/12),at((i+1)/8,j/12),at((i+1)/8,(j+1)/12),at(i/8,(j+1)/12)]],
      j===0||j===11?coat:sky[(i%2+j)%4]);
  }
  for(let i=0;i<=8;i++){
    const end=i===0||i===8;
    k.add(pipe(Array.from({length:13},(_,j)=>at(i/8,j/12)),Array(13).fill(end?.041:.013),6),end?coat:bone);
  }
  for(const n of [0,2,6,10,12])k.add(rod(at(0,n/12),at(1,n/12),n===6?.03:.015,6),steel);
  for(const s of both){
    const x=s*1.037;
    for(let j=0;j<12;j++){
      const v=at((s+1)/2,j/12),p=at((s+1)/2,(j+1)/12);
      k.sheet([[[x,y,0],v,p]],j%2?'#45909d':'#77b5b8');
      k.add(rod([x,y,0],v,.014,4),brass);
    }
    k.add(rod([x,y,-.85],[x,y,.85],.038,6),coat);
    k.ball(.087,gold,{p:[x,y+.033,0],detail:0});
  }
}

function market(k:Kit,y:number,coat:string){
  for(let i=-4;i<=4;i++)for(const s of both){
    const x=i*.232,tone=i%2?bone:coat;
    // A canvas valance, folded from the ridge and scalloped at the hem.
    k.box(.233,.04,.934,tone,{p:[x,y+.157,s*.432],r:[s*.38,0,0]});
    k.slab([[-.116,0],[.116,0],[.116,-.056],[.07,-.099],[0,-.121],[-.07,-.099],[-.116,-.056]],.036,tone,{p:[x,y,s*.859]});
    if(i===4){
      k.slab([[-.836,0],[0,.341],[.836,0]],.054,bone,{p:[s*1.021,y,0],r:[0,Math.PI/2,0]});
      k.add(rod([s*1.054,y,-.845],[s*1.054,y,.845],.028,6),brass);
    }
  }
  k.box(2.193,.063,.102,brass,{p:[0,y+.34,0]});
  for(const s of both){
    k.cyl(.012,.017,.35,steel,{p:[s*.799,y+.362,0]});
    k.ball(.034,gold,{p:[s*.799,y+.734,0],detail:0});
    k.sheet([[[s*.799,y+.682,0],[s*.449,y+.62,.029],[s*.799,y+.516,0]]],coat);
  }
}

export function stationRoof(k:Kit,id:StationRoof,y:number,coat:string){
  if(id==='pavilion')pavilion(k,y,coat);
  else if(id==='lodge')lodge(k,y,coat);
  else if(id==='canopy')glass(k,y,coat);
  else market(k,y,coat);
}
