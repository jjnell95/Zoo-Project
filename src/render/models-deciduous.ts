import { by, bark, twigs, wood, type Grow } from './models-trees.ts';
import { crown, ramp, rgb, type Plant } from './models-foliage.ts';
import { needle, orb, pipe, type Tones, type V3 } from './models-util.ts';
import { ray, root, sage, frost } from './models-wild.ts';

const spring:Tones=['#CCE575','#8DB543','#4B702C'],summer:Tones=['#A5C552','#598631','#234426'],
  yellow:Tones=['#FFDA6B','#CF8329','#7F4229'],copper:Tones=['#DC9E60','#924B26','#5C3225'];

// A fluted, silver-grey trunk with a long ascending fork. Patches of
// old leaves persist on the ends of the branches through winter.
const hornbeam:Grow=(k,v,s,r)=>{
  const lean=(v-1)*.082,upper:V3=[lean,1.472,.03],trunk:V3=[-.026,.743,.023],
    heads:number[][]=[],woodColor='#736858';
  for(let i=0;i<7;i++){
    const a=i*2.4+v+.26*r(),d=.341+.086*r()-.126*i/6;
    heads.push([...ray(a,d,.946+.109*i+.079*r()),.31+.071*r(),.334+.072*r()]);
  }
  heads.push([lean,1.578,.03,.294,.309]);
  wood(k,woodColor,[root,[.028,.228,-.006],trunk,[.019,1.043,.011],upper],
    [.13,.078,.061,.044,.014],trunk,heads,.104,{roots:5,seg:8,seed:v*11+3,top:1.86});
  if(s==='winter'){
    twigs(k,woodColor,heads,r,12);
    for(let i=0;i<24;i++){
      const p=heads[i%heads.length],dir=i*2.4;
      k.bunch('winter',ray(dir,.057,.108,[p[0],p[1],p[2]]),.152,
        ramp(copper,r()*.5+.215),ray(dir,1,.465),i%4,.84);
    }
  }else crown(k,by(s,spring,summer,yellow,copper),heads,141+v,6,{leaf:'oak',dense:.627,size:.195});
};

// Many stems sprout from one stool. Golden male catkins precede
// the first leaves, then clusters of nuts develop late in summer.
const hazel:Grow=(k,v,s,r)=>{
  const branches:number[][]=[],color='#786046',paint=bark(color,.83);
  for(let i=0;i<7;i++){
    const a=i*2.4+v,height=.46+.329*r(),spread=.248-.181*(height-.46)+.042*r(),end=ray(a,spread,height);
    const fork=ray(a+.167,spread*.84,height*.717),base=ray(a,.031,-.011);
    k.dress(pipe([base,ray(a+.297,.116,height*.38),fork,end],[.022,.016,.011,.004],4),paint);
    const bud=ray(a+1.09,.071,.095,fork);
    k.dress(needle(fork,bud,.009),paint);
    branches.push([...end,.176,.224]);
    if(s==='spring'||s==='winter'){
      for(let j=-1;j<=1;j+=2){
        const q=ray(a+j*1.36,.029,-.044,bud);
        k.add(pipe([bud,q,ray(a,.014,j<0?-.087:-.056,q)],[.005,.013,.008],4),
          s==='spring'?'#EEC24A':'#B98B49');
      }
    }else if(i%2===0){
      for(let j=-1;j<=1;j++)k.add(orb(.019,4,2),'#986339',{p:ray(a+j*1.62,.017,-.009,bud),s:[1,1.24,1]});
    }
  }
  if(s==='winter')twigs(k,color,branches,r,6,.006);
  else crown(k,by(s,spring,summer,copper,copper),branches,v+234,5,{leaf:'small',dense:.571,size:.133});
};

function rosette(k:Plant,p:V3,a:number,tones:Tones,n:number,w:number,r:()=>number){
  for(let i=0;i<n;i++){
    const dir=a+2.4*i,d=.086+r()*.06,h=.035+.063*(1-i/n);
    k.frond('ribbon',[p,ray(dir,.166*d,h*.641,p),ray(dir,.493*d,h*.955,p),ray(dir,.806*d,h*.937,p),ray(dir,d,.58*h,p)],
      [.009,w*.793,w,w*.71,.004],ramp(tones,.089+.29*r()),{n:ray(dir,.68,1),tip:ramp(tones,.44+.53*r())});
  }
}

// Flowers open first at the bottom of a one-sided spike. Buds at
// the tip still point up. The darker throat marks face outwards.
const foxglove:Grow=(k,v,s,r)=>{
  for(let i=0;i<3;i++){
    const a=i*2.4+v,p=ray(a,.047+r()*.137,.002),h=.438+.153*r();
    rosette(k,p,a,s==='winter'?frost:sage,8,.043,r);
    const spike=(t:number)=>ray(a,.054*t*t,h*t,p);
    k.add(pipe([p,spike(.49),spike(.78),spike(1)],[.009,.007,.004,.002],4),s==='winter'?'#927353':'#638340');
    for(let j=0;j<10;j++){
      const t=j/10,q=spike(.387+.618*t),d=a+(j%2?1:-1)*(.43+.51*r());
      if(s==='winter'||s==='autumn'||j>6){
        k.add(orb(.013,4,2),s==='winter'?'#B79463':s==='autumn'?'#A18143':'#D98094',
          {p:ray(d,.011,.003,q),s:[.83,1.51,1]});
        continue;
      }
      const size=.022-.009*t,throat=ray(d,.029,.003,q),rim=ray(d,.049,-.024+.023*t,q);
      k.add(pipe([q,throat,rim],[.005,size*.841,size],6),i===1?'#E89BB5':j%3?'#BA4275':'#DC68A3');
      k.frond('petal',[throat,ray(d,.009,-.016,rim)],[.004,size*.72],rgb('#792859'),{tip:rgb('#F8C4B8')});
    }
  }
};

const bluebell:Grow=(k,v,s,r)=>{
  for(let i=0;i<5;i++){
    const a=2.4*i+v,p=ray(a,.165*Math.sqrt(i/5),.001),h=.161+.091*r();
    const tone=s==='winter'?frost:s==='autumn'?copper:summer;
    rosette(k,p,a,tone,5,.019,r);
    const at=(t:number)=>ray(a,.084*t**4,h*t-.021*t**6,p);
    k.add(pipe([p,at(.59),at(.84),at(1)],[.004,.0037,.003,.002],3),s==='autumn'?'#A18654':'#486E37');
    for(let j=0;j<6;j++){
      const t=.57+.079*j,dir=a+(j%2?-.856:.858),start=at(t),
        curve=ray(dir,.019,.009,start),end=ray(dir,.028,-.026,start);
      if(s==='winter'||s==='autumn'){
        k.add(needle(start,end,.004),'#96744A');
        continue;
      }
      k.add(pipe([start,curve,end],[.002,.008,.014],5),j===5?'#9B88EC':i%3?'#5F4BB6':'#7561D8');
    }
  }
};
export const DECIDUOUS_PLANTS={hornbeam,hazel,foxglove,bluebell};
