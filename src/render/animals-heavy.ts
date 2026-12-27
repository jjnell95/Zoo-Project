import { pelt } from './animals-pelt.ts';
// Large grazers and browsers. Ridges in the hide follow the underlying
// muscles. The toes fan out as the lower limb broadens into the foot.
import type { RigSpec } from './animals-motion.ts';
import { bands, blot, shade, stripe, type RigBuilder, type Shape, type Slice, type V2, type V3 } from './animals-rig.ts';

type Colors={back:string;hide:string;shade:string;fold:string;sole:string;toes:string};
type Measures=[x:number,y:number,z:number,knee:number,hock:number,pad:number,r:number];

export function stockyLeg(b:RigBuilder,which:'front'|'hind',c:Colors,form:Measures,kind:'rhino'|'hippo'){
  const [x,y,z,knee,hock,pad,r]=form;
  const fore=which==='front',rhino=kind==='rhino';
  const scale=r/.18,dx=fore?.043*scale:-.021*scale,ankle=pad-dx;
  const top=(fore?1.71:2.32)*r,shin=.77*r;
  b.leg(which,{
    hip:[x,y,z],knee:[knee,hock,z],sole:[pad,0,z],inset:true,bend:fore?-1:1,
    tag:!rhino&&b.v.young?'calf':'',
    upper:s=>{
      const d=y-hock;
      s.limb([
        [x-.09*d,y+d*.4,top*.65,top*.42],
        [x,y,top,top*(fore?.68:.61)],
        [x+(fore?-.13:.06)*d,y-.37*d,top*(fore?.88:.8),top*.53],
        [knee+(fore?-.04:.08)*d,hock+.19*d,r*1.2,r*.94],
        [knee,hock-.055*scale,r*.95,r*.84],
        [knee,hock-.118*scale,r*.5,r*.52],
      ],shade(c.back,c.hide,c.shade,32,119),{z:[z*.37,z*.77,z*.96,z,z,z],seg:6,maxBends:2});
    },
    lower:s=>{
      // The pastern is narrowest just above the spreading toes.
      const hh=r*(rhino?.68:.54);
      s.limb([
        [knee,hock+shin*.56,shin*.59,shin*.67],
        [knee,hock,shin*1.23,shin*1.1],
        [(knee+ankle)*.5,hock*.62,shin,shin*.94],
        [ankle,hh*1.28,r*.9,r*.83],
        [pad,hh*.66,r*1.12,r*1.04],
        [pad,.002,r,r],
      ],bands(c.hide,c.hide,c.shade,c.shade,c.sole),{z,sole:true,seg:6,square:.89,maxBends:1});
      if(!s.fine)return;
      const toes=rhino?3:4;
      for(let i=0;i<toes;i++){
        const angle=(i-(toes-1)*.5)*(rhino?.79:.55),cos=Math.cos(angle),sin=Math.sin(angle);
        const at:V3=[pad+r*.991*cos,hh*.43,z+r*.937*sin];
        const wide=rhino&&i===1?.32:.251;
        s.stud(at,[cos,.26,sin],r*wide,.31*r,c.toes,{long:1.14,sides:9});
      }
    }
  });
}

/** The single-horned rhino has an armoured saddle and a collar just
 * behind the head. African rhinos show long folds rather than plates. */
