import { bands, blot, nosePad, shade, stripe, type V3 } from './animals-rig.ts';
import type { RigSpec } from './animals-motion.ts';
import { pawLeg } from './animals-limbs.ts';
import { pelt } from './animals-pelt.ts';
import { quill } from './animals-porcupines.ts';
import { rhinoceros } from './animals-heavy.ts';
import { crabRaccoon } from './animals-wildlife.ts';
import { groundPangolin } from './animals-armor.ts';
import { amurLeopard } from './animals-big-cats.ts';
import type { UNDERSTORY_ANIMALS } from '../content/ids.ts';

const bone='#E1C89C',coal='#2B2222',walnut='#4B3426',cocoa='#785134';
const noise=(n:number,k:number)=>{const q=Math.sin(n*11.18+k*97.611+.204)*17847.2;return q-Math.floor(q);};

/** Spines grow out of a layer of dark hair and follow the contour of
 * the back. The beak is a single continuous tube with a tiny mouth. */
const echidna:RigSpec={
  size:.212,len:.581,female:.93,young:.42,
  plan:{sleep:['sternal'],walk:'lateral',run:'amble',sit:'sternal',eat:'graze',
    headDown:-.42,shy:.16,walkNeck:-.12,runNeck:-.056,tail:'still',look:.46,
    stride:1.03,stoop:[.193,.023],heave:.013},
  build(b){
    const kid=b.v.young,tag=kid?'puggle':'';
    b.part('torso',null,[-.018,.143,0],s=>{
      s.hull([[-.236,.132,.085,.025],[-.216,.194,.062,.079],[-.17,.238,.041,.113],[-.092,.269,.039,.133],
        [-.013,.272,.036,.137],[.071,.24,.04,.12],[.127,.211,.066,.101],[.166,.173,.094,.065]],
        shade(cocoa,walnut,coal,36,111),{seg:9,maxBends:1});
      pelt(s,{n:52,far:7,close:127,long:.045,wide:.027,color:walnut,seed:89,both:true,
        keep:(x,y,z,n)=>n[1]<.49,flow:()=>[-1,-.521,.135],lift:.378});
      const count=s.detail>1?321:s.fine?144:44;
      const roots=s.roots(count,44,({at:[x,y],out})=>y>.112&&x<.138&&out[1]>-.16);
      for(let i=0;i<roots.length;i++){
        const {at,out}=roots[i],a=noise(i,2),h=noise(i,5),n=noise(i,7);
        const dir:V3=[out[0]*.94-.732+(.5-a)*.31,out[1]*.689+.365*(h-.5),out[2]*.76+(n-.5)*.245];
        const r=(s.detail>1?.0043:s.fine?.0053:.0097)*(kid?.79:1);
        const len=(.037+.027*a)*(kid?.55:1)*(at[0]>.083?.75:1);
        quill(s,at,dir,len,r,s.fine?[0,.292+.19*h,.723+n*.21,1]:[0,.73,1],
          s.fine?[n<.2?walnut:cocoa,a>.43?bone:'#D6AC72',n>.38?coal:walnut]:[bone,walnut]);
      }
    },{tag});
    b.part('neck','torso',[.104,.145,0],s=>{
      s.limb([[.043,.149,.079,.084],[.111,.133,.086,.087],[.173,.126,.057,.062]],shade(cocoa,walnut,coal));
      pelt(s,{n:14,close:47,far:4,seed:123,both:true,color:cocoa,long:.026,wide:.018,flow:()=>[-1,.134,.21],lift:.312});
    });
    b.part('head','neck',[.152,.131,0],s=>{
      s.hull([[.116,.185,.101,.037],[.149,.199,.074,.059],[.185,.187,.062,.066],
        [.217,.165,.061,.053],[.246,.131,.062,.037],[.259,.114,.066,.025]],shade(cocoa,walnut,coal,57,133),{seg:9});
      s.stamp(blot(.209,.13,.02,8,.064,1.31,.79),coal);
      s.gaze(.207,.137,kid?.013:.01,'#1E1613',{iris:'#674533',lid:coal,tilt:.17});
      s.limb([[.218,.104,.032,.031],[.257,.094,.026,.023],[.291,.087,.02,.019],
        [.335,.078,.018,.015],[.353,.079,.014,.013],[.359,.08,.006,.008]],
        shade('#574540','#483936','#352A29',44,99),{seg:8,maxBends:1});
      s.stamp(blot(.347,.085,.0038,7,.017,1.4,.86),coal);
      s.stamp(stripe([[.337,.071],[.345,.072],[.357,.077]],[.001,.003,.001]),'#180F0E');
      if(s.fine)s.stamp(blot(.159,.137,.011,8,.04,.653,1.26),coal);
    },{tag});
    pawLeg(b,'front',{x:.111,y:.131,k:.062,z:.074,top:.049,arm:.026,bone:.021,paw:.026,
      up:walnut,low:coal,toes:'#896D51',five:true,toe:1.779,claw:bone,flat:true});
    pawLeg(b,'hind',{x:-.134,y:.139,k:.078,z:.086,top:.065,arm:.031,bone:.022,paw:.027,
      up:walnut,low:coal,toes:'#896D51',five:true,toe:1.346,claw:bone,flat:true,foot:-.026});
    b.muzzle=[.355,.071];
  },
};

