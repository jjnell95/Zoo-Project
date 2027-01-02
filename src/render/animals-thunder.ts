// Thunder Basin. Display colours and soft tissues are imagined. All
// six silhouettes can be distinguished from a gallery or from above.
import { DINO } from './animals-dinos.ts';
import type { RigSpec } from './animals-motion.ts';
import { bands, blot, shade, stripe, type Shape, type V2, type V3 } from './animals-rig.ts';
import { pawLeg, toeLeg } from './animals-limbs.ts';
import { bone, keratin, pupil, teeth } from './animals-paleo.ts';

const pearl='#FFEDC3',sun='#F9AE3F',tau=2*Math.PI;

function eye(s:Shape,x:number,y:number,r:number,dark:string,iris=sun){
  s.stamp(blot(x,y,r*1.46,9,.075,1.42,1.04),dark);
  s.gaze(x,y,r,pupil,{iris,lid:dark,tilt:.061});
}
function ribs(s:Shape,x:number,y:number,width:number,depth:number,n:number,col:string){
  if(!s.fine)n=Math.ceil(n/2);
  for(let i=0;i<n;i++){
    const u=i/(n-1),cx=x+u*width,h=depth*(.66+.297*Math.cos(i*5.511)**2),a=width/n;
    s.stamp(stripe([[cx,y],[cx-.044*h,y-.31*h],[cx-.148*h,y-.806*h],[cx-.255*h,y-h]],
      [.417*a,.31*a,.146*a,.001]),col);
  }
}

// Low, deep chest and a substantial pelvic girdle. The ridge of cream
// spots continues almost to the poll of the long three-jointed neck.
export const dreadnoughtus:RigSpec={
  size:3.5,len:18.117,young:.195,female:1.035,
  plan:{...DINO,walk:'pacing',run:'pacing',eat:'browse',browse:.23,drink:'splay',sleep:['stand','sternal'],
    sit:'sternal',neckW:[.429,.326,.245],neckMax:2.86,headDown:-.47,stride:.817,lift:.713,
    look:.39,tailUp:.113,tailRun:.073,tailRest:.033,inertia:.83,
    pose(j,c){
      const t=c.observing??0,reach=Math.sin(Math.PI*t),sweep=Math.sin(tau*t-.42)*reach;
      for(let i=0;i<3;i++){
        const n=j.rig.neck[i];
        j.rz[n]+=.021*(1-c.p.still)*Math.sin(c.t*.72-.71*i)+reach*(.344-i*.113);
        j.ry[n]+=sweep*(.255-i*.017);
      }
      j.rz[j.rig.head]+=reach*(.059+.145*Math.sin(t*29));
      j.ry[j.rig.head]+=.287*sweep;
    }},
  build(b){
    const calf=b.v.young,tag=calf?'calf':'grown',dark=calf?'#576348':'#22494C',flank=calf?'#93A85B':'#549087',
      belly=calf?'#ECD492':'#C1C592',edge='#C9BC67',ink='#213539',skin=shade(dark,flank,belly,49,115);
    b.part('torso',null,[-.108,3.245,0],s=>{
      s.hull([[-2.681,3.963,2.271,.715],[-2.12,4.676,1.887,1.179],
        [-1.467,5.088,1.394,1.508],[-.574,5.214,1.212,1.758],[.473,5.123,1.129,1.734],
        [1.484,4.871,1.352,1.536],[2.211,4.424,1.791,1.164],[2.826,3.998,2.426,.833]],
        skin,{seg:11});
      ribs(s,-1.779,4.96,3.985,1.816,9,dark);
      for(let i=0;i<11;i++){
        const x=-2.079+.433*i,y=4.133-.166*x*x;
        s.stamp(blot(x,y,.187+.054*Math.sin(i),8,.193,1.25,.856),edge);
        if(s.fine)s.stamp(blot(x-.154,y-.416,.106,6,.141),belly);
      }
      // Low oval scutes catch the light along the top of the back.
      for(let i=0;i<11;i++){
        const x=-2.267+.413*i;
        s.stud([x,5.131-.186*(x+.421)**2,0],[.054*x,1,0],.17,.167,dark,{sides:7,long:1.244});
      }
    },{tag});
    b.part('neck','torso',[2.377,3.329,0],s=>{
      s.limb([[1.971,3.174,1.219,1.027],[2.722,3.369,.976,.877],[3.531,3.754,.821,.712],
        [4.49,4.249,.649,.603]],skin,{seg:10});
      for(let i=0;i<5;i++)s.stamp(blot(2.524+.416*i,3.442+.188*i,.166,7,.121,1.315,.78),edge);
    },{tag});
    b.part('neck2','neck',[4.325,4.151,0],s=>{
      s.limb([[4.16,4.069,.623,.564],[4.484,4.25,.672,.593],[5.517,4.937,.528,.451],
        [6.352,5.531,.442,.381],[6.684,5.734,.393,.367]],skin,{seg:9});
      for(let i=0;i<5;i++)s.stamp(blot(4.592+.427*i,4.456+.271*i,.129,7,.125,1.21,.997),edge);
    },{tag});
    b.part('neck3','neck2',[6.545,5.643,0],s=>{
      s.limb([[6.374,5.548,.41,.336],[6.704,5.757,.417,.358],[7.524,6.137,.334,.287],
        [8.092,6.161,.276,.238],[8.475,6.079,.241,.217]],skin,{seg:9});
      for(let i=0;i<4;i++)s.stamp(blot(6.791+.386*i,5.956+.126*i-.075*Math.cos(1.672*i),.093,6,.064,1.14,.97),edge);
    },{tag});
    b.part('head','neck3',[8.316,6.118,0],s=>{
      s.limb([[8.123,6.162,.211,.178],[8.394,6.112,.36,.317],[8.687,6.016,.369,.296],
        [8.963,5.917,.292,.267],[9.328,5.764,.248,.235],[9.414,5.647,.154,.206]],
        (a,i)=>a>121?belly:i>2?dark:a<37?edge:flank,{seg:10,square:.816});
      s.stamp(stripe([[8.723,5.879],[9.095,5.699],[9.438,5.571]],[.003,.031,.01]),ink);
      s.stamp(blot(9.278,5.877,.052,8,.02,1.37,.826),ink);
      eye(s,8.622,6.137,calf?.12:.096,ink);
    },{tag});
    b.part('tail','torso',[-2.419,3.203,0],s=>{
      s.hull([[-4.651,3.052,2.136,.429],[-3.606,3.523,2.164,.605],
        [-2.653,3.964,2.276,.723],[-2.169,4.189,2.432,.782]],skin);
      for(let i=0;i<4;i++)s.stamp(blot(-4.245+i*.45,2.796+i*.2,.118,7,.11,1.416,.804),edge);
    },{tag});
    b.part('tail2','tail',[-4.537,2.647,0],s=>s.hull([[-6.849,2.067,1.622,.205],[-5.75,2.487,1.874,.312],
      [-4.607,3.088,2.125,.426],[-4.404,3.092,2.213,.431]],skin),{tag});
    b.part('tail3','tail2',[-6.729,1.896,0],s=>s.hull([[-8.706,1.491,1.393,.048],[-7.724,1.727,1.491,.115],
      [-6.779,2.102,1.64,.224],[-6.578,2.123,1.737,.218]],skin),{tag});
    const low=bands(flank,flank,dark,ink);
    pawLeg(b,'front',{x:1.456,y:3.397,k:1.836,z:.924,top:.862,wide:.515,arm:.519,bone:.416,paw:.471,
      toe:1.114,back:.116,foot:.149,up:flank,low,seg:7,tag});
    pawLeg(b,'hind',{x:-1.343,y:3.757,k:1.929,z:.958,top:1.065,wide:.594,arm:.612,bone:.44,paw:.49,
      toe:1.195,flat:true,back:-.127,foot:-.057,up:flank,low,seg:7,tag});
    b.muzzle=[9.403,5.548];
  }
};

