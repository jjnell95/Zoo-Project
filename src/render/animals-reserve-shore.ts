// The stocky banded swimmer has a tall keel and a thick bill. The coastal
// browser's mane runs across two joints and continues down to the shoulders.
// As elsewhere in the collection, one drawing unit is a meter and +X is forward.
import { BIRD, flipper, flippers, webFoot } from './animals-birds.ts';
import { hoofLeg } from './animals-limbs.ts';
import { bands, blot, shade, stripe, type Ring, type Shape } from './animals-rig.ts';
import type { RigSpec } from './animals-motion.ts';

const ink='#1D1821', ivory='#FFF7E3';
export const humboldt_penguin:RigSpec={
  joinedNeck:true, size:.18, len:.677, young:.38, female:.94,
  plan:{...BIRD,walk:'waddle',run:'waddle',sleep:['prone','stand'],sit:'haunch',
    bob:0,oneLeg:0,swimPitch:-1.51,waterline:.56,peck:[-1.08,.229,.99,-1.65],headDown:-.21,
    neckMax:1.5,shy:.17,tail:'still',heave:0,pose:flippers},
  build(b){
    const chick=b.v.young, tag=chick?'down':'band', black=chick?'#737272':'#24303B', belly=chick?'#DCCFBD':ivory,
      horn=chick?'#41404B':'#272529', feet=chick?'#75635F':'#372F36', pink=chick?feet:'#E7837B';
    // Slice through the horizontal breast band as well as the two vertical
    // flanks. The downy juvenile has neither an adult mask nor a gorget.
    const body:Ring[]=[
      [.041,.629,.038,.044],[.034,.587,.064,.066],[.024,.554,.067,.069],
      [.026,.519,.081,.083],[.028,.483,.095,.095],[.029,.447,.106,.11],
      [.023,.403,.124,.124],[.017,.336,.142,.138],[.014,.24,.143,.143],
      [.004,.155,.126,.122],[-.022,.097,.094,.102],[-.036,.053,.049,.066],
    ];
    function form(s:Shape,top:boolean){
      s.limb(body,(a,i)=>{
        if(chick)return a<86?belly:black;
        if(i<2)return a<52||a>115?black:belly;
        if(i===4 || a>92 || (i>4&&i<10&&a>49&&a<76))return black;
        return belly;
      },{seg:14,soft:4,span:top?[0,3]:[3,body.length-1],caps:top?'none':'end'});
    }
    b.part('torso',null,[-.019,.303,0],s=>{
      form(s,false);
      if(!chick)for(const [x,y,r] of [[-.064,.325,.009],[.022,.294,.01],[-.027,.218,.007],[.068,.371,.008],[-.02,.39,.006]])
        s.stamp(blot(x,y,r,6,.12),black,{from:'front',eps:.0021});
    },{tag});
    b.part('neck','torso',[.026,.519,0],s=>form(s,true),{tag});
    b.part('head','neck',[.035,.594,0],s=>{
      s.limb([[-.038,.608,.027,.03],[-.015,.615,.056,.051],[.018,.619,.061,.058],
        [.057,.615,.058,.055],[.083,.603,.044,.041],[.102,.598,.028,.026]],black,{seg:12});
      if(!chick){
        s.stamp(stripe([[.083,.634],[.05,.656],[.018,.656],[-.005,.622],[.003,.581],[.028,.552]],
          [.004,.012,.013,.017,.021,.024]),belly,{eps:.0021});
        s.stamp(blot(.082,.597,.023,10,.075,1.44,1.14),pink,{eps:.0024});
      }
      s.limb([[.084,.604,.027,.032,.016],[.109,.598,.027,.023,.009],[.143,.592,.022,.017,.006],
        [.168,.583,.017,.012,.004],[.178,.567,.01,.009,.004],[.173,.555,.002,.003]],
        bands(chick?horn:pink,horn,horn,'#534540',horn),{seg:9});
      s.gaze(.058,.618,.0107,ink,{iris:'#834930',lid:chick?horn:pink,tilt:-.147});
    },{tag});
    b.part('jaw','head',[.08,.591,0],s=>s.limb([[.063,.59,.005,.024,.021],[.106,.587,.004,.024,.018],
      [.138,.582,.004,.016,.011],[.168,.573,.003,.009,.008]],bands(pink,horn,horn),{seg:7}),{tag});
    b.pair('wing','torso',[.011,.456,.107],s=>flipper(s,[.012,.46,.108],.288,.073,.069,black,belly),{tag,chiral:true});
    b.part('tail','torso',[-.075,.118,0],s=>s.limb([[-.064,.122,.041,.054],[-.106,.063,.021,.049],
      [-.142,.026,.005,.016]],black,{seg:6}),{tag});
    b.leg('hind',{hip:[-.012,.13,.054],knee:[.01,.072,.054],sole:[-.006,0,.054],bend:-1,
      upper:s=>s.limb([[-.012,.143,.042],[.01,.056,.027]],belly,{z:.054,seg:6}),
      lower:s=>{s.limb([[.01,.079,.026],[-.006,.014,.021]],feet,{z:.054,seg:6});webFoot(s,-.006,.054,.068,feet,ink);},tag});
    b.muzzle=[.173,.561];
  }
};

