// South Asian hoofstock. Coordinates in metres, x towards the nose.
// Different silhouettes, antlers and horn profiles in both sexes.
import type { RigSpec } from './animals-motion.ts';
import { bands, blot, DOE, shade, stripe, type Shape, type V3 } from './animals-rig.ts';
import { hoofLeg } from './animals-limbs.ts';
import { pelt } from './animals-pelt.ts';

const sides=[-1,1] as const;
const chalk='#FFF5DE',hoof='#322724',ink='#231D1D';

/** The horn grows out to the side, up, then forwards and in. The pale,
 * wrinkled base grades into yellow ochre and a glossy dark point. */
function gaurHorns(s:Shape,bull:boolean) {
  for(const z of sides){
    const h=bull?1:.89,d=bull?1:.827;
    const p=(x:number,y:number,w:number):V3=>[1.338+x,1.782+y*h,(.103+w*d)*z];
    const path=[p(-.01,-.01,.006),p(-.054,.042,.179),p(-.04,.119,.31),p(-.005,.221,.37),
      p(.037,.333,.365),p(.092,.426,.311),p(.154,.507,.221),p(.222,.556,.105)];
    const r=(n:number)=>d*n;
    s.tube(path,[.098,.089,.078,.063,.049,.037,.024,.003].map(r),
      bands('#A28465','#BE9A60','#E1BA70','#E2BC6E','#C09A54','#5B442A','#201D20'),s.fine?9:5);
    if(s.detail>1)for(let i=1;i<7;i++){
      const ring=(t:number):V3=>p(-.01-.044*t,-.01+.052*t,.006+.173*t);
      s.tube([ring(i/7),ring(i/7+.041)],[r(.104-.0018*i),r(.104-.0018*i)],i%2?'#B39063':'#896B4D',10);
    }
  }
}

