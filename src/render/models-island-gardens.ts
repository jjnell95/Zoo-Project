import type { ISLAND_BEDS, ISLAND_CORALS } from '../content/ids.ts';
import { ramp, rgb, type Plant } from './models-foliage.ts';
import type { Grow } from './models-trees.ts';
import { blade, lathe, orb, pipe, rod, TAU, type V3 } from './models-util.ts';
import { bloom, jade, ray, root } from './models-wild.ts';

const broad=(t:number)=>Math.sin(Math.PI*(.178+.822*t))**.549;
const heart=(t:number)=>Math.sin(Math.PI*(.338+.662*t))**.641;

function painted(begonia:boolean):Grow{
  const colors=begonia?['#4A6142','#972049','#5D3443','#316046']:['#6E8C2E','#C94129','#E88B19','#427130','#8D2327'];
  return (k,v,s,r)=>{
    for(let i=0;i<(begonia?10:14);i++){
      const a=i*2.4+v*.71,t=i/(begonia?10:14),l=(begonia?.262:.298)*(.76+.33*r()),
        base=ray(a,.062+r()*.04,(begonia?.089:.368)*t+.051),lift=(begonia?.79:1.53)-(begonia?.529:1.04)*t,
        crease=begonia?-.18:.191,fall=begonia?.397:1.47,w=begonia?.203:.119;
      k.add(rod(root,base,.009,4,.005),begonia?'#AB2B40':'#466631');
      k.sheet(blade(base,a,l,w,lift,fall,4,begonia?heart:broad,crease),colors[(i+v)%colors.length]);
      const inside=ray(a,0,.0035,base);
      k.sheet(blade(inside,a,l*.959,begonia?.132:.021,lift,fall*.95,3,begonia?heart:broad,crease),
        begonia?(i%2?'#AEBD8D':'#D77590'):i%2?'#FDEA41':'#FF9923');
      if(begonia)k.sheet(blade(ray(a,0,.006,base),a,l*.83,.053,lift,fall*.86,3,heart,crease),'#731733');
    }
  };
}

function lilies(ginger:boolean):Grow{
  const stalk=ginger?'#A23A2C':'#537934';
  return (k,v,s,r)=>{
    for(let i=0;i<11;i++){
      const a=i*2.4+v*.562,base=ray(a,.037,.027),
        lift=1.443-.74*i/11,len=.32+.26*r();
      k.sheet(blade(base,a,len,ginger?.124:.181,lift,1.16,5,broad,.193),['#246332','#68A73B','#4D943D','#92B435'][i%4]);
    }
    for(let i=0;i<3;i++){
      const a=i*2.4+v,h=.552-.084*i;
      const tip=ray(a,.066+.068*i,h);
      k.add(rod(root,tip,.016,5,.01),stalk);
      if(ginger){
        for(let j=0;j<11;j++){
          const t=j/11,at=ray(a,0,t*.1,tip);
          k.sheet(blade(at,j*2.4,.126-.063*t,.061,.19+1.13*t,-.47,2,broad,.34),['#C80A40','#F42854','#FF6A89','#FFB19C'][Math.floor(t*4)]);
        }
        k.add(orb(.032,5,3),'#FFA563',{p:ray(a,0,.114,tip)});
      }else{
        for(let j=0;j<4;j++){
          const p=ray(a+j*1.6,.034,.038*j,tip);
          k.bunch('bloom',p,.091,rgb(j%2?'#FFB005':'#FFE13F'),ray(a+j,1,.3),j);
          k.sheet(blade(p,a+j,.066,.056,.89,-.38,2,broad,.27),j%2?'#FFCE06':'#FF8B16');
        }
      }
    }
  };
}

const puya:Grow=(k,v,s,r)=>{
  for(let i=0;i<21;i++)k.sheet(blade(root,i*2.4+v,.231+.163*r(),.054,.491+i*.05,1.026,4,undefined,.39),
    ['#8AAC86','#35736C','#6E9280'][i%3]);
  const top:V3=[(v-1)*.045,.682,.03];
  k.add(rod(root,top,.018,6,.009),'#4D7356');
  for(let i=0;i<22;i++){
    const f=i/22,a=i*2.4+v,d=.132-.068*f,
      base:V3=[top[0]*(.6+.4*f),.388+.269*f,.024],q=ray(a,d,.049,base);
    k.add(rod(base,q,.015,4,.026),i%3?'#00B1BE':'#00878F');
    k.bunch('petal',q,.043,rgb(i%2?'#45EFF1':'#59CDC3'),ray(a,.8,.44),i);
  }
};

const paw:Grow=(k,v,s,r)=>{
  for(let i=0;i<22;i++)k.sheet(blade(root,i*2.4+v,.243+.113*r(),.024,.95+.51*r(),1.06,3),
    ['#63973A','#347040','#91BA3A'][i%3]);
  for(let i=0;i<6;i++){
    const a=i*2.4+v,tip=ray(a,.129+.059*r(),.306+.129*r());
    k.add(rod(root,tip,.008,4,.005),'#A3231B');
    for(let j=0;j<5;j++){
      const p=ray(a+j,.023+j*.014,.026*j,tip);
      k.add(rod(tip,p,.009,4,.015),'#E62820');
      k.bunch('petal',p,.028,rgb(j%2?'#BED533':'#98CA2D'),ray(a,1,.6),i,1.54);
    }
  }
};