function flank(s:Shape,indian:boolean,black:boolean,c:Colors,calf:boolean,javan=false){
  const hump=black?1.73:indian?1.83:1.86;
  const peak=calf?hump-.07:hump;
  const body:Slice[]=[
    [-1.535,1.15,.915,.119],[-1.48,1.39,.74,.315],[-1.29,1.582,.558,.47,.53],
    [-1.04,1.662,.552,.558,.48],[-.797,1.64,.55,.558,.51],
    [-.56,1.604,.482,.615,.49],[-.18,1.585,.412,.649,.49],
    [.14,1.615,.415,.629,.46],[.382,peak-.154,.451,.58,.45],
    [.69,peak,.478,.554,.412],[.86,peak-.02,.522,.496,.46],
    [1.062,peak-.188,.627,.373],[1.193,1.334,.782,.238]
  ];
  if(javan){
    // A high collar at the withers, but much less of an armoured
    // saddle than in the greater one-horned rhino.
    body.splice(5,1,[-.711,1.575,.551,.55],[-.597,1.633,.482,.591]);
    body.splice(9,1,[.332,peak-.146,.512,.536],[.436,peak-.034,.461,.606]);
  }else if(indian){
    body.splice(5,1,[-.736,1.583,.595,.553],[-.678,1.677,.526,.632],[-.545,1.704,.47,.668]);
    body[8]=[-.18,1.685,.412,.665,.49];
    body.splice(9,2,[.133,1.705,.415,.653,.47],[.332,1.737,.496,.622,.42],
      [.405,1.674,.53,.555,.42],[.508,1.754,.5,.574,.42]);
  }
  s.hull(body,shade(c.back,c.hide,c.shade,40,123),{seg:9,square:.95,maxBends:indian?1:2});
  if(!s.fine)return;
  const crease=calf?c.shade:c.fold;
  const marks=(line:V2[],widths:number[])=>s.stamp(stripe(line,widths),crease);
  if(!indian||s.detail>1)marks([[-.866,1.532],[-.728,1.383],[-.676,1.173],[-.757,.83],[-.636,.602]],
    [.002,.011,.013,.019,.002]);
  if(!indian||s.detail>1)marks([[.615,1.569],[.45,1.343],[.373,1.14],[.412,.849],[.644,.554]],
    [.001,.011,.012,.019,.003]);
  if(indian){
    // The small bosses are scattered over rump and shoulder, never in rows.
    const bumps=s.roots(javan?(s.detail>1?66:11):s.detail>1?125:27,802,({at:[x,y],out:n})=>Math.abs(n[2])>.59&&
      (x<-.818||x>.52)&&y>.78&&y<1.5);
    for(const {at,out,odd} of bumps){
      s.stud(at,out,.013+odd*.024,.008+odd*.009,odd>.48?c.back:'#8A796C',{sides:6,long:1.13});
    }
    for(const side of [-1,1]){
      s.jointed([[.373,1.716,0],[.334,1.55,.427*side],[.307,1.247,.602*side],
        [.358,.907,.58*side],[.494,.686,.457*side]],[.023,.032,.038,.035,.016],c.back,6);
    }
  }else if(!calf&&s.detail>1){
    marks([[-.828,1.404],[-.76,1.19],[-.827,.924],[-.768,.706]],[.002,.017,.022,.002]);
    marks([[.45,1.455],[.31,1.158],[.348,.91],[.472,.72]],[.002,.013,.014,.002]);
  }
  if(s.detail>1){
    for(let j=1;j<=3;j++){
      const d=j*.045;
      s.stamp(stripe([[.62+d,1.549],[.464+d,1.335],[.389+d,1.15],[.432+d,.868],[.642+d,.556]],
        [.001,.009,.012,.022,.001]),j===1?c.back:c.shade);
      s.stamp(stripe([[-.888+d,1.531],[-.739+d,1.385],[-.673+d,1.163],[-.745+d,.834],[-.672+d,.643]],[.001,.008,.012,.017,.001]),j===1?c.back:c.shade);
    }
  }
}

function rhinoHorn(s:Shape,x:number,y:number,r:number,h:number,lean:number,indian:boolean){
  // A grey collar at the root, weathered dark tip and a little ochre
  // where rubbing has polished the central band of keratin.
  s.limb([[x-.017,y-.078,r*.81,r*.68],[x,y,r,r*.82],
    [x+lean*.4,y+h*.19,r*.816,r*.65],[x+lean*.79,y+h*.48,r*.49,r*.43],
    [x+lean*.846,y+h*.77,r*.245,r*.224],[x+lean*.726,y+h*.97,.013,.013],
    [x+lean*.687,y+h,.003,.003]],
    bands('#736457','#85705E',indian?'#887562':'#9F866B','#AE9575','#907A65','#615344'),
    {seg:7,caps:'none',maxBends:1});
}

