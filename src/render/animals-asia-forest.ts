import type { RigSpec } from './animals-motion.ts';
import { bands, blot, DOE, nosePad, shade, stripe, type Shape, type V2, type V3 } from './animals-rig.ts';
import { BIRD, birdLeg } from './animals-birds.ts';
import { CAT, cat } from './animals-hunters.ts';
import { hand } from './animals-primate.ts';
import { pawLeg } from './animals-limbs.ts';
import { pelt } from './animals-pelt.ts';

/** Low shoulders, strong limbs, broad cheek pads, flat ears and a
 * surprisingly short banded tail. The coat spots are in patterns.ts. */
export const fishing_cat:RigSpec={
  size:.273,len:1.072,young:.324,female:.813,
  plan:{...CAT,headDown:-.29,stride:.98,walkNeck:-.14,tailRest:.16,tailRun:.17,
    waterline:.748,swimPitch:.046,look:1.243},
  build(b){
    const cub=b.v.young,fur=cub?'#B09E80':'#A79169',milk='#F6F1DE',ink='#2D2422';
    cat(b,{
      L:.827,H:.448,D:.286,W:.14,rump:1.043,tuck:.029,neck:[.474,.464],nr:.116,S:.353,nose:.726,
      leg:.048,paw:.059,ears:.848,pawColor:'#CFBF9C',coat:shade('#635844',fur,milk,25,127),
      main:fur,pale:milk,dark:ink,inner:'#85644A',leather:'#865D54',iris:cub?'#92A39C':'#ABB064',
      tag:cub?'kitten':'adult',
      face(s,x,y,k) {
        const line=(points:V2[],radii:number[],color=ink)=>
          s.stamp(stripe(points.map(([i,j])=>[x+i*k,y+j*k]),radii.map(r=>r*k)),color,{eps:.008*k});
        // Two dark streaks fan out from the eye and run back to the neck.
        line([[.129,.085],[-.032,.075],[-.181,.016],[-.294,.014]],[.007,.029,.022,.003]);
        line([[.108,.054],[-.026,.018],[-.188,-.061],[-.257,-.058]],[.005,.037,.033,.008],milk);
        line([[.195,.078],[.061,.009],[-.096,-.078],[-.223,-.112]],[.003,.022,.023,0]);
        line([[.225,.142],[.161,.203],[.059,.222],[.012,.202]],[.01,.023,.029,.002],milk);
        line([[.206,.185],[.065,.251],[-.069,.261],[-.238,.187]],[0,.022,.029,0]);
        line([[.256,.124],[.295,.063],[.317,.038]],[.02,.017,.001]);
        if(!s.fine)return;
        for(let j=0;j<4;j++){
          const d=(j-1.5)*.093;
          s.stamp(stripe([[x-.221*k,k*d],[x-.04*k,k*d*.89],[x+.091*k,k*d*.73],[x+.212*k,k*d*.49]],
            [.004,.028,.022,.002].map(r=>r*k)),ink,{from:'top'});
        }
        for(const side of [-1,1])for(let i=0;i<10;i++){
          const h=.136-.03*i,r=(.33-.005*i)*k;
          s.lock([x-.079*k,y+h*k,side*r],[x-(.284+.047*Math.cos(i*4))*k,y+(h-.124)*k,side*(r+.033*k)],
            .084*k,[.21,-.17,side],i<2?fur:i%4?milk:ink,i<2?'#AA936A':'#F2E8D0');
        }
      },
      tail:[[-.39,.382,.039],[-.464,.332,.036],[-.503,.281,.033],[-.533,.227,.03],[-.563,.185,.032],
        [-.602,.161,.03],[-.645,.158,.028],[-.679,.173,.025],[-.71,.196,.012]],
      tailPaint:bands('#8E7F63',ink,'#9B896A',ink),tail2Paint:bands('#AC9475',ink,'#BEA781',ink)
    });
  }
};

const coal='#211C1B',mane='#302B28',rust='#59443B',sable='#412F27',white='#F4E6C9',dark='#151315';
/** Four long hooked claws fan out across each forepaw. They project
 * well beyond the paw even when the bear is walking. */
