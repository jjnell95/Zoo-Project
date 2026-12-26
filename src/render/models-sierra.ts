// From the fog belt to the tree line. Branches and root flares are solid
// up close. At a distance foliage stays in sprays about a persistent bole.
import type { SIERRA_PLANTS } from '../content/ids.ts';
import { bark, by, type Grow } from './models-trees.ts';
import { blend, ramp, rgb, shade, type Plant } from './models-foliage.ts';
import { blade, facet, lathe, needle, orb, pipe, rod, TAU, type Tones, type V3 } from './models-util.ts';
import { bloom, fall, ray, root, sage } from './models-wild.ts';

const cone:Tones=['#91AF6D','#326647','#113E36'];
const deep:Tones=['#8AB674','#38735C','#133E3B'];
const gold:Tones=['#F2CC71','#B8461E','#6C232A'];

/** Longitudinal furrows pick up the light on the uphill side of a root.
 * A few charred seams widen into a fire scar near ground level. */
function giant(kind:'coast'|'sierra'|'snag'):Grow {
  const coast=kind==='coast', snag=kind==='snag', high=coast?5.6:snag?2.7:4.55;
  return (k,v,s,r)=>{
    const w=coast?.194:snag?.218:.274,lean=(v-1)*.104;
    const trunk=(t:number):V3=>[lean*t*t,t*high,.045*Math.sin(t*5)*t];
    const color=rgb(snag?'#9F8265':coast?'#874E39':'#A15D40');
    const wood=(x:number,y:number,z:number,up:number)=>{
      const a=Math.atan2(z,x)+v;
      const split=Math.sin(a*9+y*.49)*.18+.1*Math.cos(a*17-y*.83);
      const scar=Math.max(0,Math.cos(a+.83)*1.68-.69-y*.45);
      return shade(color,(.81+.26*Math.min(y,1)+split+.14*up)*(1-scar*(snag?.5:.73)));
    };
    k.round(62,()=>k.dress(pipe([0,.052,.19,.42,.64,.86,1].map(trunk),
      [1.82*w,1.34*w,w,.872*w,.683*w,.492*w,snag?.116:.024],12,.105),wood));
    k.mark('small',()=>{
      for(let i=0;i<5;i++){
        const a=v+i*TAU/5+.26*r(),base=ray(a,w*.664,.469+r()*.482),thick=w*(.51+.11*r());
        k.dress(pipe([base,ray(a,w*1.26,.21),ray(a+.068,w*1.75,.091),ray(a+.16,.49+r()*.132,.015)],
          [thick,thick*.962,thick*.629,.016],4,.132),wood);
      }
      for(let i=0;i<(snag?11:4);i++){
        const t=snag?.3+i*.061:.211+i*.061,a=2.4*i+v+.184*r();
        if(Math.cos(a)>.61&&t<.53)continue;
        const p=trunk(t),length=snag?.39+.221*r():.195+r()*.153;
        k.dress(pipe([p,ray(a,length*.77,.113,p),ray(a+.16,length,.084+r()*.25,p)],
          [snag?.071:.048,.031,.003],5),wood);
      }
    });
    if(snag){
      k.add(lathe([[0,0],[.119,.005],[.079,.015],[0,.016]],9,{wob:.13,seed:v}),'#C09868',{p:trunk(1)});
      for(let i=0;i<9;i++){
        const a=i*2.399+v;
        k.add(needle(ray(a,.074,-.11,trunk(1)),ray(a,.12,.327*r(),trunk(1)),.049),'#987150');
      }
      // A living seedling and the shelves of a polypore.
      for(let j=0;j<8;j++){
        const a=1.57+v*.21+.303*r(),h=.58+j*.109;
        k.add(orb(.076+r()*.047,6,3),j%2?'#A37A4A':'#C59969',{p:ray(a,.18,h),s:[1,.31,.81]});
      }
      for(let j=0;j<27;j++){
        const a=r()*TAU;
        k.bunch('spray',ray(a,.313+r()*.11,.079+r()*.168),.148+r()*.079,ramp(cone,r()),ray(a,.5,.89),j);
      }
      return;
    }
    const T:Tones=coast?['#92BB75','#417652','#174237']:['#AFC876','#528552','#1D4939'];
    // A tapered spire in the coastal fog. The inland tree has a deeper
    // clear trunk and a broad crown of elbowed branches with raised tips.
    const count=coast?30:21;
    for(let i=0;i<count;i++){
      const t=(i+r()*.6)/count,a=2.401*i+v+.39*r();
      const p=trunk((coast?.241:.374)+t*(coast?.717:.577));
      if(coast&&i<5&&Math.cos(a)>.48)continue;
      const l=(coast?.711-.49*t:.538+.183*Math.sin(t*3.25))*(.77+.25*r());
      const q=ray(a,l*.61,coast?-.115+r()*.191:.113,p);
      const tip=ray(a+.09,l,coast?.026+.158*t:.244+.169*r(),[p[0],q[1],p[2]]);
      if(i%4===0||!coast&&i%4===2)
        k.mark('small',()=>k.dress(pipe([p,q,tip],[coast?.045:.071,.033,.003],4),wood));
      const n=ray(a,.82,.874),base=ramp(T,.227+.23*t+r()*.131),lit=ramp(T,.548+.268*r()+.103*t);
      const f=(coast?.165:.223)*(1.08-.32*t);
      k.frond('cedar',[p,q,tip],[.054,f,.093],base,{tip:lit,n});
      for(const side of [-1,1]){
        const end=ray(a+side*(.98+.123*Math.sin(i)),f*(1.45+r()*.893),coast?-.12+.19*r():.127+.216*r(),q);
        k.frond(coast?'pine':'cedar',[q,end],[.088,.07],base,{tip:lit,n});
      }
      k.bunch('pine',q,f,base,n,i,1.44);
      k.bunch(coast?'pine':'cedar',tip,.1+r()*.067,lit,n,i+1,1.27);
      if(s==='winter'&&!coast&&i%2)k.bunch('tuft',ray(a,.013,.047,tip),.18,rgb('#E3EDE2'),n,i,.79);
    }
    for(let i=0;i<11;i++){
      const a=2.4*i+v;
      k.bunch('pine',ray(a,.141*r(),.202*r()-.062,trunk(1)),.151+r()*.079,ramp(T,.523+.339*r()),ray(a,.63,1),i,1.41);
    }
  };
}

