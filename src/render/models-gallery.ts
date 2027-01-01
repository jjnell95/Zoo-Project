import * as THREE from 'three';
import { GALLERY_HEIGHT, GALLERY_RADIUS, type GalleryStyle } from '../core/gallery.ts';
import { TANK_DEPTH } from '../core/types.ts';
import { Kit } from './kit.ts';
import type { V3 } from './models-util.ts';

const palette={
  lagoon:{frame:'#156475',lip:'#78c8ca',floor:'#d6be89',stone:'#bba170',trim:'#eba55c'},
  brass:{frame:'#975028',lip:'#ffdc8e',floor:'#a96d48',stone:'#895132',trim:'#4ba496'},
  aurora:{frame:'#13536b',lip:'#7ff9dc',floor:'#274759',stone:'#305469',trim:'#ecad5f'},
  pearl:{frame:'#cedae0',lip:'#fdf6e2',floor:'#688387',stone:'#58727a',trim:'#f5be61'}
};
const dark='#173945',edge='#386368',gold='#ffdca0';
const spring=GALLERY_HEIGHT-GALLERY_RADIUS;
const stops=16;

function curve(x:number,r:number):V3[]{
  const p:V3[]=[[x,.038,-r]];
  for(let i=0;i<=stops;i++){
    const a=Math.PI*i/stops;
    p.push([x,spring+r*Math.sin(a),-r*Math.cos(a)]);
  }
  p.push([x,.038,r]);
  return p;
}

function rib(k:Kit,x:number,r:number,wide:number,color:string){
  const p=curve(x,r);
  k.tube(p,p.map(()=>wide),color,{seg:6});
}

/** One tile of the continuous barrel vault. Glass is separate so
 * people inside participate in the usual opaque depth pass first. */
export function galleryBay(style:GalleryStyle){
  const k=new Kit(),p=palette[style];
  k.box(1,.07,.96,dark,{p:[0,.004,0]});
  for(let i=0;i<8;i++){
    const x=(i+.5)/8-.5;
    k.box(.123,.014,.726,i%3===1?p.stone:p.floor,{p:[x,.043,0]});
  }
  for(const s of [-1,1]){
    k.box(1,.033,.097,p.frame,{p:[0,.048,s*.413],top:p.lip});
    k.box(1,.057,.048,dark,{p:[0,.068,s*.457]});
    k.box(1,.011,.014,p.trim,{p:[0,.053,s*.327]});
    // A brass stud on each edge of the walking surface and a shielded foot light.
    for(const x of [-.25,.25]){
      k.box(.024,.007,.026,gold,{p:[x,.054,s*.293]});
      k.box(.116,.024,.024,p.lip,{p:[x,.135,s*.428]});
    }
    if(style==='aurora'){
      // Two crossing strands of light follow the floor between the rails.
      for(const strand of [-1,1]){
        const pts:V3[]=[];
        for(let j=0;j<=12;j++){
          const t=j/12;
          pts.push([t-.5,.052,s*(.229+strand*.042*Math.sin(2*Math.PI*t))]);
        }
        k.tube(pts,pts.map(()=>.005),strand>0?p.lip:p.trim,{seg:4});
      }
      k.box(1,.012,.02,p.lip,{p:[0,.324,s*.418]});
    }
    // Rail and reflection line above a low, lit skirting.
    k.box(1,.019,.024,p.frame,{p:[0,.35,s*.425],top:p.lip});
    k.box(1,.01,.018,p.lip,{p:[0,.163,s*.448]});
    k.box(.83,.021,.022,gold,{p:[0,.095,s*.433]});
    k.box(.096,.096,.105,dark,{p:[0,.079,s*.422],top:p.frame});
    k.box(.046,.261,.042,p.frame,{p:[0,.237,s*.437],top:p.lip});
    k.box(.064,.049,.034,p.trim,{p:[0,.345,s*.414],top:gold});
  }
  // The joint is carried by the neighboring panel at each doorway.
  rib(k,0,.454,.022,p.frame);
  rib(k,.012,.461,.009,p.lip);
  rib(k,-.012,.461,.009,p.trim);
  if(style==='aurora'){
    rib(k,0,.428,.007,p.lip);
    for(const s of [-1,1])for(const a of [.37,.79,1.16]){
      k.ball(.022,gold,{p:[0,spring+.437*Math.sin(a),s*.437*Math.cos(a)],detail:0});
    }
  }
  return k.build();
}

export function galleryGlass(){
  const pts=curve(0,.451),positions:number[]=[],normals:number[]=[],index:number[]=[];
  for(let i=0;i<pts.length;i++){
    const [,y,z]=pts[i],j=i*2;
    for(const x of [-.5,.5]){
      positions.push(x,y,z);
      normals.push(0,Math.max(0,y-spring)/.451,z/.451);
    }
    if(i)index.push(j-2,j,j+1,j-2,j+1,j-1);
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  g.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3));
  g.setIndex(index);return g;
}

/** A portal takes the place of one ordinary glass panel. Positive X
 * points into the tank. The tank top rail continues over the opening. */
export function galleryPortal(style:GalleryStyle,column:number=TANK_DEPTH){
  const k=new Kit(),p=palette[style];
  rib(k,0,.452,.057,dark);
  for(const s of [-1,1]){
    rib(k,s*.041,.451,.037,p.frame);
    rib(k,s*.069,.45,.014,p.lip);
    k.box(.176,.32,.091,dark,{p:[0,.16,s*.451],top:p.lip});
    k.box(.197,.058,.115,p.trim,{p:[0,.268,s*.444],top:gold});
    k.box(.102,column,.081,dark,{p:[0,column*.5,s*.478],top:p.lip});
    k.box(.124,.131,.131,p.frame,{p:[0,column-.052,s*.477],top:p.lip});
    // Paired depth marks read from the boardwalk, one per tile.
    for(let i=1;i<column-.1;i+=.5)
      k.box(.125,.023,i%1?.085:.114,i%1?p.lip:gold,{p:[0,i,s*.478]});
    k.box(.052,.083,.103,gold,{p:[-.048,.665,s*.469]});
  }
  k.box(.145,.119,1,'#235369',{p:[0,column-.066,0],top:'#679fa5'});
  k.box(.155,.028,1,'#8ebbbc',{p:[0,column-.012,0],top:'#b6d7ce'});
  // A framed fish on the arch ties the doors to the rail colours.
  k.ball(.22,dark,{p:[0,1.062,0],s:[.42,.74,1.29],detail:2});
  for(const s of [-1,1]){
    k.ball(.191,p.lip,{p:[s*.044,1.062,0],s:[.31,.74,1.28],detail:2});
    k.ball(.18,p.frame,{p:[s*.06,1.062,0],s:[.28,.74,1.28],detail:2});
    k.ball(.077,gold,{p:[s*.096,1.065,-.032],s:[.32,.84,1.69],detail:2});
    k.sheet([[[s*.113,1.065,.051],[s*.113,1.137,.174],[s*.113,1.06,.148],[s*.113,.993,.174]]],gold);
    k.ball(.013,dark,{p:[s*.118,1.079,-.096],detail:0});
  }
  return k.build();
}
