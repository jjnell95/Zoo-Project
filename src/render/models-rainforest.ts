import type { Grow } from './models-trees.ts';
import { crown, ramp, rgb, shade, type Plant } from './models-foliage.ts';
import { lathe, needle, orb, pipe, rod, type Tones, type V3 } from './models-util.ts';
import { ray, root } from './models-wild.ts';

const emerald:Tones=['#96C752','#317844','#133C35'];
const lime:Tones=['#C5E059','#6CAB34','#225238'];
const wood='#806851', rootShadow='#584638';

/** A lattice of roots around the host. Short roots meet the bole and
 * the older ones reach the soil outside it, leaving open windows. */
const stranglerFig:Grow=(k,v,s,r)=>{
  const bend=(v-1)*.087;
  const trunk=(y:number):V3=>[.035*Math.sin(y*3)+bend*y*.5,y,.018*Math.sin(y*4)];
  k.add(pipe([root,trunk(.29),trunk(.74),trunk(1.33),trunk(1.78),trunk(2.197)],
    [.158,.113,.107,.147,.116,.039],7,.119),rootShadow);
  for(let i=0;i<6;i++){
    const a=i*2.4+v*.42, sign=i%2?1:-1,reach=.29+.226*r(),d=a+.47*sign;
    const snare=[ray(d,.049,.121,trunk(1.399)),ray(a,.172,.01,trunk(.985)),
      ray(a-.48*sign,.127,.04,trunk(.582)),ray(a,.204,.219),ray(d,reach*.77,.068),ray(d+.15,reach,.001)];
    k.add(pipe(snare,[.059,.046,.052,.069,.049,.01],3),i%3?wood:'#917052');
  }
  const lumps:number[][]=[];
  for(let j=0;j<5;j++){
    const a=j*2.4+v+.25*r(),stem=trunk(1.19+j*.108),h=1.458+j*.13+.082*r();
    const mid=ray(a,.24,h-.093),end=ray(a+.147,.382,h);
    k.add(pipe([stem,mid,end],[.066,.036,.014],4),wood);
    lumps.push([...end,.346+.038*r(),.328+.044*r()]);
    if(j%2===0){
      const foot=ray(a,.325,j===0?.04:.196+.527*r());
      k.add(pipe([mid,ray(a+.16,.291,h*.71),foot],[.023,.014,.007],4),rootShadow);
      k.add(needle(end,ray(a+.17,.379,h*.44),.0095),wood);
    }
  }
  lumps.push([bend,2.138,-.028,.419,.418]);
  crown(k,emerald,lumps,93+v,5,{leaf:'fig',size:.247,dense:.612,flat:.969});
  // Small figs are borne along the wood beneath the canopy.
  for(let j=0;j<5;j++){
    const y=.82+.037*j,a=j*2.4;
    k.add(orb(.022,4,2),j%3?'#A05236':'#C39536',{p:ray(a,.12,0,trunk(y))});
  }
};

// Each of the long pleated fronds grows from the same dark cup.
// Outside fronds arch down, the centre is a paler, unfolding crozier.
const nestFern:Grow=(k,v,s,r)=>{
  k.add(lathe([[.076,0],[.058,.05],[.032,.064],[.013,.053]],7,{wob:.42,seed:v}),'#403522');
  for(let j=0;j<15;j++){
    const a=j*2.4+.23*r()+v,f=(j+.4)/15,len=.342-.239*f,up=.569-.119*(1-f)+.064*r();
    const w=.063-.029*f;
    const line=(t:number)=>ray(a,.021+len*(.38*t+.62*t*t),.027+up*(t-(1-f)*.871*t*t*t));
    k.bladeSurface('solid',6,2,(q,t)=>{
      const rib=line(t),edge=w*(.053+.968*Math.sin(t*3.136)**.61)*(1+.181*Math.sin(21*t+q));
      return ray(a+1.57,q*edge,q*q*(.012+.008*Math.cos(t*25+j)),rib);
    },ramp(emerald,.063+.29*r()),ramp(lime,.52+.45*f));
    if(j%2===0)k.add(pipe([line(0),line(1/3),line(2/3),line(1)],[.0036,.0026,.002,.0004],3),'#A8CA50');
  }
  k.add(pipe([[0,.079,0],[.02,.274,.002],[.034,.347,.002],[.062,.359,.003],[.07,.333,.002]],
    [.009,.008,.01,.014,.008],4),'#BFDB5A');
};