const whitebark:Grow=(k,v,s,r)=>{
  // Snow and wind prune one side of this tree.
  const bend=.172+.129*r(),T:Tones=['#8EA871','#4C785F','#223C3A'];
  const stem=(t:number):V3=>[t*bend-.132*Math.sin(4*t),t*1.45,t*(v-1)*.132];
  k.round(66).dress(pipe([root,stem(.267),stem(.471),stem(.82),stem(1)],[.119,.077,.066,.036,.013],9,.14),bark('#AD9E83',1.5));
  for(let i=0;i<14;i++){
    const a=2.399*i+v,t=.359+.043*i;
    if(Math.cos(a)>.45&&i<5)continue;
    const p=stem(t),l=(.53-.17*t)*(.769+.41*r()),mid=ray(a,l*.67,.012,p);
    const q=ray(a-.091,l,.171+.119*r(),p);
    k.dress(pipe([p,mid,q],[.034,.023,.004],5),bark('#806748',1.27));
    for(let j=0;j<8;j++){
      const phi=j*2.4+a,end=ray(phi,.154*r(),r()*.147-.041,q);
      k.frond('pine',[mid,end],[.091,.121],ramp(T,.224),{tip:ramp(T,.476+r()*.461)});
      k.bunch(s==='winter'&&j%3===0?'tuft':'cedar',end,.126+r()*.06,
        s==='winter'&&j%3===0?rgb('#ECF4F2'):ramp(T,.326+r()*.39),ray(phi,.62,.78),j,.76);
    }
  }
};

