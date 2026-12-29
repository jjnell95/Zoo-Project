// Orchard crowns, thickets, edible carpets and the transition into water.
// All dimensions before scaling are in habitat tiles.
import type { WILD_GARDEN } from '../content/ids.ts';
import { by, wood, type Grow } from './models-trees.ts';
import { crown, ramp, rgb } from './models-foliage.ts';
import { blade, orb, pipe, rod, TAU, type Tones, type V3 } from './models-util.ts';
import { bloom, fall, foliage, frost, jade, lime, ray, root, rosette, sage, straw } from './models-wild.ts';

const orchard:Tones=['#B8CA55','#628733','#254C33'];
const plum:Tones=['#E4845B','#96323B','#462238'];
const foliageBlue:Tones=['#9ABE81','#437958','#163D31'];

const fruitTree={
  // bark, branch point, low and high crowns, span of the branches,
  // radius and rise of the separate sprays, fruit, leaf and usual tones
  crabapple:['#705040',.349,.621,1.004,.319,.259,.246,'#D63426','small',orchard],
  persimmon:['#524236',.533,.824,1.37,.293,.255,.317,'#FF8B28','broad',jade],
  guava:['#A96842',.222,.54,.813,.27,.212,.206,'#F0D251','fig',foliageBlue],
  marula:['#947361',.661,1.214,1.48,.424,.32,.265,'#F3D16A','compound',orchard],
  mulberry:['#70503D',.392,.707,1.158,.35,.315,.379,'#551733','broad',jade],
  mesquite:['#614236',.322,.741,1.083,.394,.277,.207,'#DDA34B','compound',sage],
} as const;
function orchardTree(id:keyof typeof fruitTree):Grow{
  const [bark,fork,low,high,width,spread,hue,fruit,leaf,color]=fruitTree[id];
  const arid=id==='mesquite',broad=id==='marula',evergreen=id==='guava';
  return (k,v,s,r)=>{
    const r0=broad?.099:arid?.067:evergreen?.063:.073,lean=(v-1)*.106;
    const base:V3=[lean,fork,-.03],leaves:number[][]=[];
    for(let i=0;i<6;i++){
      const a=i*2.4+v;
      const radius=i===5?.069:width*(.74+r()*.248);
      const y=i===5?high:low+(high-low)*((i%3)*.262+r()*.221);
      const pos=ray(a,radius,y);
      leaves.push([...pos,spread*(.85+r()*.27),hue*(.947+r()*.117)]);
      // A few sprays below the canopy put fruit on the silhouette.
      if(s==='winter'&&!evergreen&&!broad&&!arid){
        const p=ray(a,spread*.55,hue*.51,pos);
        k.add(rod(pos,p,.009,3,.003),bark);
        k.add(rod(ray(a,spread*.334,hue*.267,pos),ray(a+.61,spread*.555,hue*.45,pos),.006,3,.002),bark);
        continue;
      }
      if(i===5)continue;
      for(let j=-1;j<2;j++){
        const b=a+j*1.24;
        const p=ray(b,spread*(.88+.084*r()),hue*(r()*.82-.48),pos);
        k.bunch(leaf,p,.098,ramp(color,.3+.4*r()),ray(b,.86,.27),i+j+1);
        if(s==='spring'&&!evergreen&&!broad){
          k.bunch('bloom',p,.109,rgb(id==='crabapple'?'#FFD5D6':'#FFEAB2'),ray(b,.737,.634),i);
        }else if(arid){
          k.frond('ribbon',[p,ray(b,.032,-.06,p),ray(b,.043,-.123,p)],.021,rgb(fruit));
        }else{
          k.mark('small',()=>k.add(orb(broad?.034:.028,5,2),fruit,
            {p:ray(b,.023,-.043,p),s:[1,id==='mulberry'?1.65:1,1]}));
        }
      }
    }
    wood(k,bark,[root,[.005,.1,-.01],[lean*.47-.024,fork*.643,.013],base,ray(0,.026,high-fork,base)],
      [r0,r0*.82,r0*.76,r0*.536,.013],base,leaves,broad?.045:.029,{roots:3,seg:7,sag:arid?.1:.058,seed:v});
    const tones:Tones=[...color];
    const season=evergreen?tones:broad||arid?by(s,lime,tones,tones,straw):by(s,lime,tones,id==='persimmon'?plum:fall,frost);
    const bare=s==='winter'&&!evergreen&&!arid&&!broad;
    crown(k,season,leaves,v+width*100,5,{size:spread*.673,dense:bare?.36:.743,leaf:bare?'winter':leaf});
  };
}

