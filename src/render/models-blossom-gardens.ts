// Garden plants are layered for two distances. The drifts of color read
// from the map, while individual flowers and ribs of leaves face the path.
import type { BLOSSOM_AQUATICS, BLOSSOM_BEDS, BLOSSOM_ORNAMENTS } from '../content/ids.ts';
import { crown, ramp, rgb, type Plant } from './models-foliage.ts';
import { by, type Grow } from './models-trees.ts';
import { blade, lathe, orb, pipe, rod, TAU, type Tones, type V3 } from './models-util.ts';
import { jade, lime, ray, root, sage, straw } from './models-wild.ts';

const broad=(t:number)=>Math.sin(Math.PI*(.163+.837*t))**.54;
const velvet:Tones=['#80AF54','#296046','#163F39'];
const snow:Tones=['#DDEADB','#739687','#37534A'];
const cream='#FFF2BA';

function shrub(red:boolean):Grow{
  return (k,v,s,r)=>{
    const leaf=by(s,red?jade:lime,red?velvet:jade,red?jade:straw,red?velvet:snow);
    const heads:number[][]=[];
    const tones:Tones=red?['#FF8171','#DE1B3F','#971631']:['#FFF986','#FFC018','#DF701B'];
    for(let i=0;i<7;i++){
      const a=i*2.4+v,y=(red?.335:.304)+r()*.081,tip=ray(a,i===6?.024:.17,i===6?y+.073:y-.083*r());
      heads.push([...tip,.16,.12]);
      const bend=ray(a-.35,.063,y*.811);
      k.add(pipe([root,bend,tip],[.023,.013,.005],4),red?'#654932':'#597729');
      for(let j=0;j<5;j++){
        const b=a+.65*(j-2),n=ray(b,1,.61+j*.159),p=ray(b,.096+.019*r(),-.066+.13*r(),tip);
        k.bunch('broad',p,.092,ramp(leaf,.19+.584*r()),n,j);
        if(!red||j%2===0){
          const flower=ray(b,.039,.042,p);
          k.bunch('petal',flower,red?.069:.05,ramp(tones,.28+.47*r()),n,i);
          k.bunch('petal',ray(b,.008,.014,flower),red?.042:.032,ramp(tones,.57+.428*r()),n,j);
          if(red)k.bunch('petal',ray(b,.01,.024,flower),.014,rgb('#FFCA54'),n,6);
        }
      }
    }
    crown(k,leaf,heads,83+v,4,{leaf:'small',size:.08,dense:.48});
  };
}

function carpet(blue:boolean):Grow{
  const colors:Tones=blue?['#F5F9FF','#60B8FF','#3944C0']:['#FFE2F7','#FF56AE','#AE168B'];
  return (k,v,s,r)=>{
    const leaf=s==='winter'?snow:blue?jade:lime;
    for(let i=0;i<15;i++){
      const a=i*2.4+v,d=Math.sqrt(i/15)*.247,p=ray(a,d,.043+.034*r()),n=ray(a,1,1.61);
      k.bunch(blue?'broad':'pine',p,.129,ramp(leaf,.26+.35*r()),n,i%8,.767);
      for(let j=0;j<6;j++){
        const b=a+j*2.4,u=ray(b,.028+.068*r(),.026+.036*r(),p),l=.039+.023*r();
        k.bunch('bloom',u,l*1.4,ramp(colors,.18+.281*r()),n,(i+j)%8,.92);
        k.bunch('petal',ray(b,.004,.012,u),l,ramp(colors,.42+.381*r()),n,j);
        k.bunch('petal',ray(b,.005,.019,u),l*.4,rgb(blue?'#FFFCF2':'#FCADD4'),n,j);
      }
    }
  };
}

// The pale border follows the entire outside of each hosta leaf.
const hosta:Grow=(k,v,s,r)=>{
  for(let i=0;i<15;i++){
    const a=i*2.4+v+.23*r(),f=i/15,l=.244+r()*.082,d=.009+.057*r(),h=.055+.051*f,
      p=ray(a,d,h),lift=.43+f*.77,drop=.993-.25*f;
    k.add(rod(root,p,.007,3,.014),'#829C49');
    k.sheet(blade(p,a,l,.186,lift,drop,3,broad,.18),s==='winter'?'#EBF6D9':i%3?cream:'#DCEC8A');
    k.sheet(blade(ray(a,0,.007,p),a,l*.963,.151,lift,drop,3,broad,.17),s==='autumn'?'#7E992D':i%2?'#4F8A52':'#397564');
    k.sheet(blade(ray(a,0,.01,p),a,l*.91,.009,lift,drop,3),'#9DBE64');
    k.bunch('broad',ray(a,.041,.05,p),.101,ramp(velvet,.3+.25*f),ray(a,1,.45),i%8);
  }
};

