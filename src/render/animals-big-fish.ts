// Three different ways of moving and feeding in open water.
import { afloat, wing } from './animals-marine.ts';
import { profile, side, up } from './animals-paleo.ts';
import { bands, blot, shade, stripe, type Shape, type Slice } from './animals-rig.ts';
import type { RigSpec } from './animals-motion.ts';

const tau=2*Math.PI,ink='#171828',cream='#F6EAD2';
const slate='#51555A',grey='#838482',under='#CEC6B0',lip='#C5AE9D',gill='#49343C';
const shark:Slice[]=[
  [-2.713,.132,-.131,.139],[-2.473,.137,-.134,.17],[-2.139,.169,-.154,.191],
  [-1.744,.238,-.193,.241],[-1.302,.322,-.258,.3],[-.714,.483,-.382,.428],
  [-.182,.582,-.508,.502],[.423,.622,-.621,.582],[.944,.603,-.657,.61],
  [1.346,.546,-.618,.562],[1.682,.507,-.473,.486],[1.929,.458,-.276,.398],
  [2.182,.38,-.107,.362],[2.429,.318,-.036,.29],[2.663,.259,.064,.192],
  [2.806,.19,.101,.08],
];
const sharkSkin=profile(shark,(a,i)=>a<66?slate:a<112?grey:i>=10?lip:under,{seg:14,soft:14});