const bushes={
  blackberry:[.36,'#431B36','#B72C38',jade],gooseberry:[.45,'#D4D957','#E8823D',lime],
  blueberry:[.56,'#496AA2','#919BD5',foliageBlue],buckthorn:[.63,'#FF801B','#F9AB17',sage],
  calafate:[.56,'#332957','#68649F',jade],
  buffaloberry:[.45,'#D5302B','#E57739',sage]
} as const;
function berries(id:keyof typeof bushes):Grow{
  return (k,v,s,r)=>{
    const [height,fruit,tint,summer]=bushes[id];
    const spread=id==='blackberry',silver=id==='buckthorn'||id==='buffaloberry';
    const leaves=by(s,lime,summer,id==='blueberry'?plum:silver?sage:fall,frost);
    const leaf=silver?'willow':id==='blackberry'?'compound':'small';
    const brown='#7D4F3D';
    for(let i=0;i<7;i++){
      const a=v+i*2.4+r()*.31,h=height*(1-.063*i);
      const length=.069+i*.033;
      const path=(t:number)=>ray(a,t*length,h*t*(1+(spread?.9:.118)-(spread?1.21:.163)*t));
      k.add(pipe([root,path(.48),path(.75),path(1)],[.011,.008,.006,.002],4),brown);
      for(let j=0;j<6;j++){
        const b=a+(j%2?1:-1)*1.103+r()*.182;
        const u=.282+j*.114;
        const p=path(u);
        const q=ray(b,.062+.014*r(),.029+r()*.049,p);
        k.frond(leaf,[p,q,ray(b,.028,-.019,q)],.076,ramp(leaves,.29+r()*.32),{tip:ramp(leaves,.51+.343*r())});
        k.bunch(leaf,q,.065,ramp(leaves,.397+r()*.403),ray(b,.8,.82),i+j);
        if(j===1||j===4){
          if(s==='spring'||s==='winter'){
            if(s==='spring')k.bunch('bloom',q,.059,rgb(id==='calafate'?'#FFD133':'#FFEEE3'),ray(b,.642,.43),v);
          }else{
            const place=ray(b,.024,-.04,q);
            k.add(orb(spread?.019:.017,5,2),r()<.58?fruit:tint,{p:place,s:[1,spread?1.58:1,1]});
            if(silver||id==='blueberry')k.bunch('puff',ray(a,.01,.018,place),.036,rgb(tint),ray(b,.8,.46),j);
          }
        }
      }
      k.bunch(leaf,path(.65),.117,ramp(leaves,.23+r()*.16),ray(a,.76,.51),i);
    }
  };
}

function runners(id:'tsamma'|'wild_strawberry'|'bearberry'|'red_clover'|'resurrection_fern'):Grow{
  return (k,v,s,r)=>{
    const melon=id==='tsamma',fern=id==='resurrection_fern',red=id==='red_clover',winter=s==='winter'&&!fern&&!melon;
    const leaf=melon?'maple':fern?'fern':red?'compound':'broad';
    const tone=fern?jade:melon?sage:foliage(s,id==='bearberry'?foliageBlue:orchard);
    for(let i=0;i<6;i++){
      const a=i*2.4+v,length=.184+r()*.094;
      const p=ray(a,length,.013);
      k.frond('strand',[root,ray(a+.33,length*.56,.024),p],.011,ramp(tone,.36));
      const end=i===0?root:p;
      for(let j=0;j<7;j++){
        const b=2.4*j+i+r()*.23,h=(fern?.106:melon?.056:.078)*(.72+.451*r());
        const q=ray(b,.037,h,end);
        k.frond(leaf,[end,q,ray(b,fern?.11:.041,(fern?.021:-.016)+r()*.036,q)],fern?.052:.059,
          ramp(tone,.24+.235*r()),{tip:ramp(tone,.576+.364*r())});
      }
      if(melon&&i%2){
        const m=ray(a+.88,.036,-.005,end);
        k.add(orb(.062,9,5),'#728A39',{p:m,s:[1.09,.95,1.09]});
        for(let j=0;j<5;j++){
          const b=j*TAU/5;
          k.frond('ribbon',[ray(b,.034,.012,m),ray(b,.069,.057,m),ray(b,.039,.106,m)],.011,rgb('#B9C752'));
        }
      }else if(red){
        const tip=ray(a,.023,.12+r()*.041,end);
        k.add(rod(end,tip,.004,3),tone[1]);
        k.bunch('puff',tip,.056,rgb(winter?'#DDCBAB':i%2?'#FA98B2':'#CD3A69'),ray(a,.38,.86),i);
      }else if(!fern&&!winter&&!melon){
        const q=ray(a,.037,.067,end);
        if(s==='spring')bloom(k,q,a,'#FFF5DA',.037,5,.23);
        else{
          k.add(orb(.023,6,3),'#E23427',{p:q,s:[1,id==='bearberry'?1:1.278,1]});
          k.bunch('small',ray(a,0,.048,q),.022,ramp(tone,.57),ray(a,.771,.362),v);
        }
      }
    }
  };
}

