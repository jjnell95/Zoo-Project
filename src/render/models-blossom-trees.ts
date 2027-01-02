import type { BLOSSOM_TREES } from '../content/ids.ts';
import { crown, ramp, rgb } from './models-foliage.ts';
import { bark, by, wood, type Grow } from './models-trees.ts';
import { pipe, rod, type Tones, type V3 } from './models-util.ts';
import { ray, root } from './models-wild.ts';

const pink:Tones=['#FFF7EC','#FFA8CA','#B83D68'],peach:Tones=['#FFEAB3','#FF9382','#AF4550'],
  ice:Tones=['#FEF9FF','#E5E1F4','#997889'],white:Tones=['#FFFEED','#E6EFBE','#87A767'],
  plum:Tones=['#FFBCBB','#ED3979','#91183D'],green:Tones=['#AECD65','#60944A','#285541'],
  yellow:Tones=['#FFF480','#F3BD3D','#B5641E'],russet:Tones=['#FFDC54','#E66D24','#8D2631'];

/** Long sprays curve out of the crown before they turn down. Petal
 * clusters have separate tips so the outline stays loose against the sky. */
const weeping_cherry:Grow=(k,v,season,r)=>{
  const tones=by(season,pink,v===2?peach:pink,v===2?russet:peach,ice);
  const woodColor='#553437',lean=(v-1)*.076,fork:V3=[lean,.844,.026],heads:number[][]=[];
  for(let i=0;i<6;i++){
    const a=2.4*i+v*.89,d=i===5?.064:.32+.054*r(),
      p=ray(a,d,i===5?1.573:1.29+.172*r());
    heads.push([...p,.369,.26+.048*r()]);
  }
  wood(k,woodColor,[root,[-lean,.17,.018],[-.033,.474,-.04],fork],[.124,.103,.077,.062],
    fork,heads,.049,{roots:3,top:1.64,seg:7,sag:-.127,seed:v});
  crown(k,tones,heads,870+v,5,{leaf:'bloom',dense:.71,size:.222,flat:.91});
  for(let i=0;i<18;i++){
    const a=i*2.4+.24*r()+v,d=.508+.079*r(),y=1.395+.17*r(),l=.419+.504*r();
    const top=ray(a,.356,y),bend=ray(a+.068,d,y-.103),mid=ray(a-.021,d+.039,y-l*.58),end=ray(a+.014,d+.027,y-l);
    if(i%5===0)k.add(pipe([top,bend,mid,end],[.014,.009,.006,.002],3),woodColor);
    k.frond('willow',[top,bend,mid,end],[.09,.123,.084,.044],ramp(tones,.54),
      {n:ray(a,1,.05),tip:ramp(tones,.22+.44*r())});
    for(let j=0;j<5;j++){
      const f=j/5,p=ray(a+.055*Math.sin(i+j),d+.031,y-.074-l*f);
      k.bunch('bloom',p,.134-.069*f,ramp(tones,.37+.542*r()),ray(a,1,.31),i%4,1.213,.34*r());
    }
  }
};

const flowering_plum:Grow=(k,v,season,r)=>{
  const barkColor='#4D2C34',tone=by(season,plum,plum,russet,pink),fork:V3=[.021,.342,.025];
  const buds:number[][]=[];
  for(let i=0;i<5;i++){
    const a=v+i*2.4,y=.735+i*.069,span=i===4?.113:.299;
    buds.push([...ray(a,span,y),.207,.145]);
  }
  wood(k,barkColor,[root,[-.078,.203,0],fork],[.088,.065,.047],fork,buds,.031,{roots:3,sag:.083,seg:7,seed:v});
  crown(k,tone,buds,66+v,5,{leaf:'small',size:.151,dense:.48});
  for(const [x,y,z] of buds)for(let i=0;i<4;i++){
    const a=Math.atan2(z,x)+(i-1.5)*.9,t:V3=[x,y,z],
      joint=ray(a,.104,.012+.041*i,t),end=ray(a,.181,.15+.089*r(),t);
    k.add(pipe([t,joint,end],[.018,.011,.003],4),barkColor);
    for(let h=0;h<5;h++){
      const f=.25+h/6,p=ray(a+.23*Math.sin(h*1.9),.192*f,(end[1]-y)*f*f,t);
      k.bunch('bloom',p,.076+.025*r(),ramp(tone,h===4?.93:.35+.46*r()),ray(a+h,1,.6),h);
      if(h===2||h===4)k.bunch('petal',ray(a,.026,.023,p),.041,rgb('#FFC581'),ray(a,1,.61),1);
    }
  }
};