const forest_grass:Grow=(k,v,s,r)=>{
  const tones=by<Tones>(s,['#EDFA7E','#A8CC39','#528535'],['#F8EF6B','#B1CD37','#5D7923'],
    ['#FFE35E','#FE9722','#C73733'],['#EBF9D1','#B9C475','#7D792D']);
  const slope=v*1.21;
  for(let i=0;i<52;i++){
    const t=i/52,a=i*2.4+slope,b=a+.721*Math.sin(slope-a),
      p=ray(a,.045+.101*t,.007*r()),l=.446-.147*t+r()*.083;
    k.sheet(blade(p,b,l,.037+.035*r(),1.61-.514*t,1.561+.37*t,4,broad),tones[Math.min(2,Math.floor(t*2.13+.412*r()))]);
    if(i%4===0)k.sheet(blade(ray(b,-.003,.005,p),b,l*.919,.008,1.61-.514*t,1.451+.34*t,3),cream);
  }
};

// Shallow cups on a dark stem, with a ring of stamens. A second tint
// inside the flower distinguishes the spotted lily from the anemone.
function meadow(lily:boolean):Grow{
  const colors=lily?['#A258B3','#DC90DC','#F9DFEF']:['#FFFDF6','#FFB5DA','#FFDBEF'];
  return (k,v,s,r)=>{
    for(let i=0;i<8;i++){
      const a=i*2.4+v,d=.05+.126*r(),h=.234+.098*r(),p=ray(a,d,h),b=ray(a,.623*d,h*.48);
      k.add(pipe([root,b,p],[.009,.005,.003],3),lily?'#76553C':'#547439');
      for(let j=0;j<3;j++)k.bunch(lily?'broad':'compound',ray(a+j*2.1,.056,j*.055-.065,b),
        .102,ramp(lily?sage:jade,s==='winter'?.31:.3+.49*r()),ray(a+j*2.1,1,.6),j);
      const count=lily?6:5;
      for(let j=0;j<count;j++){
        const b=a+j*TAU/count;
        k.sheet(blade(p,b,.076,lily?.041:.072,lily?1.135:.456,lily?2.27:.31,2,
          t=>lily?broad(t):.16+Math.sin(t*Math.PI*.85)*.81),colors[(i+(lily?j%2:0))%3]);
        if(lily)k.bunch('umbels',ray(b,.027,.036,p),.016,rgb('#622371'),ray(b,1,.91),j);
      }
      k.add(orb(.021,5,2),lily?'#FFDC84':'#FFA814',{p:ray(a,0,.016,p),s:[1,.71,1]});
    }
  };
}

const red_spider_lily:Grow=(k,v,s,r)=>{
  for(let i=0;i<5;i++){
    const a=i*2.4+v,p=ray(a,.088+i*.017,.246+r()*.085);
    k.add(rod(ray(a,.106,0),p,.006,4,.004),'#5B7E38');
    for(let j=0;j<7;j++){
      const b=a+TAU*j/7;
      k.sheet(blade(p,b,.145,.034,1.37,3.51,4,broad),j%3?'#F52925':'#FF673B');
      const q=ray(b+.19,.101,.091,p);
      k.sheet([[ray(b-.29,.012,0,p),ray(b+.29,.012,0,p),q]],'#FF5943');
      k.bunch('petal',q,.008,rgb('#FFBE33'),ray(b,1,.9),j);
    }
    for(let j=0;j<4;j++)k.sheet(blade(ray(a,.079,.004),a+j*1.57,.201,.024,1.12,1.52,3),s==='winter'?'#578A64':'#477E3E');
  }
};

const floating_heart:Grow=(k,v,s,r)=>{
  const leaf=s==='autumn'?['#A46337','#C5A238','#A4AA4A']:['#467E43','#77AE48','#9BC847'];
  for(let i=0;i<12;i++){
    const a=i*2.4+v,d=Math.sqrt(i/12)*.245,p=ray(a,d,.003+.018*(1-d/.25)+.003*r());
    // A notch at the base of each pad, following the submerged petiole.
    const l=.059+.034*r();
    for(let j=0;j<9;j++){
      const edge=(j:number)=>{
        const b=(j/9-.5)*5.78;
        return ray(a+b,l*(1+.17*Math.cos(b)),.005*Math.sin(j*2+i),p);
      };
      k.sheet([[p,edge(j),edge(j+1)]],leaf[(i+v)%3]);
    }
    if(i%3===1){
      const q=ray(a,.018,.043*r()+.023,p);
      k.add(rod(p,q,.004,3),'#759D45');
      for(let j=0;j<5;j++)k.sheet(blade(q,a+j*TAU/5,.049,.039,.82,1.02,3,t=>.31+.69*Math.sin(t*Math.PI)),
        j%2?'#FFED36':'#FFBF18');
      k.add(orb(.014,5,2),'#FA9B0C',{p:ray(a,0,.011,q)});
    }
  }
};

const water_wisteria:Grow=(k,v,s,r)=>{
  for(let i=0;i<9;i++){
    const a=i*2.4+v,h=.435-.165*i/9+.05*r(),d=.191*r(),
      stem=Array.from({length:6},(_,j)=>ray(a+.33*Math.sin(j+i),d*(.32+.68*j/5),h*j/5));
    k.add(pipe(stem,[.011,.01,.008,.007,.005,.003],3),'#549740');
    for(let j=1;j<=5;j++)for(const side of [-1,1]){
      const b=a+j*1.37+side*1.57,l=.131-.009*j;
      const tip=ray(b,l,.039+.027*r(),stem[j]);
      const tone:Tones=['#D7ED76','#7EC643','#208448'];
      k.frond('compound',[stem[j],ray(b,l*.64,.018,stem[j]),tip],[.042,.075,.04],ramp(tone,j/8),
        {n:ray(b,.74,1),tip:ramp(tone,j/6+.073)});
    }
  }
};

