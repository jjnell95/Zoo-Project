// The Andes. All dimensions are local to each skeleton. Plumage, fur,
// antlers and whiskers follow the same joints as the underlying animal.
import type { RigSpec } from './animals-motion.ts';
import { bands, blot, shade, stripe, nosePad, type Shape } from './animals-rig.ts';
import { hoofLeg, pawLeg } from './animals-limbs.ts';
import { BIRD } from './animals-birds.ts';
import { CAT,cat } from './animals-hunters.ts';

const ink='#2A2222', ivory='#FFF1D6';

// Pale plumage with a dark flight edge, blue-gray legs, coral ankles
// and a pale-to-black bill with black extending well past the bend.
const chilean_flamingo:RigSpec={
  size:.279,len:1.07,young:.39,female:.934,
  plan:{...BIRD,eat:'filter',peck:[.046,0,2.435,-1.21],bob:.092,neckW:[.88,.12],headDown:-2.08,
    neckMax:3.23,sleep:['stork'],oneLeg:.64,shy:.24,wade:true,heave:.017,
    pose(j,c){
      if(c.observing===undefined)return;
      const t=c.observing,k=Math.sin(t*Math.PI);
      j.ry[j.at('neck')]+=.48*k*Math.sin(t*10);
      j.rz[j.at('neck2')]+=.18*k;
      for(const i of j.rig.wings)j.rx[i]-=j.rig.parts[i].side*k*(.44+.27*Math.sin(t*24));
    }},
  build(b){
    const chick=b.v.young, tag=chick?'chick':'adult';
    const snow=chick?'#B3ADA1':'#FFDFDB',rose=chick?'#908783':'#FFAAAB',red=chick?'#897D77':'#DE4359';
    const leg=chick?'#766D66':'#889CA2',feet=chick?'#8A807C':'#DE4761';
    b.part('torso',null,[0,.814,0],s=>s.hull([[-.337,.839,.769,.04],[-.216,.921,.714,.105],
      [-.056,.961,.672,.145],[.075,.947,.685,.127],[.218,.877,.747,.072]],shade(snow,snow,rose,41,126),{seg:10}),{tag});
    b.pair('wing','torso',[.078,.915,.104],s=>{
      s.hull([[-.391,.812,.789,.009],[-.265,.895,.758,.039],[-.096,.959,.733,.064],[.075,.924,.775,.056],
        [.147,.888,.829,.026]],(a,i)=>i===0?ink:a>106?red:i===1?rose:snow,{z:[.046,.081,.108,.099,.064],seg:9});
      for(let i=0;i<(s.fine?9:5);i++){
        const t=i/(s.fine?8:4),x=-.196+.265*t,z=.119+.04*Math.sin(t*2.8);
        s.lock([x,.909,z],[x-.098,.771+.047*t,z+.017],.082,[.07,.38,1],rose,i%3?red:rose,true);
      }
    },{tag,chiral:true});
    b.part('neck','torso',[.175,.82,0],s=>s.limb([[.109,.821,.091,.083],[.239,.846,.057],
      [.355,.962,.039],[.37,1.074,.028],[.326,1.187,.026]],shade(snow,snow,rose,51,134),{seg:7,caps:'none'}),{tag});
    b.part('neck2','neck',[.326,1.187,0],s=>s.limb([[.328,1.177,.026],[.267,1.311,.024],
      [.259,1.443,.026],[.314,1.515,.034]],snow,{seg:7,caps:'none'}),{tag});
    b.part('head','neck2',[.314,1.515,0],s=>{
      s.limb([[.281,1.491,.037],[.336,1.536,.053,.046],[.397,1.518,.038]],snow,{seg:9});
      s.limb([[.381,1.522,.031],[.426,1.504,.036,.028],[.466,1.478,.037,.027],
        [.48,1.423,.027,.02],[.464,1.386,.006]],bands(ivory,ink,ink,ink),{seg:7});
      s.gaze(.367,1.535,.014,ink,{iris:'#EBC43C',lid:rose});
    },{tag});
    const z=.045;
    b.leg('hind',{hip:[-.024,.778,z],knee:[-.053,.39,z],sole:[.012,0,z],bend:1,tag,
      upper:s=>s.limb([[-.024,.778,.057],[-.03,.679,.021],[-.051,.422,.012],[-.053,.388,.023]],
        bands(snow,leg,feet),{z,seg:6}),
      lower:s=>{
        s.limb([[-.053,.405,.019],[-.048,.364,.013],[.009,.043,.012],[.012,.012,.014]],
          bands(feet,leg,feet),{z,seg:6});
        s.sheet([[[0,.008,z],[.088,.007,z-.047],[.131,.005,z],[.088,.007,z+.047]]],feet);
        if(s.fine)for(const d of [-1,0,1])s.tube([[.005,.011,z],[.082,.012,z+d*.032],[.138-.037*Math.abs(d),.005,z+d*.047]],
          [.008,.006,.003],red,4);
      }});
    b.muzzle=[.468,1.426];
  }
};