const incense:Grow=(k,v,s,r)=>{
  k.dress(pipe([root,[0,.19,0],[0,1.26,0],[.048*(v-1),2.4,0]],[.142,.083,.054,.005],9,.09),bark('#874D36',2.48));
  for(let i=0;i<57;i++){
    const t=i/57,a=v+i*2.399+.36*r();
    if(t<.31&&Math.cos(a)>.36)continue;
    const l=(.398+.168*Math.sin(t*4.6))*(.718+r()*.214),h=.28+t*1.816;
    const p:V3=[0,h,0],q=ray(a,l*.574,h+.099),tip=ray(a,l,h+.211+r()*.248);
    if(i%4===2)k.add(rod(p,q,.026,4,.008),'#835039');
    const n=ray(a,.923,.48),color=ramp(cone,.149+.124*t+r()*.181);
    k.frond('cedar',[p,q,tip],[.047,.139,.123],color,{tip:ramp(cone,.52+.266*r()),n});
    k.bunch('cedar',q,.161,color,n,i,1.44);
    k.bunch('spray',tip,.136,s==='winter'&&i%5===1?rgb('#DAE7DA'):ramp(cone,.514+.34*r()),n,i+1,1.43);
  }
};


/** The smooth red forks of a manzanita, the sallower canes of a berry
 * thicket and a small maple with drooping, sometimes rooting branches. */
function chaparral(kind:'berry'|'manzanita'|'maple'):Grow{
  const maple=kind==='maple',berry=kind==='berry';
  return (k,v,s,r)=>{
    const H=maple?1.28:berry?.635:.554,bare=s==='winter'&&(maple||berry);
    const T:Tones=maple?by(s,['#BCEF77','#689F45','#315D31'],['#99C853','#418348','#2A5032'],gold,fall):
      berry?by(s,cone,cone,gold,sage):['#B3C69A','#73906E','#3C5540'];
    const n=maple?5:berry?7:6;
    for(let i=0;i<n;i++){
      const a=i*2.4+v+r()*.28,h=H*(.568+.47*r()),l=.251+.171*r();
      const base=ray(a,berry?.1:.02,0),p=ray(a-.228,l*.29,.437*h);
      const q=ray(a+.188,l*.58,h*.693),tip=ray(a,l,h*.947);
      const w=maple?.051:berry?.017:.042;
      const wood=bark(maple?'#785242':berry?'#885333':'#923227',h,.15);
      k.round(65).dress(pipe([base,p,q,tip],[w,w*.715,w*.47,w*.102],5),wood);
      for(let j=0;j<3;j++){
        const dir=a+(j-1)*1.652,point=j===1?tip:ray(dir,.126+r()*.119,h*.224+r()*.132,q);
        if(j!==1)k.dress(rod(q,point,w*.39,4,.002),wood);
        if(bare)continue;
        const color=ramp(T,.21+r()*.362);
        for(let m=0;m<7;m++){
          const ang=m*2.4+r(),size=maple?.139:berry?.092:.089;
          const pos=ray(ang,r()*size,(r()-.372)*size,point);
          k.bunch(maple?'maple':berry?'compound':'silver',pos,size*(.74+.52*r()),
            blend(color,ramp(T,.89),.41*r()),ray(ang,.76,.69),m,.819);
        }
        if(j!==2&&berry&&(s==='spring'||s==='summer')){
          const p=ray(a,.068,-.053,point);
          if(s==='spring')k.bunch('bloom',p,.064,rgb('#EC3B90'),ray(a,.94,.322),i);
          else k.add(orb(.024,5,3),r()>.45?'#F39B1C':'#CE3421',{p,s:[1,1.27,1]});
        }else if(!maple&&!berry&&s==='spring'){
          k.bunch('umbels',point,.067,rgb('#FAE3CD'),ray(a,.61,1),j);
        }
      }
    }
  };
}