/** A naked mole-rat has no external ear flaps. Loose skin gathers at the
 * shoulders and hips and its lips close behind the exposed incisors. */
const mole:RigSpec={
  size:.15,len:.174,young:.5,female:1.014,
  plan:{skin:'hide',sleep:['curl','sternal'],sit:'sternal',eat:'gnaw',run:'amble',walk:'lateral',
    walkNeck:-.114,headDown:-.27,tail:'sway',tailUp:.11,tailRun:.15,heave:.018,look:.46},
  build(b){
    const back='#BF8679',pink='#D99784',pale='#E8B49C',shadow='#AE7366',toe='#D98773',fold='#AF6C60';
    b.part('torso',null,[0,.025,0],s=>{
      s.hull([[-.069,.031,.02,.005],[-.064,.04,.014,.013],[-.047,.048,.007,.02],[-.032,.047,.006,.021],
        [-.009,.041,.007,.02],[.009,.042,.007,.019],[.026,.046,.01,.019],[.041,.041,.013,.016],[.047,.038,.017,.012]],
        shade(back,pink,pale,32,119),{seg:9});
      if(s.fine)for(let i=0;i<11;i++){
        const x=-.055+.0089*i+.002*noise(i,1),y=.038+.011*noise(i,5),slope=x>0?1:-1;
        const line:[number,number][]=[[x,y],[x-.0022*slope,.032],[x-.001*slope,.023],[x+.0018*slope,.013]];
        s.stamp(stripe(line,[.00024,.0013,.00108,.00025]),fold);
        if(s.detail>1)s.stamp(stripe(line.map(([u,v])=>[u+.0013,v]),[.0001,.0011,.0009,.00015]),pale);
      }
      if(s.detail>1)for(const {at,out} of s.roots(37,513,({at})=>at[1]>.015)){
        s.tube([at,[at[0]-.004,at[1]+.004*out[1],at[2]+out[2]*.004]],[.00018,.000064],'#ECD8BC',3);
      }
    });
    b.part('neck','torso',[.034,.029,0],s=>s.limb([[.022,.027,.016],[.04,.029,.017],[.054,.029,.016]],shade(back,pink,pale)));
    b.part('head','neck',[.046,.028,0],s=>{
      s.hull([[.03,.042,.014,.013],[.043,.05,.008,.019],[.059,.048,.009,.02],[.075,.041,.009,.016],
        [.087,.037,.015,.011],[.093,.031,.021,.006]],shade(pink,'#E9AB96',pale,45,113),{seg:9,maxBends:1});
      s.stamp(blot(.064,.033,.004,7,.013,1.29,.77),shadow);
      s.gaze(.065,.033,.0024,coal,{iris:'#432D29',lid:fold});
      s.stamp(blot(.047,.03,.0025,9,.016,.84,1.2),fold);
      s.stamp(stripe([[.071,.019],[.082,.021],[.089,.022]],[.00034,.002,.0024]),'#883B39');
      s.limb([[.081,.03,.005,.006],[.091,.029,.006,.009],[.096,.028,.003,.005]],'#CC6D61',{seg:7});
      for(const z of [-1,1]){
        s.limb([[.082,.024,.003],[.093,.022,.0037],[.094,.017,.0032],[.093,.015,.0025]],'#F7EDD5',{z:.0036*z,seg:6});
        s.limb([[.077,.012,.003],[.087,.01,.0031],[.094,.013,.0022]],'#EEDBB4',{z:.0039*z,seg:6});
        if(s.fine)for(let i=0;i<4;i++)s.jointed([[.079,.024+i*.002,z*.014],[.083,.027+i*.002,z*.02],[.082+i*.003,.024+i*.003,z*.028]],
          [.00048,.00025,.00008],creamHair,3);
      }
    });
    b.part('tail','torso',[-.061,.023,0],s=>{
      s.limb([[-.057,.027,.007],[-.069,.021,.005],[-.084,.012,.004],[-.098,.008,.0033],[-.114,.009,.0026],[-.125,.015,.001]],
        bands(pink,shadow,pink,pink,pale),{z:[0,0,-.002,-.002,.002,.008],seg:6});
    });
    pawLeg(b,'front',{x:.032,y:.027,k:.016,z:.013,top:.009,arm:.0056,bone:.004,paw:.0048,flat:true,
      up:pink,low:toe,toes:pale,toe:2.13,five:true,claw:bone});
    pawLeg(b,'hind',{x:-.041,y:.025,k:.013,z:.015,top:.013,arm:.007,bone:.004,paw:.0057,flat:true,
      up:back,low:toe,toes:pale,toe:2.26,five:true,claw:bone});
    b.muzzle=[.093,.015];
  },
};
const creamHair='#B87968';
export const UNDERSTORY_RIGS:Record<typeof UNDERSTORY_ANIMALS[number],RigSpec>={
  javan_rhino:rhinoceros('javan'),sumatran_rhino:rhinoceros('sumatran'),
  amur_leopard:amurLeopard,crab_raccoon:crabRaccoon,ground_pangolin:groundPangolin,echidna,mole_rat:mole,
};