const tiare:Grow=(k,v,s,r)=>{
  for(let i=0;i<6;i++){
    const a=i*2.4+v,tip=ray(a,.204-.026*i,.149+.041*i);
    k.add(rod(root,tip,.018,5,.009),'#547939');
    for(let j=0;j<5;j++){
      const dir=j*2.4+a,p=ray(dir,.054,-.041-.063*r(),tip);
      k.bunch('broad',p,.107,ramp(jade,.213+.57*r()),ray(dir,.85,.31),j);
    }
    bloom(k,tip,a,'#FFFDF3',.089,5,.38);
    k.bunch('petal',ray(a,0,.016,tip),.027,rgb('#FFDD44'),[0,1,0]);
  }
};

// Inshore corals. Keep the opening through the limestone clear of fans.
function fingers(k:Plant,p:V3,a:number,l:number,blue:boolean){
  const base=blue?'#235992':'#A9194B',high=blue?'#32CEE4':'#FF5289';
  const mid=ray(a,l*.068,l*.419,p),tip=ray(a,l*.34,l,p),d=l*.134;
  k.add(pipe([p,mid,tip],[d,d*.81,d*.23],5,.08),base);
  for(let j=0;j<4;j++){
    const dir=j*2.4+a,x=ray(a,l*.122*j*.523,l*(.237+.146*j),p),
      joint=ray(dir,l*.205,l*.142,x),end=ray(dir,l*.239,l*(.261+.107*Math.cos(j)),x);
    k.add(pipe([x,joint,end],[d*.657,d*.441,d*.227],4),high);
    k.bunch(blue?'petal':'bloom',end,l*.126,rgb(blue?'#7AEAFA':'#FFC4CA'),ray(dir,.63,.91),j);
  }
  k.bunch('bloom',tip,l*.107,rgb(blue?'#B0F8FF':'#FFACDF'),[0,1,0]);
}
function thicket(blue:boolean):Grow{
  return (k,v,s,r)=>{
    k.add(lathe([[.25,0],[.23,.064],[.128,.101],[0,.094]],9,{wob:.22,seed:v}),'#81575D');
    for(let i=0;i<6;i++){
      const a=i*2.4+v;
      fingers(k,ray(a,i?.151:.018,.044),a,i?.26+.164*r():.516,blue);
    }
  };
}

const gorgonian:Grow=(k,v,s,r)=>{
  k.add(rod(root,[0,.197,0],.049,6,.023),'#822144');
  for(let i=-4;i<=4;i++){
    const f=i/4,h=.76-.382*f*f+.031*r(),d=.41*f,x=(v-1)*.023;
    const pt=(t:number):V3=>[x*t+d*t*(2-t)+.029*Math.sin(t*12+i),.153+h*t,.017*Math.sin(t*7+i+v)];
    k.add(pipe([[0,.14,0],pt(.37),pt(.64),pt(1)],[.023,.017,.012,.006],4),'#DA2038');
    for(let j=0;j<5;j++){
      const p=pt(.273+.119*j),w=(j%2?-1:1)*(.052+.023*r()),end:V3=[p[0]+w,p[1]+h*.217,p[2]-.01];
      k.add(rod(p,end,.008,3,.004),'#FF4657');
      k.bunch('spray',end,.083,rgb(j%2?'#FF6B6A':'#F83845'),[.35,1,1],j,1.24);
      k.bunch('petal',end,.02,rgb('#FFDAB1'),[0,1,0],i+4);
    }
  }
};

const chalice:Grow=(k,v,s,r)=>{
  for(let i=0;i<5;i++){
    const a=i*2.4+v,p=ray(a,i?.189:.01,.02+i*.028),w=.149+.059*r();
    k.add(lathe([[.055,-.016],[.087,.032],[w,.089],[w*.903,.106],[w*.7,.084],[.041,.04],[0,.049]],
      11,{seed:812+i+v,wob:.18}),'#DB4368',{p});
    for(let j=0;j<9;j++){
      const d=j*TAU/9;
      k.bunch('petal',ray(d,w*.942,.104,p),.047,rgb(j%2?'#FF9718':'#FFD82D'),ray(d,.74,.65),j,.78);
      k.bunch('petal',ray(d,w*.45,.069,p),.026,rgb('#B0F07C'),ray(d,.74,.65),j);
    }
  }
};

const arch:Grow=(k,v,s,r)=>{
  const walk:V3[]=[[-.442,-.013,.023],[-.458,.256,.01],[-.372,.526,.002],[-.208,.634,.02],[.081,.675,.012],
    [.327,.552,-.042],[.418,.291,-.063],[.434,-.014,-.047]];
  k.dress(pipe(walk,[.191,.123,.154,.143,.114,.16,.126,.192],9,.162),
    (x,y,z,n)=>ramp(['#CFAD95','#976D67','#4C4258'],.43+.35*n+.117*Math.cos(x*25+y*35)));
  for(let i=0;i<2;i++){
    const d=i?1:-1;
    fingers(k,[.332*d,.619,.021],d*.71+v,.291+r()*.065,!!i);
    fingers(k,[.483*d,.107,.133],i+.5,.237,!i);
  }
  for(let i=0;i<24;i++){
    const p=walk[i%4+2],a=i*2.4+v,q=ray(a,.089,.067,p);
    k.bunch(i%2?'petal':'bloom',q,.088,rgb(['#C94488','#FFAE31','#FF7456'][i%3]),ray(a,1,.35),i);
  }
};

export const SHORE_GARDENS:Record<typeof ISLAND_BEDS[number]|typeof ISLAND_CORALS[number],Grow>={
  croton:painted(false),rex_begonia:painted(true),torch_ginger:lilies(true),canna:lilies(false),
  kangaroo_paw:paw,blue_puya:puya,tiare,cherry_coral:thicket(false),blue_coral:thicket(true),
  red_gorgonian:gorgonian,chalice_coral:chalice,reef_window:arch,
};
