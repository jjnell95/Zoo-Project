import { bands, blot, shade, type Ring, type Paint, type RigBuilder } from './animals-rig.ts';
import type { RigSpec, Plan } from './animals-motion.ts';
import { catFace, type BigCat } from './animals-cat-face.ts';
import { pelt } from './animals-pelt.ts';
import { pawLeg } from './animals-limbs.ts';

export const CAT:Partial<Plan>={
  levelPaws:true,run:'bound',sleep:['side','sternal','curl'],sit:'dog',eat:'gnaw',headDown:-.35,
  walkNeck:-.2,runNeck:-.12,tail:'sway',tailRun:.5,shy:.62,look:1.1,waterline:.8,heave:.03,neckMax:1.5
};

interface Cat {
  id:BigCat;
  length:number; height:number; width:number; chest:number; tuck:number; rump?:number;
  throat:number; head:[number,number,number];
  arm:number; paw:number;
  tail:Ring[]; pattern:Paint;
  fur:string; crown:string; chin:string; foot:string;
  iris:string; leather:string; dark:string;
}

const ivory='#FDF4DB',ink='#241A18',umber='#8F542B',coffee='#4A281D';

/** The haunches reach higher than the hollow over the last ribs.
 * Keep the head and chest broad on a jaguar and throw the same line
 * into a deep, narrow rib cage and a high waist on a cheetah. */
