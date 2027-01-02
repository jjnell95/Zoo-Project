import type { RigSpec } from './animals-motion.ts';
import { bands, blot, DOE, shade, stripe, type Shape } from './animals-rig.ts';
import { hoofLeg } from './animals-limbs.ts';
import { pelt } from './animals-pelt.ts';

const coal='#271F24',cream='#FFF1D5';

// Three tines and the tip of each beam. The heavy brow tine points
// forward, the two shorter points fork upwards from the rear beam.
function sikaRack(s:Shape){
  const horn=bands('#5C3928','#754C2F','#895B35','#96643D','#BF9056','#ECD5A1');
  for(const z of [-1,1]){
    s.tube([[.603,1.244,.064*z],[.594,1.327,.084*z],[.555,1.417,.121*z],
      [.466,1.498,.177*z],[.386,1.606,.232*z],[.309,1.694,.251*z],[.297,1.749,.256*z]],
      [.03,.026,.023,.018,.015,.009,.002],horn,5,2);
    s.tube([[.588,1.332,.086*z],[.636,1.378,.101*z],[.69,1.441,.118*z],
      [.711,1.509,.127*z]],[.021,.017,.012,.002],bands('#714529','#A0754A','#E5C28B'),5,2);
    s.tube([[.469,1.489,.177*z],[.476,1.561,.172*z],[.513,1.663,.164*z]],
      [.016,.013,.002],bands('#7F5634','#E5C28B'),5,2);
    s.tube([[.367,1.627,.236*z],[.375,1.691,.241*z],[.4,1.752,.256*z]],
      [.013,.009,.001],bands('#9E7249','#E5C28B'),5,2);
  }
}
export const sika_deer:RigSpec={
  size:.386,len:1.59,young:.385,female:.854,
  plan:{sleep:['sternal'],eat:'graze',browse:.4,chin:.31,walkNeck:-.058,runNeck:-.231,
    headDown:-.49,stride:1.06,shy:.39,run:'bound',tail:'sway',tailRun:1.21,
    pose(j,c){
      const t=c.observing??0,alert=Math.sin(Math.PI*t),tail=j.at('tail');
      j.rz[tail]-=1.69*Math.min(1,alert*1.66);
      j.ry[tail]+=.35*alert*Math.sin(t*35);
      j.rz[j.at('neck')]+=.232*alert;
      j.ry[j.rig.head]+=.93*alert*Math.sin(7*t);
    }},
  build(b){
    const fawn=b.v.young,stag=b.v.male&&!fawn,tag=fawn?'fawn':stag?'stag':'hind';
    const fur=fawn?'#C57537':stag?'#A95727':'#B76B35',neck=stag?'#7E4025':fur,
      tan=fawn?'#E5A05D':'#C88749',umber='#633622',mark=fawn?'#FFFCE7':'#FFE1A5';
    b.part('torso',null,[-.041,.716,0],s=>{
      s.hull([[-.611,.846,.658,.062],[-.494,.964,.57,.159],[-.342,1.004,.532,.192],
        [-.137,.973,.509,.208],[.106,.973,.471,.211],[.298,.984,.501,.188],
        [.445,.913,.568,.148],[.496,.792,.62,.079]],
        (a,i)=>i===0?cream:a<17?umber:a<111?fur:a<142?tan:cream,{seg:9,soft:4});
      s.stamp(blot(-.584,.761,.148,9,.04,.85,1.16),coal);
      s.stamp(blot(-.587,.747,.145,9,.03,.819,1.04),cream,{eps:.0015});
      for(let i=0;i<10;i++){
        const x=-.399+.077*i;
        for(let k=0;k<(s.fine?3:1);k++){
          const y=.91-.097*k+.022*Math.sin(1.51*i+.82*k);
          if((x<-.32||x>.2)&&k>=2)continue;
          const r=(fawn?.021:.017)+.003*Math.sin(18*i+k);
          s.stamp(blot(x+.027*(k%2),y,r,5,.076,1.22,1),mark);
        }
      }
    },{tag});
    b.part('neck','torso',[.335,.785,0],s=>{
      s.limb([[.252,.722,.195,.16],[.42,.904,stag?.184:.152,.133],
        [.531,1.063,stag?.134:.108,.099],[.62,1.177,.088,.077]],
        (a,i)=>a<31?umber:a>134&&i===2?cream:neck,{seg:9});
      if(stag)pelt(s,{n:18,close:38,both:true,seed:33,long:.075,wide:.056,keep:(x,y)=>x>.449&&y>.76,flow:()=>[-.27,-1,.04],lift:.25});
    },{tag});
    b.part('head','neck',[.617,1.194,0],s=>{
      s.limb([[.544,1.24,.056,.061],[.652,1.189,.119,.108],[.745,1.135,.095,.085],
        [.851,1.071,.067,.059],[.926,1.027,.058,.056],[.947,1.014,.032,.047]],
        (a,i)=>i===4?coal:a>134?cream:a<39?neck:i===3&&a>84?cream:tan,{seg:10});
      s.stamp(blot(.737,1.184,.048,9,.03,1.34,.78),cream);
      s.stamp(stripe([[.673,1.181],[.738,1.164],[.814,1.111]],[.006,.032,.002]),umber);
      s.stamp(blot(.929,1.034,.018,8,.03,1.3,.73),'#110F17');
      s.gaze(.735,1.178,fawn?.034:.029,coal,{...DOE,tilt:-.24});
      if(stag)sikaRack(s);
    },{tag});
    b.part('jaw','head',[.721,1.069,0],s=>s.limb([[.693,1.085,.054,.068],[.814,1.016,.039,.054],
      [.898,.975,.025,.041]],shade(umber,cream,cream),{seg:6}));
    b.pair('ear','head',[.593,1.238,.065],s=>{
      s.leaf([.597,1.226,.066],[.453,1.341,.209],.113,[.865,.18,.42],neck,cream,{cup:.038,broad:.57});
      s.leaf([.607,1.244,.082],[.483,1.334,.195],.061,[.865,.18,.42],tan,'#DFA27F',{cup:.023,broad:.57});
    },{chiral:true,tag});
    b.part('tail','torso',[-.536,.856,0],s=>{
      s.limb([[-.511,.876,.04,.042],[-.612,.809,.045,.057],[-.638,.737,.038,.052],
        [-.654,.676,.005,.01]],a=>a<52?umber:cream,{seg:7});
    });
    const low=bands(tan,tan,umber,coal);
    hoofLeg(b,'front',{x:.31,y:.701,k:.355,z:.113,top:.148,wide:.084,arm:.069,bone:.028,hoof:.046,plain:true,seg:5,up:bands(fur,tan,tan),low,tag});
    hoofLeg(b,'hind',{x:-.369,y:.74,k:.392,z:.121,top:.182,wide:.104,arm:.081,bone:.032,hoof:.049,
      back:.121,foot:-.044,plain:true,seg:5,up:bands(fur,fur,tan,tan),low,tag,
      mark:s=>{s.stamp(blot(-.589,.726,.152,11,.027,.89,1.12),cream);
        for(let i=0;i<4;i++)s.stamp(blot(-.436+.057*i,.741+.031*Math.sin(2*i),.015,6,.07),mark);}});
    b.muzzle=[.943,.991];
  }
};