function grass(id:'coiron'|'blue_grama'|'cordgrass'|'red_oat'|'fountain_grass'):Grow{
  return (k,v,s,r)=>{
    const tussock=id==='coiron',shore=id==='cordgrass',brush=id==='fountain_grass',blue=id==='blue_grama';
    const tone=by(s,shore?jade:lime,blue?sage:shore?orchard:straw,straw,shore?straw:frost);
    const plume=tussock?'#EFE1A0':blue?'#986536':brush?'#F1D7A6':shore?'#B79F56':'#B33F2F';
    for(let i=0;i<4;i++){
      const a=v+TAU*i/4,p=ray(a,i===0?0:.122+r()*.034,.001);
      rosette(k,r,tussock?20:13,tussock?.12:.164,tussock?.245:shore?.413:.338,tussock?.022:shore?.039:.033,tone,'grass',p);
      for(let j=0;j<5;j++){
        const b=j*2.4+i*.871,h=tussock?.235+r()*.083:.28+r()*.169;
        const tip=ray(b,.052+.075*r(),h,p);
        k.frond('strand',[p,ray(b,.016,h*.665,p),tip],.008,ramp(tone,.367));
        if(tussock){
          k.frond('plume',[tip,ray(b,.025,.043,tip),ray(b,.052,.078,tip)],.019,rgb(plume));
        }else if(blue){
          // One-sided combs, held almost flat.
          k.frond('plume',[tip,ray(b,.049,.011,tip),ray(b,.097,-.021,tip)],.034,rgb(plume));
        }else if(!shore){
          k.frond(brush?'puff':'plume',[tip,ray(b,.04,.056,tip),ray(b,.111,.083,tip)],[.018,.037,.015],
            rgb(plume),{tip:rgb(brush?'#FFEFCA':'#D78750')});
        }else{
          for(let m=0;m<3;m++)k.frond('strand',[tip,ray(b+m,.034,.074-.012*m,tip)],.014,rgb(plume));
        }
      }
    }
  };
}

const bracken:Grow=(k,v,s,r)=>{
  const tone=foliage(s,orchard);
  for(let i=0;i<9;i++){
    const a=v+i*2.4,d=.22+r()*.104,h=.304+r()*.123;
    const path=(t:number)=>ray(a,d*t*t,h*t*(2.42-t*1.647));
    k.frond('strand',[root,path(.36),path(.7),path(1)],.014,ramp(tone,.48));
    for(const side of [-1,1])for(let j=0;j<5;j++){
      const q=path(.449+.106*j),run=.143-.023*j,b=a+side*(1.05-j*.11);
      k.frond('fern',[q,ray(b,run*.5,.024,q),ray(b,run,.017-j*.005,q)],
        run*.48,ramp(tone,.27+.28*r()),{tip:ramp(tone,.763+.118*r())});
    }
  }
};