function claws(s:Shape,x:number,z:number){
  if(!s.fine)return;
  for(const u of [-.78,-.252,.252,.78]){
    const start=x+.131-.048*Math.abs(u),w=z+.093*u;
    const path:V3[]=[[start,.046,w],[start+.048,.058,w+.006*u],[start+.086,.046,w+.014*u],
      [start+.111,.023,w+.022*u],[start+.117,.008,w+.025*u]];
    const widths=[.014,.013,.011,.007,.0015];
    if(s.detail>1)s.tube(path,widths,bands('#6D5940','#A99872','#DACCA4','#F4E6C8'),4);
    else s.jointed(path,widths,'#C7B692',4);
  }
}

/** Long hair forms a cape over the shoulders. The pale V stays on
 * the chest when the bear rears and turns its head. */
export const sloth_bear:RigSpec={
  size:.451,len:1.796,young:.339,female:.848,
  plan:{run:'gallop',eat:'gnaw',sleep:['side','sternal'],sit:'dog',headDown:-.543,walkNeck:-.121,runNeck:-.055,
    tail:'still',heave:.061,stride:1.069,shy:.417,look:1.182},
  build(b) {
    const cub=b.v.young,tag=cub?'cub':'adult',hide=cub?sable:mane,top=cub?rust:'#443730';
    b.part('torso',null,[0,.681,0],s=>{
      s.hull([[-.648,.692,.481,.105],[-.569,.85,.406,.21],[-.36,.91,.345,.25],
        [.022,.918,.294,.277],[.311,.988,.305,.286],[.533,.904,.361,.234],[.623,.675,.429,.108]],
        shade(top,hide,coal,44,109),{seg:9});
      s.stamp([[-.191,.724],[-.07,.592],[0,.616],[.065,.593],[.17,.72],[.117,.54],
        [.04,.483],[0,.493],[-.051,.477],[-.143,.557]],white,{from:'front'});
      pelt(s,{n:144,close:344,far:23,color:hide,both:true,seed:983,flow:(x,y,z)=>[-.89,-.95,z],
        long:x=>cub?.085:x<-.2?.134:.186,wide:.092,hang:.147,lift:.269,tint:.28,
        keep:(x,_,z)=>x<.47||Math.abs(z)>.16});
    },{tag});
    b.part('neck','torso',[.425,.718,0],s=>{
      s.limb([[.345,.674,.254,.241],[.531,.777,.283,.26,.321],[.687,.794,.21,.188]],
        shade(top,hide,coal,44,104),{seg:9});
      s.stamp([[-.233,.828],[-.15,.717],[-.046,.64],[0,.651],[.071,.633],[.168,.736],[.209,.817],
        [.163,.574],[.09,.531],[.016,.551],[-.087,.526],[-.152,.567]],white,{from:'front'});
      pelt(s,{n:88,far:16,color:hide,close:191,both:true,seed:385,flow:(x,y,z)=>[-.84,-1,z*.46],
        long:cub?.105:.188,wide:.096,hang:.26,lift:.352,tint:.32,keep:(_,y,z)=>y>.763||Math.abs(z)>.16});
    },{tag});
    b.part('head','neck',[.679,.821,0],s=>{
      s.limb([[.535,.817,.126,.159],[.699,.859,.187,.183],[.815,.816,.149,.139,.152],
        [.861,.778,.103,.093],[.981,.755,.085,.075],[1.045,.741,.077,.068],[1.091,.723,.057,.054]],
        (a,i)=>i>4?'#4D392E':i>=3?'#D2AD82':i===2&&a>89?'#BB956B':a<41?top:hide,{seg:8});
      s.stamp(stripe([[.754,.849],[.831,.858],[.892,.83]],[.004,.042,.002]),coal);
      s.gaze(.831,.865,.023,undefined,{...DOE,iris:'#754426',fold:rust});
      pelt(s,{n:46,far:13,color:hide,close:139,both:true,seed:17,keep:(x,y)=>x<.773&&y>.732,
        long:cub?.057:.102,wide:.069,flow:()=>[-1,-.62,0],hang:.11,lift:.553,tint:.291});
      nosePad(s,1.063,.781,.057);
    },{tag});
    b.part('jaw','head',[.843,.705,0],s=>{
      s.limb([[.773,.707,.074,.101],[.912,.667,.043,.068],[1.016,.646,.037,.057],[1.08,.664,.019,.05]],
        shade('#281819','#725747','#CAB290',61,128),{seg:5});
    });
    b.pair('ear','head',[.626,.959,.123],s=>{
      s.leaf([.626,.957,.116],[.554,1.103,.201],.165,[.889,.025,.437],hide,'#826052',{broad:.69});
      if(s.detail>1)for(let i=0;i<5;i++)s.lock([.575+.005*i,1.052-.007*i,.184+.007*i],
        [.534,1.099-.009*i,.202+.007*i],.031,[.75,.14,.44],coal,top);
    },{chiral:true,tag});
    b.part('tail','torso',[-.596,.669,0],s=>s.limb([[-.586,.707,.057],[-.676,.586,.036],[-.648,.473,.019]],coal,{seg:5}));
    const shag=(s:Shape)=>pelt(s,{n:14,close:39,long:.104,wide:.067,flow:()=>[-.42,-1,0],lift:.248,hang:.206,tint:.2});
    pawLeg(b,'front',{x:.386,y:.675,z:.175,k:.349,top:.181,arm:.121,bone:.082,paw:.094,
      toe:1.645,foot:.025,up:hide,low:coal,toes:dark,mark:shag,markLow:s=>claws(s,.411,.175),tag});
    pawLeg(b,'hind',{x:-.397,y:.69,z:.158,k:.368,top:.198,arm:.137,bone:.084,paw:.09,
      toe:1.694,flat:true,up:hide,low:coal,toes:dark,claw:'#6C5640',mark:shag,tag});
    b.muzzle=[1.089,.656];
  }
};