// The upper jaw stays fixed. On a feeding pass the lower jaw drops
// and stretches a dark pocket between both corners of the mouth.
export const basking_shark:RigSpec={
  size:2.05,len:6.525,young:.36,female:1.064,continuous:true,
  sitter:c=>{c.p.roll=.285;c.phase=.335;c.p.jaw=.393;c.mv=.61;},
  plan:afloat({amp:.21,stride:1.38,idle:.146,limber:.72},{
    pose(j,c){
      const open=Math.max(c.p.jaw,.057+.021*Math.sin(c.t*2.26),.62*(c.current?.feed??0));
      j.rz[j.rig.jaw]=-open;
      const pouch=j.at('pouch');
      j.sy[pouch]=.81+open*2.41;
      j.rz[pouch]=-open*.56;
      wing(j,'fin',-.112+.071*Math.sin(tau*c.phase),-.067,-.066);
    }
  }),
  build(b){
    b.part('torso',null,[0,0,0],s=>{
      sharkSkin(s,5,15);
      // The five high slits reach from the throat almost to the spine.
      for(let i=0;i<5;i++){
        const x=.787+.191*i,y=1-.009*i*i;
        s.stamp(stripe([[x-.026,.432*y],[x+.079,.23*y],[x+.103,-.07*y],
          [x+.041,-.364*y],[x-.088,-.578*y]],[.009,.032,.047,.042,.008]),gill);
        s.stamp(stripe([[x+.025,.409*y],[x+.143,.216*y],[x+.174,-.07*y],
          [x+.102,-.333*y],[x-.039,-.54*y]],[.006,.017,.021,.017,.003]),'#A19A86');
      }
      s.stamp(blot(2.214,.185,.086,9,.016,1.3,.814),'#555154');
      s.gaze(2.207,.184,.051,ink,{iris:'#A4926F',lid:'#605D55'});
      s.stamp(blot(2.54,.112,.038,8,.03,1.44,.66),ink);
      s.stamp(stripe([[1.758,-.222],[2.01,-.104],[2.268,-.021],[2.554,.044]],[.01,.038,.027,.007]),gill);
      if(s.fine)for(let i=0;i<21;i++){
        const x=-.669+.064*i;
        s.stamp(blot(x,.351*Math.sin(i*8.91),.033+.032*Math.sin(3.222*i)**2,6,.21,1.61,.74),i%3?'#64686A':'#9A9A8E');
      }
      s.foil([[[.381,.558,0],[-.75,.391,0],.104],[[.081,.999,0],[-.611,.599,0],.085],
        [[-.19,1.268,0],[-.488,.936,0],.047],[[-.392,1.361,0],[-.437,1.23,0],.016]],
        side,['#666862',slate,'#3B3D41']);
    });
    b.part('jaw','torso',[1.531,-.217,0],s=>{
      s.hull([[1.35,-.137,-.613,.426],[1.665,-.16,-.577,.46],[1.986,-.112,-.496,.399],
        [2.249,-.036,-.359,.366],[2.474,.004,-.223,.318],[2.553,.012,-.137,.218]],
        a=>a<52?gill:a<92?lip:under,{seg:11});
      for(const z of [-1,1])s.tube([[1.724,-.235,.408*z],[2.06,-.164,.361*z],
        [2.392,-.066,.31*z],[2.54,-.028,.189*z],[2.567,-.014,0]],
        [.022,.035,.035,.029,.018],'#D9C4AB',5,2);
    });
    b.part('pouch','torso',[1.607,-.145,0],s=>{
      s.hull([[1.43,.037,-.369,.273],[1.777,.035,-.347,.393],[1.956,-.023,-.281,.355],
        [2.087,-.061,-.21,.236]],(a,i)=>i===2?'#351F29':a>63&&a<128?'#87716D':'#713F45',
        {seg:9,square:.82});
      if(s.fine)for(const z of [-1,1])for(let i=0;i<6;i++){
        const x=1.813+.028*i;
        s.lock([x,-.053,.353*z],[x+.01,-.245,.306*z],.013,[.516,0,z],'#CFB8A2');
      }
    });
    b.part('tail','torso',[-.714,0,0],s=>sharkSkin(s,3,5));
    b.part('tail2','tail',[-1.744,0,0],s=>{
      sharkSkin(s,0,3);
      for(const z of [-1,1])s.foil([[[-1.936,.151*z,0],[-2.379,.105*z,0],.048],
        [[-2.17,.36*z,0],[-2.279,.245*z,0],.016]],side,slate);
    });
    b.part('tail3','tail2',[-2.65,0,0],s=>{
      for(const z of [-1,1]){
        const h=z===1?1:.72;
        s.foil([[[-2.497,.069*z,0],[-2.977,-.043*z,0],.126],
          [[-2.783,.384*z*h,0],[-3.144,.19*z*h,0],.086],
          [[-3.108,.753*z*h,0],[-3.294,.495*z*h,0],.046],
          [[-3.439,1.01*z*h,0],[-3.546,.832*z*h,0],.022],
          [[-3.681,1.131*z*h,0],[-3.657,1.024*z*h,0],.006]],side,[grey,slate,slate,'#3D4246']);
      }
    });
    b.pair('fin','torso',[.639,-.279,.387],s=>s.foil([
      [[1.004,-.301,.379],[-.052,-.328,.294],.09],[[.616,-.372,.902],[-.187,-.405,.696],.079],
      [[.213,-.439,1.311],[-.334,-.439,1.099],.048],[[-.302,-.447,1.612],[-.535,-.448,1.482],.025],
      [[-.547,-.458,1.68],[-.608,-.461,1.613],.006]],up,[grey,slate,slate,'#3D4246'],under),{chiral:true});
    b.pair('pelvic','tail',[-1.156,-.205,.138],s=>s.foil([
      [[-.937,-.221,.149],[-1.406,-.184,.158],.054],[[-1.42,-.345,.507],[-1.516,-.311,.379],.021]],up,grey,under),{chiral:true});
    b.muzzle=[2.502,.014];
  }
};