/** A fan of arching sword fern leaves, also used for seedlings on a log. */
function fern(k:Plant,v:number,r:()=>number,p:V3,size:number,count:number){
  const T:Tones=['#ABC74E','#418039','#194A37'];
  for(let j=0;j<count;j++){
    const t=j/count,a=v+j*2.4+r()*.372,h=size*(.185+.222*t+.068*r());
    const d=(.13+.322*(1-t))*(.787+.262*r())*size;
    const mid=ray(a,d*.45,h*.861,p),tip=ray(a+.064,d,h*(.052+t),p);
    const ink=ramp(T,.104+.213*t+.117*r());
    k.frond('fern',[p,ray(a,d*.18,h*.571,p),mid,ray(a,d*.78,h*.88,p),tip],
      [.018,.051,.067,.059,.025].map(w=>w*size),ink,
      {tip:ramp(T,.33+t*.399+r()*.157),n:ray(a,.77,.758)});
    if(size>.5&&j%3===1)k.add(rod(p,mid,.004,3,.002),'#95A341');
  }
}
const swordFern:Grow=(k,v,s,r)=>{
  fern(k,v,r,root,1,26+v);
  if(s==='spring')for(let i=0;i<4;i++){
    const a=2.4*i+v,d=.041+.052*r(),h=.277+r()*.174;
    const head=ray(a,d,h);
    k.add(pipe([root,ray(a,d*.68,.78*h),head,ray(a,d+.017,h+.016),
      ray(a,d+.032,h-.005),ray(a,d+.014,h-.014)],[.003,.005,.006,.009,.008,.006],4),'#98B63F');
  }
};

const sorrel:Grow=(k,v,s,r)=>{
  const T:Tones=s==='winter'?sage:['#B1D263','#62A044','#246342'];
  for(let i=0;i<19;i++){
    const a=v+i*2.4,d=.33*Math.sqrt(i/19),p=ray(a,d,.063+r()*.084);
    k.add(rod(ray(a,d*.79,0),p,.0034,3,.002),'#62893A');
    // Three heart-shaped leaflets folded about their midribs.
    for(let j=0;j<3;j++){
      const dir=a+j*TAU/3,ink=ramp(T,.239+r()*.622),l=.05+.026*r();
      for(const side of [-1,1]){
        const end=ray(dir+side*.273,l,.011+r()*.021,p);
        k.frond('petal',[p,end],[.008,l*.49],ink,{tip:shade(ink,1.14),n:ray(dir,.18,1)});
      }
    }
    if(i%5===1&&s==='spring')bloom(k,ray(a,.028,.023,p),a,'#F5D7EC',.027,5,.459);
  }
};
const trillium:Grow=(k,v,s,r)=>{
  const T:Tones=s==='winter'?sage:['#B8CC81','#4E993F','#184F36'];
  for(let i=0;i<4;i++){
    const a=v+i*2.4,d=i?.133+r()*.125:0,h=.107+.072*r();
    const p=ray(a,d,h),q=ray(a,d,h+.03);
    k.add(rod(ray(a,d*.84,0),q,.0062,5,.004),'#689544');
    for(let j=0;j<3;j++){
      const dir=a+TAU*j/3;
      k.sheet(blade(p,dir,.171,.105,.648,.982,4,undefined,.289),T[j===0?0:1]);
    }
    if(s==='spring'||s==='summer')bloom(k,q,a+.941,s==='spring'?'#FFFBEC':i%2?'#CF91A2':'#F6E5ED',.079,3,.65);
    else k.add(orb(.023,6,4),'#9D414A',{p:q});
  }
};

const nurseLog:Grow=(k,v,s,r)=>{
  const end=.548+.059*r(),wood=bark('#854A31',.31,.221);
  k.dress(pipe([[-.58,.149,0],[-.25,.138,0],[.263,.134,0],[end,.116,.01]],[.167,.153,.138,.132],12,.132),wood);
  for(const side of [-1,1]){
    const p:V3=side>0?[end,.116,.01]:[-.58,.149,0],w=side>0?.116:.146;
    // Broken cross section, alternating heartwood and sapwood.
    for(let j=0;j<3;j++){
      k.add(lathe([[0,0],[w*(1-j*.29),.004],[0,.008]],11,{seed:v,wob:.098}),
        ['#AC6C43','#81432A','#995630'][j],{p:ray(0,side*j*.008,0,p),r:[0,0,-side*Math.PI*.5]});
    }
  }
  for(let j=0;j<8;j++){
    const p:V3=[-.48+j*.126,.227+r()*.061,.114*(r()-.5)];
    k.add(orb(.134,6,3),j%2?'#5C722F':'#728142',{p,s:[1,.428,1]});
    fern(k,v+j,r,p,.231+.198*r(),5);
    if(j%3===1){
      const q=ray(1.78,.131,.134,p);
      k.add(rod(p,q,.036,5,.012),'#7E432C');
      k.bunch('pine',q,.099,ramp(deep,.671),ray(1.7,.3,1),j,1.63);
    }
  }
};