/** Folded wings carry the pink tertials over the dark flight feathers.
 * A juvenile still wears dull brown feathers on the head and neck. */
export const painted_stork:RigSpec={
  size:.304,len:1.245,young:.365,female:.942,wingspan:1.667,joinedNeck:true,
  plan:{...BIRD,wade:true,sleep:['stork','tuck'],oneLeg:.537,bob:.128,shy:.315,neckW:[.746,.254],
    neckMax:3.075,headDown:-.958,look:1.299,
    pose(j,c){
      if(c.act==='roar')j.rz[j.at('jaw')]-=.124*c.p.jaw*(1+Math.sin(47*c.t));
    }},
  build(b){
    const young=b.v.young,tag=young?'chick':'adult';
    const white=young?'#B7A797':'#FFF9EB',silver=young?'#92806D':'#D4CCCC',dark=young?'#564844':'#23232E',
      gloss=young?'#716258':'#474F59',rose=young?'#746456':'#F6899C',blush=young?'#C7B59B':'#FFD2D1',
      soot=young?'#574A44':'#201F2D',skin=young?'#8B6856':'#F37937',bill=young?'#C9A373':'#FFC450',
      lower=young?'#A37B5F':'#CE712D',leg=young?'#946F58':'#DA726A';
    b.part('torso',null,[-.047,.694,0],s=>{
      s.hull([[-.389,.702,.633,.052],[-.287,.794,.535,.11],[-.174,.856,.514,.151],[.068,.864,.491,.165],
        [.226,.809,.534,.118],[.315,.687,.595,.053]],shade(white,white,silver,34,148),{seg:9});
      if(!young){
        s.stamp(stripe([[.047,.792],[.183,.728],[.258,.613],[.337,.581]],[.015,.07,.046,.017]),dark);
        s.stamp(stripe([[-.125,.653],[0,.615],[.127,.653]],[.043,.051,.042]),soot,{from:'front'});
      }
    },{tag});
    b.part('tail','torso',[-.326,.681,0],s=>{
      for(let i=-3;i<=3;i++)s.lock([-.268,.684,.025*i],[-.521+.007*i*i,.566,.034*i],.086,[0,1,.074*i],white,silver,true);
    },{tag});
    b.pair('wing','torso',[.179,.748,.125],s=>{
      s.hull([[-.291,.774,.585,.027],[-.151,.845,.544,.066],[.05,.823,.553,.074],[.163,.798,.562,.06],[.247,.721,.637,.029]],
        (a,i)=>a>98||i===0?dark:white,{seg:7,z:[.118,.149,.141,.119,.083]});
      for(let row=0;row<2;row++)for(let i=0;i<10;i++){
        const x=-.179+.041*i+.019*row,y=.679+.054*row+.034*Math.cos(i*.41),
          z=.221-.00199*(i-3)**2-.008*row;
        s.lock([x,y,z-.018],[x-.104,y-.127,z+.015],.079,[.1,.083,1],i%2?dark:gloss,soot,true);
        s.lock([x,y,z],[x-.089,y-.094,z+.022],.054,[.1,.047,1],dark,white,true);
      }
      for(let i=0;i<8;i++){
        const x=.162-.042*i,y=.737+.058*Math.sin(.371*i),z=.174+.028*Math.sin(i*.41);
        s.lock([x+.032,y+.019,z-.036],[x-.053,y-.046,z+.018],.089,[.09,.449,1],white,i%2?white:silver,true);
      }
    },{chiral:true,tag});
    b.pair('hand','wing',[-.212,.718,.151],s=>{
      s.hull([[-.518,.585,.548,.018],[-.414,.757,.56,.028],[-.223,.808,.553,.064],[-.154,.741,.615,.035]],
        shade(white,dark,dark),{z:[.076,.12,.133,.158],seg:6});
      for(let i=0;i<9;i++){
        const f=i/8,z=.098+.089*f,y=.796-.037*f;
        s.lock([-.245+.069*f,y-.053,z],[-.557+.219*f,.552-.053*Math.sin(3.142*f),z+.031],.076,[0,.29,1],gloss,dark,true);
        s.lock([-.271+.212*f,y,z],[-.473+.172*f,.62-.061*f,z+.042],.097,[.17,.24,1],
          i<2?white:blush,i%4>0?rose:blush,true);
      }
    },{chiral:true,tag});
    b.part('neck','torso',[.202,.725,0],s=>{
      s.limb([[.163,.68,.117,.103],[.264,.762,.097,.085],[.319,.866,.069,.064],[.299,.978,.054,.049],
        [.253,1.048,.044,.041]],shade(silver,white,white,43,119),{seg:8,caps:'none'});
      if(!young)s.stamp(stripe([[.31,.72],[.263,.737],[.197,.754]],[.015,.033,.052]),dark);
    },{tag});
    b.part('neck2','neck',[.253,1.048,0],s=>{
      s.limb([[.261,1.037,.043,.041],[.232,1.129,.041,.037],[.258,1.21,.04,.036],
        [.339,1.277,.051,.048]],shade(silver,white,white),{seg:8,caps:'none'});
    },{tag});
    b.part('head','neck2',[.329,1.278,0],s=>{
      s.limb([[.274,1.266,.036,.036],[.325,1.308,.072,.063],[.396,1.315,.069,.06],
        [.45,1.291,.053,.049]],(a,i)=>i<1||i===1&&a<56?white:skin,{seg:8});
      s.stamp(blot(.408,1.317,.035,10,.067,1.191,1.19),skin);
      s.stamp(stripe([[.364,1.323],[.421,1.329],[.479,1.291]],[.004,.026,.038]),young?dark:'#B84B21');
      s.gaze(.41,1.321,.0147,soot,{iris:'#CC7530',lid:'#632C22'});
      // A long yellow bill with the down-curved tip characteristic of Mycteria.
      s.limb([[.419,1.299,.031,.044],[.488,1.284,.038,.037],[.596,1.252,.029,.027],
        [.66,1.224,.018,.018],[.71,1.191,.01,.009],[.734,1.151,.002,.003]],
        shade(bill,bill,lower,54,127),{seg:7});
      s.stamp(blot(.496,1.297,.006,8,.04,2.48,.662),lower);
    },{tag});
    b.part('jaw','head',[.439,1.263,0],s=>{
      s.limb([[.416,1.26,.021,.029],[.48,1.241,.016,.032],[.601,1.216,.013,.019],
        [.68,1.188,.008,.013],[.731,1.149,.003,.004]],shade('#784127',lower,bill,35,96),{seg:6});
    },{tag});
    birdLeg(b,{hip:[-.002,.617,.066],ankle:[-.058,.318],sole:[.013,0],thigh:.072,shin:.023,feather:.426,
      bone:.015,toe:.137,claws:true,up:bands(white,leg),low:leg,tag});
    b.muzzle=[.73,1.148];
  }
};