// A high shoulder down to a short bear-like tail. Both sexes carry
// hooked horns. The calf has dark legs and a cinnamon coat.
export const golden_takin:RigSpec={
  size:.585,len:2.19,young:.413,female:.863,
  plan:{sleep:['sternal'],eat:'browse',browse:.67,chin:.32,walkNeck:-.087,headDown:-.58,
    run:'gallop',stride:.93,tail:'sway',tailRun:.21,shy:.2,
    pose(j,c){
      const t=c.observing??0,sway=Math.sin(Math.PI*t),toss=-.27*Math.sin(t*4*Math.PI)*sway;
      j.rz[j.at('neck')]+=toss;
      j.rz[j.rig.head]+=toss*1.18;
      j.ry[j.rig.head]+=.51*sway*Math.cos(t*3*Math.PI);
      j.rx[j.rig.head]+=.195*sway*Math.sin(t*11);
    }},
  build(b){
    const kid=b.v.young,tag=kid?'kid':b.v.male?'bull':'cow',light=kid?'#DF9E57':'#FFE496',
      gold=kid?'#AF642F':b.v.male?'#EBA945':'#F3BE62',shadow=kid?'#77432C':'#B36D2D',
      face=kid?'#71432A':'#CC8037',dark='#462921',nose='#34252B';
    b.part('torso',null,[-.083,.846,0],s=>{
      s.hull([[-.889,1.038,.687,.123],[-.727,1.196,.561,.249],[-.46,1.224,.496,.318],
        [-.193,1.203,.422,.341],[.15,1.318,.396,.363],[.404,1.405,.431,.325],
        [.587,1.326,.49,.273],[.754,1.148,.693,.171]],shade(light,gold,shadow,46,124),{seg:10});
      pelt(s,{n:56,close:114,seed:23,both:true,long:.16,wide:.13,flow:()=>[-.41,-1,.05],lift:.26,hang:.34});
      for(let i=0;i<8;i++)for(const z of [-1,1]){
        const x=-.595+.15*i;
        s.lock([x,.678,z*.269],[x-.104,.396+.066*Math.sin(i*.9),z*.23],.171,[-.13,.03,z],gold,shadow);
      }
    },{tag});
    b.part('neck','torso',[.466,.942,0],s=>{
      s.limb([[.273,.915,.354,.32],[.557,1.042,.369,.29],[.767,1.108,.26,.206],[.899,1.167,.179,.161]],
        shade(light,gold,shadow,54,124),{seg:9});
      for(const z of [-1,1])for(let i=0;i<7;i++){
        const f=i/6;
        s.lock([.586+.19*f,1.173-.239*f,z*(.281-.113*f)],[.49+.18*f,.735-.134*f,z*(.277-.073*f)],
          .146,[.21,.1,z],i%3?gold:light,shadow);
      }
    },{tag});
    b.part('head','neck',[.867,1.158,0],s=>{
      // High-set eyes, a convex nose bridge and a large bare muzzle.
      s.limb([[.737,1.219,.101,.134],[.891,1.181,.225,.205],[1.042,1.134,.194,.179],
        [1.189,1.017,.148,.137],[1.265,.906,.118,.131],[1.258,.831,.072,.114]],
        (a,i)=>i===4?nose:a<47?light:a>129?shadow:i===2?face:gold,{seg:10});
      s.stamp(stripe([[.897,1.237],[1.025,1.172],[1.133,1.034]],[.015,.067,.003]),shadow);
      s.stamp(blot(1.266,.867,.092,10,.044,.97,1.29),nose);
      s.stamp(blot(1.278,.906,.029,9,.01,1.14,.61),'#130F19',{eps:.002});
      s.gaze(1.017,1.178,kid?.049:.039,coal,{...DOE,tilt:-.15});
      if(!kid)for(const z of [-1,1]){
        const out=b.v.male?1:.86;
        s.tube([[.86,1.299,.075*z],[.865,1.379,.188*z],[.853,1.401,.277*z*out],
          [.802,1.416,.355*z*out],[.696,1.476,.374*z*out],[.604,1.596,.349*z*out],[.576,1.659,.319*z*out]],
          [.053,.079,.077,.06,.044,.025,.004],bands('#87603C','#675143','#4D3F36','#42322D',coal,coal),7,3);
      }
      for(let i=-2;i<=2;i++)s.lock([.987,.986,.047*i],[.871,.636+.026*i*i,.047*i],
        .114,[1,0,.39*i],shadow,kid?dark:'#91552E');
    },{tag});
    b.part('jaw','head',[.987,1.01,0],s=>s.limb([[.957,1.021,.085,.128],[1.087,.89,.078,.109],
      [1.205,.785,.042,.092]],shade(dark,face,shadow),{seg:6}),{tag});
    b.pair('ear','head',[.79,1.191,.139],s=>{
      s.leaf([.812,1.213,.135],[.69,1.252,.356],.154,[.91,.27,.39],gold,dark,{cup:.031,broad:.68});
    },{chiral:true,tag});
    b.part('tail','torso',[-.769,1.111,0],s=>{
      s.limb([[-.741,1.09,.053],[-.868,1.041,.079],[-.918,.917,.074],[-.94,.769,.015]],bands(light,gold,shadow));
    },{tag});
    const low=bands(shadow,dark,dark,coal);
    hoofLeg(b,'front',{x:.424,y:.802,k:.396,z:.181,top:.202,wide:.139,arm:.125,bone:.055,hoof:.083,
      up:bands(gold,gold,shadow),low,tag});
    hoofLeg(b,'hind',{x:-.54,y:.85,k:.372,z:.193,top:.25,wide:.148,arm:.131,bone:.057,hoof:.086,
      back:.167,foot:-.069,up:bands(gold,gold,shadow),low,tag});
    b.muzzle=[1.276,.803];
  }
};