// The long, narrow toothed snout and high brow carry the display. The
// wide gape opens from both jaws with a short pause before the snap.
export const carcharodontosaurus:RigSpec={
  size:3.02,len:12.74,young:.239,female:1.044,
  plan:{...DINO,walk:'biped',run:'biped',eat:'gnaw',sleep:['sternal'],sit:'perch',neckMax:1.6,
    headDown:-.794,stoop:[.273,.273],walkNeck:-.106,runNeck:-.246,stride:1.092,lift:.826,
    tail:'sway',shy:.293,look:.771,waterline:.8,inertia:.82,
    pose(j,c){
      const t=c.observing??0,lift=Math.sin(Math.PI*t),roar=Math.min(1,Math.max(0,Math.min((t-.087)*4.1,(.812-t)*9.6)));
      const gape=roar*roar*(3-2*roar);
      for(const i of j.rig.arms){
        j.rz[i]+=.161*c.mv*Math.sin(tau*c.phase+j.rig.parts[i].side)+.229*gape;
        j.rx[i]-=.164*gape*j.rig.parts[i].side;
      }
      j.ry[j.at('neck')]+=.362*lift*Math.sin(7*t);
      j.rz[j.at('neck')]+=.273*lift-.081*lift*Math.sin(13*t);
      j.rz[j.rig.head]+=gape*(.217+.033*Math.sin(t*41));
      j.rz[j.rig.jaw]=Math.min(j.rz[j.rig.jaw],-gape*(.647+.037*Math.sin(t*38)));
    }},
  sitter:c=>{c.p.jaw=.222;c.phase=.39;},
  build(b){
    const young=b.v.young,tag=young?'chick':'adult',dark='#432632',rust=young?'#E79441':'#B74F27',
      light=young?'#FFE8A6':'#EFB953',belly='#E3BA8D',skin=shade(dark,rust,belly,40,121),gum='#7E3940';
    b.part('torso',null,[.621,3.164,0],s=>{
      s.hull([[-1.212,3.861,2.669,.527],[-.773,4.142,2.597,.637],[-.064,4.381,2.259,.735],
        [.608,4.378,2.092,.861],[1.354,4.219,2.163,.845],[2.033,4.026,2.297,.746],
        [2.558,3.893,2.55,.595],[2.982,3.823,2.937,.414]],skin,{seg:9,maxBends:1});
      ribs(s,-.871,4.256,3.33,1.436,8,dark);
      if(s.fine)for(let i=0;i<11;i++)s.stamp(blot(-.931+.318*i,3.25-.289*Math.sin(.34*i),.083,6,.18,1.48,.7),light);
    },{tag});
    b.part('neck','torso',[2.349,3.38,0],s=>{
      s.limb([[2.142,3.288,.751,.616],[2.768,3.436,.713,.579],[3.181,3.819,.556,.469],
        [3.603,4.049,.465,.393],[4.078,4.011,.486,.401]],skin,{seg:8,maxBends:1});
      s.stamp(stripe([[2.48,3.14],[2.963,3.397],[3.336,3.878],[3.94,4.012]],[.004,.127,.146,.039]),light);
      ribs(s,2.81,4.444,1.177,.628,5,dark);
    },{tag});
    b.part('head','neck',[3.782,4.063,0],s=>{
      s.hull([[3.554,4.408,3.891,.336],[3.858,4.657,3.669,.433],[4.176,4.703,3.704,.408],
        [4.49,4.612,3.784,.368],[4.913,4.469,3.834,.334],[5.41,4.36,3.788,.291],
        [5.75,4.291,3.784,.252],[5.899,4.117,3.789,.164]],(a,i)=>a>137?gum:a>117?light:a<42?dark:i<3?'#873328':rust,
        {seg:9,maxBends:1,square:.82});
      s.stamp(blot(4.687,4.146,.211,9,.11,1.341,.916),'#823328');
      s.stamp(stripe([[3.794,4.056],[4.091,4.328],[4.382,4.452],[4.996,4.412]],[.14,.221,.114,.018]),dark);
      s.stamp(blot(5.539,4.163,.078,9,.063,1.877,.772),dark);
      eye(s,4.158,4.297,young?.131:.105,dark,'#FEDC4C');
      for(const z of [-1,1])s.tube([[3.807,4.423,.337*z],[4.05,4.572,.359*z],
        [4.207,4.58,.339*z],[4.492,4.538,.284*z],[4.711,4.478,.224*z]],
        [.021,.11,.107,.059,.009],bands(dark,light,'#F07829',rust),5,2);
      if(s.fine)teeth(s,[4.125,3.811,.271],[4.973,3.884,.241],s.detail>1?7:5,.223);
      teeth(s,[4.952,3.866,.237],[5.796,3.83,.158],s.fine?7:4,.26);
      if(s.detail>1)for(let i=0;i<7;i++)s.stamp(blot(4.936+.129*i,3.967+.026*Math.sin(i*2),.023,5,.15),dark);
    },{tag});
    b.part('jaw','head',[3.97,3.801,0],s=>{
      s.hull([[3.685,3.882,3.55,.226],[3.936,3.928,3.359,.327],[4.373,3.736,3.36,.329],
        [4.819,3.716,3.41,.294],[5.389,3.65,3.403,.243],[5.821,3.684,3.516,.154]],
        a=>a<41?gum:a>118?belly:'#B66031',{seg:9,square:.81});
      s.limb([[4.044,3.735,.136,.226],[4.597,3.676,.124,.205],[5.211,3.656,.096,.144],[5.514,3.667,.057,.069]],
        shade('#C76B6B','#AB5059',gum),{seg:6});
      if(s.fine)teeth(s,[4.248,3.631,.219],[5.718,3.628,.157],s.detail>1?12:8,.181,true);
    });
    b.pair('arm','torso',[2.364,2.871,.446],s=>{
      s.limb([[2.392,2.891,.227,.178],[2.163,2.484,.166,.132],[2.092,2.311,.131,.124],
        [2.326,2.246,.103,.091],[2.561,2.161,.091,.061]],skin,{seg:5,maxBends:1,z:[.426,.614,.638,.713,.727]});
      for(let i=0;i<3;i++){
        const x=2.574+.071*i;
        s.jointed([[2.509,2.184,.716],[x,2.123,.694+.054*i],[x+.068,1.967,.702+.055*i],[x+.026,1.891,.656+.063*i]],
          [.053,.046,.029,.003],keratin,4);
      }
    },{chiral:true,tag});
    b.part('tail','torso',[-.842,3.32,0],s=>{
      s.hull([[-2.587,3.32,2.579,.353],[-1.756,3.583,2.567,.462],[-1.128,3.931,2.668,.544],[-.728,3.978,2.783,.498]],skin);
      ribs(s,-2.402,3.764,1.618,.828,5,dark);
    },{tag});
    b.part('tail2','tail',[-2.481,2.987,0],s=>s.hull([[-4.771,2.817,2.478,.149],
      [-3.825,2.931,2.535,.203],[-2.553,3.346,2.575,.342],[-2.356,3.36,2.658,.339]],skin),{tag});
    b.part('tail3','tail2',[-4.666,2.68,0],s=>s.hull([[-6.828,2.317,2.262,.025],
      [-5.942,2.551,2.355,.086],[-4.732,2.827,2.494,.164],[-4.579,2.8,2.517,.143]],skin),{tag});
    toeLeg(b,{hip:[-.166,3.253,.514],knee:[.723,2.024],ankle:[-.623,.921],ball:[.078,.19],
      thigh:.891,wide:.456,calf:.479,shin:.257,bone:.194,toe:.916,tw:.137,
      up:rust,low:bands(rust,dark),foot:dark,claw:pupil,tag,
      mark:s=>ribs(s,-.438,3.708,1.178,.891,4,dark)});
    b.muzzle=[5.837,3.71];
  }
};

