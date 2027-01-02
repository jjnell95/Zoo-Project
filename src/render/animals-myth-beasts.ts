// Legendary carnivores. All effects are visual and use the very same
// clock as the animal display, so that pausing freezes the whole scene.
import type { RigSpec } from './animals-motion.ts';
import { bands, blot, shade, stripe, type Shape, type V3 } from './animals-rig.ts';
import { BIRD, birdLeg } from './animals-birds.ts';
import { pawLeg } from './animals-limbs.ts';
import { keratin, pupil, teeth } from './animals-paleo.ts';

const ember='#C92429',heart='#FF5624',gold='#FFB437',light='#FFEA97',ruby='#821632',
  jet='#331830',scale='#521837',claw='#FBE0A2';
const skin=shade(ruby,ember,gold,47,133);
function spikes(s:Shape,sites:[number,number,number][],z=0){
  for(const [x,y,h] of sites){
    s.jointed([[x,y,z],[x-.248*h,y+.492*h,z],[x-.706*h,y+h,z]],[.268*h,.215*h,.002],jet,5);
    if(s.detail>1)s.jointed([[x+.031*h,y+.098*h,z],[x-.189*h,y+.368*h,z],[x-.306*h,y+.515*h,z]],
      [.271*h,.216*h,.055*h],gold,5);
  }
}

// The thumb and four fingers carry a scalloped membrane. Both outer
// faces have ribs so the wing reads when seen from the back of the hill.
function drakeWing(s:Shape,young:boolean){
  const shoulder:V3=[.731,1.997,.422],elbow:V3=[-.113,2.675,.593],wrist:V3=[.18,3.945,.947];
  const tips:V3[]=[[-2.421,3.198,1.294],[-2.348,2.427,1.168],[-1.983,1.835,1.018],
    [-1.578,1.502,.847],[-.667,1.533,.466]];
  s.jointed([shoulder,elbow,wrist,[.479,4.177,1.006],[.519,4.294,1.035]],[.201,.152,.113,.066,.004],ruby,7);
  s.jointed([[.171,3.922,.945],[.237,4.154,1.027],[.331,4.397,1.048]],[.083,.064,.003],light,6);
  s.sheet([[wrist,elbow,tips[4]],[elbow,shoulder,tips[4]]],ruby);
  for(let i=0;i<tips.length;i++){
    const end=tips[i],u=(end[0]+wrist[0])*.5-.212,v=(end[1]+wrist[1])*.5+.246;
    const mid:V3=[u,v,(end[2]+wrist[2])*.5+.065];
    s.jointed([wrist,mid,end],[.087,.048,.014],jet,5);
    if(i===tips.length-1)break;
    const next=tips[i+1],notch:V3=[(end[0]+next[0])*.391,(end[1]+next[1])*.402+.771,(end[2]+next[2])*.49-.09];
    const mid2:V3=[(next[0]+wrist[0])*.5-.212,(next[1]+wrist[1])*.5+.246,(next[2]+wrist[2])*.5+.065];
    const belly:V3=[(mid[0]+mid2[0])*.5,(mid[1]+mid2[1])*.5,(mid[2]+mid2[2])*.5+.161];
    s.sheet([[wrist,mid,belly],[wrist,belly,mid2]],young?heart:ember);
    s.sheet([[mid,end,belly],[belly,next,mid2]],i%2?'#F64126':heart);
    s.sheet([[end,notch,belly],[belly,notch,next]],young?light:i%2?'#FF7729':gold);
    if(s.fine)s.jointed([end,notch,next],[.013,.022,.013],ruby,4);
  }
  s.stud(wrist,[.021,.147,1],.137,.082,gold,{sides:7});
}