const jack:Grow=(k,v,s,r)=>{
  for(let i=0;i<3;i++){
    const a=i*2.094+v,b=ray(a,.107,.008);
    const p=ray(a,.014,.23+.058*r(),b);
    k.add(rod(b,p,.007,4,.005),'#749636');
    for(let j=-1;j<=1;j++){
      const d=a+j*1.21;
      k.frond('fig',[p,ray(d,.086,.033,p),ray(d,.177,-.025,p)],.092,
        rgb('#346238'),{tip:rgb('#91B850')});
    }
    const joint=ray(a+.591,.019,.146,b);
    k.add(rod(b,joint,.007,4,.013),'#53622E');
    k.add(rod(joint,ray(a,0,.064,joint),.011,5,.007),'#592036');
    for(let j=0;j<7;j++){
      const d=a+j*.548;
      const leaf=ray(d,.03,.087,joint);
      k.frond('ribbon',[joint,ray(d,.023,.031,joint),leaf,ray(a,.063,-.024,leaf)],
        .016,rgb(j%2?'#6F2537':'#B6BA59'));
    }
  }
};

const meadowFlower:Grow=(k,v,s,r)=>{
  rosette(k,r,24,.244,.171,.073,foliage(s,sage),'willow');
  for(let i=0;i<6;i++){
    const a=v+i*2.4,p=ray(a,.08+.139*r(),.176+.117*r());
    k.add(rod(root,p,.004,3,.002),'#688347');
    if(s==='winter'){k.bunch('tuft',p,.034,rgb('#B68858'),ray(a,.4,.91),i);continue;}
    for(let j=0;j<9;j++){
      const d=a+TAU*j/9;
      const base=ray(d,.01,.007,p);
      k.frond('petal',[base,ray(d,.033,.004,base),ray(d,.05,.013,base)],.025,
        rgb('#B7321E'),{tip:rgb('#FFCD24')});
    }
    k.add(orb(.022,7,3),'#833420',{p,s:[1,.71,1]});
  }
};

const lavender:Grow=(k,v,s,r)=>{
  rosette(k,r,18,.17,.113,.063,foliage(s,foliageBlue),'broad');
  for(let i=0;i<6;i++){
    const a=i*2.4+v,p=ray(a,.108,.18+r()*.031);
    k.add(rod(root,p,.005,4,.003),'#698148');
    for(let j=0;j<7;j++){
      const b=a+j*2.4,q=ray(b,.103-.011*j,.066+.013*j,p);
      k.frond('strand',[p,q],.009,rgb('#80913D'));
      k.bunch('umbels',q,.057,rgb(s==='winter'?'#CBAD84':j%2?'#D5ABF2':'#935BCE'),ray(b,.541,.9),j);
    }
  }
};

const glasswort:Grow=(k,v,s,r)=>{
  const tone=s==='autumn'?plum:s==='winter'?straw:lime;
  for(let i=0;i<12;i++){
    const a=v+i*2.4,p=ray(a,.027+i*.014,0);
    const h=.096+r()*.087,axis=(t:number)=>ray(a,.094*t**1.54,h*t,p);
    k.add(pipe([p,axis(.326),axis(.58),axis(.81),axis(1)],[.014,.011,.015,.01,.006],4),tone[1]);
    for(let j=0;j<4;j++){
      const b=a+(j%2?1:-1)*1.34,q=axis(.35+.113*j);
      k.frond('bladder',[q,ray(b,.027,.041,q),ray(b,.031,.055,q)],.021,
        ramp(tone,.251+.235*r()),{tip:ramp(tone,.794)});
    }
  }
};

const rush:Grow=(k,v,s,r)=>{
  for(let i=0;i<32;i++){
    const a=i*2.4+v,p=ray(a,.21*Math.sqrt(i/32),.001);
    const h=(.23+r()*.168)*(1.316-.018*i),point=(t:number)=>ray(a,t*(.039+.002*i),t*h,p);
    k.frond('ribbon',[p,point(.56),point(1)],[.013,.011,.009],rgb('#285635'),{tip:rgb('#93B672')});
    for(let j=1;j<5;j++)k.frond('ribbon',[point(j*.189),point(j*.189+.022)],.014,rgb('#3C3020'));
    if(i%2)k.frond('plume',[point(.971),point(1.066)],.017,rgb('#8E6C3C'));
  }
};