const olive='#54533A',ochre='#9E8244',bone='#ECD19B',peat='#393429',fin='#715534';
const wels:Slice[]=[
  [-1.251,.088,-.083,.042],[-1.061,.121,-.127,.063],[-.839,.156,-.148,.087],
  [-.584,.182,-.169,.121],[-.291,.229,-.185,.157],[.028,.26,-.219,.207],
  [.281,.266,-.236,.241],[.522,.229,-.234,.272],[.735,.205,-.187,.3],
  [.932,.147,-.118,.272],[1.126,.089,-.052,.228],[1.183,.038,-.018,.147],
];
const welsSkin=profile(wels,shade(olive,'#867148',bone,82,128),{seg:12,square:.868,soft:17});
function marbled(s:Shape,from:number,to:number){
  welsSkin(s,from,to);
  for(let k=from;k<to;k++){
    const n=s.fine?6:2,[x,y]=wels[k],[end]=wels[k+1];
    for(let i=0;i<n;i++){
      const u=35*k+17*i,fx=x+(end-x)*(.08+.84*(i%3)/3),fy=y*(.14+.67*Math.sin(u*2.91));
      s.stamp(blot(fx,fy,.007+.019*Math.cos(u)**2,6,.27,1.5,.79),i%3===0?'#C7A868':'#4E4830');
    }
  }
  if(from<5){
    // The long anal fin travels with each section of the tail.
    for(let i=from;i<Math.min(5,to);i++){
      const [x,,a]=wels[i],[y,,b]=wels[i+1];
      s.fin([[[y,b+.028,0],[x,a+.028,0],.014],[[y-.034,b-(i===4?.001:.068),0],[x-.034,a-(i===0?.023:.068),0],.003]],
        side,[fin,ochre],5);
    }
  }
}

export const wels_catfish:RigSpec={
  size:.864,len:2.744,young:.307,continuous:true,
  sitter:c=>{c.p.roll=.372;c.phase=.318;c.mv=.6;},
  plan:afloat({amp:.234,stride:1.046,idle:.22,limber:1.13},{
    pose(j,c){
      const t=c.observing??0,open=Math.sin(Math.PI*t),swing=Math.sin(tau*c.phase);
      j.ry[0]+=.216*open*Math.sin(13*t);
      j.rz[0]+=.078*open;
      for(const i of j.rig.duos.get('barbel')!){
        const z=j.rig.parts[i].side;
        j.ry[i]=z*(.116*swing+.878*open*(1+.37*Math.sin(19*t+.8*z)));
        j.rx[i]=z*(.061*Math.sin(c.t*2.4+z)+.14*open*Math.cos(23*t+z));
      }
      wing(j,'fin',-.13+.14*swing,-.29+.319*open,-.105);
      j.rz[j.rig.jaw]-=.067*open;
    }
  }),
  build(b){
    b.part('torso',null,[0,0,0],s=>{
      marbled(s,4,11);
      s.gaze(.909,.076,.036,ink,{iris:'#E6B34F',lid:peat});
      s.stamp(blot(1.06,.081,.018,8,.029,1.21,.8),peat);
      s.stamp(stripe([[.749,-.056],[.927,-.03],[1.12,-.016]],[.002,.019,.006]),peat);
      s.stamp(stripe([[.601,.115],[.516,-.019],[.549,-.143],[.649,-.193]],[.003,.018,.011,.002]),peat);
      s.fin([[[.163,.237,0],[-.092,.21,0],.024],[[.017,.417,0],[-.113,.337,0],.009],
        [[-.073,.428,0],[-.133,.381,0],.002]],side,[fin,ochre],8);
    });
    b.part('jaw','torso',[.772,-.041,0],s=>{
      s.hull([[.683,-.055,-.177,.188],[.894,-.052,-.166,.266],[1.117,-.023,-.131,.252],
        [1.216,-.002,-.087,.162]],a=>a<54?'#6B4439':a<86?ochre:bone,{seg:9,square:.79});
      for(const z of [-1,1])for(const d of [0,1]){
        const a=.094+.084*d;
        s.tube([[1.095,-.118,a*z],[1.083,-.21,(a+.043)*z],
          [.963-.073*d,-.267,(a+.131)*z],[.85-.133*d,-.286+d*.065,(a+.184)*z]],
          [.017,.012,.008,.002],bands('#D7AA71',bone,cream),4,2);
      }
    });
    b.pair('barbel','torso',[1.077,.014,.228],s=>{
      s.tube([[1.046,.007,.213],[1.09,.041,.341],[1.008,.063,.472],
        [.828,.055,.571],[.538,.014,.631],[.287,.014,.614],[.103,.082,.594]],
        [.023,.018,.017,.013,.01,.007,.002],bands(peat,peat,fin,fin,ochre,bone),5,2);
    },{chiral:true});
    b.pair('fin','torso',[.529,-.104,.201],s=>s.fin([
      [[.59,-.072,.197],[.197,-.16,.171],.031],[[.472,-.116,.454],[.19,-.163,.35],.022],
      [[.32,-.133,.548],[.191,-.163,.494],.004]],up,[fin,ochre],11),{chiral:true});
    b.part('tail','torso',[-.291,0,0],s=>marbled(s,2,4));
    b.part('tail2','tail',[-.839,0,0],s=>marbled(s,0,2));
    b.part('tail3','tail2',[-1.233,0,0],s=>{
      for(const z of [-1,1])s.fin([[[-1.22,.096*z,0],[-1.217,-.015*z,0],.03],
        [[-1.393,.137*z,0],[-1.449,-.011*z,0],.015],[[-1.486,.089*z,0],[-1.516,-.009*z,0],.004]],
        side,[fin,ochre,'#CB9658'],9);
    });
    b.muzzle=[1.2,-.005];
  }
};