function build(b:RigBuilder,o:Cat){
  const {id,length:L,height:H,chest:D,width,tuck,head:[x,y,size],fur,crown,chin,dark}=o;
  const cub=b.v.young,male=b.v.male&&!cub,tag=cub?'cub':male?'male':'female';
  const lion=id==='lion',king=lion&&male,runner=id==='cheetah',snow=id==='snow_leopard';
  const w=width*(male?1:cub?1.061:.937),low=H-D,hip=H*(o.rump??.989);
  const extra=cub?1.112:male?1:.974;
  const hues=shade(crown,fur,chin,32,runner?128:122);
  b.part('torso',null,[0,.716*H,0],s=>{
    s.hull([[-.492*L,.875*hip,low+tuck+.244*D,.37*w],[-.436*L,.965*hip,low+tuck*1.056,.774*w],
      [-.332*L,hip,low+tuck*.918,.95*w],[-.211*L,.994*hip,low+tuck,.892*w],
      [-.07*L,.972*H,low+tuck*.934,.787*w],[.053*L,.957*H,low+tuck*.493,.908*w],
      [.191*L,.975*H,low+.044*tuck,w],[.314*L,H,low,.935*w],
      [.412*L,.972*H,low+.073*D,.782*w],[.501*L,.862*H,low+.313*D,.367*w]],
      hues,{seg:7,maxBends:1});
    if(cub&&lion)for(let i=0;i<(s.fine?18:8);i++){
      const u=-.53+i%6*.183+.043*Math.sin(i*1.27),v=.722+.119*Math.floor(i/6)+.045*Math.cos(i*7);
      s.stamp(blot(u,v,.029+.006*Math.cos(i*9),5,.25,1.3,.86),'#AF7643');
    }
    if(runner&&cub){
      s.hull([[-.383,.781,.753,.053],[-.309,.828,.72,.092],[-.126,.844,.72,.096],[.164,.823,.714,.107],
        [.304,.859,.727,.089],[.427,.846,.773,.063]],shade('#E8EBF0','#C2C5D0','#9B9DAC',31,129),{seg:5,maxBends:1});
    }
    if(snow||runner&&cub){
      pelt(s,{n:runner?62:54,close:173,far:11,long:.093,wide:.062,both:true,seed:48,
        keep:(u,v)=>snow?v<.521:v>.743,flow:()=>[-1,-.483,.14],color:snow?chin:'#BAC0CC',
        own:!snow,tip:snow?undefined:'#E7E9F0',lift:snow?.347:.682,hang:.06});
    }
  },{tag});
  const n=o.throat*extra;
  b.part('neck','torso',[.337*L,H*.787,0],s=>{
    if(king){
      s.limb([[.163,.861,.192,.169,.315],[.291,.931,.29,.266,.394],
        [.461,1.012,.334,.325,.458],[.607,1.089,.327,.304,.471],
        [.739,1.155,.268,.263,.394],[.851,1.157,.156,.198,.286]],
        (a,i)=>a>123?coffee:a>84||i===3?'#6E3B21':i===0?'#B7702F':umber,{seg:7,maxBends:1});
      pelt(s,{n:83,far:18,close:306,long:(u,v)=>v<.928?.264:.212,wide:.127,
        flow:(u,v,z)=>[-1,v<1.102?-1.566:-.772,z*.551],lift:.41,tint:.226,hang:.137,
        keep:(u,v,z,n)=>u<.76&&n[0]<.76,seed:41,color:umber,both:true});
    }else{
      s.limb([[.277*L,.784*H,n*.905,n*.95,n*1.24],[.386*L,.867*H,n*1.177,n*.991,n*1.17],
        [.445*L+(x-.445*L)*.513,.481*H+.482*y,n*1.049,n*.917,n*1.07],
        [x-.209*size,y-.038*size,n*.874,n*.788,n*.933],[x-.067*size,y,n*.679,n*.663]],
        hues,{seg:7,maxBends:1});
      if(id==='amur_leopard')pelt(s,{n:47,close:138,far:9,seed:844,both:true,
        color:chin,keep:(x,y)=>y<.87,flow:()=>[-1,-.76,.113],long:.106,wide:.071,lift:.261,hang:.247});
      if(id==='amur_tiger')pelt(s,{n:48,far:9,close:132,color:fur,seed:43,both:true,flow:()=>[-1,-.631,.069],long:.108,wide:.063,hang:.149,lift:.319});
      if(snow||runner&&cub)pelt(s,{n:44,close:137,far:9,keep:(u,v)=>snow?v<y:v>y-.098,
        long:.123,wide:.073,both:true,seed:74,own:!snow,color:snow?chin:'#BAC0CC',tip:snow?undefined:'#E7E9F0',
        flow:()=>[-1,-.467,.102],lift:.412});
    }
  },{tag});
  catFace(b,{id,tag,x,y,size,fur,crown,chin,dark,iris:o.iris,leather:o.leather});
  const tail=o.tail,mid=(tail.length-1)>>1;
  // Share the curve, including its tangent, on both sides of the bend.
  b.part('tail','torso',[tail[0][0]+.017*L,tail[0][1],0],s=>{
    s.limb(tail,o.pattern,{span:[0,mid],seg:5,bends:2,caps:'none'});
    if(runner&&s.fine)for(let i=0;i<8;i++){
      const u=tail[i%4],v=tail[i%4+1],a=i<4?.22:.73;
      s.stamp(blot(u[0]*(1-a)+a*v[0],u[1]*(1-a)+a*v[1]+.009*Math.sin(i*5),.011,5),dark);
    }
  },{tag});
  b.part('tail2','tail',[tail[mid][0],tail[mid][1],0],s=>{
    s.limb(tail,o.pattern,{span:[mid,tail.length-1],seg:5,bends:2,caps:'end'});
    if(lion)pelt(s,{n:13,far:4,close:62,long:.077,wide:.043,flow:()=>[-1,.222,.173],
      keep:(u,v)=>u<-1.144,color:coffee,seed:84,both:true,lift:.214,hang:.329});
    if(snow)pelt(s,{n:38,far:7,close:153,long:.052,wide:.04,flow:(u,v)=>[-1,u<-1.13?.758:-.212,.105],
      color:chin,seed:83,both:true,lift:.246});
  },{tag});
  const r=o.arm*extra,f=o.paw*extra;
  const limb={arm:1.207*r,up:bands(fur,fur,fur,o.foot),low:bands(fur,fur,o.foot),
    toes:o.foot,claw:runner?'#3F3028':undefined,toe:runner?1.42:1.321,tag};
  pawLeg(b,'front',{...limb,x:.338*L,y:.751*H,k:.439*H,z:(lion||id==='jaguar'?.707:.647)*w,top:.346*D,wide:.473*w,
    bone:r,paw:f,back:.055*H,foot:.011*H});
  pawLeg(b,'hind',{...limb,x:-.322*L,y:.733*hip,k:.269*H,z:.628*w,top:.408*D,wide:.489*w,
    bone:.874*r,paw:f*.943,back:.104*H,foot:-.022*H});
}

export const lion:RigSpec={
  size:.55,len:2.2,young:.36,female:.88,
  plan:{...CAT,foldHock:true,flexRun:.428,walkNeck:-.138,tailRest:.109},
  build(b){
    const cub=b.v.young,male=b.v.male&&!cub,fur=cub?'#D8A359':male?'#D39A52':'#D4A05A';
    build(b,{id:'lion',length:1.38,height:1.106,chest:.583,width:.257,tuck:.112,
      throat:.223,head:[.887,male?1.157:1.132,.597],arm:.077,paw:.098,
      fur,crown:'#B67B40',chin:'#F1DAB0',foot:'#CEA062',dark:coffee,iris:'#C28B32',leather:cub?'#944F3D':'#37211F',
      tail:[[-.637,.977,.058],[-.781,.785,.046],[-.844,.552,.036],[-.931,.367,.034],
        [-1.026,.268,.032],[-1.124,.247,.031],[-1.174,.25,.057],[-1.223,.269,.041],[-1.265,.297,.012]],
      pattern:bands(fur,fur,fur,fur,fur,coffee,coffee,'#33201D')});
  }
};