// The shallow, heavy body springs from large hind feet. The black-tipped
// brush rises in an arc clear of the heels. The two ears swivel separately.
const southern_viscacha:RigSpec={
  size:.214,len:1.42,young:.425,female:1.03,
  plan:{walk:'diagonal',run:'bound',eat:'graze',sit:'dog',sleep:['sternal'],tail:'sway',
    lift:1.21,look:1.04,shy:.76,headDown:-.5,heave:.034,tailRun:.08,
    pose(j,c){
      const t=c.observing??0,listen=Math.sin(t*Math.PI);
      j.rz[j.at('tail')]+=.048*Math.sin(c.t*2.81)+.19*listen;
      j.rz[j.rig.head]+=.19*listen;
      for(const name of ['earL','earR']){
        const i=j.at(name),d=j.rig.parts[i].side;
        j.ry[i]+=d*listen*(.53+.34*Math.sin(t*21+d));
        j.rz[i]+=.032*Math.sin(c.t*3+d)-.32*listen;
      }
    }},
  build(b){
    const tag=b.v.young?'pup':'adult',gold=b.v.young?'#CDB594':'#B29A7E',ridge='#796F68', belly='#F0E0BD';
    b.part('torso',null,[-.037,.398,0],s=>{
      s.hull([[-.443,.456,.289,.083],[-.364,.604,.173,.177],[-.189,.669,.141,.22],
        [.037,.627,.149,.19],[.24,.553,.18,.151],[.324,.48,.278,.09]],shade(ridge,gold,belly,51,112),{seg:11});
      s.stamp(stripe([[-.392,.51],[-.236,.626],[-.09,.636],[.156,.569]],[.004,.025,.016,.003]),ridge);
      if(s.fine)for(const {at:p,out:n} of s.roots(98,29,r=>r.at[1]>.355))
        s.lock(p,[p[0]-.048,p[1]-.011+n[1]*.022,p[2]+n[2]*.011],.026,n,gold,n[1]>.69?ridge:'#DAC5A4');
    },{tag});
    b.part('neck','torso',[.174,.437,0],s=>s.limb([[.114,.319,.127],[.217,.457,.183,.147],
      [.336,.549,.133]],shade(ridge,gold,belly,48,104)),{tag});
    b.part('head','neck',[.313,.53,0],s=>{
      s.hull([[.19,.583,.444,.085],[.293,.709,.374,.165],[.417,.703,.366,.169],
        [.514,.606,.393,.134],[.59,.508,.423,.078]],shade(ridge,gold,belly,35,108),{seg:11});
      s.stamp(stripe([[.32,.583],[.413,.614],[.503,.556]],[.009,.062,.018]),ivory);
      s.gaze(.431,.556,b.v.young?.046:.039,ink,{iris:'#654435',lid:ridge});
      s.gaze(.443,.568,.008,'#FFFFFF');
      nosePad(s,.584,.497,.034,.73);
      whiskerFan(s,.53,.467,.118,.21);
    },{tag});
    b.pair('ear','head',[.276,.641,.076],s=>{
      s.leaf([.267,.631,.079],[.088,1.016,.158],.151,[.91,.32,.353],ridge,'#DCA58A',{broad:.57,cup:.037});
    },{chiral:true});
    b.part('tail','torso',[-.367,.347,0],s=>s.limb([[-.341,.393,.059],[-.497,.334,.066],[-.666,.352,.082],
      [-.766,.482,.093],[-.791,.667,.099],[-.74,.806,.08],[-.657,.875,.036],[-.611,.888,.003]],
      bands(gold,ridge,gold,ridge,ridge,ink,ink),{seg:8}),{tag});
    pawLeg(b,'front',{x:.213,y:.357,z:.106,k:.19,top:.088,arm:.052,bone:.029,paw:.038,up:gold,low:belly,tag});
    pawLeg(b,'hind',{x:-.237,y:.427,z:.127,k:.135,top:.183,wide:.111,arm:.088,bone:.043,paw:.058,
      back:.142,foot:-.05,toe:2.5,up:bands(ridge,gold,belly),low:belly,tag});
    b.muzzle=[.582,.435];
  }
};
function whiskerFan(s:Shape,x:number,y:number,z:number,wide:number){
  if(!s.fine)return;
  for(const d of [-1,1])for(let i=-2;i<=2;i++)s.tube([
    [x+.004*i,y+.009*i,d*z],[x+.018+i*.018,y+.023*i,d*(z+wide*.48)],
    [x-.031+i*.034,y+.04*i-.021,d*(z+wide)]
  ],[.0029,.0018,.0007],ivory,3);
}