const silver='#DCE8ED',steel='#78869B',red='#DC223B',vermilion='#FF5233',wine='#8B1A3C';
const oar:Slice[]=[
  [-3.692,.023,-.014,.009],[-3.223,.041,-.03,.017],[-2.86,.067,-.052,.024],
  [-2.438,.089,-.072,.028],[-2.016,.112,-.092,.033],[-1.59,.132,-.113,.038],
  [-1.178,.145,-.129,.045],[-.751,.163,-.146,.051],[-.327,.177,-.16,.056],
  [.109,.196,-.174,.064],[.54,.211,-.187,.073],[.967,.223,-.199,.078],
  [1.386,.232,-.209,.084],[1.756,.233,-.216,.088],[1.987,.229,-.221,.097],
  [2.123,.204,-.205,.112],[2.283,.148,-.149,.093],[2.361,.076,-.117,.077],
  [2.398,.017,-.065,.069],
];
const ribbon=profile(oar,(a,i)=>a<28?steel:a<52?'#ACC8DA':a<78?'#F3F9F8':
  a<98&&i<14?'#ABBCD6':a<136?silver:'#B0CECE',{seg:10,soft:11});
const finName=['crest','comb2','comb3','comb4','comb5','comb6'];
function scales(s:Shape,from:number,to:number){
  ribbon(s,from,to);
  for(let i=from;i<Math.min(to,14);i++){
    const [x,y]=oar[i],[end]=oar[i+1];
    const n=s.fine?(s.detail>1?3:2):1;
    for(let k=0;k<n;k++){
      const cx=x+(end-x)*(.35+.29*k);
      s.stamp(blot(cx,y*(.176+.39*Math.cos(3*i+k*9.41)),.172*y,6,.12,.496+Math.sin(i*3-k)**2,1.192),steel);
    }
    if(s.fine&&i>4&&(i%2||s.detail>1))s.stamp(stripe([[x+.048,.4*y],[x+.047,-.128*y],[x+.122,-.69*y]],[.006,.015,.001]),'#F8FFF7');
  }
}
function comb(s:Shape,from:number,to:number){
  for(let i=from;i<to;i++){
    const [a,u]=oar[i],[b,v]=oar[i+1],h=(x:number)=>.021+x*.354+.015*Math.cos(1.7*i);
    s.fin([[[b,v-.017,0],[a,u-.016,0],.01],[[b-.038,v+h(v),0],[a-.038,u+h(u),0],.002]],
      side,[red,vermilion],5);
  }
}