export const cheetah:RigSpec={
  size:.38,len:1.5,young:.4,female:.93,
  plan:{...CAT,foldHock:true,tail:'counter',flexRun:1,stride:1.15,walkNeck:-.129,runNeck:-.273},
  build(b){
    const fur='#D8A049',cream='#F2DFC0';
    build(b,{id:'cheetah',length:.951,height:.815,chest:.367,width:.127,tuck:.134,rump:1.014,
      throat:.113,head:[.621,.91,.304],arm:.036,paw:.043,
      fur,crown:'#C58D48',chin:ivory,foot:cream,dark:ink,iris:'#A95C20',leather:ink,
      tail:[[-.439,.761,.038],[-.58,.607,.034],[-.659,.411,.03],[-.741,.283,.032],
        [-.826,.221,.033],[-.893,.21,.035],[-.948,.211,.035],[-.998,.223,.033],
        [-1.035,.247,.032],[-1.068,.272,.026],[-1.088,.292,.014]],
      pattern:bands(fur,fur,fur,fur,ink,fur,ink,cream,ink,ivory)});
  }
};

/** Larger paws and a much denser winter ruff on the Amur tiger. */
function striped(north:boolean,sumatra=false):RigSpec{
  return {
    size:sumatra?.568:north?.66:.6,len:north?2.52:2.4,young:north?.325:.34,female:sumatra?.89:north?.86:.9,
    plan:{...CAT,foldHock:true,flexRun:.54,tailRest:north?.16:.2,walkNeck:-.15,bob:.06,shy:.52,
      pose:sumatra?(j,c)=>{
        if(c.observing===undefined)return;
        // Shoulders sink first. The tail tip keeps twitching while the face stays level.
        const t=c.observing,k=Math.min(1,Math.sin(t*Math.PI)*1.59);
        j.plantPads=true;
        j.oy[0]-=.208*k;
        j.rz[0]-=.113*k;
        j.rz[j.at('neck')]-=.203*k;
        j.rz[j.rig.head]+=.311*k;
        j.ry[j.rig.head]+=.117*k*Math.sin(t*8);
        j.ry[j.at('tail2')]+=.65*k*Math.sin(t*19);
        j.rz[j.at('tail')]-=.213*k;
      }:null},
    build(b){
      const fur=sumatra?'#D66024':north?'#E39A49':'#DF7D30',light=north?'#FFF6E5':'#FEF0DD';
      const rings=bands(fur,ink,fur,ink,fur,ink,fur,ink,light,ink,ivory,ink);
      build(b,{id:sumatra?'sumatran_tiger':north?'amur_tiger':'tiger',length:north?1.61:1.52,height:north?1.108:1.032,
        chest:north?.649:.597,width:north?.305:.281,tuck:north?.134:.11,
        throat:north?.279:.24,head:north?[1.031,1.109,.707]:[.961,1.051,.651],arm:north?.092:.084,paw:north?.113:.103,
        fur,crown:sumatra?'#A8421C':north?'#BD7129':'#CA6424',chin:light,foot:north?'#F0DCBF':'#E3B680',dark:ink,
        iris:north?'#CE9334':'#C37F23',leather:'#AB605A',pattern:rings,
        tail:north?[[-.77,.961,.066],[-.874,.839,.058],[-.949,.712,.056],[-1.019,.584,.055],
          [-1.088,.47,.054],[-1.16,.375,.052],[-1.241,.312,.052],[-1.323,.286,.051],
          [-1.406,.287,.05],[-1.49,.316,.049],[-1.558,.369,.044],[-1.586,.398,.027]]:
          [[-.726,.907,.055],[-.826,.795,.05],[-.912,.657,.048],[-.978,.536,.046],
            [-1.048,.424,.045],[-1.135,.336,.045],[-1.212,.293,.044],[-1.287,.286,.043],
            [-1.365,.303,.041],[-1.418,.337,.038],[-1.453,.379,.023]]});
    }
  };
}

export const amur_tiger=striped(true);
export const tiger=striped(false);
export const sumatran_tiger=striped(false,true);

/** Jaguars have particularly wide temples, a thick neck and relatively
 * short legs. The tail has only a few black rings toward its end. */