// Use the same warm paper in both designs, so the lamp pass can find
// the panes independently of the roof, posts or stone finish.
export const RICE_PAPER='#FFDA86';

const stone_lantern:Grow=(k,v)=>{
  const stone=['#928E80','#988276','#777E7B'][v],cap=['#64655B','#6A4739','#415057'][v];
  const sides=[6,4,8][v],phase=Math.PI/sides;
  k.add(lathe([[.146,0],[.14,.043],[.113,.057],[.11,.069],[.076,.082],[.039,.093],[.042,.217],
    [.061,.246],[.105,.266],[.118,.298],[.087,.31],[0,.31]],sides,{phase}),stone,{top:'#B8B8A5'});
  k.add(lathe([[.078,.31],[.078,.441]],sides,{phase}),RICE_PAPER);
  for(let i=0;i<sides;i++){
    const a=i*TAU/sides+phase;
    k.add(rod(ray(a,.08,.31),ray(a,.08,.441),.014,4),stone);
  }
  k.add(lathe([[0,.44],[.134,.432],[.19,.459],[.196,.472],[.128,.484],[.074,.51],[.037,.544],[0,.544]],
    sides,{phase}),cap,{top:stone});
  k.add(lathe([[.047,.54],[.047,.551],[.031,.557],[.047,.572],[.041,.591],[.012,.61],[0,.637]],8),stone);
};

// Four roof corners sweep up above a double eave. Use an eight-point
// profile rather than extra roof meshes or a texture for every story.
function eave(k:Plant,y:number,w:number,roof:string,last:boolean){
  const tile=lathe([[0,0],[w*1.34,.016],[w*1.414,.046],[w*1.414,.066],[w*.824,.135],
    [last?0:w*.518,last?.282:.226]],8,{rib:1-1/Math.SQRT2}),p=tile.attributes.position;
  for(let i=0;i<p.count;i++){
    const r=Math.hypot(p.getX(i),p.getZ(i))/w;
    p.setY(i,p.getY(i)+.095*Math.max(0,(r-1)*2.4));
  }
  k.add(tile,'#602D27',{p:[0,y,0],r:[0,Math.PI/4,0],top:roof});
}

const garden_pagoda:Grow=(k,v)=>{
  const lacquer=['#C93B22','#93312E','#9C2820'][v],roof=['#26474D','#34615B','#414359'][v],gold='#F2AB32';
  k.crease=43;
  // These panels meet the horizontal beams. No internal caps needed.
  const panel=(w:number,h:number,d:number,color:string,x:number,y:number,z:number)=>{
    k.add(lathe([[Math.SQRT1_2,0],[Math.SQRT1_2,1]],4,{phase:Math.PI/4}),
      color,{p:[x,y,z],s:[w,h,d]});
  };
  k.box(.842,.086,.842,'#827469',{p:[0,.043,0],top:'#B4ABA1'});
  k.box(.757,.09,.757,'#B5A295',{p:[0,.119,0],top:'#DFCEC3'});
  for(let i=0;i<5;i++){
    const y=.164+i*.445,w=.631-i*.052,b=w*.522;
    panel(b*2,.324,b*2,RICE_PAPER,0,y,0);
    for(const x of [-b,b])for(const z of [-b,b])panel(.062,.342,.062,lacquer,x,y,z);
    k.box(b*2+.152,.092,b*2+.152,lacquer,{p:[0,y+.046,0],top:'#982B14'});
    k.box(b*2+.103,.033,b*2+.103,gold,{p:[0,y+.107,0]});
    panel(.043,.183,b*2+.04,lacquer,0,y+.1195,0);
    panel(b*2+.04,.183,.043,lacquer,0,y+.1195,0);
    panel(b*2+.166,.057,b*2+.166,lacquer,0,y+.28,0);
    eave(k,y+.326,w,roof,i===4);
  }
  k.add(lathe([[.064,2.526],[.049,2.62],[.018,2.668],[.013,2.89],[0,2.952]],5),gold);
  for(let i=0;i<4;i++)k.add(lathe([[0,0],[.058-i*.008,.013],[0,.029]],5),gold,{p:[0,2.664+.05*i,0]});
};

export const VALLEY_GARDENS:Record<(typeof BLOSSOM_BEDS|typeof BLOSSOM_AQUATICS|typeof BLOSSOM_ORNAMENTS)[number],Grow>={
  camellia:shrub(true),kerria:shrub(false),moss_phlox:carpet(false),baby_blue_eyes:carpet(true),
  forest_grass,anemone_bed:meadow(false),toad_lily:meadow(true),hosta,red_spider_lily,
  floating_heart,water_wisteria,stone_lantern,garden_pagoda,
};
