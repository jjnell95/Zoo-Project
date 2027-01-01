// Side elevations facing +x. The ringtail's two tail joints share the
// middle cross section so the alternating bands meet even on a tight turn.
import { bands, blot, nosePad, shade, stripe, type Ring } from './animals-rig.ts';
import { pawLeg } from './animals-limbs.ts';
import { BIRD, birdLeg } from './animals-birds.ts';
import type { RigSpec } from './animals-motion.ts';

const ink='#281F24',ivory='#FFF2D9';

export const ringtail:RigSpec={
  size:.157,len:.809,young:.359,female:.955,
  plan:{run:'bound',sit:'haunch',eat:'hold',sleep:['curl'],tail:'sway',tailUp:.38,tailRun:.25,
    look:1.24,headDown:-.58,walkNeck:-.11,sentry:.29,
    pose(j,c){
      const t=c.observing??0,up=Math.sin(Math.PI*t);
      j.rz[j.at('tail')]-=.81*up;
      j.ry[j.at('tail2')]+=.56*up*Math.sin(12*t);
      j.ry[j.rig.head]+=.62*up*Math.sin(7*t);
    }},
  build(b){
    const kit=b.v.young,tag=kit?'kit':'adult',coat=kit?'#AC8361':'#B69B77',back='#745444',tan='#D3B789';
    const fur=shade(back,coat,ivory,44,115);
    b.part('torso',null,[0,.262,0],s=>{
      s.hull([[-.313,.322,.228,.054],[-.239,.407,.152,.116],[-.144,.417,.158,.121],
        [-.015,.388,.172,.102],[.117,.373,.147,.111],[.202,.359,.168,.096],[.254,.33,.22,.07]],fur,{seg:9});
    },{tag});
    b.part('neck','torso',[.165,.275,0],s=>s.limb([[.142,.261,.102],[.229,.302,.105],[.303,.365,.088]],fur),{tag});
    b.part('head','neck',[.291,.361,0],s=>{
      s.hull([[.212,.404,.307,.057],[.269,.465,.277,.113],[.338,.473,.25,.127],
        [.399,.439,.256,.107],[.44,.39,.279,.079],[.488,.362,.298,.042]],shade(back,coat,ivory,45,106),{seg:10});
      s.stamp(blot(.383,.365,.071,12,.038,1.04,.91),ivory);
      s.stamp(stripe([[.254,.338],[.329,.321],[.396,.319],[.44,.341],[.477,.33]],[.003,.016,.03,.019,.004]),back);
      s.stamp(blot(.397,.363,.044,10,.05,1.17,.96),ink,{eps:.0013});
      s.gaze(.399,.37,kit?.043:.035,ink,{iris:'#744528',lid:ink});
      nosePad(s,.487,.346,.025);
      if(s.fine)for(const z of [-1,1])for(let i=0;i<3;i++)
        s.tube([[.45,.316+.007*i,.057*z],[.406+.022*i,.321+.023*i,.194*z]],[.0019,.0003],ivory,3);
    },{tag});
    b.pair('ear','head',[.278,.432,.08],s=>{
      s.leaf([.29,.402,.067],[.226,.555,.158],.134,[.9,.12,.55],back,ivory,{cup:.047,broad:.59});
      s.leaf([.299,.415,.072],[.249,.536,.149],.094,[.92,.16,.53],tan,'#BD8472',{cup:.026,broad:.58});
    },{chiral:true});
    const plume:Ring[]=[[-.259,.317,.046],[-.332,.309,.054],[-.383,.285,.055],[-.431,.256,.057],
      [-.482,.232,.058],[-.534,.214,.06],[-.589,.203,.062],[-.645,.198,.063],[-.7,.205,.063],
      [-.755,.221,.062],[-.804,.247,.059],[-.848,.279,.054],[-.886,.317,.047],[-.914,.363,.032],[-.922,.409,.006]];
    for(const end of [false,true])b.part(end?'tail2':'tail',end?'tail':'torso',end?[-.645,.198,0]:[-.259,.317,0],s=>{
      s.limb(plume,(_,i)=>i%2?ink:ivory,{seg:8,span:end?[7,14]:[0,7],caps:end?'end':'none',bends:2});
    });
    pawLeg(b,'front',{x:.165,y:.28,k:.16,z:.067,top:.073,arm:.037,bone:.02,paw:.026,
      up:coat,low:tan,toes:ivory,toe:1.85,five:true,tag});
    pawLeg(b,'hind',{x:-.185,y:.289,k:.124,z:.076,top:.1,arm:.052,bone:.024,paw:.029,
      up:coat,low:tan,toes:ivory,flat:true,five:true,tag});
    b.muzzle=[.487,.302];
  }
};