// A soft-edged striped sail. The part behind the hips follows the tail
// through each sweep. Alternate broad and fine bands across both faces.
function sail(s:Shape,top:V2[],bottom:V2[],shades:string[],k:number){
  for(let i=0;i<top.length-1;i++){
    const [x,a]=bottom[i],[y,b]=bottom[i+1],[u,h]=top[i],[v,g]=top[i+1];
    const c=a+k*(h-a),d=b+k*(g-b);
    s.plate([[x,a],[y,b],[v,d],[u,c]],[0,0,0],[1,0,0],[0,1,0],shades[i%shades.length],
      {thick:.062});
    if(s.fine)s.jointed([[u,c,0],[v,d,0]],[.034,.034],'#643442',5);
  }
}
export const ouranosaurus:RigSpec={
  size:1.73,len:7.793,young:.293,female:.948,
  plan:{...DINO,walk:'lateral',run:'sprint',eat:'browse',browse:.139,sleep:['sternal'],sit:'sternal',
    neckMax:1.73,headDown:-.35,stride:1.05,lift:.81,upright:.294,
    pose(j,c){
      const t=c.observing??0,show=Math.sin(Math.PI*t);
      j.ry[0]+=.58*show*Math.sin(tau*t-.773);
      j.ry[j.at('tail')]-=.484*show*Math.sin(tau*t-.537);
      j.rz[j.at('neck')]+=.283*show;
      j.ry[j.rig.head]+=.514*show*Math.cos(tau*t);
    }},
  build(b){
    const young=b.v.young,tag=young?'young':b.v.male?'bull':'cow',k=young?.58:b.v.male?1:.893,
      light=young?'#DCBC68':'#A4B459',dark='#3B624F',middle='#737F42',skin=shade(dark,light,'#F0CE82',49,117),
      stripes=[b.v.male&&!young?'#D54B22':'#BD5127','#FFAD38','#FFDC5D','#F99229','#962E34'];
    b.part('torso',null,[.092,1.866,0],s=>{
      s.hull([[-1.174,2.361,1.62,.304],[-.673,2.618,1.418,.518],[-.163,2.741,1.166,.618],
        [.478,2.698,1.049,.684],[.976,2.519,1.064,.613],[1.478,2.185,1.221,.421],
        [1.792,2.079,1.423,.274]],skin,{seg:9});
      s.stamp(stripe([[-1.081,1.939],[-.402,2.016],[.327,1.942],[1.347,1.766]],[.03,.113,.118,.006]),middle);
      for(let i=0;i<8;i++)s.stamp(blot(-.986+.306*i,2.156-.139*Math.cos(i*.864),.067,7,.112,1.36,.94),pearl);
      sail(s,[[-1.134,3.03],[-.964,3.136],[-.828,3.196],[-.479,3.347],[-.224,3.419],[-.141,3.432],
        [.188,3.475],[.396,3.44],[.699,3.313],[.946,3.143],[1.023,3.047],[1.36,2.536],[1.502,2.147]],
        [[-1.139,2.065],[-1,2.145],[-.789,2.218],[-.488,2.272],[-.262,2.322],[-.14,2.369],
          [.222,2.329],[.44,2.326],[.721,2.267],[.913,2.197],[1.099,2.113],[1.37,1.969],[1.51,1.847]],stripes,k);
    },{tag});
    b.part('neck','torso',[1.395,1.716,0],s=>{
      s.limb([[1.239,1.692,.431,.351],[1.736,1.836,.372,.296],[2.058,2.076,.278,.228],
        [2.287,2.168,.216,.196]],skin,{seg:8});
      s.stamp(stripe([[1.54,1.721],[1.89,1.924],[2.235,2.17]],[.008,.051,.034]),middle);
    },{tag});
    b.part('head','neck',[2.268,2.174,0],s=>{
      s.hull([[2.123,2.369,2.046,.147],[2.373,2.503,1.944,.257],[2.591,2.394,1.925,.201],
        [2.776,2.241,1.906,.152],[3.081,2.105,1.878,.159],[3.353,2.032,1.835,.225],[3.475,1.944,1.818,.208]],
        (a,i)=>i>=4?keratin:a<61?dark:light,{seg:9,square:.827});
      for(const z of [-1,1])s.stud([2.784,2.196,.062*z],[.09,.9,.092*z],.081,.116,sun,{sides:7,long:1.41});
      s.stamp(blot(3.049,2.051,.036,9,.051,1.85,1),keratin);
      eye(s,2.467,2.248,young?.087:.069,dark);
    },{tag});
    b.part('jaw','head',[2.444,2.028,0],s=>s.hull([[2.227,2.038,1.819,.192],
      [2.592,1.998,1.742,.183],[3.008,1.886,1.758,.139],[3.386,1.847,1.745,.197]],
      (a,i)=>i===2?keratin:a<28?'#805044':pearl,{seg:7}));
    b.part('tail','torso',[-1.095,2.015,0],s=>{
      s.hull([[-2.651,2.041,1.663,.177],[-1.778,2.157,1.611,.248],[-1.134,2.377,1.633,.312],[-.993,2.269,1.68,.258]],skin);
      sail(s,[[-2.585,2.023],[-2.147,2.32],[-1.843,2.568],[-1.581,2.794],[-1.226,2.983],[-1.111,3.046]],
        [[-2.584,1.926],[-2.183,1.895],[-1.839,1.871],[-1.603,1.891],[-1.272,1.989],[-1.105,2.076]],stripes,k);
    },{tag});
    b.part('tail2','tail',[-2.55,1.851,0],s=>s.hull([[-4.303,1.648,1.569,.036],[-3.719,1.831,1.582,.084],
      [-2.626,2.041,1.658,.17],[-2.477,2.002,1.702,.145]],skin),{tag});
    pawLeg(b,'front',{x:1.201,y:1.467,k:.742,z:.28,top:.319,wide:.161,arm:.118,bone:.077,paw:.105,
      toe:1.216,back:.174,foot:.074,up:light,low:bands(light,dark,keratin),tag,seg:5,
      markLow:s=>s.jointed([[1.277,.189,.341],[1.382,.231,.403],[1.511,.306,.456]],[.056,.048,.001],bone)});
    toeLeg(b,{hip:[-.24,2.089,.318],knee:[.269,1.259],ankle:[-.371,.686],ball:[-.162,.118],
      thigh:.537,wide:.281,calf:.243,shin:.134,bone:.119,toe:.407,tw:.067,up:light,low:bands(light,dark),foot:dark,claw:keratin,tag,seg:5});
    b.muzzle=[3.456,1.816];
  }
};