// An exposed zigzag trunk with a separate, flat fan of needles on each
// crooked limb. Negative space between the pads is part of its silhouette.
const cloud_pine:Grow=(k,v,season,r)=>{
  const tone:Tones=season==='winter'?['#93B4A2','#487C69','#1E4544']:['#7AB16A','#276A51','#103F39'];
  const paint=bark('#6A4032',1.87),q=v*.96,points:V3[]=[root,ray(q,.095,.218),ray(q+2.4,.13,.611),
    ray(q+.37,.161,1.014),ray(q+2.64,.06,1.437),ray(q+.55,.052,1.745)];
  k.dress(pipe(points,[.158,.113,.096,.076,.061,.031],8,.11),paint);
  for(let i=0;i<4;i++)k.dress(rod(points[1],ray(i*1.58,.23,.012),.049,5,.012),paint);
  const pads:number[][]=[];
  for(let i=0;i<7;i++){
    const a=q+i*2.38+.12*r(),y=.68+.165*i+.032*r(),d=i===6?.04:.399-.064*r();
    const tip=ray(a,d,y),elbow=ray(a,d*.76,y-.147),start=points[2+Math.floor(i/2.1)];
    k.dress(pipe([start,ray(a,.233,y-.183),elbow,tip],[.046,.032,.025,.016],5),paint);
    pads.push([...tip,.277+.044*r(),.141]);
    k.add(rod(elbow,ray(a-.85,.113,.034,tip),.019,3,.005),'#604137');
  }
  crown(k,tone,pads,v+917,6,{leaf:'pine',size:.173,flat:.62,dense:.73,under:-.26});
};

const fringe_tree:Grow=(k,v,season,r)=>{
  const tone=by(season,white,green,yellow,ice),fork:V3=[(v-1)*.049,.61,-.02],heads:number[][]=[];
  for(let i=0;i<6;i++)heads.push([...ray(2.4*i+v,i===5?.03:.344,i===5?1.27:1+.18*r()),.314,.291]);
  wood(k,'#776052',[root,[.043,.298,0],fork],[.106,.076,.052],fork,heads,.034,{roots:4,seed:v});
  crown(k,tone,heads,32+v,6,{leaf:'compound',size:.198,dense:.85});
  for(let i=0;i<33;i++){
    const a=i*2.4+v,y=1.006+.333*r(),d=.414+.14*r(),l=.176+.184*r();
    const tint=season==='autumn'?yellow:season==='winter'?ice:white;
    k.frond('strand',[ray(a,d*.81,y+.091),ray(a,d,y),ray(a,d+.05,y-l)],
      [.065,.124,.054],ramp(tint,.68),{tip:ramp(tint,1),n:ray(a,1,.27)});
    k.bunch('plume',ray(a,d+.043,y-.096),.103,ramp(tint,.82+.177*r()),ray(a,1,.22),2,1.28);
  }
};
const katsura:Grow=(k,v,season,r)=>{
  const tone=by(season,green,yellow,russet,ice),heads:number[][]=[],fork:V3=[(v-1)*.046,.823,.05];
  for(let i=0;i<8;i++){
    const y=1.043+i*.147+.04*r(),d=.352-.037*i;
    heads.push([...ray(i*2.4+v,d,y),.301-.008*i,.39-.016*i]);
  }
  wood(k,'#675040',[root,[-.05,.281,0],fork],[.133,.097,.066],fork,heads,.042,{roots:3,seed:v});
  k.dress(rod(fork,[.026,2.08,0],.055,6,.013),bark('#644331',2));
  crown(k,tone,heads,733+v,6,{leaf:'poplar',size:.21,dense:.78,flat:1.14});
};

export const VALLEY_TREES:Record<typeof BLOSSOM_TREES[number],Grow>={weeping_cherry,flowering_plum,cloud_pine,fringe_tree,katsura};