export const gaur:RigSpec={
  size:.84,len:3.27,young:.344,female:.818,
  plan:{sleep:['sternal'],eat:'graze',chin:.34,walkNeck:-.068,runNeck:-.13,headDown:-.23,
    shy:.23,stride:1.235,run:'gallop',tail:'sway',tailRun:.65,bob:.026},
  build(b) {
    const calf=b.v.young,bull=b.v.male&&!calf,tag=calf?'calf':bull?'bull':'cow';
    const dark=calf?'#8C4A28':bull?'#221D1B':'#49322B',umber=calf?'#BA7541':bull?'#382923':'#674637',
      warm=calf?'#DA995C':bull?'#50382B':'#855945',milk=calf?'#E4BA82':'#F4E6C7';
    b.part('torso',null,[0,1.18,0],s=>{
      // The spine steps up in front of the hips into the high dorsal ridge.
      const ridge=bull?1:calf?.2:.59;
      s.hull([[-1.239,1.412,1.195,.123],[-1.125,1.609,.928,.337],[-.897,1.72,.81,.431],
        [-.601,1.735,.779,.439],[-.513,1.74+.11*ridge,.741,.467],[-.262,1.758+.168*ridge,.684,.5],
        [.21,1.795+.245*ridge,.613,.477],[.578,1.791+.258*ridge,.603,.443],
        [.813,1.71+.197*ridge,.652,.371],[1.016,1.524,.765,.237],[1.153,1.276,.982,.103]],
        (a,i)=>a<37?dark:a>139?dark:i<2||a>112?umber:warm,{seg:9,soft:8});
      if(s.fine)pelt(s,{n:42,close:158,both:true,seed:136,keep:(x,y)=>x>-.61&&y>1.676,
        long:.053,wide:.092,flow:()=>[-1,-.28,0],lift:.44,hang:.12,tint:.22});
    },{tag});
    b.part('neck','torso',[.713,1.377,0],s=>{
      const wide=bull?.369:.29;
      s.limb([[.597,1.26,.548,wide],[.828,1.369,.488,wide,.544],[1.062,1.458,.348,.289,.498],
        [1.268,1.524,.256,.221,.393],[1.442,1.557,.173,.167,.286]],
        shade(dark,umber,dark,51,112),{seg:8,soft:6});
      // Loose skin under the throat, broadest under the chin.
      if(!calf)s.limb([[.996,1.288,.168,.057],[1.125,1.084,.17,.061],[1.243,1.013,.13,.043],
        [1.33,1.168,.109,.055],[1.372,1.387,.085,.075]],bands(umber,dark,dark,umber),{seg:5});
    },{tag});
    b.part('head','neck',[1.349,1.575,0],s=>{
      s.limb([[1.22,1.724,.105,.151],[1.361,1.672,.255,.255],[1.478,1.543,.235,.213],
        [1.595,1.417,.167,.154],[1.703,1.288,.149,.127],[1.799,1.187,.14,.142],[1.88,1.136,.068,.098]],
        (a,i)=>i>4?ink:i===4?'#C0A079':a<49&&i<2?'#AD8A64':a>141?dark:umber,{seg:9});
      s.stamp(blot(1.491,1.724,.16,10,.065,1.1,.8),'#BA9769');
      s.stamp(stripe([[1.3,1.609],[1.462,1.561],[1.612,1.405]],[.026,.057,.008]),dark);
      s.stamp(blot(1.819,1.22,.032,7,.12,1.16,.71),'#130F11');
      s.gaze(1.495,1.589,.043,undefined,{...DOE,tilt:-.347});
      if(!calf)gaurHorns(s,bull);
    },{tag});
    b.part('jaw','head',[1.473,1.409,0],s=>{
      s.limb([[1.343,1.455,.137,.175],[1.443,1.301,.113,.153],[1.632,1.131,.084,.118],[1.758,1.052,.057,.116]],
        bands(dark,umber,'#AC8E6E'),{seg:6});
    },{tag});
    b.pair('ear','head',[1.295,1.645,.195],s=>{
      s.leaf([1.306,1.66,.172],[1.129,1.596,.466],.219,[.76,.326,.59],dark,'#A16C54',{broad:.56});
    },{tag,chiral:true});
    b.part('tail','torso',[-1.179,1.515,0],s=>{
      s.limb([[-1.147,1.553,.067],[-1.26,1.379,.055],[-1.315,1.014,.033],[-1.34,.726,.037],
        [-1.35,.54,.077],[-1.399,.355,.053],[-1.459,.245,.007]],bands(umber,umber,dark,ink,ink),{seg:5});
      pelt(s,{n:20,both:true,keep:(_,y)=>y<.703,long:.129,wide:.053,flow:()=>[-.3,-1,0],lift:.19,tint:.3});
    },{tag});
    const low=bands(milk,milk,milk,hoof),up=bands(umber,umber,dark,milk);
    hoofLeg(b,'front',{x:.675,y:1.213,z:.254,k:.525,top:.327,wide:.192,arm:.178,bone:.077,hoof:.117,back:.034,up,low,tag});
    hoofLeg(b,'hind',{x:-.839,y:1.239,z:.251,k:.603,top:.359,wide:.223,arm:.189,bone:.075,hoof:.121,back:.187,up,low,tag});
    b.muzzle=[1.831,1.042];
  }
};

/** Nilgai carry the weight over a high wither, with slim lower legs and
 * dark bracelets just above the pale pastern. Both sexes have a bib. */