// Short legs, a deep chest and large ears. The short forward tine forks
// from the same point as the long, swept-back beam on each side.
const huemul:RigSpec={
  size:.49,len:1.5,young:.395,female:.92,
  plan:{walk:'diagonal',run:'bound',eat:'browse',sleep:['sternal'],tail:'still',
    neckMax:2.16,headDown:-.68,look:1.2,stride:1.04,shy:.55,
    pose(j,c){
      if(c.observing===undefined)return;
      const t=c.observing,k=Math.sin(t*Math.PI);
      j.rz[j.at('neck')]+=.32*k;
      j.ry[j.rig.head]+=.64*k*Math.tanh(4*Math.sin(t*8));
      j.rz[j.rig.head]+=.064*Math.sin(t*21)*k;
      for(const name of ['earL','earR'])j.ry[j.at(name)]+=.32*k*Math.sin(23*t+j.at(name)*2);
    }},
  build(b){
    const young=b.v.young,buck=b.v.male&&!young,tag=young?'fawn':buck?'buck':'doe';
    const coat=young?'#C48345':'#947254',ridge=young?'#9D5B37':'#694F3E',leg='#584131',sand='#D7B98B';
    b.part('torso',null,[0,.612,0],s=>{
      s.hull([[-.614,.742,.553,.079],[-.55,.843,.386,.194],[-.344,.907,.323,.227],
        [-.078,.863,.314,.24],[.19,.895,.269,.254],[.37,.854,.309,.197],[.449,.721,.39,.1]],
        shade(ridge,coat,sand,35,141),{seg:12});
      s.stamp([[-.62,.741],[-.54,.707],[-.508,.593],[-.557,.467],[-.611,.533]],ivory);
      if(s.fine)for(const {at:p,out:n} of s.roots(26,13,r=>r.at[1]>.49&&r.at[0]>-.39))
        s.lock(p,[p[0]-.058,p[1]-.036+n[1]*.04,p[2]+n[2]*.008],.027,n,coat,n[1]>.63?ridge:'#B48D6A');
    },{tag});
    b.part('neck','torso',[.268,.716,0],s=>{
      s.limb([[.203,.612,.184],[.377,.765,.199,.162],[.455,.969,.153,.117],[.502,1.074,.105]],
        shade(ridge,coat,sand,44,114),{seg:9});
      if(s.fine)for(let i=0;i<9;i++){
        const y=.93-i*.034;
        s.lock([.571,y,(i%3-1)*.045],[.505,y-.154,(i%3-1)*.075],.081,[1,-.2,0],sand,coat);
      }
    },{tag});
    b.part('head','neck',[.497,1.066,0],s=>{
      s.hull([[.374,1.147,.998,.086],[.496,1.229,.916,.15],[.62,1.187,.907,.132],
        [.765,1.059,.858,.091],[.864,.987,.862,.079]],shade(ridge,coat,sand,45,121),{seg:10});
      s.stamp(stripe([[.595,.936],[.708,.919],[.861,.897]],[.003,.035,.038]),ivory);
      s.stamp(stripe([[.491,1.111],[.589,1.142],[.706,1.075]],[.013,.029,.004]),sand);
      if(buck){
        s.stamp(stripe([[.45,1.187],[.563,1.183],[.664,1.128],[.789,1.017],[.857,.968]],
          [.006,.025,.04,.033,.019]),leg);
        for(const d of [-1,1]){
          const base:[number,number,number]=[.47,1.287,d*.106];
          s.tube([[.508,1.173,d*.071],[.496,1.218,d*.092],base,[.389,1.41,d*.169],[.381,1.528,d*.18],
            [.438,1.61,d*.203]],[.046,.038,.031,.024,.015,.002],bands(leg,leg,'#936842','#B59169',sand),7);
          s.tube([base,[.553,1.355,d*.127],[.607,1.477,d*.13]],[.03,.022,.002],bands('#87664A',sand),6);
        }
      }
      s.gaze(.6,1.069,young?.043:.035,ink,{iris:'#663C24',lid:leg});
      s.gaze(.613,1.078,.007,ivory);
      nosePad(s,.855,.957,.065,.71);
    },{tag});
    b.pair('ear','head',[.423,1.109,.093],s=>s.leaf([.429,1.11,.082],[.277,1.303,.274],.184,
      [.86,.29,.354],ridge,sand,{broad:.52,cup:.053}),{tag,chiral:true});
    b.part('tail','torso',[-.559,.731,0],s=>s.limb([[-.53,.738,.038],[-.631,.679,.056],[-.659,.56,.014]],bands(coat,ivory)),{tag});
    for(const front of [true,false])hoofLeg(b,front?'front':'hind',{
      x:front?.271:-.386,y:front?.571:.628,z:.132,k:front?.269:.256,top:front?.111:.171,
      arm:.077,bone:.037,hoof:.053,up:bands(coat,coat,leg),low:bands(leg,ridge,ink),tag
    });
    b.muzzle=[.846,.889];
  }
};