// The crown is a shield tilted up over the shoulders. The large
// pentagonal plates on its rim are distinct from the short brow horns.
function frill(s:Shape,k:number,dark:string){
  const U:V3=[0,0,-1],V:V3=[-.57,.822,0],normal:V3=[.822,.57,0];
  const at=(x:number,y:number,n=0):V3=>[1.707-.57*y+.822*n,1.857+.822*y+.57*n,-x];
  const outline:V2[]=[];
  for(let i=0;i<22;i++){
    const a=i*tau/22;
    outline.push([Math.cos(a)*.973*k,(.377+.842*Math.sin(a))*k]);
  }
  s.plate(outline,at(0,0),U,V,dark,{back:'#51374D',thick:.11});
  for(const d of [-1,1]){
    const field:V2[]=[[.035,-.079],[.63,-.102],[.846,.16],[.914,.518],[.773,.87],
      [.537,1.007],[.172,1.137],[.107,.86]];
    s.plate(field.map(([x,y])=>[d*x*k,y*k]),at(0,0,.061),U,V,'#CA4D2C');
    s.plate(field.map(([x,y])=>[d*x*k,y*k]),at(0,0,-.061),U,V,'#9A3946');
    for(const z of [1,-1]){
      const dot=at(.51*d*k,.636*k,z*.076),dir:V3=[normal[0]*z,normal[1]*z,0];
      s.stud(dot,dir,.236*k,.04,sun,{sides:9,long:1.119});
      s.stud(at(.51*d*k,.64*k,z*.105),dir,.166*k,.042,dark,{sides:8,long:1.07});
      if(s.fine)s.stud(at(.524*d*k,.657*k,z*.146),dir,.061*k,.028,pearl,{sides:7});
    }
  }
  for(let i=0;i<9;i++){
    const a=Math.PI*(i-4)/8,h=Math.cos(a),w=Math.sin(a);
    const tile:V2[]=[[-.155,-.135],[.155,-.135],[.199,.069],[0,i===4?.349:.275],[-.199,.069]];
    const edge=tile.map(([u,v]):V2=>[(w*(.948+v)+h*u)*k,(.369+h*(.839+v)-w*u)*k]);
    s.plate(edge,at(0,0),U,V,i%2?bone:pearl,{thick:.146,back:bone});
  }
}