// Nearly straight in the water. Ripples pass through six separate
// sections of the narrow crimson fin even when the body is stationary.
export const giant_oarfish:RigSpec={
  size:1.94,len:6.11,young:.393,continuous:true,
  sitter:c=>{c.p.roll=.273;c.phase=.564;c.mv=.575;},
  plan:afloat({amp:.131,stride:1.42,idle:.382,limber:1.4},{
    pose(j,c){
      const t=c.observing??0,lift=Math.sin(t*Math.PI)**2,phase=tau*c.phase;
      j.rz[0]+=(Math.min(1.493,c.displayPitch??1.493)-j.rz[0])*lift;
      j.rx[0]+=.178*lift*Math.sin(t*12);
      for(let i=0;i<finName.length;i++){
        const fin=j.at(finName[i]);
        j.rx[fin]=.659*Math.sin(phase*2.5-1.228*i);
        if(i>0)j.rz[j.rig.tail[i-1]]+=.139*Math.sin(phase-.946*i)*(.33+.67*lift);
      }
      wing(j,'fin',.127*Math.sin(phase),-.31+.49*lift,.096);
      wing(j,'oar',.088*Math.cos(phase),.119,-.086-.54*lift);
    }
  }),
  build(b){
    const cut=[14,10,8,6,4,2,0];
    let parent='torso';
    for(let k=0;k<6;k++){
      const i=cut[k+1],m=cut[k],x=oar[m][0],y=oar[m][1],name=k===0?'torso':k===1?'tail':'tail'+k;
      if(k===0)b.part('torso',null,[0,0,0],s=>{
        scales(s,i,18);
        s.stamp(stripe([[2.025,.188],[1.94,.02],[1.973,-.122],[2.059,-.203]],[.003,.016,.019,.002]),steel);
        s.stamp(blot(2.144,.062,.092,10,.052,1.36,1.04),'#96A3AF');
        s.gaze(2.156,.057,.067,ink,{iris:'#E5CF8C',lid:'#52657C'});
        s.stamp(stripe([[2.203,-.093],[2.31,-.055],[2.392,-.027]],[.002,.014,.008]),steel);
        for(let h=0;h<6;h++){
          const x=2.077-.074*h,f=1-.113*h;
          s.tube([[x,.176,0],[x+.023,.343,.013],[x-.024,.318+.214*f,.031],
            [x-.167*f,.326+.356*f,.039],[x-.369*f,.313+.422*f,.016],
            [x-.557*f,.294+.383*f,-.009]],[.021,.024,.018,.016,.026,.003],
            bands(wine,red,red,vermilion,vermilion),4,2);
        }
      });
      else b.part(name,parent,[x,0,0],s=>scales(s,i,m));
      const mid=oar[Math.floor((m+i)/2)];
      b.part(finName[k],name,[mid[0],(mid[1]+y)*.5,0],s=>comb(s,i,m));
      parent=name;
    }
    b.pair('fin','torso',[1.897,-.045,.084],s=>s.fin([
      [[1.935,-.037,.079],[1.837,-.119,.079],.018],[[1.782,-.046,.261],[1.69,-.089,.236],.008],
      [[1.627,-.043,.308],[1.599,-.058,.272],.002]],up,[red,vermilion],6),{chiral:true});
    b.pair('oar','torso',[1.814,-.168,.037],s=>{
      s.tube([[1.813,-.174,.03],[1.733,-.304,.076],[1.451,-.416,.124],
        [1.013,-.492,.204],[.751,-.48,.235],[.584,-.447,.242]],
        [.017,.016,.011,.008,.027,.002],bands(wine,red,red,vermilion,vermilion),4,2);
    },{chiral:true});
    b.muzzle=[2.395,-.03];
  }
};