// A compact, muscular cat with a short muzzle, small round ears, solid
// flank spots and a heavy ringed tail. It listens before turning to look.
const kodkod:RigSpec={
  size:.236,len:1.183,young:.339,female:.868,
  plan:{...CAT,headDown:-.32,look:1.31,stride:1.04,tailRest:.19,tailRun:.26,shy:.87,
    pose(j,c){
      if(c.observing===undefined)return;
      const t=c.observing,k=Math.sin(t*Math.PI);
      j.ry[j.at('earL')]+=.84*Math.sin(23*t)*k;
      j.ry[j.at('tail2')]+=.66*k*Math.sin(14*t);
      j.ry[j.rig.head]-=.69*k*Math.tanh(t*21-6);
      j.rz[j.rig.head]+=.49*k; j.rz[j.at('neck')]+=.27*k;
    }},
  build(b){
    const coat=b.v.young?'#D3A876':'#BE9057',milk='#FFEDCC',dark='#302623';
    const spots=(s:Shape,x:number,y:number,r:number,n:number,step:number)=>{
      for(let i=0;i<n;i++){
        const a=x+i*step, v=Math.sin(i*8.43+y*367);
        s.stamp(blot(a,y+v*r*.51,r*(.95+.25*v),5,.17,1.09,.865),dark);
      }
    };
    cat(b,{
      L:.797,H:.493,D:.29,W:.137,tuck:.024,neck:[.469,.516],nr:.12,S:.365,nose:.718,
      leg:.048,paw:.058,ears:.832,coat:shade('#815932',coat,milk,27,119),pawColor:'#DBBC8B',
      main:coat,pale:milk,dark,inner:'#B27860',leather:'#874836',iris:b.v.young?'#90ADB2':'#BDA34B',
      tag:b.v.young?'kit':'adult',
      body(s){
        spots(s,-.33,.397,.023,9,.079);
        spots(s,-.282,.331,.029,8,.08);
        if(s.fine)spots(s,-.133,.279,.016,4,.087);
        if(s.fine){
          spots(s,-.265,.445,.018,5,.114);
          for(const d of [-1,1])s.stamp(stripe([[-.312,.039*d],[-.17,.041*d],[.053,.034*d],[.261,.029*d]],
            [.004,.017,.013,.002]),dark,{from:'top'});
        }
      },
      arm(s){s.stamp(blot(.247,.308,.023,5,.16,1.54,.77),dark);},
      thigh(s){spots(s,-.305,.312,.02,3,.061);},
      face(s,x,y,k){
        for(const v of [0,.105]){
          s.stamp(stripe([[x-.305*k,y+(.03-v)*k],[x-.15*k,y+(.068-v)*k],[x+.117*k,y+(.094-v)*k]],
            [.009,.012,.002]),dark);
        }
        s.stamp(stripe([[x-.148*k,y+.206*k],[x+.082*k,y+.229*k],[x+.228*k,y+.163*k]],
          [.003,.011,.004]),milk);
        for(const i of [-1,0,1])s.stamp(stripe([[x-.24*k,k*.095*i],[x+.009*k,k*.078*i],[x+.164*k,k*.06*i]],
          [.002,.009,.003]),dark,{from:'top'});
      },
      tail:[[-.359,.391,.065],[-.425,.328,.067],[-.49,.264,.063],[-.531,.19,.064],[-.59,.123,.06],
        [-.652,.092,.058],[-.711,.089,.056],[-.769,.109,.057],[-.813,.144,.057],[-.843,.202,.052],[-.837,.249,.014]],
      tailPaint:bands(coat,dark,coat,dark,coat),tail2Paint:bands(dark,coat,dark,coat,dark),
    });
  }
};