export const nilgai:RigSpec={
  size:.536,len:2.154,young:.377,female:.874,
  plan:{sleep:['sternal'],eat:'browse',browse:.282,chin:.316,walkNeck:-.064,runNeck:-.247,headDown:-.435,
    shy:.3,stride:1.146,run:'gallop',tail:'sway',tailRun:1.073},
  build(b){
    const calf=b.v.young,male=b.v.male&&!calf,tag=calf?'calf':male?'bull':'cow';
    const coat=male?'#727D87':calf?'#D5A263':'#B6804A',dark=male?'#3B4249':calf?'#93562F':'#784226',
      warm=male?'#897F73':'#D09860',neck=male?'#535D67':warm,smoke=male?'#2F2F30':'#6E4A2E';
    b.part('torso',null,[0,1.016,0],s=>{
      s.hull([[-.891,1.087,.816,.092],[-.777,1.237,.712,.222],[-.583,1.286,.657,.292],
        [-.293,1.332,.623,.316],[.093,1.403,.554,.33],[.415,1.53,.544,.3],
        [.583,1.488,.59,.234],[.76,1.132,.716,.153],[.796,.972,.828,.088]],
        (a,i)=>a<18?dark:a>148?chalk:i<2?warm:coat,{seg:9,soft:6});
      s.stamp(blot(-.852,.919,.14,10,.043,.772,1.49),chalk);
      if(male)s.stamp(stripe([[.576,.91],[.534,1.103],[.44,1.387]],[.044,.071,.031]),'#5D656E');
    },{tag});
    b.part('neck','torso',[.479,1.147,0],s=>{
      s.limb([[.413,1.039,.366,.259],[.597,1.281,.316,.22,.278],
        [.718,1.478,.239,.18,.179],[.813,1.653,.162,.136],[.892,1.801,.119,.106]],
        (a,i)=>a<17?smoke:a>148&&i===3?chalk:a>138?warm:i<2?coat:neck,{seg:9});
      s.stamp([[.948,1.678],[.856,1.614],[.874,1.565],[1.03,1.574],[1.028,1.658]],chalk);
      if(!calf){
        // Short upright mane and a pendant tuft of hair under the throat.
        s.limb([[.382,1.462,.048],[.511,1.542,.052],[.632,1.661,.037],[.791,1.842,.018]],dark,{seg:5});
        if(male){
          s.limb([[.919,1.517,.046],[.935,1.385,.037],[.915,1.259,.006]],ink,{seg:5});
          pelt(s,{n:28,both:true,last:true,long:.097,wide:.036,flow:()=>[-.16,-1,.032],hang:.24,lift:.25,tint:.19});
        }
      }
    },{tag});
    b.part('head','neck',[.904,1.775,0],s=>{
      s.limb([[.782,1.824,.06,.057],[.917,1.792,.174,.127],[1.048,1.689,.124,.106,.098],
        [1.191,1.565,.091,.073],[1.291,1.467,.083,.067],[1.352,1.418,.044,.061]],
        (a,i)=>i===4?smoke:a>141?chalk:a<42?dark:i===3?warm:coat,{seg:8,soft:6});
      s.stamp(blot(1.072,1.67,.071,9,.04,1.39,.528),chalk);
      s.stamp(blot(1.323,1.445,.019,8,.03,1.36,.81),ink);
      s.stamp(stripe([[.952,1.757],[1.038,1.736],[1.133,1.65]],[.007,.056,.003]),smoke);
      s.gaze(1.04,1.731,.035,undefined,{...DOE,tilt:-.27});
      if(male)for(const z of sides){
        s.tube([[.957,1.882,.067*z],[.944,1.957,.086*z],[.911,2.023,.114*z],
          [.881,2.103,.134*z],[.889,2.17,.142*z]],[.053,.042,.036,.022,.003],
          bands(smoke,'#302A27',ink,'#171719'),s.fine?7:4);
      }
    },{tag});
    b.part('jaw','head',[1.015,1.562,0],s=>{
      s.limb([[.968,1.654,.075,.078],[1.108,1.501,.063,.071],[1.261,1.374,.036,.057]],
        shade(smoke,chalk,chalk,34,96),{seg:5});
    },{tag});
    b.pair('ear','head',[.857,1.85,.084],s=>{
      s.leaf([.858,1.857,.077],[.732,2.007,.263],.149,[.74,.316,.543],smoke,'#ECD6B4',{broad:.498});
    },{chiral:true,tag});
    b.part('tail','torso',[-.826,1.129,0],s=>{
      s.limb([[-.807,1.152,.044],[-.922,1.014,.032],[-.95,.738,.023],[-.974,.617,.054],[-1.007,.526,.044],[-1.046,.443,.005]],
        bands(coat,chalk,ink,ink),{seg:5});
      pelt(s,{n:14,both:true,keep:(_,y)=>y<.686,long:.091,wide:.044,flow:()=>[-.2,-1,0],lift:.25});
    },{tag});
    const low=bands(dark,smoke,chalk,hoof),up=bands(coat,coat,neck,dark);
    const band=(x:number)=>(s:Shape)=>{
      s.stamp([[x-.095,.239],[x+.091,.22],[x+.103,.179],[x-.108,.193]],chalk);
    };
    hoofLeg(b,'front',{x:.49,y:1.048,k:.521,z:.171,top:.219,wide:.139,arm:.115,bone:.041,hoof:.069,
      back:.035,up,low,shin:band(.5),tag});
    hoofLeg(b,'hind',{x:-.579,y:1.017,k:.566,z:.176,top:.244,wide:.159,arm:.117,bone:.041,hoof:.072,
      back:.154,mark:s=>s.stamp(blot(-.852,.903,.154,10,.04,.758,1.44),chalk),
      up,low,shin:band(-.699),tag});
    b.muzzle=[1.321,1.366];
  }
};