export const dragon:RigSpec={
  size:2.45,len:7.926,young:.312,female:.932,
  sitter:c=>{c.p.jaw=.154;c.phase=.367;},
  plan:{skin:'hide',sleep:['sternal'],sit:'sternal',eat:'gnaw',neckMax:2.026,headDown:-.565,stoop:[.31,.16],
    tail:'sway',tailRest:.086,tailRun:.24,walkNeck:-.066,runNeck:-.404,look:.594,shy:.169,
    pose(j,c){
      const t=c.observing??0,full=Math.sin(t*Math.PI),draw=Math.sin(Math.PI*Math.min(1,t/.33)),
        breath=Math.max(0,Math.min((t-.204)*7.3,(.812-t)*8.9,1)),roar=breath*breath*(3-2*breath);
      j.rz[j.at('neck')]+=.326*draw-.107*roar;
      j.rz[j.rig.head]+=.198*draw+.189*roar;
      j.ry[j.rig.head]+=.29*Math.sin(t*11.54)*roar;
      j.rz[j.rig.jaw]=Math.min(j.rz[j.rig.jaw],-.562*roar);
      for(const w of j.rig.wings){
        const d=j.rig.parts[w].side,spread=.919*full+.061*Math.cos(c.t*1.876)+.225*c.run*c.mv;
        j.rx[w]=d*(.476*spread-.107*draw-.202*roar*Math.sin(24*t));
        j.sy[w]=1+.213*full;
        j.sz[w]=1+.167*full;
        j.ry[w]=d*(.575*spread-.021);
        j.rz[w]=.038*Math.sin(c.t*1.71)+.18*draw-.074*roar;
      }
      j.ry[j.at('tail2')]+=.371*full*Math.sin(12*t);
    }},
  build(b){
    const young=b.v.young,tag=young?'hatchling':b.v.male?'king':'queen',k=young?.451:b.v.male?1:.816;
    b.part('torso',null,[-.112,1.529,0],s=>{
      s.hull([[-1.795,1.785,1.023,.284],[-1.419,2.057,.891,.513],[-.786,2.213,.791,.669],
        [-.271,2.218,.674,.711],[.343,2.359,.679,.76],[.811,2.317,.755,.678],
        [1.226,2.206,1.153,.511],[1.526,2.206,1.467,.376]],skin,{seg:9,maxBends:1});
      spikes(s,[[-1.497,1.927,.321],[-1.162,2.067,.389],[-.784,2.17,.426],[-.424,2.172,.454],
        [-.039,2.199,.486],[.339,2.302,.509]]);
      for(let i=0;i<7;i++){
        const x=-1.224+.31*i;
        s.stamp(stripe([[x+.156,1.813],[x-.036,1.564],[x-.236,1.333]],[.003,.103,.006]),scale);
        if(s.detail>1||s.fine&&i%2)s.stamp(blot(x-.061,1.293,.057,5,.078,1.347,.838),gold);
      }
    });
    b.part('neck','torso',[1.041,1.755,0],s=>{
      s.limb([[.839,1.607,.648,.532],[1.311,1.929,.546,.451],[1.564,2.444,.463,.376],
        [1.63,2.967,.349,.316],[1.903,3.219,.319,.266],[2.137,3.206,.296,.253]],
        a=>a<36?ruby:a<109?ember:a<133?heart:gold,{seg:9,maxBends:1});
      spikes(s,[[.997,2.116,.428],[1.131,2.384,.479],[1.235,2.643,.523],[1.283,2.913,.575],
        [1.419,3.169,.573],[1.652,3.367,.526]]);
      for(let i=0;i<4;i++){
        const y=2.017+.283*i;
        s.stamp(stripe([[1.44,y+.199],[1.665,y],[2.157,y-.041]],[.012,.041,.033]),i%2?ruby:'#D44920');
      }
    });
    b.part('head','neck',[2.026,3.222,0],s=>{
      s.hull([[1.787,3.407,3.047,.238],[2.049,3.593,2.897,.423],[2.371,3.598,2.914,.433],
        [2.635,3.426,2.934,.32],[2.927,3.298,2.911,.269],[3.198,3.345,2.867,.28],
        [3.367,3.201,2.855,.204]],(a,i)=>a>135?scale:i===5?ruby:a<43?ruby:ember,{seg:9,square:.802,maxBends:1});
      s.stamp(stripe([[1.896,3.46],[2.201,3.351],[2.499,3.232],[2.753,3.272]],[.036,.121,.101,.004]),jet);
      s.gaze(2.45,3.265,young?.116:.093,pupil,{iris:'#FFDA25',lid:jet,tilt:-.317});
      s.stamp(blot(3.223,3.181,.061,8,.066,1.131,.699),pupil);
      for(const z of [-1,1]){
        s.tube([[2.317,3.451,.289*z],[2.09,3.581,.328*z],[2.051-.389*k,3.579+.16*k,(.352+.147*k)*z],
          [2.057-.719*k,3.585+.423*k,(.357+.26*k)*z],[1.987-.86*k,3.559+.756*k,(.363+.33*k)*z]],
          [.151,.159,.111,.061,.003],bands(jet,'#B15A29',gold,light),5,2);
        s.jointed([[2.62,3.336,.286*z],[2.34,3.457,.419*z],[2.031,3.558,.478*z]],
          [.036,.087,.007],gold,6);
        for(let i=0;i<3;i+=s.fine?1:2){
          const y=3.338-.194*i;
          s.jointed([[2.144,y,.321*z],[1.938,y+.084-.092*i,.496*z],[1.536,y+.283-.187*i,.689*z]],
            [.094,.109,.003],i%2?jet:gold,5);
        }
      }
      teeth(s,[2.57,3.005,.232],[3.297,2.966,.176],s.fine?6:3,.192);
    },{tag});
    b.part('jaw','head',[2.216,3.046,0],s=>{
      s.hull([[1.996,3.031,2.772,.198],[2.401,2.964,2.642,.301],[2.826,2.878,2.612,.238],
        [3.094,2.852,2.662,.226],[3.292,2.84,2.741,.164]],a=>a<45?'#AC3843':a<93?ruby:gold,{seg:8});
      if(s.fine)teeth(s,[2.548,2.822,.211],[3.181,2.811,.158],5,.137,true);
    });
    b.pair('wing','torso',[.708,1.923,.447],s=>drakeWing(s,young),{chiral:true,tag});
    b.part('tail','torso',[-1.543,1.431,0],s=>{
      s.hull([[-3.069,1.333,.961,.174],[-2.459,1.422,.829,.28],[-1.719,1.842,1.046,.354],[-1.432,1.86,1.191,.342]],skin);
      spikes(s,[[-1.847,1.696,.328],[-2.19,1.502,.333],[-2.52,1.352,.263],[-2.789,1.315,.241]]);
    });
    b.part('tail2','tail',[-2.965,1.142,0],s=>{
      s.hull([[-4.277,1.731,1.541,.086],[-3.871,1.519,1.343,.097],[-3.529,1.416,1.107,.142],
        [-3.045,1.339,.959,.194],[-2.903,1.361,1.006,.161]],skin);
      s.plate([[-3.941,1.665],[-4.303,2.027],[-4.557,2.079],[-4.462,1.662],[-4.187,1.403],[-4.23,1.614]],
        [0,0,0],[1,0,0],[0,1,0],gold,{thick:.078});
    });
    const low=bands(ember,ruby,jet);
    pawLeg(b,'front',{x:.712,y:1.572,k:.751,z:.439,top:.389,wide:.209,arm:.201,bone:.116,paw:.168,
      back:.235,foot:.114,up:ember,low,seg:5,claw});
    pawLeg(b,'hind',{x:-1.037,y:1.54,k:.728,z:.423,top:.476,wide:.253,arm:.228,bone:.14,paw:.164,
      back:.292,foot:-.056,up:ember,low,seg:5,claw});
    b.muzzle=[3.342,2.854];
  }
};

