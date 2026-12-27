// Foliage at the height of a small animal. Keep the centre of the
// climbing branch clear along local +X so the animal can use either end.
import type { TROPIC_PLANTS } from '../content/ids.ts';
import { bark,type Grow } from './models-trees.ts';
import { ramp,rgb } from './models-foliage.ts';
import { blade,needle,orb,pipe,rod,TAU,type Tones,type V3 } from './models-util.ts';
import { bloom,ray,root } from './models-wild.ts';

const deep:Tones=['#99C951','#40864A','#184B39'];
const stems=bark('#6F4936',.43,.154);
const laurel=['#2E7845','#52904B','#317046','#4F9256','#649958'];
const broad=(t:number)=>Math.sin(Math.PI*(.25+.75*t))**.61;

const branch:Grow=(k,v,s,r)=>{
  // The crossbar is 0.13 tiles thick before the player's scale.
  k.round(49,()=>k.dress(pipe([[-.556,.375,0],[-.35,.375,0],[.341,.375,0],[.56,.375,0]],
    [.062,.065,.065,.061],12,.014),stems));
  for(const side of [-1,1]){
    const base:V3=[side*.367,.01,.048];
    k.dress(pipe([base,[side*.384,.176,.04],[side*.433,.336,.002],[side*.51,.398,-.044]],
      [.098,.075,.054,.029],8,.128),stems);
    k.add(rod([side*.545,.375,0],[side*.563,.375,0],.053,9,.05),'#C79560');
    for(let i=0;i<4;i++){
      const a=i*1.57+v*.77, toe=ray(a,.173,-.012,base);
      k.dress(pipe([ray(0,0,.154,base),ray(a,.112,.046,base),toe],[.053,.044,.012],5),stems);
      const tip=ray(a,.159,.067,base);
      k.bunch('spray',tip,.076,ramp(deep,.23+.46*r()),ray(a,.74,.47),i,1.14);
    }
    for(let i=0;i<6;i++){
      const a=i*2.4+v,p=ray(a,.044,.104,base);
      k.sheet(blade(p,a,.197,.049,.75+r()*.63,1.91,4,undefined,.32),laurel[i%5]);
    }
    k.add(orb(.071,7,3),'#839047',{p:[side*.431,.312,.045],s:[1,.5,.72]});
  }
};

const fern:Grow=(k,v,s,r)=>{
  const nest:V3=[-.04,.225,.016];
  k.dress(pipe([root,[-.051,.137,.034],[-.079,.29,.023],[-.136,.343,0]],
    [.111,.101,.073,.037],7,.11),stems);
  k.add(orb(.124,8,5),'#857336',{p:nest,s:[.93,1,.84]});
  for(let i=0;i<8;i++){
    const a=v*.383+i*2.4,stem=ray(a,.061,.035,nest),h=.097+r()*.092;
    const fork=ray(a,h,.095+r()*.04,stem);
    const color=i%2?'#8BB780':'#639676';
    k.sheet(blade(stem,a,h*1.28,.078,.822,.428,3),color);
    // Lobes fork again at the ends of the fertile fronds.
    for(const side of [-1,1]){
      const d=a+side*.32;
      k.sheet(blade(fork,d,.139,.046,.369,1.246,3),color);
      const tip=ray(d,.106,.008,fork);
      for(const j of [-1,1])k.sheet(blade(tip,d+j*.38,.082,.03,-.27,.93,2),color);
    }
  }
};

const monstera:Grow=(k,v,s,r)=>{
  for(let i=0;i<6;i++){
    const a=i*2.4+v,base=ray(a,.024,0),leaf=ray(a,.093,.33+.07*i),length=.254+.05*r();
    k.add(rod(base,leaf,.014,5,.008),'#416F3A');
    const stem=(t:number)=>ray(a,t*length,.127*t-.215*t*t,leaf);
    const color=laurel[i%5];
    k.sheet(blade(leaf,a,length,.113,.44,1.277,5,broad,-.29),color);
    for(let j=0;j<5;j++)for(const sign of [-1,1]){
      const b=j*.167,p=stem(b),w=.186*(1-b**2);
      // Fenestrations cut right through to the central vein.
      k.sheet(blade(p,a+sign*(1.508-.85*b),w,.083*(1-.55*b),.151-.39*b,.764,2,broad),color);
    }
    k.add(needle(leaf,stem(.665),.009),'#99BA65');
  }
};

const anthurium:Grow=(k,v,s,r)=>{
  for(let i=0;i<13;i++){
    const a=v+i*2.4,flower=i>=9,p=ray(a,.071+.064*r(),(flower?.293:.141)+r()*.094);
    k.add(rod(root,p,.007,4,.004),'#61823F');
    if(flower){
      const color=i%2?'#D32B3F':'#F14149';
      for(const side of [-1,1])k.sheet(blade(p,a+.26*side,.123,.088,.919,.517,4,broad,.28),color);
      k.add(rod(p,ray(a,.067,.052,p),.012,6,.007),'#FFD66A');
    }else k.sheet(blade(p,a,.214,.153,.632,1.234,5,broad,.29),laurel[i%5]);
  }
};