export const lowland_tapir:RigSpec={
  size:.635,len:2.182,young:.314,female:1.064,
  plan:{walk:'amble',run:'gallop',eat:'browse',wade:true,sleep:['sternal','side'],
    skin:'hide',tail:'still',waterline:.792,headDown:-.515,walkNeck:-.118,chin:.58},
  build(b){
    const calf=b.v.young,tag=calf?'spotted':'crested',brown=calf?'#904C2D':'#655349', ridge=calf?'#733624':'#483931',
      muzzle=calf?'#C59464':'#928074',pale=calf?'#FFE1A1':'#AE9680',extremity=calf?'#693B29':'#453936';
    b.part('torso',null,[-.039,.677,0],s=>{
      s.hull([[-.893,.76,.531,.121],[-.819,.949,.423,.249],[-.638,1.068,.362,.348],
        [-.395,1.108,.286,.387],[-.122,1.076,.239,.422],[.124,1.009,.251,.383],[.361,.991,.304,.338],
        [.541,.938,.387,.275],[.639,.791,.51,.179]], shade(ridge,brown,calf?'#BC7D48':'#857162'),{seg:12,soft:6});
      if(calf){
        // Four uneven, interrupted rows of camouflage over the barrel and rump.
        for(let row=0;row<4;row++){
          const y=.441+.151*row, split=-.31+.108*Math.sin(row*4);
          s.stamp(stripe([[-.79,y+.047],[-.68,y+.083],[-.485,y+.048],[split,y]],[.008,.037,.035,.016]),pale);
          s.stamp(stripe([[split+.054,y],[split+.136,y-.021],[.128,y-.045],[.322,y-.013]],[.013,.039,.026,.007]),pale);
          for(let i=0;i<4;i++)s.stamp(blot(.201+.083*i,y+.047+.025*Math.cos(i+row),.029,7,.068,1.24,.91),pale);
        }
      }
    },{tag});
    b.part('neck','torso',[.366,.669,0],s=>{
      s.limb([[.295,.698,.286,.219],[.514,.723,.298,.269],[.69,.761,.235,.223],
        [.811,.755,.206,.194]],shade(ridge,brown,muzzle),{seg:10});
      if(!calf)s.limb([[.252,.938,.04,.054],[.39,.981,.066,.074],[.582,1.013,.091,.079],
        [.759,1.003,.112,.073],[.841,.968,.102,.061]],ridge,{seg:7});
      else for(let i=0;i<3;i++)s.stamp(blot(.595,.597+i*.107,.023,6,.063,1.58,1),ivory);
    },{tag});
    b.part('head','neck',[.732,.788,0],s=>{
      s.limb([[.624,.79,.206,.157],[.776,.808,.226,.191],[.927,.77,.186,.169],
        [1.029,.692,.143,.124],[1.123,.637,.106,.113]],shade(brown,brown,muzzle),{seg:11});
      if(!calf)s.limb([[.686,.989,.12,.074],[.804,1.018,.083,.078],[.925,.944,.044,.065],
        [1,.839,.006,.028]],ridge,{seg:6});
      s.stamp(stripe([[.73,.733],[.87,.707],[.98,.66],[1.092,.604]],[.013,.046,.053,.016]),pale);
      s.stamp(blot(.911,.794,.045,9,.09,1.18,.94),ridge);
      s.gaze(.909,.799,.029,ink,{iris:'#936039',lid:'#3E2D23',fold:'#A38066',tilt:-.26});
    },{tag});
    b.part('jaw','head',[.89,.628,0],s=>s.limb([[.843,.627,.079,.114],[.978,.571,.07,.121],[1.116,.543,.044,.082],
      [1.164,.548,.016,.053]],shade(extremity,muzzle,pale),{seg:7}),{tag});
    b.pair('ear','head',[.688,.928,.138],s=>{
      s.leaf([.676,.922,.119],[.596,1.129,.277],.174,[.88,.221,.48],ivory,ivory,{broad:.58,cup:.038});
      s.leaf([.684,.919,.118],[.615,1.102,.254],.173,[.88,.221,.48],extremity,ridge,{broad:.608,cup:.058});
    },{chiral:true,tag});
    b.part('trunk','head',[1.052,.701,0],s=>{
      s.limb([[.994,.691,.119,.135],[1.103,.688,.114,.117],[1.198,.639,.107,.105],[1.234,.556,.088,.087],
        [1.233,.507,.076,.083],[1.268,.462,.065,.081]],(a,i)=>i===4?extremity:a>98?muzzle:brown,{seg:9});
      for(const z of [-1,1])s.stud([1.278,.452,z*.036],[.59,-.814,.15*z],.023,.013,ink,{sides:8,long:1.25});
    },{tag});
    b.part('tail','torso',[-.829,.711,0],s=>s.limb([[-.814,.743,.049],[-.903,.696,.036],[-.916,.607,.022]],extremity,{seg:6}),{tag});
    for(const side of ['front','hind'] as const){
      const front=side==='front';
      hoofLeg(b,side,{x:front?.398:-.56,y:.681,k:.297,z:.189,top:front?.164:.215,wide:.134,arm:.11,
        bone:.074,hoof:.1,up:brown,low:bands(brown,extremity,'#493D39'),nails:'#AA927B',nailCount:front?4:3,tag});
    }
    b.muzzle=[1.257,.468];
  }
};