const ochre='#C37323',bronze='#73351C',cream='#FFF4D9',white='#FFFDF0',warm='#EDD6A4',talon='#392435';

// Narrow primaries project beyond a second overlapping layer of
// coverts. The firebird's feathers taper into flame-coloured points.
function fan(s:Shape,base:V3,size:number,fire:boolean){
  const at=(x:number,y:number,z:number):V3=>[base[0]+size*x,base[1]+size*y,base[2]+size*z];
  const p=at(-.36,.48,.174),e=at(-.326,.94,.281),q=at(-.91,.257,.359);
  s.jointed([base,p,e],[size*.142,size*.173,size*.068],fire?ember:ochre,7);
  s.sheet([[base,p,q],[p,e,q],[base,q,at(-.657,.094,.129)]],fire?ruby:bronze);
  for(let i=0;i<13;i++){
    const u=i/12,v=Math.sin(u*Math.PI),x=-.327-.478*u,y=.883-.681*u,
      dx=-.774-.477*v+.259*u,dy=.683-1.17*u;
    const tip=at(x+dx,y+dy,.52+.072*v),root=at(x,y,.254+.053*u);
    s.lock(root,tip,.263*size,[.107,.151,1],
      fire?(i%2?heart:ember):i%2?'#A35724':bronze,fire?(i%2?light:gold):i%3?gold:warm,!fire);
    if(s.fine){
      const mid=at(x+.207,y-.054,.326+.041*u);
      s.lock(mid,at(x+dx*.586,y+dy*.61,.488+.044*v),size*.225,[.124,.183,1],
        fire?ruby:'#93512A',fire?heart:i%3?'#E7972D':gold,!fire);
      if(s.detail>1)s.jointed([root,at(x+dx*.71,y+dy*.71,.541),tip],[.008*size,.007*size,.001],fire?light:warm,4);
    }
    if(i<9)s.lock(at(-.241-.126*u,y-.079,.355),at(x+.475*dx,y+.297*dy,.48),
      size*.202,[.119,.051,1],fire?ember:ochre,fire?gold:i%2?light:cream,!fire);
  }
}