export const gambels_quail:RigSpec={
  size:.15,len:.536,young:.416,female:.94,
  plan:{...BIRD,oneLeg:0,bob:.34,walkNeck:-.12,runNeck:-.51,stride:.76,
    pose(j,c){
      const t=c.observing??0,alert=Math.sin(Math.PI*t);
      j.rz[j.at('neck')]+=.47*alert;
      j.rz[j.rig.head]-=.27*alert;
      j.ry[j.rig.head]+=alert*.93*Math.sin(t*10);
    }},
  build(b){
    const chick=b.v.young,male=!chick&&b.v.male,tag=chick?'chick':male?'cock':'hen';
    const chest=chick?'#EBC586':male?'#83909B':'#BCA887',back=chick?'#A06A37':male?'#625F63':'#84715D',
      wing=chick?'#B47B40':male?'#A64D2A':'#926748',cream=chick?'#FFE9A9':'#F4DBA8';
    b.part('torso',null,[-.011,.219,0],s=>{
      s.hull([[-.201,.262,.191,.038],[-.16,.309,.154,.083],[-.08,.344,.112,.113],
        [.014,.35,.088,.126],[.104,.318,.111,.102],[.167,.274,.163,.067],[.187,.233,.195,.032]],
        shade(back,chest,cream,44,111),{seg:12});
      if(male)s.stamp(blot(.043,.093,.055,10,.07,1.04,.71),ink);
      if(chick)s.stamp(stripe([[-.164,.273],[-.091,.313],[.029,.325],[.119,.281]],[.007,.022,.019,.003]),ink);
    },{tag});
    b.pair('wing','torso',[.082,.266,.081],s=>{
      s.hull([[-.21,.243,.21,.012],[-.136,.298,.185,.029],[-.042,.31,.154,.032],
        [.031,.308,.161,.034],[.087,.275,.204,.02],[.103,.247,.224,.013]],shade(back,wing,wing,71,118),
        {z:[.045,.082,.103,.108,.093,.08],seg:8});
      for(let i=0;i<5;i++){
        const x=-.108+.042*i,y=.185-.012*Math.sin(i);
        s.stamp(stripe([[x-.038,y+.084],[x-.018,y+.047],[x,y]],[.002,.011,.002]),cream);
      }
    },{tag,chiral:true});
    b.part('tail','torso',[-.147,.255,0],s=>{
      s.limb([[-.125,.237,.046,.051],[-.185,.26,.039,.064],[chick?-.214:-.284,.293,.014,.048]],back,{seg:8});
    },{tag});
    b.part('neck','torso',[.111,.246,0],s=>{
      s.limb([[.091,.22,.086,.076],[.128,.288,.079,.07],[.146,.35,.059,.057],[.156,.397,.047,.047]],chest,{seg:9});
    },{tag});
    b.part('head','neck',[.154,.388,0],s=>{
      s.hull([[.082,.421,.362,.031],[.118,.459,.337,.064],[.163,.473,.323,.077],
        [.212,.45,.345,.059],[.239,.41,.374,.032]],shade(male?'#AA4927':back,chest,male?ink:cream,53,112),{seg:12});
      if(male){
        s.stamp([[.115,.401],[.151,.444],[.184,.454],[.225,.43],[.237,.386],[.185,.332],[.162,.334]],ink);
        s.stamp(stripe([[.1,.381],[.134,.36],[.162,.338],[.19,.334],[.206,.344]],[.003,.013,.013,.011,.001]),ivory,{eps:.0015});
        s.stamp(stripe([[.102,.407],[.142,.438],[.19,.445],[.222,.425]],[.002,.012,.012,.003]),ivory,{eps:.0015});
      }else s.stamp(stripe([[.09,.389],[.14,.409],[.183,.416],[.229,.407]],[.003,.014,.013,.003]),cream);
      s.gaze(.192,.401,chick?.017:.013,ink,{iris:'#6F4323',lid:male?ink:back});
      if(!chick){
        const k=male?1:.64;
        s.tube([[.168,.446,0],[.165,.464+.046*k,0],[.167+.038*k,.464+.078*k,0],
          [.167+.073*k,.464+.069*k,0],[.167+.087*k,.464+.037*k,0]],
          [.007,.009,.017*k,.024*k,.01*k],male?ink:back,7);
      }
      s.hull([[.219,.403,.373,.031],[.246,.401,.374,.021],[.268,.381,.369,.005]],chick?'#BA7645':ink,{seg:7});
    },{tag});
    b.part('jaw','head',[.222,.374,0],s=>s.limb([[.218,.375,.01,.022],[.245,.368,.008,.014],[.261,.374,.003,.004]],back),{tag});
    birdLeg(b,{hip:[.018,.176,.059],ankle:[-.034,.065],sole:[.002,0],thigh:.041,shin:.016,bone:.006,
      toe:.058,claws:true,up:bands(cream,back),low:chick?'#DF914D':'#866550',tag});
    b.muzzle=[.265,.369];
  }
};