export function rhinoceros(species:'indian'|'black'|'white'|'javan'|'sumatran'):RigSpec{
  const javan=species==='javan',wool=species==='sumatran';
  const indian=species==='indian'||javan,black=species==='black'||wool;
  const c:Colors=javan?
    {back:'#908983',hide:'#766F69',shade:'#5B5553',fold:'#433D3A',sole:'#3D3836',toes:'#84776B'}:wool?
    {back:'#946147',hide:'#764B3B',shade:'#503831',fold:'#462D25',sole:'#4B3D39',toes:'#826F60'}:indian?
    {back:'#9E8B77',hide:'#81746A',shade:'#635958',fold:'#483F3B',sole:'#534947',toes:'#958576'}:black?
    {back:'#938474',hide:'#796D62',shade:'#5C524C',fold:'#493F39',sole:'#473C39',toes:'#82746B'}:
    {back:'#B2A597',hide:'#968F84',shade:'#796F67',fold:'#6A5B52',sole:'#60534C',toes:'#9F9385'};
  return {
    size:javan?.961:wool?.799:indian?1.03:black?1.04:.95,len:3.75,young:.48,female:indian?.87:.917,
    plan:{skin:'hide',sleep:['sternal','side'],walkNeck:wool?.112:javan?.062:black?.157:-.05,eat:black||javan?'browse':'graze',runNeck:.12,
      headDown:-.05,stride:1.2,shy:.15,run:'gallop',tail:'still',tailRun:1.2},
    sitter(cue){
      cue.mv=.21;
      cue.phase=.13;
      cue.p.hyaw=.062;
      cue.p.nyaw=.124;
      cue.p.n0=black?.21:indian?.045:-.066;
      cue.p.head=black?.11:indian?.057:0;
    },
    build(b){
      const calf=b.v.young,tag=calf?'calf':'';
      const brow=black?1.15:1.102;
      b.part('torso',null,[-.15,1.1,0],s=>{
        flank(s,indian,black,c,calf,javan);
        if(wool)pelt(s,{n:calf?77:58,close:calf?202:153,far:23,seed:74,both:true,
          long:(u,v)=>v>1.485?.118:calf?.166:.125,wide:.095,color:'#985536',own:true,tint:.187,
          flow:(u,v,z)=>[v>1.33?-.972:-.458,v>1.443?.177:-1,z*.18],hang:.186,lift:calf?.456:.327});
      },{tag});
      b.part('neck','torso',[.86,1.176,0],s=>{
        s.hull([[.704,1.527,.75,.398],[.93,black?1.6:1.732,.664,.436],
          [1.134,1.593,.703,.348],[1.305,1.555,.781,.292],[1.471,1.352,.918,.193]],
          shade(c.back,c.hide,c.shade,38,116),{seg:8});
        if(s.detail>1||s.fine&&!indian)s.stamp(stripe([[1.026,1.543],[.954,1.34],[.983,1.085],[1.173,.827]],[.002,.024,.037,.002]),c.fold);
        if(wool)pelt(s,{n:16,close:47,far:6,seed:98,both:true,long:.097,wide:.052,color:'#AD603A',
          flow:(x,y)=>[-.83,y>1.45?.256:-.75,.116],lift:.38,hang:.132});
        if(indian)for(const z of [-1,1]){
          s.jointed([[.975,1.668,0],[1.056,1.493,.274*z],[1.048,1.163,.386*z],[1.074,.894,.347*z],[1.133,.719,.18*z]],
            [.016,.057,.046,.039,.009],c.back,6);
        }
      });
      b.part('head','neck',[1.32,1.221,0],s=>{
        const short=wool?.086:javan?.024:black?.051:0;
        const snout=2.22-short;
        const skull:Slice[]=[
          [1.12,1.457,1.14,.183],[1.274,1.577,.941,.272],[1.417,1.5,.784,.312,.487],
          [1.536,1.403,.71,.293],[1.679,1.224,.68,.25,.65],
          [1.811,1.117,.606,.199,.569],[1.942-short,.98,.513,.19],
          [2.06-short,.913,.441,black?.174:.221],[2.181-short,.794,.426,black?.146:.224,.444],
          [snout,.651,.44,black?.122:.192,.539]
        ];
        s.hull(skull,(a,i)=>i<6?(a<46?c.back:a>118?c.shade:c.hide):
          a<63?c.hide:a<114?c.shade:c.fold,{seg:8,square:black?.9:.806,maxBends:1});
        if(black||indian){
          // The browsing lip projects over a narrower, rounded chin.
          s.limb([[snout-.14,.687,.119,.154],[snout-.013,.625,.093,.112],
            [snout+.076,.622,.044,.069],[snout+.126,.677,.016,.028]],
            shade(c.shade,c.fold,'#493D37'),{seg:7});
        }else{
          s.hull([[2.058,.692,.503,.206],[2.182,.665,.437,.236],[2.252,.567,.438,.214],[2.273,.521,.459,.197]],
            shade(c.shade,c.fold,'#463B36'),{seg:8,square:.63});
        }
        const mouth=black||indian?.532:.506;
        if(s.fine){
          s.stamp(stripe([[1.908,.581],[2.021,.533],[snout-.075,mouth-.02],[snout+.023,mouth]],[.003,.018,.026,.011]),'#342D2A');
          s.stamp(stripe([[1.33,1.357],[1.346,1.193],[1.433,.988],[1.555,.936]],[.002,.016,.018,.002]),c.shade);
          s.stamp(stripe([[1.541,1.175],[1.637,brow+.049],[1.792,brow-.062]],[.002,.046,.004]),c.shade);
          const nose=snout-.113;
          s.stamp(blot(nose,.709,.049,11,.061,.95,1.13),c.fold);
          s.stamp(blot(nose+.008,.706,.033,10,.05,.85,1.17),'#271F1D',{lift:.004});
          s.stamp(stripe([[nose-.052,.751],[nose-.021,.77],[nose+.023,.757],[nose+.05,.717]],[.002,.018,.014,.001]),c.back);
        }
        const factor=calf?.19:b.v.male?1:.968;
        if(javan&&(!b.v.male||calf)){
          s.limb([[1.921,.911,.071,.073],[2.006,.936,.076,.09],[2.076,.876,.048,.068]],c.back,{seg:7});
        }else{
          const tall=wool?.302:javan?.269:indian?.369:black?.648:.687;
          rhinoHorn(s,2.037-short,.856,calf?.088:wool||javan?.127:.157,tall*factor,calf?.049:indian||wool?.116:.196,indian);
        }
        if(!indian)rhinoHorn(s,wool?1.736:1.808,wool?1.145:1.063,calf?.066:wool?.09:.116,(wool?.127:black?.445:.303)*factor,calf||wool?.027:.106,false);
        if(wool&&s.fine){
          pelt(s,{n:8,close:29,seed:97,both:true,long:.089,wide:.05,color:'#A45434',own:true,
            keep:(x,y)=>x<1.59&&y<1.19,flow:()=>[-.44,-1,.126],lift:.183});
        }
        s.gaze(1.642,brow,calf?.043:.033,'#1C1816',{iris:'#5B3D28',lid:'#413730',fold:c.shade,tilt:-.13});
      },{tag:calf?'calf':b.v.male?'bull':''});
      b.pair('ear','head',[1.304,1.486,.171],s=>{
        const high=wool?1.894:javan?1.77:black||calf?1.872:1.812;
        s.limb([[1.277,1.402,.068,.066],[1.275,1.576,.045,.049],[1.258,1.62,.041,.042]],c.hide,{seg:6,z:[.168,.194,.215]});
        s.leaf([1.273,1.53,.17],[1.155,high,.31],.207,[.91,.092,.68],
          c.hide,calf?'#83665C':c.fold,{cup:.073,broad:.57,foot:.48});
        if(s.fine)for(let i=0;i<(wool?7:6);i++){
          const x=1.139+(wool?.007:.012)*i;
          s.lock([x,high-.062,.287-i*.009],[x-.018,high+(wool?.042:.006)-Math.abs(i-2)*.012,.31-i*.009],.013,[.68,.15,.8],'#493E37');
        }
      },{chiral:true,tag});
      b.part('tail','torso',[-1.456,1.327,0],s=>{
        s.limb([[-1.402,1.397,.062],[-1.528,1.227,.04],[-1.562,.972,.029],[-1.594,.768,.031],[-1.602,.616,.014]],bands(c.hide,c.shade,c.shade,c.fold),{seg:5});
        if(s.fine)for(let i=0;i<9;i++)s.lock([-1.582,.802,0],[-1.639+.009*i,.601+.025*(i%3),.036*Math.sin(i)],.035,[-1,0,.6],'#392D28');
      });
      stockyLeg(b,'front',c,[.741,1.03,.306,.706,.471,.755,.181],'rhino');
      stockyLeg(b,'hind',c,[-.991,1.08,.302,-1.17,.52,-1.07,.178],'rhino');
      b.muzzle=[wool?2.236:javan?2.293:black?2.26:indian?2.32:2.26,.431];
    }
  };
}