function marsh(id:'golden_club'|'arrowhead'):Grow{
  return (k,v,s,r)=>{
    const gold=id==='golden_club';
    const tone=foliage(s,gold?foliageBlue:jade);
    for(let i=0;i<13;i++){
      const a=i*2.4+v,h=(.308-.0124*i)*(.879+r()*.25);
      const p=ray(a,.014*i,h*.763),tip=ray(a,.125,h*.498,p);
      k.add(rod(root,p,.006,3,.004),tone[1]);
      if(gold)k.frond('broad',[p,ray(a,.036,h*.493,p),tip],.071,ramp(tone,.34),{tip:ramp(tone,.834)});
      else{
        for(const side of [-1,1]){
          const heel=ray(a+side*1.446,.065,-.051,p);
          k.frond('willow',[heel,ray(a+side*.515,.051,.034,p),tip],[.013,.057,.005],
            ramp(tone,.306+.349*r()),{tip:ramp(tone,.726)});
        }
      }
    }
    for(let i=0;i<3;i++){
      const a=i*2.094+v,p=ray(a,.101,.264+r()*.036);
      k.add(rod(root,p,.006,4,.004),'#8FB35B');
      if(gold){
        k.add(rod(p,ray(a,.01,.033,p),.013,6),'#FFF7CF');
        k.add(rod(ray(a,.01,.033,p),ray(a,.02,.094,p),.013,6,.008),'#FFCA20');
      }else{
        for(let j=0;j<3;j++)bloom(k,ray(a+2.4*j,.025,-j*.041,p),a+j,'#FFFFF1',.031,3,.25);
      }
    }
  };
}

function rosettes(id:'frogbit'|'water_hawthorn'):Grow{
  const floating=id==='frogbit';
  return (k,v,s,r)=>{
    const tone=floating?lime:orchard;
    for(let i=0;i<(floating?5:3);i++){
      const a=i*2.4+v,p=ray(a,i?.166:0,.002);
      for(let j=0;j<7;j++){
        const b=j*2.4+a,q=ray(b,floating?.077:.147,.006+.018*r(),p);
        if(floating){
          // Broad outer leaves keep the raft visible at park scale.
          const size=j%3===1?.071:.049;
          k.add(orb(size,9,2),j%2?'#82B84B':'#56933B',{p:ray(b,.068,.006,p),s:[1,.15,1]});
        }else k.frond('broad',[p,ray(b,.07,.007,p),q],.052,ramp(tone,.238+r()*.36),{tip:ramp(tone,.77)});
      }
      if(floating&&i%2)continue;
      const q=ray(a,.016,floating?.039:.067,p);
      k.add(rod(p,q,.005,3),'#8AB538');
      if(floating)bloom(k,q,a,'#FFFCEF',.032,3,.382);
      else for(const side of [-1,1]){
        const tip=ray(a+side*1.53,.066,.048,q);
        k.add(rod(q,tip,.004,3),'#617029');
        for(let j=0;j<4;j++){
          const pos=ray(a+side*1.53,.015*j,.011*j,q);
          k.frond('petal',[pos,ray(a+side*.921,.02,.035,pos)],.022,rgb('#FFFFE8'));
          k.bunch('puff',ray(a,.005,.015,pos),.01,rgb('#542F32'),ray(a,.75,.74),j);
        }
      }
    }
  };
}

export const WILD_BEDS:Record<typeof WILD_GARDEN[number]|'coiron'|'calafate',Grow>={
  coiron:grass('coiron'),calafate:berries('calafate'),
  crabapple:orchardTree('crabapple'),persimmon:orchardTree('persimmon'),marula:orchardTree('marula'),
  guava:orchardTree('guava'),mulberry:orchardTree('mulberry'),mesquite:orchardTree('mesquite'),
  blackberry:berries('blackberry'),gooseberry:berries('gooseberry'),blueberry:berries('blueberry'),
  buckthorn:berries('buckthorn'),buffaloberry:berries('buffaloberry'),tsamma:runners('tsamma'),
  bearberry:runners('bearberry'),red_clover:runners('red_clover'),wild_strawberry:runners('wild_strawberry'),
  resurrection_fern:runners('resurrection_fern'),jack_in_pulpit:jack,bracken,blanket_flower:meadowFlower,
  fountain_grass:grass('fountain_grass'),blue_grama:grass('blue_grama'),red_oat:grass('red_oat'),
  cordgrass:grass('cordgrass'),sea_lavender:lavender,glasswort,scouring_rush:rush,
  arrowhead:marsh('arrowhead'),golden_club:marsh('golden_club'),frogbit:rosettes('frogbit'),water_hawthorn:rosettes('water_hawthorn'),
};