const bearGrass:Grow=(k,v,s,r)=>{
  for(let i=0;i<49;i++){
    const a=i*2.4+v,t=i/49,d=.382-.263*t,h=.152+r()*.139+.18*t;
    k.frond('grass',[root,ray(a,d*.271,h*.803),ray(a,d*.621,h),ray(a,d,h*(.204+t*.377))],
      [.106,.116,.119,.071],ramp(sage,.23+.241*r()),{tip:ramp(sage,.588+.211*r())});
  }
  for(let i=0;i<3;i++){
    const a=i*2.4+v,h=.518+.173*r(),d=i===0?.041:.126;
    k.add(rod(root,ray(a,d,h),.012,5,.007),'#929445');
    const color=s==='autumn'||s==='winter'?'#B69360':'#FFF8DE';
    const p=ray(a,d,h-.06);
    k.add(orb(.051,7,5),color,{p,s:[1,1.781,1]});
    for(let j=0;j<23;j++){
      const dir=j*2.4+v;
      k.bunch('umbels',ray(dir,.048,.142*j/23-.068,p),.046,rgb(color),ray(dir,.79,.685),j);
    }
  }
};

function trumpets(scarlet:boolean):Grow{
  return (k,v,s,r)=>{
    const T:Tones=scarlet?['#FA992B','#E23312','#A11F18']:['#DF94FF','#7551C2','#4C307F'];
    for(let j=0;j<9;j++){
      const a=j*2.4+v,d=.046+.249*r(),h=.218+r()*.193;
      const at=(t:number)=>ray(a,d*(.58+.42*t),h*t);
      k.add(rod(at(0),at(1),.005,4,.002),'#788436');
      for(let m=0;m<6;m++){
        const dir=a+Math.PI*m;
        k.frond('willow',[at(.172+m*.081),ray(dir,.108,.034,at(.196+.082*m))],
          [.064,.044],ramp(sage,.277+.461*r()),{n:ray(dir,.71,.81)});
      }
      if(s==='winter')continue;
      for(let i=0;i<4;i++){
        const dir=i*2.4+a,start=at(.681+i*.1),tip=ray(dir,scarlet?.072:.053,.021,start);
        const ink=ramp(T,.236+r()*.534);
        k.dress(rod(start,tip,.007,4,.017),()=>ink);
        k.bunch('bloom',tip,scarlet?.059:.046,shade(ink,1.11),ray(dir,.78,.319),i);
        k.bunch('puff',tip,.023,rgb(scarlet?'#FFCA56':'#F0CFEE'),ray(dir,.85,.313),i);
      }
    }
  };
}

function granite(stack:boolean):Grow {
  return (k,v,_s,r)=>{
    const T:Tones=['#D1D2D4','#9A9396','#58535B'];
    for(let j=0;j<(stack?5:3);j++){
      const a=j*2.4+v,h=(j?(.323+.475*r()):1)*(stack?1.63:.583);
      const w=j===0?stack?.436:.366:.163+r()*.103;
      const p=ray(a,j?(stack?.389:.281):0,.004);
      const tilt=(stack?.297:.176)*(r()-.5);
      const g=lathe([[0,0],[w,0],[w*1.07,h*.19],[w*.92,h*(.68+.163*r())],[w*(.44+.31*r()),h*.943],[0,h]],
        j===0?10:7,{wob:stack?.219:.134,seed:v+21*j,phase:a});
      facet(k,g,T,{p,s:[1,1,.881],r:[0,a,tilt]},.079,h*.94,-.1);
    }
  };
}

export const SIERRA:Record<typeof SIERRA_PLANTS[number],Grow>={
  coast_redwood:giant('coast'),sequoia:giant('sierra'),redwood_snag:giant('snag'),
  whitebark_pine:whitebark,incense_cedar:incense,vine_maple:chaparral('maple'),
  salmonberry:chaparral('berry'),manzanita:chaparral('manzanita'),sword_fern:swordFern,
  wood_sorrel:sorrel,trillium,nurse_log:nurseLog,bear_grass:bearGrass,
  monkeyflower:trumpets(true),penstemon:trumpets(false),
  granite_stack:granite(true),granite_boulder:granite(false),
};