export const griffin:RigSpec={
  size:1.24,len:3.746,young:.317,female:.938,
  plan:{sleep:['sternal','side'],sit:'dog',eat:'gnaw',run:'bound',look:.711,chin:.314,
    tail:'swish',walkNeck:-.063,runNeck:-.276,headDown:-.571,neckMax:2.21,shy:.173,
    pose(j,c){
      const t=c.observing??0,open=Math.sin(Math.PI*t),beat=open*Math.sin(t*15.7);
      for(const w of j.rig.wings){
        const z=j.rig.parts[w].side,spread=open+.24*c.run*c.mv;
        j.rx[w]=z*(.048*Math.sin(c.t*1.7)+.446*spread+.152*beat);
        j.ry[w]=z*(.123+.667*spread+.071*beat);
        j.rz[w]=-.079-.143*open-.121*beat;
        j.sx[w]=1+.32*open;j.sy[w]=1+.17*open;
      }
      j.rz[j.at('neck')]+=.184*open;
      j.ry[j.rig.head]+=.639*open*Math.sin(9*t);
      j.rz[j.rig.jaw]-=.303*Math.max(0,beat);
    }},
  build(b){
    const chick=b.v.young,tag=chick?'chick':'adult',coat=chick?'#EAA954':'#D28330';
    b.part('torso',null,[-.091,1.002,0],s=>{
      s.hull([[-1.013,1.229,.847,.159],[-.801,1.412,.691,.321],[-.499,1.384,.699,.336],
        [-.151,1.346,.581,.351],[.207,1.445,.491,.419],[.494,1.572,.491,.427],
        [.791,1.482,.681,.356],[.917,1.331,.903,.227]],
        (a,i)=>i>4?cream:a<36?ochre:a<124?coat:warm,{seg:10});
      if(chick)for(let i=0;i<7;i++)s.stamp(blot(-.784+.15*i,1.074+.137*Math.cos(i*8),.053,7,.14),ochre);
    },{tag});
    b.part('neck','torso',[.544,1.209,0],s=>{
      s.limb([[.415,1.088,.41,.31],[.704,1.27,.447,.373],[.856,1.584,.351,.281],
        [1.01,1.796,.234,.205]],shade(cream,white,warm),{seg:9});
      for(const z of [-1,1])for(let i=0;i<11;i++){
        const t=i/10,x=.652+.459*t,y=1.487-.162*t,w=.313-.142*t*t;
        s.lock([x,y,z*w],[x-.235+.191*t,y-.438+.056*Math.sin(i*4),z*(w+.126-.093*t*t)],
          .152,[.296,0,z],white,i%3?cream:'#E5BC7C');
      }
    });
    b.part('head','neck',[.934,1.755,0],s=>{
      s.hull([[.707,1.969,1.644,.133],[.956,2.136,1.516,.297],[1.161,2.123,1.558,.301],
        [1.342,2.012,1.626,.207],[1.469,1.877,1.672,.114]],shade(white,cream,warm,56,126),{seg:10});
      s.stamp(stripe([[.882,1.936],[1.138,1.921],[1.34,1.858]],[.004,.073,.061]),bronze);
      s.gaze(1.229,1.874,chick?.087:.071,pupil,{iris:gold,lid:talon,tilt:-.212});
      s.limb([[1.298,1.808,.137,.17],[1.437,1.804,.16,.166],[1.57,1.749,.113,.118],
        [1.656,1.648,.063,.057],[1.616,1.523,.009,.007]],bands(gold,'#E99418',ochre,talon),{seg:8});
      for(const z of [-1,1]){
        s.stud([1.451,1.853,.141*z],[.264,.07,z],.024,.017,bronze,{sides:7,long:1.521});
        s.leaf([.924,1.989,.143*z],[.689,chick?2.25:2.395,.322*z],.184,[.838,.325,.168*z],bronze,warm,{cup:.044});
        for(let i=0;i<5;i++)s.lock([1.057,2.057-.076*i,.183*z],
          [.688-.031*i,2.247-.136*i,.278*z],.143,[.344,.005,z],white,cream);
        s.lock([1.36,1.93,.214*z],[1.012,2.046,.334*z],.104,[.084,.37,z],white,cream);
      }
    },{tag});
    b.part('jaw','head',[1.24,1.728,0],s=>s.hull([[1.172,1.749,1.553,.145],[1.366,1.668,1.534,.149],
      [1.566,1.669,1.601,.066]],a=>a<45?ruby:ochre,{seg:7}));
    b.pair('wing','torso',[.431,1.287,.278],s=>fan(s,[.424,1.282,.261],chick?.704:1,false),{chiral:true,tag});
    b.part('tail','torso',[-.947,1.171,0],s=>{
      s.tube([[-.846,1.176,0],[-1.151,1.091,0],[-1.384,.851,0],[-1.685,.779,0],
        [-1.933,.981,0],[-1.964,1.224,0]],[.087,.068,.049,.045,.038,.034],coat,5,2);
      s.limb([[-1.958,1.152,.045],[-1.976,1.281,.121],[-2.058,1.494,.013]],shade(ochre,bronze,talon),{seg:7});
    },{tag});
    pawLeg(b,'front',{x:.503,y:1.093,k:.553,z:.241,top:.227,wide:.169,arm:.117,bone:.056,paw:.105,
      back:.087,foot:.071,up:cream,low:bands(warm,gold,ochre),seg:6,
      markLow:s=>{for(const d of [-1,0,1])s.jointed([[.627,.123,.24+.066*d],[.821-.038*Math.abs(d),.089,.24+.109*d],
        [.866-.042*Math.abs(d),.008,.24+.116*d]],[.038,.029,.002],talon);}});
    pawLeg(b,'hind',{x:-.71,y:1.089,k:.513,z:.192,top:.282,wide:.17,arm:.136,bone:.069,paw:.107,
      back:.141,foot:-.041,up:coat,low:bands(coat,ochre,warm),toes:ochre,seg:6,tag});
    b.muzzle=[1.613,1.609];
  }
};