const jade:Grow=(k,v,s,r)=>{
  const top:V3=[.086,1.3,.064];
  k.dress(pipe([root,[-.1,.5,.021],[.086,.96,.047],top],[.119,.078,.065,.051],8,.09),stems);
  for(let i=0;i<4;i++){
    const a=v+i*2.4,tip=ray(a,.313,r()*.343-.214,top);
    k.add(rod(top,tip,.049,5,.021),'#593F30');
    for(let j=0;j<3;j++){
      const dir=a+.96*(j-1);
      k.bunch('broad',ray(dir,.106,.047,tip),.176,ramp(deep,.28+r()*.41),ray(dir,.697,.69),i+j,1.27);
    }
    const len=.446+.291*r(),end=ray(a-.4,.107,-len,tip);
    k.add(rod(tip,end,.014,4,.005),'#6D8853');
    for(let j=0;j<9;j++){
      const t=j/9,p=ray(a-.4,.107*t,-len*t,tip);
      k.sheet(blade(p,j*2.4,.148-.038*t,.059,-.131,1.98,2,broad,.27),['#45DEC7','#199E93','#62E5C1'][j%3]);
    }
  }
};

const orchid:Grow=(k,v,s,r)=>{
  const hub:V3=[.041,.713,0];
  k.dress(pipe([root,[-.018,.154,-.047],hub],[.152,.092,.068],9,.171),stems);
  for(let i=0;i<8;i++){
    const a=v+i*2.4,elbow=ray(a,.17,.206+.071*r(),hub);
    const tip=ray(a+.388,.17,.213+i*.066,elbow);
    k.dress(pipe([hub,elbow,tip],[.058,.046,.017],5),stems);
    for(let j=0;j<5;j++){
      const b=a+j*2.4,p=ray(b,.119,j*.041-.056,tip);
      k.bunch('broad',p,.18,ramp(deep,.27+.456*r()),ray(b,.671,.49),j,1.53);
      if(s!=='winter'&&j%2===0)k.bunch('bloom',ray(b,.091,.106,p),.115,
        rgb(j===2?'#EC9FC1':'#CE6A9B'),ray(b,.77,.523),i+j,1.89);
    }
  }
};

const pandanus:Grow=(k,v,s,r)=>{
  // A crown of spiral strap leaves above tall, stilt-like prop roots.
  const knee:V3=[.048,.51,.041],tip:V3=[.016,.932,0];
  k.dress(pipe([root,knee,tip],[.083,.101,.056],8,.087),stems);
  for(let i=0;i<8;i++){
    const a=i*2.399+v*.513;
    k.dress(pipe([knee,ray(a,.179,.352),ray(a+.126,.329,.009)],[.051,.036,.028],5),stems);
  }
  for(let i=0;i<3;i++){
    const a=v+i*2.4,heart=ray(a,.232,i*.159-.127,tip);
    k.dress(rod(knee,heart,.07,6,.047),stems);
    for(let j=0;j<14;j++){
      const p=a+j*2.4;
      const tilt=.094*j+.062,length=.37+.13*r();
      k.sheet(blade(heart,p,length,.073,tilt,1.713,4),laurel[j%5]);
    }
    if(i===0)k.add(orb(.091,7,4),'#EE9F3D',{p:ray(a,.05,-.129,heart),s:[1,1.38,1]});
  }
};

const sedge:Grow=(k,v,s,r)=>{
  for(let i=0;i<8;i++){
    const a=v+2.4*i,leaf=ray(a,.17*r(),.236+.426*r());
    k.add(rod(root,leaf,.009,4,.004),'#588337');
    for(let j=0;j<10;j++){
      const dir=a+j*TAU/10;
      k.sheet(blade(leaf,dir,.107+.072*r(),.022,.763*r(),.981,3),j%2?'#76A740':'#578B31');
    }
    k.bunch('umbels',leaf,.063,rgb('#C68840'),ray(a,.537,.78),i);
  }
};

const snowflake:Grow=(k,v,s,r)=>{
  for(let j=0;j<7;j++){
    const a=v+j*2.4,radius=.066+.073*r(),p=ray(a,j*.032,.011+j*.002);
    // Split circular lily pads, each with a notch back to the petiole.
    const tip=(i:number)=>ray(a+.34+i*(TAU-.38)/14,radius,.012*r(),p);
    let last=tip(0);
    for(let i=1;i<=14;i++){
      const edge=tip(i);
      k.sheet([[p,last,edge]],i%4?laurel[j%5]:'#729049');
      last=edge;
    }
    if(j<3){
      const flower=ray(a,.027,.045+r()*.018,p);
      k.add(needle(p,flower,.004),'#718A3E');
      bloom(k,flower,a,'#FFFDEF',.047,5,.614);
    }
  }
};

const sundew:Grow=(k,v,s,r)=>{
  for(let i=0;i<13;i++){
    const a=v+2.4*i,len=.121+.116*r(),leaf=ray(a,len,.021+i*.003);
    k.sheet(blade(root,a,len,.034,.142+i*.023,.257,3),'#84A045');
    k.add(orb(.047,7,3),i%2?'#A42F39':'#CD4828',{p:leaf,s:[1,.317,1]});
    for(let j=0;j<7;j++){
      const dir=a+j*TAU/7;
      k.add(needle(ray(dir,.03,.011,leaf),ray(dir,.056,.024+r()*.014,leaf),.004),'#F2A17C');
    }
  }
  const tip:V3=[-.073,.166,.068];
  k.add(rod(root,tip,.007,5,.003),'#7D722D');
  bloom(k,tip,v,'#FFF1DE',.033,5,.228);
};

export const TROPICS:Record<typeof TROPIC_PLANTS[number],Grow>={
  basking_branch:branch,staghorn_fern:fern,monstera,anthurium,jade_vine:jade,orchid_tree:orchid,
  screw_pine:pandanus,umbrella_palm:sedge,water_snowflake:snowflake,sundew
};
