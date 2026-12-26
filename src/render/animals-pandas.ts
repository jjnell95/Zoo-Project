import type {RigSpec} from './animals-motion.ts';
import {bands,blot,nosePad,shade,stripe,type Ring,type Shape,type V3} from './animals-rig.ts';
import {pawLeg} from './animals-limbs.ts';
import {pelt} from './animals-pelt.ts';

const soot='#241F21',jet='#151419',plum='#302B32',lip='#311D1B';
const milk='#FFF9EB',rice='#F4EEE0',vanilla='#DDD2C0',chin='#D5C4B0';

function paws(length:number,coat:string){
  return (s:Shape)=>pelt(s,{n:9,close:38,long:.094*length,wide:.069*length,
    flow:()=>[-.38,-1,.13],keep:(x,y)=>y>.173*length,lift:.183,hang:.24,color:coat,tint:.152});
}

/** The head is broadest low down over the cheek muscles. The nose
 * and jaw project only a short way past the line joining the eyes. */
export const giant_panda:RigSpec={
  size:.4,len:1.6,young:.302,female:.91,
  plan:{run:'gallop',eat:'hold',sit:'upright',rear:.634,cane:[.558,.126,.075],hand:[.651,.205,.013],
    sleep:['side','prone'],headDown:-.66,walkNeck:-.138,runNeck:-.064,
    tail:'still',tailRun:0,heave:.06,stride:.963,waterline:.82,shy:.56,look:1.047},
  build(b){
    const cub=b.v.young,male=b.v.male&&!cub,tag=cub?'cub':male?'boar':'sow';
    const w=male?1.073:cub?1.036:.961,collar=cub?'#423D43':soot;
    b.part('torso',null,[0,.585,0],s=>{
      s.hull([
        [-.58,.604,.396,.071],[-.505,.768,.295,.225*w],[-.346,.846,.236,.287*w],
        [-.174,.86,.205,.326*w],[-.033,.858,.204,.331*w],[.093,.866,.214,.319*w],
        [.16,.869,.227,.314*w],[.29,.839,.248,.277*w],[.429,.775,.306,.216*w],[.54,.667,.424,.12*w]
      ],(a,i)=>i>=(a>125?4:5)?a<43?plum:a<114?collar:jet:
        a<37?milk:a<95?rice:a<128?vanilla:chin,{seg:8,maxBends:1});
      pelt(s,{n:87,close:292,far:26,both:true,long:cub?.082:.096,wide:.072,
        flow:(x,y,z)=>[-.97,y>.754?-.323:-1.35,.26*z],keep:(x,y)=>y>.28,lift:.263,
        hang:.149,tint:.133,seed:86,color:rice});
    },{tag});
    b.part('neck','torso',[.356,.641,0],s=>{
      s.limb([[.233,.6,.189,.24],[.372,.653,.199,.226],[.453,.705,.185,.202],[.573,.737,.173,.185]],
        (a,i)=>i<1?collar:i===1&&a>84?soot:a<98?rice:vanilla,{seg:9});
      pelt(s,{n:35,close:92,both:true,long:.088,wide:.058,flow:()=>[-.91,-1.2,.19],
        lift:.223,hang:.183,tint:.102,seed:112});
    },{tag});
    const z=cub?1.141:male?1.043:.993,eye=cub?.754:.748,x=cub?.865:.877;
    b.part('head','neck',[.49,.753,0],s=>{
      s.hull([
        [.384,.817,.671,.114*z],[.451,.944,.593,.194*z],[.548,cub?1.046:1.013,.55,.233*z],
        [.64,cub?1.035:1.002,.546,.24*z],[.704,.963,.561,.221*z],
        [.76,.891,.593,.175*z],[.791,.825,.624,.116*z],[.833,.79,.636,.087*z],
        [x,.746,.661,.061*z],[x+.01,.722,.686,.039*z]
      ],a=>a<92?milk:a<128?rice:vanilla,{seg:9,maxBends:1});
      // Oval patches sweep diagonally down the cheeks, leaving a wide
      // pale bridge. They are patches of coat, independent of blinking.
      for(const side of [-1,1]){
        s.stamp([[.048,.841],[.063,.87],[.098,.882],[.131,.871],[.167,.842],
          [.192,.803],[.2,.756],[.192,.714],[.174,.695],[.145,.699],
          [.111,.729],[.081,.771],[.053,.807]].map(([u,v])=>[side*u*z,v]),
          collar,{from:'front',eps:.003,min:.186});
      }
      if(s.fine){

        s.stamp(stripe([[.756,.656],[.81,.64],[x-.019,.654],[x+.008,.67]],
          [.001,.006,.007,.002]),lip);
        if(s.detail>1){
          for(const [px,py] of [[.819,.695],[.828,.714],[.849,.693],[.847,.674]])
            s.stamp(blot(px,py,.0028,5,.012),'#8C7460');
          for(const side of [1,-1])for(let i=0;i<4;i++){
            const t=i/3;
            s.jointed([[.831-t*.015,.686+t*.013,.068*side],[.849-t*.052,.713-t*.038,.123*side],
              [.84-.069*t,.702-.084*t,.207*side]],[.00142,.00087,.00016],'#917E71',3);
          }
        }
      }
      pelt(s,{n:49,close:137,far:10,both:true,long:cub?.081:.062,wide:.05,
        flow:(px,py)=>[px<.5?-.92:-.4,py>.893?-.11:-1,.15],
        keep:(px,py)=>px<.647||py>.923||py<.69&&px<.714,lift:.238,hang:.149,tint:.101,seed:17,color:rice});
      s.orb(eye,.81,.103*z,cub?.022:.0196,[.928,.057,.432],'#905934',jet,.695,.55);
      nosePad(s,x,.746,cub?.042:.047,.698);
    },{tag});
    b.part('jaw','head',[.683,.648,0],s=>{
      s.limb([[.653,.649,.067,.128],[.744,.63,.052,.105],[.802,.614,.035,.079],
        [x-.027,.636,.025,.056],[x+.002,.66,.012,.044]],shade(lip,'#583B36',rice,48,62),{seg:7});
      if(s.fine)s.limb([[.76,.646,.009,.049],[.81,.649,.012,.05],[x-.017,.655,.008,.023]],'#CB7874',{seg:5});
    },{tag});
    const root:V3=[.514,.893,.149*z],r=cub?.095:.088;
    b.pair('ear','head',root,s=>{
      const y=root[1]+r*.962,q=root[2]+.029;
      s.limb([[.458,y,.044,.043],[.489,y,.089,.086],[.518,y,.092,.086],
        [.537,y,.065,.064],[.546,y,.032,.031]],a=>a<60?plum:collar,
        {seg:8,z:[q+.028,q+.014,q,q-.013,q-.023],maxBends:1});
      if(s.fine)s.stud([.542,y,q-.018],[.903,.01,.427],.054,.013,jet,{sides:9});
      // Dense guard hair makes a rounded rim even when seen edge-on.
      if(s.detail>1)for(let i=0;i<12;i++){
        const a=-.21+.333*i,u=.937*r*Math.cos(a),v=.917*r*Math.sin(a),x=.501-.472*u,y=.91+.923*r+v,z=root[2]+.037+.858*u;
        s.lock([x+.014,y-v*.336,z-.325*u],[x-.005,y+.188*v,z+.116*u],r*.399,[.87,.09,.47],collar,plum,true);
      }
    },{chiral:true,tag});
    b.part('tail','torso',[-.542,.576,0],s=>s.limb([[-.525,.597,.056],[-.594,.552,.075],[-.603,.485,.036]],shade(rice,vanilla,chin),{seg:6}));
    for(const front of [false,true]){
      pawLeg(b,front?'front':'hind',{
        x:front?.293:-.318,y:front?.584:.559,k:front?.31:.309,z:(front?.181:.165)*w,
        top:(front?.17:.187)*w,wide:.121*w,arm:.111*w,bone:.082,paw:.082,
        foot:front?.036:-.042,flat:!front,toe:front?1.49:1.78,five:true,seg:7,
        up:front?shade(plum,collar,jet):bands(rice,collar,soot,jet),
        low:shade(soot,collar,jet),toes:'#1E191D',claw:'#908175',mark:paws(1.2,collar),tag});
    }
    b.muzzle=[x-.004,.656];
  }
};