export const regaliceratops:RigSpec={
  size:1.46,len:6.031,young:.301,female:.916,
  plan:{...DINO,run:'amble',sleep:['sternal'],eat:'graze',headDown:-.576,shy:.298,stride:.968,
    walkNeck:-.043,runNeck:-.145,lift:.899,
    pose(j,c){
      const t=c.observing??0,show=Math.sin(t*Math.PI),n=j.at('neck');
      j.rz[n]+=show*(.254-.21*Math.cos(t*10.78));
      j.ry[n]+=show*.48*Math.sin(tau*t-.424);
      j.ry[j.rig.head]+=show*.538*Math.sin(tau*t-.526);
      j.rx[j.rig.head]+=show*.216*Math.cos(tau*t);
    }},
  build(b){
    const calf=b.v.young,k=calf?.559:b.v.male?1:.879,tag=calf?'calf':b.v.male?'bull':'cow',
      dark='#382C41',hide=calf?'#C17C57':'#905168',belly='#DEAE7A',skin=shade(dark,hide,belly,53,128);
    b.part('torso',null,[-.116,1.316,0],s=>{
      s.hull([[-1.708,1.731,1.068,.326],[-1.238,2.04,.827,.583],[-.711,2.327,.479,.737],
        [-.118,2.348,.382,.78],[.611,2.201,.421,.723],[1.164,1.938,.676,.541],[1.416,1.68,.978,.415]],
        skin,{seg:10});
      for(let i=0;i<9;i++){
        const x=-1.358+.271*i;
        s.stamp(blot(x,1.777-.228*x*x,.106,8,.15,1.399,.863),i%2?belly:'#EA8654');
        if(s.fine)s.stamp(blot(x+.085,1.528-.168*x*x,.059,6,.14),dark);
      }
    },{tag});
    b.part('neck','torso',[.936,1.436,0],s=>s.limb([[.739,1.383,.562,.537],
      [1.222,1.44,.616,.542],[1.664,1.483,.458,.401]],skin,{seg:9}),{tag});
    b.part('head','neck',[1.519,1.536,0],s=>{
      s.hull([[1.297,1.821,1.283,.34],[1.689,2.057,.973,.532],[1.966,1.993,.908,.454],[2.236,1.827,.896,.374],
        [2.551,1.651,.838,.304],[2.812,1.319,.779,.228],[2.894,1.114,.744,.169]],
        (a,i)=>i===5?keratin:a>131?belly:a<52?dark:hide,{seg:9,square:.86});
      eye(s,2.018,1.623,calf?.105:.083,dark);
      s.stamp(blot(2.59,1.262,.082,8,.07,1.297,.683),dark);
      s.stamp(stripe([[1.793,1.59],[2.062,1.437],[2.206,1.139]],[.023,.044,.087]),'#E48E49');
      for(const z of [-1,1]){
        s.tube([[1.948,1.779,.261*z],[2.064,1.936,.302*z],
          [2.079+.099*k,1.981+.202*k,.313*z]],[.124,.088,.002],bands('#C69365',bone),6,2);
        s.jointed([[1.769,1.351,.386*z],[1.723,1.171,.501*z],[1.645,1.014,.623*z]],[.128,.11,.002],bone,6);
      }
      s.tube([[2.432,1.428,0],[2.533,1.583,0],[2.587,1.619+.314*k,0],[2.492,1.623+.691*k,0]],
        [.192,.173,.113,.003],bands('#AA714B','#E0B776',pearl),8,2);
      frill(s,k,dark);
    },{tag});
    b.part('jaw','head',[2.001,1.083,0],s=>s.hull([[1.825,1.176,.857,.31],
      [2.217,.967,.647,.266],[2.531,.859,.641,.201],[2.851,.81,.673,.131]],
      (a,i)=>i===2?keratin:a<47?dark:a>122?belly:hide,{seg:7}),{tag});
    b.part('tail','torso',[-1.506,1.445,0],s=>s.hull([[-2.371,1.306,.936,.167],[-2.079,1.517,.967,.212],
      [-1.674,1.752,1.049,.341],[-1.389,1.764,1.119,.349]],skin),{tag});
    b.part('tail2','tail',[-2.298,1.161,0],s=>s.hull([[-3.105,.936,.845,.041],
      [-2.823,1.061,.873,.082],[-2.338,1.335,.956,.169],[-2.222,1.326,1.012,.173]],skin),{tag});
    const low=bands(hide,dark,keratin);
    pawLeg(b,'front',{x:.761,y:1.18,z:.419,k:.661,top:.388,wide:.216,arm:.201,bone:.118,paw:.157,
      toe:1.241,back:.083,up:hide,low,tag});
    pawLeg(b,'hind',{x:-.835,y:1.593,z:.404,k:.821,top:.526,wide:.289,arm:.257,bone:.148,paw:.183,
      toe:1.211,back:.136,foot:-.061,up:hide,low,tag});
    b.muzzle=[2.891,.77];
  }
};

