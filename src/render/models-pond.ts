// Floating leaves sit just above the reflecting plane. Each species has
// its own edge, attachment, veins and flower. Keep the veins on the
// same mesh as the rest of each plant.
import * as THREE from 'three';
import { type Plant, type RGB, blend, shade, rgb } from './models-foliage.ts';
import { type V3, TAU, lathe, rod } from './models-util.ts';
import { by, type Grow } from './models-trees.ts';

type Kind = 'lily' | 'giant' | 'lotus';
type Random = () => number;

function pad(k: Plant, kind: Kind, center: V3, radius: number, angle: number, tone: RGB, r: Random) {
  const [x,y,z]=center, giant=kind==='giant', lotus=kind==='lotus';
  const step=giant?18:14, gap=kind==='lily'?.21+r()*.21:0;
  const phase=r()*TAU, tilt=(r()-.5)*(lotus?.34:.069);
  // Peltate lotus leaves lift clear of the water in a shallow funnel.
  // A water lily has a slit all the way in to the stalk.
  const at=(t:number, distance:number, up=0):V3=>{
    const a=angle+gap+t*(TAU-2*gap);
    const wave=.5*Math.sin(3*a+phase)+.29*Math.sin(5*a)+.21*Math.cos(8*a-phase);
    const skew=distance*radius*(1+.06*wave);
    const curl=lotus?.23+.127*wave:giant?.016:.032+.04*wave;
    return [x+Math.cos(a)*skew,y+radius*(distance*tilt*Math.sin(a)+distance*distance*curl+up),z+Math.sin(a)*skew*.91];
  };
  const triangles:number[]=[],veins:V3[][]=[];
  for(let j=0;j<step;j++){
    const a=j/step,b=(j+1)/step,l=at(a,1),h=at(b,1);
    triangles.push(...center,...h,...l);
    if(giant){
      // A crimson, scalloped lip with occasional drainage notches.
      const rim=(n:number)=>at(n/step,1.008,(n%6===1?.051:.124)+.041*Math.sin(n*Math.PI*4/step+phase));
      const p=rim(j),q=rim(j+1);
      triangles.push(...l,...h,...p, ...p,...h,...q, ...l,...p,...h, ...p,...q,...h);
    }
    if(j%2===0){
      const v=(j+.5)/step;
      veins.push([at(v-.022,.09,.009),at(v+.022,.09,.009),at(v,.94,.009)]);
    }
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(triangles,3));
  k.dress(g,(u,v,w)=>{
    const edge=Math.min(1,Math.hypot(u-x,w-z)/radius);
    const c=shade(tone,.69+edge*.27+.1*Math.sin((u-x)*26+phase)+.06*Math.sin((w-z)*46));
    return giant&&v-y>radius*.036?blend(c,rgb('#955132'),.67):c;
  });
  k.sheet(veins,giant?'#8EAC63':lotus?'#809C73':'#87A469');
}

function blossom(k:Plant, kind:Kind, at:V3, size:number, tint:string, r:Random){
  const [x,y,z]=at, count=kind==='lily'?13:19;
  const phase=r()*TAU, wide=kind==='lotus'?.64:.42;
  for(let j=0;j<count;j++){
    const t=j/count, a=j*2.39996+phase, c=Math.cos(a),s=Math.sin(a);
    const reach=size*(1.04-.59*t+.076*r()), lift=size*(.28+.71*t+.08*r());
    const tip=blend(rgb(tint),rgb('#FFF8E3'),t*.54+r()*.14);
    k.bladeSurface('ribbon',3,2,(u,v)=>{
      const d=reach*(.09+.91*v), b=wide*size*(.91-.29*t)*u;
      const curve=lift*v*(.39+.61*v)+Math.abs(u)*size*.086;
      return [x+c*d-s*b, y+curve, z+s*d+c*b];
    },blend(rgb('#FFE2AA'),rgb(tint),.38),tip);
  }
  k.add(lathe([[size*.19,0],[size*.23,size*.32],[size*.15,size*.37],[0,size*.38]],8),
    '#D79229',{p:at,top:'#F7D65E'});
}

export const lotus:Grow=(k,v,s,r)=>{
  const phase=v*2.04+r()*.51;
  for(let i=0;i<6;i++){
    const a=i*2.4+phase,d=.103+.146*r(),lift=i===2?.083:i===0?.049:.014+.015*r();
    const p:V3=[d*Math.cos(a),lift,d*Math.sin(a)];
    pad(k,'lotus',p,.082+r()*.081,a,rgb(['#598455','#598E71','#80995D'][i%3]),r);
    if(i<3)k.add(rod([p[0]*.75,0,p[2]*.75],p,.005,4),'#608057');
  }
  const flower:V3=[.035*Math.cos(phase),.132,.035*Math.sin(phase)];
  k.add(rod([-.016,0,.02],flower,.006,5),'#45704F');
  blossom(k,'lotus',flower,.092,['#E97B95','#EEA0AA','#D95E87'][v],r);
};

export const waterLily:Grow=(k,v,s,r)=>{
  const n=by(s,5,7,6,4),phase=v*1.48;
  for(let i=0;i<n;i++){
    const a=i*2.4+phase, d=Math.sqrt((i+.63)/n)*.24;
    const p:V3=[d*Math.cos(a),.006+.004*(i%3),d*Math.sin(a)];
    const color=by(s,'#76A45B','#5D924F','#8F8846','#836645');
    pad(k,'lily',p,.078+.057*r(),a+1.2*r(),shade(rgb(color),.76+.51*r()),r);
    if(i===0||i===4&&s==='summer'){
      blossom(k,'lily',p,.064,(i+v)%2?'#FFECD8':'#F694AC',r);
    }
  }
};

export const giantLily:Grow=(k,v,s,r)=>{
  for(let i=0;i<3;i++){
    const a=i*TAU/3+v*.78;
    const d=i?.24+.035*r():.136;
    pad(k,'giant',[Math.cos(a)*d,.009+.003*i,Math.sin(a)*d],i?.124+.034*r():.221,
      a,rgb(['#8FA855','#618745','#768E47'][i]),r);
  }
  const flower:V3=[-.018,.061,-.012];
  k.add(rod([0,0,0],flower,.015,5),'#84654D');
  blossom(k,'giant',flower,.125,v===1?'#F09CAB':'#FFFADE',r);
};