const flame='#D66529',rust='#BA4821',russet='#8C311D',dark='#5C2B24',buff='#F0B676',cream='#FFF2D2';

/** Red pandas balance on a bough with a tail close to the length
 * of their body. Its two joints turn independently of the spine. */
export const red_panda:RigSpec={
  size:.26,len:1.04,young:.392,female:.955,
  plan:{run:'bound',eat:'hold',cane:[.211,-.026,.038],hand:[.267,.034,0],sleep:['curl','prone'],sit:'upright',rear:.66,
    headDown:-.311,walkNeck:-.064,tail:'sway',tailRest:.246,tailRun:.628,heave:.044,shy:.45,neckMax:1.204},
  build(b){
    const cub=b.v.young,male=b.v.male&&!cub,tag=cub?'kit':male?'m':'f',w=male?1.046:1;
    const top=cub?'#D68648':flame,side=cub?'#A05429':rust;
    b.part('torso',null,[0,.233,0],s=>{
      s.hull([[-.235,.273,.174,.031],[-.2,.332,.144,.071*w],[-.117,.357,.116,.099*w],
        [-.011,.358,.103,.113*w],[.094,.341,.112,.108*w],[.161,.317,.139,.091*w],
        [.222,.273,.188,.051*w]],a=>a<35?top:a<77?side:a<96?russet:a<111?dark:soot,{seg:7,maxBends:1});
      pelt(s,{n:62,close:217,far:14,both:true,long:.049,wide:.027,
        flow:(_,y,z)=>[-.93,y>.295?-.45:-1.19,.33*z],lift:.23,
        keep:(x,y)=>y>.137,hang:.076,tint:.255,seed:11,color:side});
    },{tag});
    b.part('neck','torso',[.147,.257,0],s=>{
      s.limb([[.106,.241,.076,.088],[.171,.275,.093,.088],[.233,.305,.083,.087]],
        a=>a<58?side:a<83?russet:a<107?dark:soot,{seg:9});
      pelt(s,{n:22,close:72,both:true,long:.044,wide:.028,flow:()=>[-.808,-1.151,.23],
        lift:.233,hang:.184,tint:.203,seed:42});
    },{tag});
    const x=cub?.377:.384,ex=cub?.324:.329,ey=.338,z=cub?1.107:1;
    b.part('head','neck',[.213,.318,0],s=>{
      s.hull([[.174,.349,.284,.046*z],[.204,.398,.248,.084*z],
        [.248,cub?.431:.417,.234,.104*z],[.287,.408,.238,.098*z],[.319,.38,.251,.081*z],
        [.336,.353,.263,.066*z],[.358,.327,.266,.043*z],[x,.313,.277,.027*z],[x+.005,.301,.285,.017*z]],
        (a,i)=>i>5?cream:i===5?rice:a<42?top:a<107?side:a<141?russet:soot,{seg:9,maxBends:1});
      // A broad cream ruff curls up at the jaw. The red-brown tear
      // falls away from the eye, leaving a narrow white muzzle.
      s.stamp([[.236,.265],[.222,.29],[.231,.31],[.24,.303],[.242,.323],[.256,.314],
        [.262,.326],[.294,.326],[.316,.344],[.343,.329],[.365,.315],
        [.376,.272],[.344,.261],[.319,.252],[.316,.243],[.284,.253],[.273,.245],[.261,.258],[.25,.251]],cream,{eps:.00096});
      s.stamp(stripe([[ex-.001,ey+.009],[.317,.327],[.309,.305],[.301,.283],[.287,.267],[.269,.25]],
        [.004,.013,.013,.011,.009,.001]),russet,{eps:.00193});
      for(const sign of [-1,1])s.stamp([[.024,.371],[.034,.388],[.049,.387],[.062,.379],
        [.077,.358],[.071,.355],[.054,.363],[.039,.36],[.027,.363]].map(([u,v])=>[u*sign*z,v]),
        cream,{from:'front',eps:.00136,min:.248});
      if(s.fine){
        s.stamp(stripe([[.292,.28],[.309,.309],[ex,.34],[.337,.335]],
          [.0006,.004,.008,.004]),dark,{eps:.00245});
        s.stamp(stripe([[.339,.269],[.359,.267],[x,.278],[x+.004,.287]],[.0003,.0028,.0033,.001]),lip,{eps:.00171});
        if(s.detail>1)for(const side of [-1,1])for(let i=0;i<6;i++){
          const f=i/5;
          s.lock([.263+.042*f,.296-.031*f,(.093-.018*f)*side*z],
            [.206+.061*f,.266-.032*f,(.107-.036*f)*side*z],
            .014,[.1,0,side],rice,cream,true);
        }
        if(s.detail>1)for(const side of [1,-1])for(let i=0;i<6;i++){
          const f=i/5;
          s.jointed([[.361,.288+.01*f,.03*side],[.362-.016*f,.3-.014*f,.068*side],
            [.345-.047*f,.315-.055*f,(.101+.028*f)*side]],[.0008,.00047,.00018],cream,3);
        }
      }
      pelt(s,{n:37,close:104,far:8,long:cub?.035:.027,wide:.019,both:true,seed:83,
        keep:(px,py)=>py>.388||px<.267&&py>.32,
        flow:()=>[-1,-.89,.49],lift:.265,hang:.213,tint:.24,color:top});
      s.orb(ex,ey,.051*z,cub?.0114:.01,[.926,.074,.415],'#93502B',jet,.74,.56);
      nosePad(s,x,.31,cub?.017:.018,.78);
    },{tag});
    b.part('jaw','head',[.309,.277,0],s=>{
      s.limb([[.299,.271,.016,.045],[.338,.26,.017,.031],[.359,.258,.012,.026],
        [x-.008,.27,.009,.018],[x,.279,.004,.014]],shade(lip,dark,cream,36,64),{seg:7});
      if(s.detail>1)s.limb([[.34,.272,.004,.021],[.368,.273,.006,.018],[x-.007,.275,.003,.008]],'#C77372',{seg:5});
    },{tag});
    const root:V3=[.229,.38,.059*z],h=cub?.089:.081;
    b.pair('ear','head',root,s=>{
      s.leaf(root,[.201,root[1]+h,.104*z],.081,[.883,.046,.521],cream,dark,
        {foot:.883,broad:.37,cup:.016});
      if(s.detail>1)for(let i=0;i<9;i++){
        const f=i/8,u=.261-f*.05,v=.387+h*.19*Math.sin(f*2.3),t=.033+.077*f;
        s.lock([u,v,t*z],[u-.012,v+.02+.026*Math.sin(.5+f*2.2),t*z+.006],
          .01,[.82,.018,.43],rice,cream);
      }
    },{tag,chiral:true});
    const tail:Ring[]=[[-.188,.278,.035],[-.256,.252,.051],[-.303,.219,.054],
      [-.352,.188,.055],[-.401,.163,.056],[-.452,.149,.056],[-.506,.142,.054],
      [-.555,.141,.05],[-.602,.147,.043],[-.636,.157,.026],[-.652,.164,.009]];
    const rings=bands(russet,rust,buff,rust,'#EC9952',rust,buff,rust,'#EC9952',russet);
    for(const root of [true,false]){
      b.part(root?'tail':'tail2',root?'torso':'tail',root?[-.208,.269,0]:[-.401,.163,0],s=>{
        s.limb(tail,rings,{span:root?[0,4]:[4,10],seg:7,maxBends:1,caps:root?'none':'end'});
        pelt(s,{n:21,close:79,far:7,both:true,long:.033,wide:.017,seed:root?12:18,
          flow:()=>[-1,root?-.43:.035,.05],hang:.074,lift:.273,tint:.207,color:side});
      },{tag});
    }
    for(const fore of [false,true]){
      pawLeg(b,fore?'front':'hind',{
        x:fore?.13:-.14,y:fore?.226:.231,k:fore?.126:.123,z:fore?.064:.062,
        top:fore?.061:.074,wide:fore?.041:.046,arm:fore?.036:.039,
        bone:.029,paw:fore?.031:.03,flat:!fore,seg:6,toe:fore?1.5:1.68,five:true,
        up:fore?shade(dark,soot,jet):bands(side,dark,soot,jet),low:shade(soot,soot,jet),
        toes:jet,claw:'#BEA994',mark:paws(.46,soot),tag});
    }
    b.muzzle=[x,.277];
  }
};