// A deep toothless bill, long runner's legs and a broad feather fan.
// The hand turns out with the elbow rather than hinging at the wrist.
export const gigantoraptor:RigSpec={
  size:1.86,len:7.81,young:.238,female:.936,
  plan:{...DINO,skin:'hair',walk:'biped',run:'sprint',eat:'peck',drink:'peck',
    sleep:['tuck','sternal'],sit:'perch',neckMax:2.28,headDown:-.677,walkNeck:-.1,runNeck:-.325,
    tail:'counter',tailRest:.07,tailRun:.207,bob:.079,
    pose(j,c){
      const t=c.observing??0,open=Math.sin(Math.PI*t),beat=open*Math.sin(t*7*Math.PI);
      const tail=j.at('tail2');
      j.rz[tail]-=.477*open;
      j.sz[tail]=.752+.528*open+.179*c.run;
      for(const w of j.rig.wings){
        const z=j.rig.parts[w].side;
        j.rx[w]-=z*(1.084*open+.253*beat+.133*c.mv*c.run);
        j.ry[w]+=z*(.587*open+.149*beat);
        j.rz[w]+=.163*beat;
      }
      j.rz[j.at('neck')]+=.134*beat;
      j.ry[j.rig.head]+=.392*open*Math.sin(13*t);
    }},
  build(b){
    const chick=b.v.young,male=b.v.male&&!chick,tag=chick?'chick':male?'male':'female',
      navy=chick?'#755034':male?'#192D4C':'#4F3D42',turq=chick?'#C18347':male?'#187687':'#86624E',
      collar=male?'#42B5A9':'#E1B472',rust=chick?'#F4C584':'#BD552F',beak='#393042',
      skin=shade(navy,turq,'#EBC593',52,126);
    b.part('torso',null,[.12,2.943,0],s=>{
      s.hull([[-1.374,3.027,2.434,.276],[-.781,3.359,2.237,.431],[-.139,3.603,2.018,.597],
        [.56,3.649,1.923,.751],[1.207,3.543,2.004,.64],[1.641,3.36,2.328,.398],
        [1.831,3.242,2.693,.238]],skin,{seg:10});
      for(let i=0;i<11;i++)for(const z of [-1,1]){
        const x=-.936+.214*i;
        s.lock([x,3.212+.217*Math.sin(.27*i),(.321+.296*Math.sin(i*.189))*z],
          [x-.483,2.921+.117*Math.sin(i),(.43+.273*Math.sin(.281*i))*z],
          .319,[0,.71,z],navy,i%3?turq:collar);
      }
    },{tag});
    b.part('neck','torso',[1.437,2.977,0],s=>{
      s.limb([[1.073,2.873,.515,.403],[1.58,3.084,.488,.381],[1.838,3.551,.344,.263],
        [1.903,4.126,.278,.226],[2.081,4.523,.237,.216],[2.386,4.653,.207,.18]],
        (a,i)=>a<51?navy:i<=1?collar:i>3?rust:a>126?pearl:turq,{seg:10});
      for(let i=0;i<8;i++)for(const z of [-1,1]){
        const x=1.614+.051*i;
        s.lock([x,3.602-.062*i,z*.192],[x-.191,2.903+.064*Math.cos(i*3),z*.419],
          .187,[.713,.029,z],collar,i%2?pearl:turq);
      }
    },{tag});
    b.part('head','neck',[2.303,4.639,0],s=>{
      s.hull([[2.091,4.924,4.39,.162],[2.369,5.094,4.262,.331],[2.69,5.044,4.298,.321],
        [2.961,4.997,4.319,.274],[3.172,4.824,4.309,.208],[3.271,4.584,4.201,.104]],
        (a,i)=>i>=3?(a<52?'#715033':beak):a<38?rust:a<113?navy:pearl,{seg:10});
      const k=chick?.267:male?1:.677;
      s.plate([[2.189,4.906],[2.309,5.055+.397*k],[2.544,5.065+.568*k],[2.803,5.032+.361*k],
        [3.074,4.913],[2.642,4.809]],[0,0,0],[1,0,0],[0,1,0],rust,{thick:.176,round:true});
      for(const z of [-1,1])s.plate([[2.296,5.015],[2.356,5.015+.358*k],[2.519,5.022+.481*k],
        [2.693,5.006+.267*k],[2.864,4.98]],[0,0,.091*z],[1,0,0],[0,1,0],sun);
      s.stamp(blot(3.018,4.772,.058,8,.031,1.18,.69),pupil);
      eye(s,2.59,4.746,chick?.117:.103,navy);
    },{tag});
    b.part('jaw','head',[2.639,4.457,0],s=>s.hull([[2.456,4.511,4.238,.209],[2.816,4.331,4.087,.238],
      [3.061,4.327,4.153,.184],[3.201,4.293,4.225,.092]],a=>a<43?'#AE5144':beak,{seg:7}));
    b.pair('wing','torso',[1.293,3.045,.501],s=>{
      s.limb([[1.358,3.118,.224,.174],[.757,2.713,.18,.139],[.601,2.573,.122,.116],
        [1.153,2.35,.116,.093],[1.357,2.127,.087,.071]],turq,{z:[.442,.737,.809,.847,.907],seg:6,maxBends:1});
      for(let i=0;i<13;i++){
        const f=i/12,x=.649+.634*f,y=2.609-.433*f;
        s.lock([x,y,.796+.095*f],[x-1.026+.619*f,y-.771-.437*f,.86+.266*f],
          .236,[0,.09,1],i%2?navy:turq,i%3?pearl:sun,true);
        if(s.fine)s.lock([x+.058,y-.021,.877+.095*f],[x-.797+.614*f,y-.469-.207*f,.931+.227*f],
          .189,[0,.03,1],collar,navy,true);
      }
      for(let i=0;i<3;i++){
        const x=1.291+.072*i;
        s.jointed([[1.263,2.23,.889],[x,2.097,.922],[x+.097,1.831,.877],[x+.04,1.733,.81]],
          [.049,.059,.034,.002],keratin);
      }
    },{chiral:true,tag});
    b.part('tail','torso',[-1.128,2.83,0],s=>s.hull([[-2.618,2.718,2.381,.146],
      [-1.99,2.838,2.395,.205],[-1.31,3.037,2.455,.262],[-1.071,3.068,2.53,.248]],skin),{tag});
    b.part('tail2','tail',[-2.506,2.563,0],s=>{
      s.hull([[-3.833,2.469,2.389,.042],[-3.243,2.59,2.391,.096],[-2.576,2.721,2.387,.14],
        [-2.446,2.67,2.434,.133]],skin);
      for(let i=-7;i<=7;i++){
        const f=i/7;
        s.lock([-2.641,2.584,.11*f],[-4.486+.613*f*f,2.584-.28*f*f,.879*f],.265,
          [0,1,.141*f],navy,i%3?turq:sun,true);
        s.lock([-2.611,2.652,.081*f],[-3.798+.463*f*f,2.695-.241*f*f,.568*f],.212,
          [0,1,.123*f],collar,i%3?pearl:turq,true);
      }
    },{tag});
    toeLeg(b,{hip:[-.116,2.881,.381],knee:[.599,1.813],ankle:[-.342,.986],ball:[.077,.124],
      thigh:.621,wide:.361,calf:.303,shin:.164,bone:.113,toe:.652,tw:.089,
      up:turq,low:bands(turq,navy,'#AC7444'),foot:'#BD854A',claw:keratin,tag});
    b.muzzle=[3.234,4.284];
  }
};

