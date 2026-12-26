import { bands, blot, nosePad, stripe } from './animals-rig.ts';
import { pawLeg } from './animals-limbs.ts';
import { pelt } from './animals-pelt.ts';
import type { RigSpec } from './animals-motion.ts';

const mask='#45342B',soot='#302322',ink='#191517',buff='#D7B786';

/** Crocuta crocuta. Most of the weight rides over the forelegs.
 * The muscle behind the jaw fills the space below the round ears. */
export const hyena:RigSpec={
  size:.36,len:1.42,young:.36,female:1.06,
  plan:{
    run:'gallop',walk:'lateral',eat:'gnaw',sleep:['side','sternal'],sit:'dog',foldHock:true,
    headDown:-.421,walkNeck:-.258,runNeck:-.214,tail:'sway',tailRest:.055,tailRun:.82,
    shy:.4,look:1.019,heave:.031,waterline:.83,stoop:[.232,.044],
    pose(j,c){
      if(c.act==='roar'){
        const beat=c.t*27.18+c.seed*2;
        j.rz[j.at('jaw')]-=c.p.jaw*(.116+.172*Math.cos(beat));
        j.rz[j.at('neck')]+=.036*Math.sin(beat-.71);
      }
    }
  },
  build(b){
    const pup=b.v.young,female=!pup&&!b.v.male,tag=pup?'cub':female?'matron':'male';
    const base=pup?'#352822':female?'#AE8956':'#BD975F',back=pup?soot:female?'#705034':'#785739';
    const pale=pup?'#775943':female?'#D9B577':'#E1C18C',tip=pup?'#694332':'#B0834C';
    const w=female?1.062:pup?1.031:1;
    b.part('torso',null,[0,.627,0],s=>{
      s.hull([[-.488,.646,.507,.055],[-.407,.734,.436,.14],
        [-.282,.762,.409,.164],[-.12,.788,.415,.149],[.052,.854,.382,.176*w],
        [.222,.926,.342,.194*w],[.311,.943,.348,.188*w],[.423,.89,.399,.151],[.48,.756,.52,.073]],
        a=>a<27?back:a<104?base:pale,{seg:7,maxBends:1});
      pelt(s,{n:39,close:147,far:10,long:.101,wide:.063,seed:130,flow:()=>[-1,-.637,.115],
        both:true,color:base,tint:.236,lift:.317,keep:(x,y)=>y>.449});
      // A short, bristly crest following the slope of the spine.
      if(!pup)for(let i=0;i<(s.fine?23:7);i++){
        const u=i/(s.fine?22:6),x=.302-.527*u,y=.931-.217*u+.037*u*u,z=Math.sin(i*7)*.026;
        s.lock([x,y,z],[x-.087-.036*Math.sin(i*1.72),y+.039+.018*Math.cos(i*9),z*1.317],
          .049,[.088,.15,Math.sin(i*7)>0?1:-1],back,i%3?mask:tip);
      }
    },{tag});
    b.part('neck','torso',[.307,.713,0],s=>{
      s.limb([[.216,.706,.173,.139],[.325,.799,.213,.185*w,.239],[.437,.862,.214,.179*w,.205],
        [.521,.918,.181,.158*w,.196],[.626,.938,.143,.13]],
        a=>a<36?back:a<103?base:pale,{seg:7,maxBends:1});
      pelt(s,{n:72,close:186,far:17,long:(x,y)=>y>.964?.131:.099,wide:.071,color:base,
        flow:(x,y)=>[-1,y>.943?-.561:-1.464,.279],both:true,lift:.313,seed:84,tint:.26});
      if(!pup)pelt(s,{n:32,close:83,far:7,long:.117,wide:.061,flow:()=>[-1,.293,.253],
        keep:(x,y,z)=>y>.942&&z<.052,seed:11,both:true,own:true,color:back,tip:mask,lift:.707});
    },{tag});
    const nose=pup?.902:.967,eye=pup?.742:.77;
    b.part('head','neck',[.578,.923,0],s=>{
      const f=pup?1.12:w;
      s.limb([[.474,.92,.093,.093],[.542,.956,.141*f,.136*f,.148],
        [.639,.962,.164*f,.163*f,.179],[.718,.947,.151*f,.151*f,.174],
        [eye+.018,.921,.116,.111,.125],[nose-.094,.899,.089,.081,.09],
        [nose-.029,.882,.078,.08,.067],[nose+.015,.875,.048,.059,.062]],
        (a,i)=>i>=4?(a<61?mask:a>153?ink:soot):
          a<46?back:a<93?base:a<138?pale:pup?back:buff,{seg:8,maxBends:1});
      if(s.fine){
        s.stamp(stripe([[.565,.947],[.659,.942],[eye,.969],[eye+.046,.935],[nose,.896]],
          [.008,.048,.062,.071,.031]),mask);
        s.stamp(stripe([[.589,.986],[.687,1.022],[eye,.984],[eye+.061,.923]],
          [.004,.051,.061,.005]),pup?soot:back);
        s.stamp(stripe([[.675,1.036],[.727,1.029],[eye+.018,1.005],[eye+.045,.98]],
          [.002,.014,.017,.003]),pup?back:pale);
        s.stamp(stripe([[.652,.821],[.776,.796],[nose-.098,.807],[nose,.828]],
          [.009,.012,.008,.005]),ink);
        if(s.detail>1){
          for(let i=0;i<6;i++)s.stamp(blot(nose-.121+.019*i,.865-(i%2)*.014,.0041,5),ink);
          for(let i=0;i<8;i++)s.stamp(blot(.548+i*.021,.961+Math.sin(i*7)*.034,.007,5),back);
        }
      }
      pelt(s,{n:44,close:99,far:8,long:(x,y)=>x<.573?.084:.059,wide:.044,seed:73,
        color:base,keep:(x,y,z)=>x<.709&&y<1.032&&z>.06,flow:()=>[-1,-.46,.233],
        lift:.328,hang:.083,tint:.173,both:true});
      s.gaze(eye,.963,pup?.025:.019,ink,{iris:pup?'#744124':'#7E4826',lid:soot,tilt:-.159});
      nosePad(s,nose,.904,pup?.047:.052,.813);
      if(s.detail>1)for(const sign of [1,-1]){
        s.jointed([[nose-.041,.84,.053*sign],[nose-.046,.795,.052*sign],[nose-.052,.781,.049*sign]],
          [.011,.007,.001],'#EADDCA',5);
        for(let i=-2;i<2;i++)s.jointed([[nose-.068+.013*i,.852,.073*sign],
          [nose-.079+.012*i,.844+.023*i,.113*sign],[nose-.123,.834+.034*i,.14*sign]],
          [.0019,.0011,.0005],i%2?'#C6A387':'#211B1C',3);
      }
    },{tag});
    b.part('jaw','head',[.698,.817,0],s=>{
      s.limb([[.617,.83,.049,.11],[.729,.808,.053,.087],[nose-.105,.802,.037,.069],
        [nose-.016,.807,.031,.049]],a=>a<45?'#712B33':a<116?soot:mask,{seg:6});
      if(s.fine)s.limb([[.731,.823,.01,.048],[nose-.076,.816,.014,.037],
        [nose-.036,.819,.008,.029]],'#B56A63',{seg:5});
    },{tag});
    b.pair('ear','head',[.602,1.06,.097],s=>{
      s.leaf([.61,1.037,.093],[.569,pup?1.223:1.22,pup?.178:.186],pup?.17:.182,
        [.818,.129,.531],pup?mask:back,pup?soot:mask,{cup:.041,broad:.644,foot:.802});
      if(s.fine)for(let i=0;i<7;i++){
        const u=i/6;
        s.lock([.611-.047*u,1.069,.086+.079*u],[.61-.032*u,1.103+.035*(1-u)+.012*Math.sin(i*7),.073+.103*u],
          .027,[.92,0,.38],pup?soot:back,tip);
      }
    },{chiral:true,tag});
    b.part('tail','torso',[-.448,.647,0],s=>{
      s.limb([[-.433,.645,.041],[-.529,.536,.044],[-.567,.412,.06],
        [-.59,.3,.057],[-.612,pup?.257:.204,.023]],bands(base,back,mask,soot),{seg:6});
      pelt(s,{n:37,close:101,far:8,long:.095,wide:.058,seed:53,flow:()=>[-.24,-1,.165],
        keep:(x,y)=>y<.505,both:true,tint:.087,color:mask,hang:.221,lift:.289});
    },{tag});
    const limb={arm:.058*w,bone:.039*w,paw:.05*w,toe:1.462,up:base,
      low:bands(pup?mask:back,mask,soot),toes:soot,claw:ink,tag};
    pawLeg(b,'front',{...limb,x:.314,y:.685,k:.412,z:.112*w,top:.177,wide:.093*w});
    pawLeg(b,'hind',{...limb,x:-.314,y:.577,k:.201,z:.096*w,top:.165,wide:.085*w,
      arm:.051*w,bone:.033*w,paw:.046*w});
    b.muzzle=[nose,.8];
  },
};
