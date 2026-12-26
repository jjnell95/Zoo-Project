import { bands, blot, nosePad, shade, stripe, type Shape } from './animals-rig.ts';
import type { RigSpec } from './animals-motion.ts';
import { pelt } from './animals-pelt.ts';
import { pawLeg } from './animals-limbs.ts';

const ink='#241F21',coal='#423F3E',iron='#68635A',oat='#E5D5B8',chin='#F4EAD6';

/** A timber wolf carries its big head just above the line of its back.
 * Fur grows down the sides of the neck and back across the saddle.
 * Pups start charcoal brown with a short dark muzzle and small ears. */
export const gray_wolf:RigSpec={
  size:.36,len:1.4,young:.36,female:.93,
  plan:{
    voice:'howl',foldHock:true,run:'gallop',walk:'lateral',eat:'gnaw',sleep:['curl','sternal'],sit:'dog',
    headDown:-.359,walkNeck:-.15,runNeck:-.262,tail:'sway',tailRun:.562,tailRest:-.054,
    stride:1.081,shy:.53,look:1.14,heave:.02,waterline:.816,stoop:[.271,.066],
    pose(j,c){
      if(c.act==='roar'){
        const breath=Math.sin(c.t*3.17+c.seed*19);
        j.rz[j.at('jaw')]-=c.p.jaw*(.074+.081*breath);
        j.ry[j.at('neck')]+=.141*Math.sin(c.t*1.12+c.seed*35);
      }
    }
  },
  build(b){
    const pup=b.v.young,male=b.v.male&&!pup,tag=pup?'pup':male?'male':'female';
    const back=pup?'#473B34':coal,base=pup?'#6F5844':male?'#948E82':'#B0A18D';
    const buff=pup?'#AD8260':'#D2B790',cream=pup?'#CDAF87':oat,pale=pup?'#D6BC96':chin;
    const width=male?1.057:pup?.963:1;
    b.part('torso',null,[0,.613,0],s=>{
      s.hull([[-.459,.695,.582,.047],[-.385,.8,.463,.124],[-.259,.824,.45,.143],
        [-.107,.821,.459,.136],[.02,.828,.41,.153],[.171,.861,.361,.171*width],
        [.307,.879,.361,.173*width],[.419,.816,.398,.142],[.49,.671,.503,.074]],
        a=>a<36?back:a<67?iron:a<105?base:a<124?buff:cream,{seg:7,maxBends:1});
      pelt(s,{n:62,far:17,close:211,long:x=>pup?.057:x>.17?.116:.095,wide:.066,
        flow:(x,y,z)=>[-1,y>.659?-.237:-.79,.058*z],both:true,seed:82,hang:.127,
        color:base,lift:.218,tint:.21,keep:(x,y)=>y>.416});
    },{tag});
    b.part('neck','torso',[.289,.673,0],s=>{
      s.limb([[.217,.66,.157,.148],[.357,.728,.211,.178*width,.205],
        [.469,.791,.207,.167*width,.193],[.565,.864,.161,.147*width,.151],[.63,.891,.113,.111]],
        a=>a<43?back:a<82?base:a<104?buff:a<131?cream:pale,{seg:7,maxBends:1});
      pelt(s,{n:70,far:15,close:212,long:(x,y)=>pup?.071:y<.801?.142:.128,wide:.084,
        both:true,flow:(x,y,z)=>[-1,y<.814?-1.4:-.534,z*.46],seed:11,
        lift:male?.334:.261,hang:.158,tint:.28,color:base});
    },{tag});
    const nose=pup?.877:.942;
    b.part('head','neck',[.586,.882,0],s=>{
      const r=pup?1.109:width;
      s.limb([[.471,.895,.085,.08],[.546,.926,.136*r,.129*r],
        [.646,.919,.149*r,.136*r],[.72,.901,.128,.109*r],[.767,.88,.089,.08,.078],
        [nose-.069,.852,.072,.063,.062],[nose-.015,.845,.057,.052,.047],[nose+.013,.846,.033,.044]],
        (a,i)=>i>=4?(a<61?iron:a<92?base:a<161?pale:ink):
          a<29?back:a<65?base:a<95?buff:a<135?pale:cream,{seg:8,maxBends:1});
      if(s.fine){
        // The darker bridge breaks into a fork between the brows. Amber
        // eyes sit over a cream mask, with a narrow black line below.
        s.stamp(stripe([[.548,.959],[.658,.977],[.734,.945],[.787,.91],[nose-.018,.878]],
          [.012,.071,.096,.041,.006]),pup?back:iron);
        s.stamp(stripe([[.557,.871],[.666,.891],[.713,.896],[.783,.878],[nose-.026,.84]],
          [.052,.061,.043,.031,.027]),pale);
        s.stamp(stripe([[.604,.927],[.668,.923],[.703,.934],[.755,.921],[.787,.896]],
          [.007,.035,.043,.041,.004]),pup?'#4C362B':'#594B40');
        s.stamp(stripe([[.651,1.005],[.681,.987],[.732,.976],[.765,.944]],
          [.006,.018,.032,.004]),cream);
        if(s.detail>1)s.stamp(stripe([[.669,.885],[.713,.866],[.749,.875],[.79,.844],[nose+.003,.81]],
          [.007,.012,.009,.016,.005]),buff);
        s.stamp(stripe([[.68,.84],[.743,.816],[.812,.798],[nose-.003,.802]],
          [.006,.013,.009,.006]),ink);
        if(!pup&&s.detail>1)for(let i=0;i<5;i++)s.stamp(blot(.799+i*.024,.847-(i%2)*.013,.004,5),iron);
      }
      pelt(s,{n:34,close:102,far:9,both:true,color:cream,seed:41,
        long:(x,y)=>pup?.049:x<.574?.126:.093,wide:.056,
        keep:(x,y,z)=>x<.647&&y<.978&&z>.061,flow:()=>[-1,-.62,.603],lift:.409,hang:.146,tint:.145});
      s.gaze(.732,.934,pup?.0245:.02,'#1C1816',{iris:pup?'#615143':'#D98926',lid:ink,tilt:.212});
      nosePad(s,nose,.866,pup?.039:.041,.798);
      if(s.detail>1)for(const z of [-1,1]){
        for(const u of [-1,0,1]){
          const x=nose-.038+.021*u;
          s.jointed([[x,.846,.06*z],[x-.022,.842+.025*u,.103*z],
            [x-.064,.829+.039*u,.142*z]],[.0022,.0017,.00075],'#F3E9D4',3);
        }
        s.jointed([[nose-.052,.816,.044*z],[nose-.055,.791,.046*z],[nose-.06,.777,.042*z]],
          [.009,.007,.0014],'#EADAC0',5);
      }
    },{tag});
    b.part('jaw','head',[.69,.821,0],s=>{
      s.limb([[.638,.817,.033,.076],[.736,.791,.032,.061],
        [nose-.054,.781,.022,.041],[nose-.006,.785,.017,.033]],
        a=>a<51?'#902F39':a<72?ink:pale,{seg:6});
      if(s.fine)s.limb([[.728,.817,.01,.038],[nose-.063,.805,.013,.031],[nose-.018,.802,.006,.026]],
        '#C87070',{seg:5});
    },{tag});
    b.pair('ear','head',[.594,1.015,.071],s=>{
      s.leaf([.592,1.002,.067],[pup?.573:.565,pup?1.133:1.182,pup?.121:.133],.143,
        [.904,.144,.455],back,pup?'#84614E':'#9C735A',{cup:.038,broad:.253,foot:.844});
      if(s.detail>1)for(let i=0;i<5;i++){
        const q=i/4;
        s.lock([.621,1.018,.037+.094*q],[.613,1.043+.039*(1-q)+.017*Math.sin(q*8),.043+.089*q],
          .026,[1,0,.43],base,cream,true);
      }
    },{chiral:true,tag});
    b.part('tail','torso',[-.409,.676,0],s=>{
      s.limb([[-.375,.709,.057],[-.488,.638,.078],[-.56,.532,.087],[-.595,.429,.079]],
        (a,i)=>a<42?back:a<107?base:cream,{seg:7});
      pelt(s,{n:29,close:95,far:9,long:.112,wide:.065,color:base,seed:673,
        flow:()=>[-.55,-1,.05],tint:.13,lift:.29,hang:.149});
    },{tag});
    b.part('tail2','tail',[-.583,.47,0],s=>{
      s.limb([[-.571,.498,.079],[-.615,.379,.088],[-.639,.276,.072],
        [-.673,.21,.044],[-.697,.155,.013]],(a,i)=>i>1?back:a<65?iron:a<116?base:cream,
        {seg:6,maxBends:2});
      pelt(s,{n:31,close:92,far:8,long:(x,y)=>y<.246?.055:.102,wide:.057,color:back,
        seed:319,flow:()=>[-.473,-1,.01],tint:.131,lift:.314});
    },{tag});
    const stocking=(s:Shape)=>pelt(s,{n:9,close:27,long:.077,wide:.048,
      flow:()=>[-.364,-1,.089],lift:.186,hang:.189,tint:.17});
    pawLeg(b,'front',{x:.307,y:.609,z:.101,k:.373,top:.139,wide:.081,
      arm:.057,bone:.033,paw:.048,foot:.026,toe:1.541,
      up:bands(base,base,buff,cream),low:shade(buff,cream,cream),
      toes:cream,claw:ink,mark:stocking,
      markLow:s=>s.stamp(stripe([[.268,.361],[.288,.282],[.318,.188]],[.004,.017,.003]),iron),tag});
    pawLeg(b,'hind',{x:-.274,y:.619,z:.091,k:.216,top:.167,wide:.077,
      arm:.062,bone:.031,paw:.044,foot:-.067,back:.152,toe:1.525,
      up:bands(base,base,buff,cream),low:shade(buff,cream,cream),
      toes:cream,claw:ink,mark:stocking,tag});
    b.muzzle=[nose,.802];
  }
};