// Two overlapping trains. Taper each feather through a long double
// curve, then light the point so it reads against a dark background.
function streamer(s:Shape,k:number,short:boolean){
  const z=k/(short?2.6:4),side=z*z,stagger=.068*Math.cos(k*4.78),h=short?.21:0,
    reach=(short?1.08:1.632)*(1-.22*side)+stagger,y=.938+h-.396*side+stagger;
  const steps=s.detail>1?20:s.fine?11:6;
  const station=(i:number):V3[]=>{
    const f=i/steps,arc=Math.sin(Math.PI*f),w=(.042+.073*arc+.021*Math.cos(8*f))*Math.min(1,(1-f)*4.5);
    const x=-.351-(.177+reach)*f;
    const v=.722+f*(y-.68)+.111*Math.sin(f*6.32+.026*k)+.09*f**3;
    const offset=z*(.086+.47*f)+.037*Math.sin(f*5.77)*Math.sign(k);
    const curl=.33*Math.cos(6.32*f)+.5*f**3;
    return [[x+w*curl,v+w,offset+.35*w],[x,v,offset+.55*w],[x-w*curl,v-w,offset-.34*w]];
  };
  let a=station(0);
  for(let i=1;i<=steps;i++){
    const f=i/steps,b=station(i);
    s.sheet([[a[0],a[1],b[1],b[0]]],f<.28?ember:f<.59?heart:f<.816?gold:light);
    s.sheet([[a[1],a[2],b[2],b[1]]],f<.28?ruby:f<.63?ember:f<.843?heart:gold);
    a=b;
  }
}
export const phoenix:RigSpec={
  size:.855,len:3.093,young:.376,female:.976,
  plan:{...BIRD,tail:'still',oneLeg:.077,bob:.11,
    pose(j,c){
      const t=c.observing??0,sun=Math.sin(Math.PI*t),beat=Math.sin(t*19),tail=j.at('tail'),rack=j.at('train');
      j.rz[tail]=-.047*Math.sin(c.t*2.638)-sun*(.582-.077*beat);
      j.sz[tail]=.632+1.896*sun;
      j.rz[rack]=-.083-.229*sun+.073*Math.sin(c.t*3.267);
      j.sz[rack]=1+.47*sun;
      j.ry[tail]+=.114*Math.cos(2.043*c.t)+.164*sun*beat;
      j.rz[j.at('neck')]+=.287*sun;
      j.rz[j.rig.jaw]-=sun*(.145+.143*beat);
      for(const i of j.rig.wings){
        const d=j.rig.parts[i].side;
        j.ry[i]=d*(.114+.915*sun);
        j.rx[i]=d*(.046+.322*sun+.246*beat*sun);
        j.rz[i]=-.108+sun*(.12-.28*beat)+.064*Math.cos(2.679*c.t);
        j.sx[i]=1+.341*sun;
      }
    }},
  build(b){
    const chick=b.v.young,tag=chick?'chick':'firebird';
    b.part('torso',null,[.026,.656,0],s=>{
      s.hull([[-.437,.826,.619,.071],[-.297,.921,.492,.168],[-.042,.96,.386,.237],
        [.154,.993,.369,.255],[.312,.988,.502,.191],[.446,.963,.721,.098]],
        shade(ruby,ember,gold,46,118),{seg:10});
      for(let i=0;i<8;i++)s.stamp(blot(-.297+i*.083,.706+.101*Math.cos(5.74*i),.047,6,.051,1.093,.746),gold);
    });
    b.part('neck','torso',[.294,.797,0],s=>{
      s.limb([[.173,.676,.267,.185],[.342,.863,.21,.172],[.409,1.159,.142,.116],
        [.564,1.37,.116,.097]],shade(ember,heart,gold,42,106),{seg:9});
      for(const z of [-1,1])for(let i=0;i<7;i++){
        const y=1.273-.052*i;
        s.lock([.397,y,.106*z],[.123-.032*i,y-.213,.146*z],.108,[.1,.073,z],ember,i%3?heart:gold);
      }
    });
    b.part('head','neck',[.524,1.344,0],s=>{
      s.hull([[.384,1.488,1.221,.086],[.528,1.568,1.186,.168],[.689,1.541,1.209,.153],
        [.801,1.45,1.252,.108]],shade(ember,heart,light),{seg:9});
      s.stamp(stripe([[.386,1.534],[.627,1.437],[.801,1.381]],[.061,.064,.026]),jet);
      s.gaze(.681,1.406,chick?.059:.049,pupil,{iris:'#FFF552',lid:jet,tilt:-.257});
      s.limb([[.754,1.351,.072,.09],[.848,1.37,.078,.073],[.95,1.32,.051,.041],
        [.968,1.232,.009,.006]],bands(light,gold,bronze),{seg:7});
      for(let i=-3;i<=3;i++){
        const f=i/3,z=.111*f,x=.043+.306*f*f;
        s.tube([[.59,1.494,z],[.468,1.619,z],[.264+x*.561,1.624+.101*(1-f*f),z*1.498],
          [x,1.813-.266*f*f,z*1.739]],[.031,.058,.044,.001],bands(ruby,i%2?ember:heart,gold),4,2);
      }
    },{tag});
    b.part('jaw','head',[.718,1.331,0],s=>s.limb([[.685,1.296,.049,.078],[.826,1.277,.042,.08],
      [.933,1.264,.011,.013]],shade(ruby,ochre,gold),{seg:6}));
    b.pair('wing','torso',[.216,.856,.153],s=>fan(s,[.237,.823,.14],chick?.278:.484,true),{chiral:true,tag});
    b.part('tail','torso',[-.304,.726,0],s=>{for(let i=-4;i<=4;i++)streamer(s,i,false);});
    b.part('train','tail',[-.336,.716,0],s=>{for(let i=-2;i<=2;i++)streamer(s,i,true);});
    birdLeg(b,{hip:[-.038,.569,.109],ankle:[-.172,.268],sole:[.041,.017],thigh:.121,
      shin:.047,bone:.019,toe:.209,claws:true,up:ember,low:'#D88221'});
    b.muzzle=[.946,1.29];
  }
};