function antlers(s:Shape){
  for(const side of sides){
    const p=(x:number,y:number,z:number):V3=>[x,y,z*side];
    // A short brow tine and a long beam, forked at the end.
    const beam=[p(.658,1.281,.066),p(.63,1.394,.09),p(.534,1.504,.128),p(.425,1.669,.196),
      p(.388,1.793,.23),p(.401,1.9,.216),p(.458,2.012,.173)];
    s.tube(beam,[.035,.031,.023,.021,.019,.012,.002],
      bands('#5B4331','#694834','#76563A','#9B7246','#B78A56','#C7A171','#F5E0AC'),5);
    s.tube([p(.64,1.362,.085),p(.697,1.445,.11),p(.756,1.557,.133),p(.773,1.639,.101)],
      [.028,.017,.012,.002],bands('#694832','#8D6640','#C19962','#EBD7AB'),4);
    s.tube([p(.424,1.67,.196),p(.501,1.76,.171),p(.556,1.886,.126)],
      [.021,.012,.002],bands('#97724A','#B88C5D','#EFDCB0'),4);
    if(s.fine)s.tube([p(.643,1.35,.081),p(.638,1.368,.086)],[.043,.044],'#58402F',7);
  }
}

export const chital:RigSpec={
  size:.401,len:1.67,young:.334,female:.847,
  plan:{sleep:['sternal'],eat:'graze',chin:.396,walkNeck:-.046,runNeck:-.236,headDown:-.46,
    shy:.41,stride:1.033,run:'bound',tail:'sway',tailRun:1.57},
  build(b){
    const fawn=b.v.young,stag=b.v.male&&!fawn,tag=stag?'stag':fawn?'fawn':'hind';
    const coat=fawn?'#C77B3C':stag?'#A65328':'#B5622E',chest=stag?'#86462B':'#B46636',
      dark=stag?'#582917':'#75351D',gold=fawn?'#DD9955':'#C57F45';
    b.part('torso',null,[-.02,.755,0],s=>{
      s.hull([[-.654,.802,.675,.032],[-.574,.917,.536,.143],[-.41,.985,.537,.205],
        [-.193,.972,.517,.215],[.041,.981,.464,.218],[.29,.992,.457,.191],[.46,.957,.511,.127],[.53,.807,.625,.048]],
        (a,i)=>a<15?dark:a>136?chalk:a>115?gold:i===0?chalk:coat,{seg:9,soft:6});
      s.stamp(blot(-.612,.704,.147,9,.04,.64,1.178),chalk);
    },{tag});
    b.part('neck','torso',[.307,.831,0],s=>{
      s.limb([[.284,.742,.232,.148],[.391,.873,stag?.214:.161,.14],
        [.512,1.069,stag?.137:.1,.09],[.624,1.198,.09,.07]],
        (a,i)=>a>142&&i>0?chalk:a<25?dark:chest,{seg:8});
    },{tag});
    b.part('head','neck',[.639,1.191,0],s=>{
      s.limb([[.55,1.216,.047,.054],[.657,1.198,.122,.095],[.743,1.126,.084,.069,.06],
        [.851,1.065,.065,.052],[.927,1.011,.056,.045],[.974,.994,.027,.034]],
        (a,i)=>i===4?ink:a>132?chalk:a<34?dark:coat,{seg:8});
      s.stamp(stripe([[.706,1.219],[.774,1.191],[.872,1.092]],[.012,.019,.001]),'#F6D498');
      s.stamp(stripe([[.685,1.167],[.758,1.154],[.844,1.101]],[.015,.038,.001]),dark);
      s.stamp(blot(.937,1.023,.014,7,.05,1.38,.71),ink);
      s.gaze(.757,1.169,.025,undefined,{...DOE,tilt:-.258});
      if(stag)antlers(s);
    },{tag});
    b.part('jaw','head',[.753,1.082,0],s=>{
      s.limb([[.717,1.102,.058,.064],[.819,1.019,.04,.048],[.917,.956,.025,.043]],
        shade(dark,chalk,chalk,41,112),{seg:5});
    },{tag});
    b.pair('ear','head',[.585,1.256,.063],s=>{
      s.leaf([.585,1.253,.062],[.457,1.388,.185],.105,[.667,.22,.527],dark,'#EBCBA4',{broad:.546});
    },{chiral:true,tag});
    b.part('tail','torso',[-.617,.846,0],s=>{
      s.limb([[-.601,.862,.03,.036],[-.671,.777,.039,.043],[-.686,.68,.033,.054],[-.718,.635,.004,.009]],
        a=>a<48?dark:chalk,{seg:6});
    },{tag});
    const low=bands(gold,gold,'#E3B57E',hoof);
    hoofLeg(b,'front',{x:.323,y:.747,k:.349,z:.108,top:.124,wide:.086,arm:.068,bone:.029,hoof:.046,
      up:bands(coat,coat,gold),low,tag});
    hoofLeg(b,'hind',{x:-.4,y:.743,k:.404,z:.124,top:.18,wide:.105,arm:.078,bone:.029,hoof:.046,
      back:.116,foot:-.058,mark:s=>s.stamp(blot(-.607,.715,.145,9,.04,.608,1.182),chalk),
      up:bands(coat,coat,coat,gold),low,tag});
    b.muzzle=[.96,.941];
  }
};