// A tapering tail without a club and two rows of shoulder spines.
// Each scute sits on the slope of the back instead of a flat plate.
export const sauropelta:RigSpec={
  size:1.557,len:6.011,young:.273,female:.966,
  plan:{...DINO,walk:'lateral',run:'amble',stride:.859,lift:.78,sleep:['sternal'],eat:'graze',headDown:-.424,
    walkNeck:-.075,runNeck:-.224,tailUp:.081,tailRun:.117,
    pose(j,c){
      const t=c.observing??0,brace=Math.sin(Math.PI*t);
      j.ry[0]+=brace*.389*Math.sin(7*t-.52);
      j.rz[j.at('neck')]-=brace*.293;
      j.ry[j.at('neck')]+=brace*.416*Math.sin(8*t);
      j.ry[j.at('tail')]-=brace*.68*Math.cos(10*t);
      j.ry[j.at('tail2')]-=brace*.43*Math.cos(10*t-.49);
    }},
  build(b){
    const calf=b.v.young,tag=calf?'calf':'adult',gold=calf?'#DA9150':'#C5743E',
      dark='#473239',ridge='#744235',sand='#E3BE84',skin=shade(ridge,gold,sand,71,118);
    b.part('torso',null,[-.218,1.057,0],s=>{
      s.hull([[-1.729,1.312,.732,.354],[-1.28,1.592,.486,.669],[-.763,1.841,.294,.848],
        [-.082,1.884,.245,.927],[.476,1.722,.309,.804],[1.004,1.428,.444,.646],[1.315,1.274,.631,.41]],
        skin,{seg:11});
      for(let i=0;i<9;i++){
        const x=-1.374+.29*i,f=(x+.294)**2,y=1.847-.304*f;
        for(let v=-2;v<=2;v++){
          if(!s.fine&&Math.abs(v)===1)continue;
          const z=v*(.338-.059*f);
          s.stud([x+.061*(v%2),y-.111*v*v,z],[.397*(x+.32),1-.124*v*v,v*.322],
            v===0?.164:.143,v===0?.182:.213,i%2===0?dark:ridge,{sides:5,long:1.16});
        }
      }
      for(const z of [-1,1])for(let i=0;i<9;i++){
        const x=-1.335+.27*i,f=(x+.172)**2,w=.839-.259*f,y=1.138-.122*f;
        s.jointed([[x,y,w*z],[x-.094,y+.119,(w+.134)*z],[x-.26,y+.238,(w+.288)*z]],
          [.131,.117,.002],i%2?dark:ridge,5);
      }
      // The large shoulder spikes fan upward and back on either side.
      for(const z of [-1,1])for(let i=0;i<3;i++){
        const x=.632+.286*i,y=1.239-.094*i,w=.57-.081*i,h=(calf?.47:1)*(1-.241*i);
        s.tube([[x,y,w*z],[x-.174*h,y+.216*h,(w+.28*h)*z],[x-.539*h,y+.72*h,(w+.616*h)*z],
          [x-.983*h,y+1.21*h,(w+.862*h)*z]],[.231,.197,.119,.003],bands(dark,'#A6714E',sand),6,2);
      }
    },{tag});
    b.part('neck','torso',[1.033,.891,0],s=>{
      s.limb([[.879,.913,.393,.443],[1.374,.942,.392,.355],[1.694,.933,.278,.256]],skin,{seg:8});
      for(const z of [-1,1])for(let i=0;i<2;i++){
        const x=1.324+.195*i;
        s.tube([[x,1.036,.246*z],[x-.077,1.247,.416*z],[x-.304,1.651-.152*i,.682*z]],
          [.131,.118,.004],bands(dark,sand),5,2);
      }
    },{tag});
    b.part('head','neck',[1.576,.907,0],s=>{
      s.hull([[1.425,1.151,.716,.242],[1.687,1.271,.653,.316],[1.917,1.191,.61,.301],
        [2.197,1.009,.532,.211],[2.401,.828,.509,.173],[2.481,.729,.473,.132]],
        (a,i)=>i===4?keratin:a<63?ridge:gold,{seg:9,square:.845});
      s.stamp(blot(2.311,.732,.042,8,.068,1.36,.741),dark);
      eye(s,1.918,.887,.059,dark);
      for(const z of [-1,1]){
        s.stud([1.763,1.093,.23*z],[-.175,.38,.817*z],.128,.171,dark,{sides:6,long:1.489});
        s.stud([1.682,.763,.251*z],[-.54,-.034,.419*z],.109,.183,ridge,{sides:6});
      }
    },{tag});
    b.part('jaw','head',[1.872,.716,0],s=>s.hull([[1.658,.729,.523,.204],[2.014,.663,.423,.211],
      [2.262,.568,.414,.163],[2.431,.526,.426,.107]],(a,i)=>i===2?keratin:a<34?dark:sand,{seg:7}));
    b.part('tail','torso',[-1.503,1.038,0],s=>{
      s.hull([[-2.57,.975,.695,.145],[-2.119,1.168,.682,.287],[-1.598,1.369,.742,.377],
        [-1.445,1.356,.789,.331]],skin);
      for(let i=0;i<4;i++)for(const z of [-1,1])s.stud([-1.652-.218*i,1.21-.119*i,(.187-.025*i)*z],
        [-.197,.913,z*.276],.114,.146,dark,{sides:5,long:1.239});
    },{tag});
    b.part('tail2','tail',[-2.476,.856,0],s=>s.hull([[-3.526,.646,.578,.028],[-2.978,.803,.614,.094],
      [-2.547,.967,.713,.144],[-2.392,1.003,.723,.166]],skin),{tag});
    const low=bands(gold,ridge,dark);
    pawLeg(b,'front',{x:.705,y:.967,z:.477,k:.495,top:.281,wide:.197,arm:.149,bone:.102,paw:.137,
      toe:1.254,back:.083,up:gold,low,tag,seg:5});
    pawLeg(b,'hind',{x:-.855,y:1.158,z:.543,k:.612,top:.377,wide:.237,arm:.171,bone:.114,paw:.146,
      toe:1.214,back:.078,foot:-.067,up:gold,low,tag,seg:5});
    b.muzzle=[2.468,.507];
  }
};