/** A hippo floats with the ears, eyes and nostrils above the surface.
 * The lower incisors point forward. The long canines are inside the lips
 * at rest and come into view as the two halves of the jaw open. */
export const hippo:RigSpec={
  size:.9,len:3.55,young:.43,female:.915,
  plan:{skin:'hide',voice:'wheeze',gape:1.19,sleep:['sternal','side'],walkNeck:.025,runNeck:.053,headDown:-.219,
    bottomWalker:[2.049,1.154,.215],stride:1.22,run:'trot',waterline:.836,swimPitch:.026,shy:.3,tail:'still'},
  sitter(cue){
    cue.mv=.17;cue.phase=.285;cue.p.nyaw=.157;cue.p.hyaw=.137;
    cue.p.n0=.026;cue.p.head=cue.male?.04:-.056;
    cue.p.jaw=cue.male&&cue.grown>.65?.39:0;
  },
  build(b){
    const calf=b.v.young,tag=calf?'calf':'';
    const c:Colors=calf?
      {back:'#8A6969',hide:'#A17472',shade:'#B9847B',fold:'#855959',sole:'#684E4B',toes:'#AB8975'}:
      {back:'#715960',hide:'#88696A',shade:'#946D67',fold:'#593C40',sole:'#4D3838',toes:'#92766A'};
    const blush=calf?'#D99D88':'#B58274',lip=calf?'#BA7469':'#815A58';
    b.part('torso',null,[-.15,.834,0],s=>{
      s.hull([[-1.433,1.073,.684,.161],[-1.364,1.257,.509,.349],[-1.212,1.39,.4,.507],
        [-.968,1.47,.355,.602],[-.63,1.51,.304,.675],[-.271,1.522,.253,.704,.484],
        [.066,1.492,.226,.693],[.402,1.412,.267,.642],[.635,1.373,.337,.577],
        [.834,1.364,.486,.486],[1.027,1.172,.618,.31]],
        (a)=>a<51?c.back:a<108?c.hide:a<135?c.shade:blush,{seg:10,square:.945,maxBends:2});
      if(s.fine){
        s.stamp(stripe([[-1.254,.684],[-1.164,.728],[-1.022,.518],[-.943,.447]],
          [.001,.048,.121,.002]),c.shade);
        s.stamp(stripe([[.514,.562],[.463,.502],[.405,.366],[.459,.324]],
          [.002,.047,.038,.001]),blush);
      }
    },{tag});
    b.part('neck','torso',[.731,.976,0],s=>{
      s.hull([[.606,1.213,.595,.45],[.774,1.379,.58,.51],[.869,1.337,.619,.475],
        [.965,1.352,.65,.436],[1.052,1.29,.683,.364],[1.207,1.221,.784,.329]],
        shade(c.back,c.hide,c.shade,59,111),{seg:8,maxBends:1});
      if(s.fine)for(const x of [.862,.995]){
        s.stamp(stripe([[x,1.31],[x-.051,1.12],[x-.037,.871],[x+.131,.708]],
          [.001,.019,.027,.002]),c.fold);
      }
    },{tag});
    b.part('head','neck',[1.061,1.029,0],s=>{
      const bridge=calf?1.493:1.536;
      s.hull([[.947,1.241,.757,.296],[1.141,1.353,.704,.395,.474],
        [1.276,1.365,.782,.387,.486],[1.402,1.286,.808,.354],
        [bridge,1.147,.781,.289],[1.657,1.073,.75,.315,.472],
        [1.842,1.096,.664,.403],[2.002,1.12,.648,.386,.438],
        [2.127,1.089,.649,.311,.423],[2.183,.969,.692,.184]],
        (a,i)=>i<4?(a<45?c.back:a<106?c.hide:a<144?c.shade:lip):
          a<45?c.back:a<106?c.hide:a<144?lip:'#865354',{seg:10,square:.833,maxBends:1});
      for(const z of [-1,1]){
        // The raised eye sockets sit just in front of the ears.
        s.hull([[1.178,1.301,1.037,.051],[1.257,1.367,1.051,.122],
          [1.346,1.407,1.021,.166],[1.424,1.371,1.087,.126],[1.502,1.172,1.101,.068]],
          shade(c.back,c.hide,c.shade,51,123),{seg:7,z:.193*z,maxBends:2});
        s.hull([[1.866,1.061,.958,.061],[1.943,1.151,1.028,.092],[2.029,1.176,1.018,.102],[2.091,1.121,1.014,.078]],
          shade(c.fold,c.back,c.hide),{seg:6,z:.182*z,maxBends:2});
        if(!s.fine)continue;
        s.stud([2.049,1.154,.215*z],[.512,.897,.321*z],.051,.012,'#402B2D',{sides:11,long:1.18});
        if(!calf)s.jointed([[1.709,.813,.19*z],[1.734,.708,.201*z],[1.798,.62,.22*z]],[.046,.039,.009],'#E6CCA4',7);
      }
      if(s.fine){
        s.stamp(stripe([[1.323,.85],[1.521,.815],[1.729,.756],[1.911,.698],[2.043,.686],[2.157,.719]],
          [.002,.015,.027,.027,.021,.004]),'#513235');
        s.stamp(stripe([[1.543,.91],[1.712,.841],[1.821,.814],[2.022,.764],[2.174,.79]],
          [.002,.023,.033,.041,.002]),blush);
        const marks=s.roots(s.detail>1?119:38,86,({at:[x,y]})=>x>1.71&&y>.713&&y<.943);
        for(const {at,out,odd} of marks){
          s.stud(at,out,.006+.011*odd,.008,odd>.51?'#AC7B69':'#563F41',{sides:5});
          if(odd>.55&&s.detail>1)s.jointed([at,[at[0]+out[0]*.036+.021,at[1]-.034,at[2]+out[2]*.054]],[.003,.001],'#D1B6A0',3);
        }
      }
      s.gaze(1.383,1.306,calf?.049:.039,'#211817',{iris:'#6D462C',lid:'#4C3030',fold:c.fold,tilt:.109});
    },{tag});
    b.part('jaw','head',[1.194,.863,0],s=>{
      s.hull([[1.083,.936,.721,.257],[1.207,.907,.657,.33],[1.404,.842,.625,.284],
        [1.618,.813,.597,.249],[1.784,.805,.523,.303],[1.953,.759,.48,.349],
        [2.08,.739,.507,.275],[2.144,.703,.552,.209]],
        a=>a<47?'#A75654':a<83?lip:a<122?blush:c.shade,{seg:8,maxBends:1,square:.79});
      if(!s.fine)return;
      s.hull([[1.275,.89,.804,.085],[1.547,.895,.756,.169],[1.781,.847,.722,.162],[1.92,.759,.709,.083]],
        '#CA7371',{seg:7,maxBends:1});
      for(const z of [-1,1]){
        if(!calf)s.jointed([[1.909,.673,.216*z],[1.971,.799,.234*z],[2.01,.919,.232*z],[1.983,.97,.229*z]],
          [.073,.053,.031,.009],'#F1DCB2',8);
        s.jointed([[1.946,.682,.117*z],[2.026,.742,.117*z],[2.113,.784,.112*z]],
          [.041,.033,.022],'#E4BF97',6);
      }
    },{tag});
    b.pair('ear','head',[1.006,1.312,.266],s=>{
      s.limb([[1.097,1.206,.084,.061],[1.034,1.347,.046,.047],[1.018,1.393,.04,.038]],c.hide,{seg:5,z:[.226,.26,.298],maxBends:1});
      s.leaf([1.039,1.313,.26],[.976,1.494,.356],.151,[.834,.32,.68],c.back,blush,{cup:.045,broad:.65,foot:.58});
    },{chiral:true,tag});
    b.part('tail','torso',[-1.382,1.147,0],s=>{
      s.limb([[-1.336,1.209,.074,.091],[-1.432,1.023,.063,.073],[-1.499,.89,.046,.093],[-1.514,.731,.016,.061]],c.fold,{seg:6,maxBends:2});
      if(s.fine)for(let i=0;i<9;i++)s.lock([-1.5,.773,.029*Math.sin(i)],[-1.54+.007*i,.648+.047*(i%2),.082*Math.sin(i)],.019,[-1,0,.3],c.fold);
    },{tag});
    stockyLeg(b,'front',c,[.628,.755,.374,.635,.349,.738,.174],'hippo');
    stockyLeg(b,'hind',c,[-.886,.747,.364,-1.039,.34,-.974,.169],'hippo');
    b.muzzle=[2.147,.591];
  }
};
