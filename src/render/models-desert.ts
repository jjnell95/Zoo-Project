// Southern African dry wood, dunes and a long-lived resident of the Namib.
import { bark, by, type Grow } from './models-trees.ts';
import { blend, crown, ramp, rgb } from './models-foliage.ts';
import { lathe, needle, pipe, rod, TAU, type Tones, type V3 } from './models-util.ts';
import { ray, root, sage, straw } from './models-wild.ts';

const camelThorn:Grow=(k,v,s,r)=>{
  k.round(93);
  const draw=bark('#62473B',1.46,.21),spread=.16*(v-1),
    fork:V3=[spread*.36,.636,.062],second:V3=[-.083,.87,-.046];
  k.dress(pipe([root,[.039,.26,.016],fork,second,[.085,1.17,-.014]],
    [.139,.084,.081,.048,.023],7,.11),draw);
  for(let i=0;i<5;i++){
    const a=i*2.4+v;
    k.dress(pipe([[.028,.156,.008],ray(a,.133,.042),ray(a+.185,.262,.001)],[.05,.04,.003],4),draw);
  }
  // Flat sprays sit at unequal heights on spreading, angular boughs.
  const crowns:number[][]=[];
  for(let j=0;j<7;j++){
    const a=j*2.4+.17*r()+v,start=j<5?fork:second,h=1.04+.101*r()+.017*j;
    const tip=ray(a,j<5?.551:.247,h),hip=ray(a+.21,.204,h-.189),crook=ray(a-.11,.331,h-.159);
    k.dress(pipe([start,hip,crook,tip],[.048,.033,.021,.006],4),draw);
    k.dress(needle(hip,ray(a+.72,.386,h-.016),.023),draw);
    crowns.push([...tip,.292+.066*r(),.132+.024*r()]);
    if(j%2===0){
      k.add(needle(crook,ray(a+.92,.065,-.08,crook),.01),'#E7D6A0');
      k.add(needle(crook,ray(a-.31,.074,.024,crook),.008),'#E7D6A0');
    }
  }
  const colors=by<Tones>(s,['#BECD64','#7C9F47','#395837'],['#9BB451','#667E3C','#314B30'],
    ['#D3AE45','#917A30','#4D522A'],['#B19F5B','#7A7844','#404C2E']);
  crown(k,colors,crowns,751+v,5,{leaf:'thorn',size:.175,dense:.619,flat:.69});
  if(s==='spring')for(let i=0;i<19;i++){
    const [x,y,z]=crowns[i%crowns.length],a=i*2.4;
    k.bunch('bloom',ray(a,.19,.051,[x,y,z]),.048,rgb('#FFE05C'),ray(a,.81,.62),i%4,.96);
  }
};

// The only two true leaves keep growing from opposite grooves for
// centuries. Wind splits each into twisting straps, dead at the ends.
const welwitschia:Grow=(k,v,s,r)=>{
  k.round(89);
  k.add(lathe([[.121,0],[.128,.053],[.076,.107],[.039,.116],[0,.087]],8,
    {seed:v,wob:.218,stagger:true}),'#846242');
  for(const side of [0,1]){
    const dir=.36+v*.74+side*Math.PI;
    for(let i=0;i<5;i++){
      const q=i-2,angle=dir+.45*q,len=.247+r()*.127,bend=(r()-.51)*1.372,
        peak=.066+r()*.115,phase=r()*TAU,drift=.31*r()-.158;
      const base=ray(dir+1.57,.036*q,.082);
      const point=(u:number,t:number)=>{
        const a=angle+drift*t+bend*t*t;
        const h=.024+(.086+peak*Math.sin(t*Math.PI*1.27))*(1-.81*t)+.05*Math.sin(8*t+phase)*t;
        const origin=ray(a,(.034+t*len)*(1+.078*Math.sin(t*8)),Math.max(.022,h)-base[1],base);
        const roll=t*2.17*Math.cos(phase+4*t),w=(.021+.027*Math.sin(t*2.7))*(1-.3*t);
        return ray(a+1.57,u*w*Math.cos(roll),u*w*Math.sin(roll)+.005*u*u,origin);
      };
      const hue=ramp(sage,.203+.45*r());
      k.bladeSurface('solid',8,2,point,hue,blend(hue,rgb('#BC8E43'),.497));
      // Curl the very ends towards the sand.
      const end=point(0,1);
      k.frond('ribbon',[end,ray(angle+bend,.038,.011,end),ray(angle+bend,.061,-.01,end)],
        [.022,.019,.009],rgb('#C69A5D'),{tip:rgb('#926438')});
    }
  }
  for(let i=0;i<5;i++){
    const a=i*2.4+v,tip=ray(a,.063,.182+.089*r());
    k.add(rod([0,.09,0],tip,.007,4,.004),'#948447');
    k.add(lathe([[.012,0],[.016,.024],[0,.052]],5),s==='spring'?'#BF432B':'#B8813C',{p:tip});
  }
};