/** Pigmented flower bracts overlap in a spiral. */
function gingerSpike(k:Plant,p:V3,rot:number,scale:number){
  for(let i=0;i<14;i++){
    const t=i/14,a=i*2.4+rot,w=.046*(1-.74*t)*scale;
    const start=ray(a,.006*scale,t*.138*scale,p),mid=ray(a,w*.84,.028*scale,start),tip=ray(a,w*.57,.081*scale,start);
    k.frond('solid',[start,mid,ray(a,.81*w,.056*scale,start),tip],[w*.24,w*.87,w*.63,.001],rgb('#96122A'),
      {n:ray(a,.76,.34),tip:rgb(i%3?'#FF483F':'#FF8266')});
  }
}
const redGinger:Grow=(k,v,s,r)=>{
  for(let j=0;j<4;j++){
    const a=2.4*j+v,h=.377+.21*r(),d=.077+.036*j;
    const stem=(t:number)=>ray(a,d*(.48+.66*t),h*t);
    k.add(rod(stem(0),stem(1),.014,5,.008),'#529246');
    for(let i=0;i<6;i++){
      const dir=a+(i%2?1:-1)*1.22+.26*r(),p=stem(.153+.133*i),len=.147+.045*r();
      k.bladeSurface('solid',3,2,(q,t)=>{
        const at=ray(dir,t*len,len*t*(1.06-.731*t),p);
        return ray(dir+1.57,q*(.003+.047*Math.sin(3.14*t)),q*q*.019,at);
      },ramp(emerald,.097+r()*.25),ramp(emerald,.41+.32*r()));
    }
    if(j<2)gingerSpike(k,stem(.96),a,h*1.79);
  }
};

// Pale copper veins across dark velvet leaves. The flower spikes are
// kept fine and relatively sparse so the plant reads even in deep shade.
const jewelOrchid:Grow=(k,v,s,r)=>{
  for(let i=0;i<3;i++){
    const a=i*2.4+v,base=ray(a,.148*Math.sqrt(i/2),.001);
    for(let j=0;j<6;j++){
      const dir=a+j*2.4,len=.074+.061*r(),h=.157-j*.018;
      const at=(u:number,t:number)=>{
        const vein=ray(dir,len*t,.003+h*(1.383*t-.678*t*t),base);
        return ray(dir+1.57,u*(.005+.039*Math.sin(t*3.03)),.013*u*u,vein);
      };
      k.bladeSurface('solid',4,2,at,rgb('#482533'),rgb(j%2?'#376F56':'#346154'));
      const vein=(q:number,t:number)=>ray(dir,.0,.0022,at(q,t));
      k.frond('solid',[vein(0,0),vein(0,.25),vein(0,.5),vein(0,.75),vein(0,.972)],
        .002,rgb('#C06C4C'),{tip:rgb('#EFC684')});
      for(const side of [-1,1])
        k.frond('solid',[vein(0,.5),vein(side*.62,.74)],.0014,rgb('#B4946D'));
    }
    if(i%2)continue;
    const tip=ray(a,.068,.231+.041*r(),base);
    k.add(rod(base,tip,.005,4,.003),'#936045');
    for(let j=0;j<8;j++){
      const dir=a+j*2.4;
      k.bunch('bloom',ray(dir,.014,-.101+j*.014,tip),.022,
        shade(rgb('#FDF3DC'),.873+r()*.15),ray(dir,.55,1),j%4,.96);
    }
  }
};
export const RAINFOREST_PLANTS={strangler_fig:stranglerFig,birds_nest_fern:nestFern,red_ginger:redGinger,jewel_orchid:jewelOrchid};