// Dark grizzled fur with cinnamon cheeks, a white throat and broad
// shoulders. Sniff, pause, then turn the muzzle toward the ground again.
const darwins_fox:RigSpec={
  size:.282,len:1.42,young:.396,female:.965,
  plan:{voice:'howl',walk:'diagonal',run:'bound',sleep:['curl'],eat:'gnaw',sit:'dog',
    look:1.27,tail:'sway',tailRun:.19,tailUp:.41,headDown:-.29,lift:1.09,shy:.52,
    pose(j,c){
      if(c.observing===undefined)return;
      const t=c.observing,k=Math.sin(t*Math.PI),sniff=k*(.67+.31*Math.sin(9.42*t));
      j.rz[j.at('neck')]-=.6*sniff;
      j.rz[j.rig.head]+=sniff*(-.41+.064*Math.cos(t*58));
      j.ry[j.rig.head]+=.49*k*Math.cos(8.7*t);
      j.ry[j.at('tail')]+=.48*k*Math.sin(t*11);
    }},
  build(b){
    const tag=b.v.young?'pup':'adult',coat=b.v.young?'#8F8170':'#655D59',back='#36343A',
      rust='#B56036',chest='#F3E4C8',smoke='#A59A88';
    b.part('torso',null,[0,.424,0],s=>{
      s.hull([[-.39,.481,.337,.059],[-.303,.579,.238,.138],[-.161,.587,.245,.164],
        [.089,.585,.201,.171],[.236,.601,.2,.146],[.343,.544,.277,.101]],
        shade(back,coat,chest,56,123),{seg:10});
      if(s.fine)for(const {at:p,out:n} of s.roots(48,38,r=>r.at[1]>.292&&r.at[0]>-.289))
        s.lock(p,[p[0]-.052,p[1]-.018+n[1]*.022,p[2]+n[2]*.012],.021,n,coat,
          n[1]>.75?back:n[1]>.1?'#8E8981':'#875840');
    },{tag});
    b.part('neck','torso',[.216,.507,0],s=>s.limb([[.166,.37,.125],[.286,.492,.177,.144],
      [.398,.62,.118,.104]],shade(back,coat,chest,45,101),{seg:9}),{tag});
    b.part('head','neck',[.38,.593,0],s=>{
      s.hull([[.28,.673,.521,.086],[.387,.767,.456,.169],[.498,.723,.458,.156],[.566,.633,.464,.106],
        [.701,.568,.49,.059]],shade(back,coat,chest,34,114),{seg:11});
      s.stamp([ [.297,.624],[.404,.59],[.487,.607],[.539,.569],[.375,.491] ],rust);
      s.stamp(stripe([[.367,.514],[.501,.542],[.67,.528]],[.006,.034,.019]),chest);
      s.stamp(stripe([[.412,.644],[.503,.65],[.573,.615]],[.007,.023,.003]),smoke);
      s.gaze(.505,.608,b.v.young?.035:.03,ink,{iris:'#AC672B',lid:ink});
      s.gaze(.52,.613,.006,'#FFFFFF');
      nosePad(s,.69,.558,.047);
      for(const d of [1,-1])for(let i=0;i<6;i++){
        const y=.608-.017*i;
        s.lock([.42,y,.153*d],[.307,y-.062,(.2-.004*i)*d],.059,[-.23,-.19,d],i<3?rust:chest,i<3?coat:chest);
      }
      whiskerFan(s,.621,.533,.081,.093);
    },{tag});
    b.pair('ear','head',[.379,.7,.079],s=>s.leaf([.377,.674,.091],[.308,.888,.144],.168,
      [.86,.4,.35],rust,'#D19575',{broad:.338,cup:.042}),{chiral:true});
    const tail:[number,number,number][]=[[-.313,.441,.054],[-.449,.355,.078],[-.556,.252,.108],
      [-.682,.201,.118],[-.791,.175,.121],[-.895,.188,.105],[-.964,.227,.072],[-1.045,.293,.006]];
    const paint=bands(back,coat,coat,coat,back,ink,ink);
    b.part('tail','torso',[-.339,.45,0],s=>s.limb(tail,paint,{seg:8,span:[0,3]}),{tag});
    b.part('tail2','tail',[-.682,.201,0],s=>s.limb(tail,paint,{seg:8,span:[3,7]}),{tag});
    pawLeg(b,'front',{x:.219,y:.423,z:.086,k:.236,top:.107,wide:.062,arm:.048,bone:.03,paw:.041,
      up:bands(coat,rust,'#8E4729'),low:bands(rust,rust,coat),toes:back,tag});
    pawLeg(b,'hind',{x:-.236,y:.453,z:.098,k:.16,top:.145,wide:.082,arm:.052,bone:.032,paw:.044,
      up:bands(back,coat,coat,rust),low:bands(rust,rust,coat),toes:back,tag});
    b.muzzle=[.686,.495];
  }
};

export const ANDES_RIGS={chilean_flamingo,southern_viscacha,huemul,kodkod,darwins_fox};