export const jaguar:RigSpec={
  size:.45,len:1.8,young:.36,female:.88,
  plan:{...CAT,foldHock:true,flexRun:.488,tailRest:.081,walkNeck:-.124,runNeck:-.19},
  build(b){
    const fur='#DB973C',cream='#F2E1C4';
    build(b,{id:'jaguar',length:1.104,height:.743,chest:.447,width:.204,tuck:.073,rump:1.005,
      throat:.19,head:[.726,.794,.516],arm:.061,paw:.074,
      fur,crown:'#BC732F',chin:ivory,foot:cream,dark:ink,iris:'#C3842E',leather:'#61352B',
      tail:[[-.527,.639,.044],[-.618,.515,.039],[-.694,.386,.036],[-.774,.278,.037],
        [-.856,.202,.036],[-.936,.18,.034],[-.992,.185,.031],[-1.037,.204,.03],[-1.071,.227,.018]],
      pattern:bands(fur,ink,fur,fur,ink,cream,ink,ink)});
  }
};

function spotted(black:boolean):RigSpec{
  return {
    size:.38,len:1.45,young:.36,female:black?.88:.86,
    plan:{...CAT,foldHock:true,flexRun:.608,tailRest:.197},
    build(b){
      const fur=black?'#342D32':'#D79B47',dark=black?'#191418':ink,chin=black?'#534547':ivory;
      build(b,{id:black?'black_panther':'leopard',length:1.073,height:.705,chest:.383,width:.167,tuck:.069,
        throat:.144,head:[.705,.792,.427],arm:.049,paw:.061,
        fur,crown:black?'#2C2526':'#BA7B32',chin,foot:black?'#372D33':'#F0CD96',dark,
        iris:black?'#CDB74D':'#BC8F37',leather:black?'#201D22':'#764335',
        tail:[[-.509,.616,.042],[-.602,.497,.039],[-.682,.376,.036],[-.776,.26,.033],
          [-.869,.177,.033],[-.954,.139,.036],[-1.022,.126,.034],[-1.087,.131,.032],
          [-1.143,.151,.031],[-1.194,.19,.03],[-1.228,.231,.021]],
        pattern:bands(fur,dark,fur,fur,dark,fur,dark,chin,dark,chin)});
    }
  };
}

/** Long limbs, broad paws, full winter throat and pale tail rings. */
export const amurLeopard:RigSpec={
  size:.418,len:1.51,young:.369,female:.851,
  plan:{...CAT,foldHock:true,flexRun:.65,tailRest:.218,walkNeck:-.13,stride:1.46},
  build(b){
    const fur=b.v.young?'#E3BB7F':'#E3BF86',chin='#FFF6E6',dark='#241D1B';
    build(b,{id:'amur_leopard',length:1.117,height:.777,chest:.398,width:.174,tuck:.067,
      throat:.157,head:[.724,.879,.441],arm:.051,paw:.069,fur,crown:'#C49059',chin,foot:'#F7E2BF',dark,
      iris:'#9D933D',leather:'#81483C',
      tail:[[-.526,.663,.057],[-.612,.561,.052],[-.697,.432,.047],[-.762,.317,.045],
        [-.859,.201,.045],[-.954,.152,.048],[-1.042,.128,.047],[-1.109,.13,.046],
        [-1.181,.154,.043],[-1.241,.201,.039],[-1.29,.241,.026]],
      pattern:bands(fur,dark,fur,dark,fur,dark,chin,dark,chin,dark)});
  },
};
export const leopard=spotted(false);
export const black_panther=spotted(true);

export const snow_leopard:RigSpec={
  size:.4,len:1.55,young:.38,female:.92,
  plan:{...CAT,foldHock:true,flexRun:.672,tailRest:.153,tailRun:.407,walkNeck:-.12},
  build(b){
    const fur='#BCB8AE',snow='#F7F2E7',charcoal='#48413D';
    build(b,{id:'snow_leopard',length:.981,height:.646,chest:.364,width:.175,tuck:.067,rump:1.029,
      throat:.155,head:[.636,.676,.401],arm:.053,paw:.072,
      fur,crown:'#9F978A',chin:snow,foot:'#EEEADA',dark:charcoal,iris:'#8DA88D',leather:'#8C554D',
      tail:[[-.462,.584,.055],[-.541,.477,.061],[-.625,.365,.061],[-.712,.26,.066],[-.818,.175,.069],
        [-.921,.133,.069],[-1.02,.12,.068],[-1.113,.129,.068],[-1.192,.159,.067],
        [-1.253,.205,.063],[-1.312,.266,.058],[-1.334,.304,.031]],
      pattern:bands(fur,fur,charcoal,fur,fur,charcoal,fur,charcoal,snow,charcoal,charcoal)});
  }
};