const desertRose:Grow=(k,v,s,r)=>{
  k.round(104);
  const draw=bark('#B99871',.576,.097);
  k.dress(pipe([root,[.027,.078,0],[.011,.163,.023],[.045,.256,.024],[.04,.382,.023]],
    [.117,.128,.104,.052,.026],8,.13),draw);
  for(let i=0;i<6;i++){
    const a=i*2.4+v,p=ray(a,.173+.056*r(),.344+.195*r());
    k.dress(pipe([[.019,.159,.01],ray(a+.346,.082,.214),ray(a+.147,.147,.274),ray(a,.169,.321),p],
      [.051,.041,.03,.024,.013],6),draw);
    for(let j=0;j<8;j++){
      const d=j*2.4+a,u=.033+.047*r();
      k.frond('solid',[p,ray(d,.067,u*.724,p),ray(d,.094,u,p)],[.003,.024,.009],rgb('#164331'),
        {tip:rgb('#799541'),n:ray(d,.461,1)});
    }
    if(s==='winter')continue;
    const throat=ray(a,.025,.042,p);
    k.add(pipe([p,ray(a,.012,.021,p),throat],[.005,.01,.019],5),'#FFE3B9');
    for(let j=0;j<5;j++){
      const d=j*TAU/5+a;
      k.frond('solid',[throat,ray(d,.035,.017,throat),ray(d,.058,.021,throat),ray(d,.067,.014,throat)],
        [.009,.029,.024,.004],rgb('#FFF3C9'),{tip:rgb(i%2?'#FD3867':'#D4264F'),n:ray(d,.554,1)});
    }
  }
};

const duneGrass:Grow=(k,v,s,r)=>{
  const tone=s==='spring'?sage:straw;
  for(let i=0;i<86;i++){
    const a=i*2.4+v,tilt=(i+1)/87,len=.116+.152*tilt,h=.348-.186*tilt+.054*r();
    const at=(t:number):V3=>{
      const p=ray(a,(.129+t*t)*len,h*t*(1.137-.551*tilt*t));
      p[0]+=.079*t*t+.039*t**3;
      return p;
    };
    k.frond('solid',[at(0),at(.294),at(.522),at(.746),at(1)],[.006,.006,.005,.003,.00068],ramp(tone,.172+.31*r()),
      {n:ray(a,.856,.57),tip:ramp(tone,.57+.413*r())});
    if(i<14){
      const tip=ray(.277,.081,.058,at(.921));
      k.frond('plume',[at(.782),at(1),tip],[.009,.029,.019],rgb('#D8AB69'),{tip:rgb('#F6EDBF')});
    }
  }
};

export const DESERT_PLANTS={camel_thorn:camelThorn,welwitschia,desert_rose:desertRose,dune_grass:duneGrass};