const jade='#128B7C',moss='#0A525B',reed='#A5CD6C',aqua='#5CE2B6',fin='#5C326B';
const scales=shade(moss,jade,reed,51,131);
function serpentHead(s:Shape,x:number,y:number,z:number,young:boolean){
  s.hull([[x-.246,y+.184,y-.153,.135],[x-.061,y+.289,y-.212,.281],[x+.176,y+.268,y-.17,.263],
    [x+.386,y+.144,y-.131,.201],[x+.624,y+.132,y-.1,.166],[x+.713,y+.067,y-.116,.129]],
    a=>a<49?moss:a>123?scale:jade,{seg:8,z,square:.837,maxBends:1});
  s.hull([[x-.151,y-.048,y-.287,.181],[x+.124,y-.116,y-.323,.232],
    [x+.487,y-.184,y-.271,.173],[x+.669,y-.211,y-.251,.086]],a=>a<58?ruby:reed,{seg:6,z,maxBends:1});
  for(const d of [-1,1]){
    // Each eye is drawn at its own offset, including the inside faces
    // of the two outlying heads.
    const normal:V3=[.161,.084,d],r=young?.081:.067;
    s.stud([x+.169,y+.114,z+.245*d],normal,1.46*r,.052,moss,{sides:8,long:1.338});
    s.stud([x+.179,y+.121,z+.282*d],normal,r,.045,'#FFDE39',{sides:8,long:1.216});
    s.stud([x+.191,y+.123,z+.318*d],normal,r*.469,.021,pupil,{sides:5,long:.532});
    if(s.fine)s.stud([x+.211,y+.138,z+.337*d],normal,.011,.006,white,{sides:5});
    s.stud([x+.591,y+.078,z+.143*d],normal,.029,.014,scale,{sides:6,long:1.439});
    s.jointed([[x+.081,y+.181,z+.16*d],[x-.133,y+.281,z+.27*d],[x-.383,y+.522,z+.392*d]],
      [.09,.074,.003],gold,5);
    for(let i=0;i<4;i++){
      const px=x+.202+i*.134;
      s.jointed([[px,y-.068,z+d*(.187-.023*i)],[px-.011,y-.221,z+d*(.181-.023*i)]],[.043,.001],claw,4);
    }
    const base:V3=[x-.111,y+.041,z+.167*d];
    for(let i=0;i<4;i++){
      const ray=(f:number):V3=>[x-.384-.184*Math.cos(f),y+.322-.198*f,z+(.418+.104*Math.sin(f))*d];
      s.sheet([[base,ray(i),ray(i+1)]],i%2?fin:aqua);
      if(s.fine)s.jointed([base,ray(i)],[.033,.004],moss);
    }
  }
  s.jointed([[x+.517,y-.191,z],[x+.776,y-.179,z],[x+.946,y-.115,z]],[.037,.018,.002],heart,4);
}
function neckScales(s:Shape,x:number,y:number,z:number,k:number){
  for(let i=0;i<5;i++){
    s.jointed([[x-.182,y,z],[x-.449+i*.021,y+.247,z]],[.086,.006],i%2?fin:aqua);
    x+=.028;y+=k;
  }
}