/** The mane fills out with age. Young macaques have pinkish faces,
 * very short whiskers and only the beginnings of the tuft on the tail. */
export const lion_tailed_macaque:RigSpec={
  size:.195,len:.824,young:.382,female:.828,
  plan:{walk:'lateral',run:'bound',eat:'hold',hand:[.314,.256,.04],sit:'squat',rear:.76,
    tuck:.119,sleep:['huddle'],headDown:-.317,walkNeck:-.053,runNeck:-.135,neckMax:1.1,
    tail:'sway',tailRest:-.092,tailRun:.369,heave:.028,shy:.42,look:1.298,stride:1.03,oneLeg:0,
    grip:[.031,.01],erect:1.36,carry:{at:[-.04,.414,.023],how:'back',mine:[0,.204,0]}},
  build(b){
    const infant=b.v.young,tag=infant?'infant':b.v.male?'male':'female',
      coat=infant?'#4D372F':'#25232A',sun=infant?'#6B4E3C':'#423734',
      shine=infant?'#80604F':'#4B4842',face=infant?'#CA866C':'#393437',skin=infant?'#AC6C52':'#2A2728',
      mane=infant?'#816652':'#BDB8AE',tips=infant?'#C4A084':'#F1EBDB',length=infant?.53:b.v.male?1:.84;
    b.part('torso',null,[0,.306,0],s=>{
      s.hull([[-.224,.351,.276,.034],[-.19,.409,.237,.076],[-.1,.422,.206,.096],
        [.027,.404,.195,.102],[.147,.409,.217,.09],[.216,.346,.246,.053]],
        shade(sun,coat,shine,41,141),{seg:8});
      pelt(s,{n:74,close:216,both:true,far:9,color:coat,seed:871,long:.043,wide:.04,
        flow:(x,y)=>[-1,y>.331?-.237:-.793,0],hang:.141,lift:.235,tint:.31});
    },{tag});
    b.part('neck','torso',[.14,.342,0],s=>{
      s.limb([[.122,.324,.085,.08],[.182,.386,.089,.071],[.231,.418,.064,.061]],
        shade(sun,coat,shine),{seg:6});
    },{tag});
    b.part('head','neck',[.221,.414,0],s=>{
      const w=.051+.041*length;
      s.hull([[.138,.452,.385,.034],[.178,.504,.338,w*.894],[.223,.518,.325,w],
        [.265,.502,.359,w*.937],[.294,.463,.394,.049]],shade(coat,mane,mane,32,118),{seg:9});
      // Silver side whiskers sweep away from the bare cheeks.
      pelt(s,{n:143,close:502,both:true,far:22,seed:926,long:(x,y)=>length*(y>.448?.087:.132),wide:.029,
        keep:(x,y,z)=>y<.494&&x>.152&&Math.abs(z)>.036,flow:(x,y,z)=>[-1,y>.437?-.324:-.95,z*3],
        color:mane,own:true,tip:tips,hang:.193,lift:.423});
      pelt(s,{n:39,close:134,both:true,seed:313,long:.048,wide:.026,
        keep:(_,y)=>y>.491,flow:()=>[-1,0,0],lift:.522,hang:.039,color:coat,own:true,tip:shine});
      // A dark flat face under two heavy triangular brows, with a separate muzzle.
      s.hull([[.229,.483,.365,.059],[.271,.483,.363,.063],[.295,.459,.371,.052],
        [.303,.423,.383,.044],[.337,.413,.376,.027],[.341,.398,.381,.014]],face,{seg:9});
      s.stamp([[-.055,.459],[-.028,.479],[.031,.479],[.054,.458],[.028,.461],[0,.449],[-.028,.461]],
        dark,{from:'front',last:true,eps:.001});
      s.orb(.296,.442,.026,.0124,[.86,.087,.45],'#B7702D','#19151A',.61,.36);
      s.hull([[.273,.394,.366,.038],[.314,.386,.364,.036],[.34,.383,.373,.022]],skin,{seg:6});
      for(const sign of [-1,1]){
        s.stud([.337,.404,.008*sign],[1,.38,.326*sign],.0047,.002,'#221B1B',{sides:6,long:1.41});
        s.stud([.19,.451,.07*sign],[.27,.081,sign],.024,.011,skin,{sides:8});
      }
    },{tag});
    const trail:[number,number,number][]=[[-.21,.34,.021],[-.317,.323,.018],[-.413,.229,.016],[-.454,.158,.026],[-.509,.138,.008]];
    b.part('tail','torso',[-.206,.345,0],s=>s.limb(trail,coat,{seg:5,span:[0,2],caps:'none'}),{tag});
    b.part('tail2','tail',[-.413,.229,0],s=>{
      s.limb(trail,coat,{seg:5,span:[2,4],caps:'end'});
      pelt(s,{n:28,close:100,far:7,both:true,seed:472,long:.062*length,wide:.021,flow:()=>[-1,-.637,0],
        keep:x=>x<-.43,color:coat,lift:.522,tint:.43});
    },{tag});
    const palm=(s:Shape,x:number,z:number,reach:number)=>{
      s.limb([[x-.019,.028,.014,.014],[x+.009,.018,.014,.02],[x+.032,.012,.011,.022],
        [x+.049,.006,.006,.016]],skin,{seg:5,z});
      hand(s,{x:x+.023,z,palm:.022,reach,skin,nail:'#938079',thumb:.84,small:true});
    };
    const fur=shade(coat,coat,shine,23,133);
    b.leg('front',{
      hip:[.131,.323,.069],knee:[.072,.176,.084],ankle:[.149,.029,.084],sole:[.156,0,.084],bend:1,chiral:true,tag,
      upper:s=>s.limb([[.124,.373,.037,.029],[.129,.322,.053,.048],[.102,.227,.038,.038],[.067,.163,.024,.021]],
        fur,{seg:7,z:[.05,.069,.081,.084]}),
      lower:s=>s.limb([[.067,.188,.018,.019],[.082,.152,.033,.031],
        [.12,.083,.023,.022],[.15,.023,.017,.017]],bands(coat,coat,skin),{seg:6,z:.084}),
      foot:s=>palm(s,.155,.084,.06)
    });
    b.leg('hind',{
      hip:[-.148,.34,.062],knee:[-.065,.196,.079],sole:[-.173,0,.079],bend:-1,chiral:true,tag,
      upper:s=>s.limb([[-.158,.388,.042,.038],[-.145,.337,.076,.058],[-.121,.257,.068,.043],
        [-.064,.191,.033,.033],[-.054,.174,.019,.023]],fur,{seg:7,z:[.036,.058,.073,.079,.079]}),
      lower:s=>{
        s.limb([[-.052,.203,.021,.02],[-.074,.183,.034,.031],[-.119,.119,.03,.024],
          [-.165,.036,.018,.016],[-.173,.024,.012,.015]],bands(coat,coat,coat,skin),{seg:6,z:.079});
        palm(s,-.156,.079,.065);
      }
    });
    b.muzzle=[.339,.381];
  }
};