function spirals(s:Shape){
  const segments=s.detail>1?31:s.fine?19:15;
  for(const side of sides){
    // Twist the centreline in three dimensions, with opposed spirals.
    const point=(t:number):V3=>{
      const a=t*5.1*Math.PI,r=.021*Math.sin(Math.PI*t*.92+.1);
      return [.455-.13*t+Math.cos(a)*r,1.03+.518*t,(.042+.104*t+Math.sin(a)*r)*side];
    };
    const ts=Array.from({length:segments+1},(_,i)=>i/segments);
    const width=(t:number)=>.002+.024*(1-t**2.47);
    s.jointed(ts.map(point),ts.map(width),'#342825',s.fine?6:4);
    if(s.fine)for(let i=1,count=s.detail>1?26:12;i<count;i++){
      const t=.016+.79*i/count,size=width(t)*1.125;
      s.tube([point(t-.004),point(t+.004)],[size,size+.0007],i%4?'#544338':'#634E40',s.detail>1?8:4);
    }
  }
}
export const blackbuck:RigSpec={
  size:.315,len:1.243,young:.369,female:.832,
  plan:{sleep:['sternal'],eat:'graze',chin:.336,walkNeck:-.046,runNeck:-.276,headDown:-.453,stride:1.18,
    shy:.47,run:'bound',tail:'sway',tailRun:1.406},
  build(b){
    const fawn=b.v.young,buck=b.v.male&&!fawn,tag=buck?'buck':fawn?'fawn':'doe';
    const back=buck?'#30201C':fawn?'#CB904D':'#B97333',coat=buck?'#422A21':fawn?'#DBA867':'#D9A153',
      leg=buck?'#81452A':'#D29851',sand=buck?'#AC6C3B':'#EDC37D',cream='#FFFAEB';
    b.part('torso',null,[0,.604,0],s=>{
      s.hull([[-.479,.659,.529,.032],[-.412,.755,.445,.093],[-.294,.8,.454,.148],[-.149,.79,.449,.164],
        [.044,.795,.39,.17],[.229,.809,.381,.146],[.325,.774,.432,.098],[.381,.624,.51,.042]],
        (a,i)=>a>119?cream:a<56?back:coat,{seg:8});
      s.stamp([[-.46,.353],[-.446,.674],[-.34,.556],[-.293,.485],[-.122,.498],
        [.032,.489],[.218,.466],[.344,.51],[.345,.297]],cream);
    },{tag});
    b.part('neck','torso',[.228,.674,0],s=>{
      s.limb([[.167,.614,.164,.119],[.256,.712,.138,.092],[.327,.853,buck?.095:.076,.067],
        [.395,.958,.066,.053],[.445,.999,.046,.042]],shade(back,coat,buck?back:sand,24,135),{seg:8});
    },{tag});
    b.part('head','neck',[.44,.974,0],s=>{
      s.limb([[.374,1.006,.032,.05],[.446,.984,.085,.079],[.542,.949,.069,.059,.055],
        [.628,.9,.048,.04],[.702,.864,.042,.037],[.734,.848,.021,.028]],
        (a,i)=>a>129?cream:i===4?ink:a<52?back:coat,{seg:8});
      s.stamp(blot(.54,.968,.051,14,.036,1.15,.86),cream);
      s.stamp(stripe([[.544,.942],[.592,.945],[.642,.904]],[.011,.016,.002]),cream);
      s.stamp(blot(.542,.956,.029,9,.08,1.16,.85),ink);
      s.stamp(blot(.703,.867,.011,7,.03,1.44,.731),'#141015');
      s.gaze(.539,.958,.021,undefined,{...DOE,tilt:-.231});
      if(buck)spirals(s);
    },{tag});
    b.part('jaw','head',[.523,.924,0],s=>{
      s.limb([[.463,.924,.041,.058],[.592,.864,.038,.047],[.683,.812,.021,.036]],
        shade(ink,cream,cream,47,108),{seg:5});
    });
    b.pair('ear','head',[.408,1.021,.051],s=>{
      s.leaf([.406,1.023,.053],[.31,1.108,.151],.076,[.703,.193,.62],coat,'#F8DFC0',{broad:.53});
    },{chiral:true,tag});
    b.part('tail','torso',[-.436,.708,0],s=>{
      s.limb([[-.428,.716,.028],[-.491,.661,.026],[-.518,.603,.02],[-.547,.593,.004]],
        a=>a<62?back:cream,{seg:5});
    },{tag});
    const low=bands(leg,sand,sand,hoof);
    hoofLeg(b,'front',{x:.234,y:.598,k:.293,z:.087,top:.095,wide:.061,arm:.047,bone:.021,hoof:.036,up:bands(coat,coat,leg),low,tag});
    hoofLeg(b,'hind',{x:-.292,y:.613,k:.327,z:.091,top:.129,wide:.086,arm:.06,bone:.021,hoof:.037,back:.095,foot:-.06,
      mark:s=>s.stamp([[-.471,.707],[-.36,.618],[-.298,.553],[-.317,.494],[-.432,.463]],cream),up:bands(coat,coat,leg),low,tag});
    b.muzzle=[.713,.807];
  }
};