export const hydra:RigSpec={
  size:1.814,len:6.1,young:.337,female:1.032,
  plan:{skin:'hide',walk:'sprawl',run:'amble',sleep:['sternal'],eat:'gnaw',stride:1.127,lift:.71,
    tail:'sway',tailRun:.122,tailRest:.086,walkNeck:-.14,runNeck:-.436,headDown:-.663,
    neckMax:2.257,waterline:.741,look:.481,shy:.221,
    pose(j,c){
      const t=c.observing??0,show=Math.sin(t*Math.PI),dip=1-c.p.still;
      const main=j.at('neck'),rest=c.p.still;
      j.ry[main]+=.134*Math.sin(c.t*.894)*dip+.182*show*Math.cos(t*9);
      j.rz[main]+=.162*show;
      j.rz[j.rig.head]+=.21*show*Math.sin(t*15);
      for(const h of j.rig.duos.get('hood')!){
        const d=j.rig.parts[h].side,stage=d===1?0:.163;
        const a=Math.max(0,(t-stage)/(1-stage)),up=Math.sin(a*Math.PI);
        const head=j.at(d===1?'viperR':'viperL');
        j.rx[h]=d*(.066+.169*up+.068*dip*Math.sin(c.t*1.492+d));
        j.ry[h]=d*(-.192-.148*Math.sin(c.t*.873+d)-.246*up);
        j.rz[h]=-.336-.136*d+.591*up-.373*rest+.129*dip*Math.cos(c.t*1.675+d);
        j.ry[head]=d*(.234-.297*Math.cos(c.t*1.053+d)+up*.46*Math.sin(13*t+d));
        j.rz[head]=.194-.178*up+.263*up*Math.cos(t*14+d);
      }
    }},
  build(b){
    const young=b.v.young,tag=young?'pup':'adult';
    b.part('torso',null,[-.057,.801,0],s=>{
      s.hull([[-1.548,1.111,.51,.249],[-1.103,1.317,.357,.509],[-.557,1.372,.245,.61],
        [.122,1.442,.229,.669],[.559,1.562,.327,.72],[1.06,1.379,.523,.473],[1.255,1.211,.69,.37]],
        scales,{seg:9,maxBends:1});
      for(let i=0;i<8;i+=s.fine?1:2){
        const x=-1.216+.231*i,y=1.273-.156*x*x;
        s.jointed([[x,y,0],[x-.237,y+.341,0]],[.129,.003],fin,4);
        s.stamp(blot(x,y-.292,.117,6,.11,1.035,.698),i%2?aqua:moss);
      }
    });
    b.part('neck','torso',[.862,1.12,0],s=>{
      s.limb([[.513,.892,.49,.43],[1.027,1.325,.416,.378],[1.148,1.912,.246,.238],
        [1.043,2.536,.259,.212],[1.217,3.02,.188,.169],[1.646,3.146,.172,.15]],scales,{seg:8,bends:2,maxBends:2});
      neckScales(s,1.021,1.812,0,.261);
    });
    b.part('head','neck',[1.591,3.145,0],s=>serpentHead(s,1.617,3.159,0,young),{tag});
    b.pair('hood','torso',[.474,1.096,.426],s=>{
      s.limb([[.364,.986,.349,.366],[.664,1.376,.346,.318],[.571,1.788,.256,.229],
        [.453,2.128,.238,.199],[.539,2.476,.189,.176],[.946,2.658,.172,.154]],scales,
        {seg:8,z:[.361,.594,.815,.961,1.086,1.156],bends:2,maxBends:2});
      for(let i=0;i<4;i++){
        const y=1.577+i*.251,x=.369-.067*Math.sin(i);
        s.jointed([[x,y,.757+.104*i],[x-.281,y+.181,.767+.133*i]],[.079,.003],fin);
      }
    },{chiral:true});
    b.pair('viper','hood',[.897,2.652,1.156],s=>serpentHead(s,.903,2.64,1.156,young),{chiral:true,tag});
    b.part('tail','torso',[-1.367,.844,0],s=>{
      s.hull([[-3.513,.694,.631,.03],[-3.063,.669,.474,.077],[-2.47,.701,.345,.18],
        [-1.915,.888,.392,.266],[-1.461,1.126,.554,.348],[-1.273,1.09,.651,.308]],scales,{seg:7});
      for(let i=0;i<6;i++){
        const x=-2.939+.237*i,y=.633+.013*i*i;
        s.jointed([[x,y,0],[x-.162,y+.237,0]],[.094,.003],fin);
      }
    });
    const low=bands(jade,moss,keratin);
    pawLeg(b,'front',{x:.632,y:.781,k:.389,z:.461,top:.277,wide:.191,arm:.122,bone:.086,paw:.111,
      back:.167,foot:.141,up:jade,low,seg:5});
    pawLeg(b,'hind',{x:-.926,y:.836,k:.413,z:.407,top:.334,wide:.221,arm:.152,bone:.097,paw:.132,
      back:.187,foot:-.051,up:jade,low,seg:5});
    b.muzzle=[2.321,3.015];
  }
};
