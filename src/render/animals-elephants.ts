import type { RigSpec } from './animals-motion.ts';
import { bands, shade, stripe, type RigBuilder, type Shape, type Ring, type V2, type V3 } from './animals-rig.ts';
import { hoofLeg } from './animals-limbs.ts';

/** All three joints are cuts through one tapered form. Keep the last
 * ring at the point used by the water jet in AnimalRenderer.sip. */
const trunk:Ring[]=[
  [1.817,2.725,.269,.26],[2.006,2.382,.322,.28],[2.126,2.103,.273,.235],
  [2.185,1.887,.228,.198],[2.23,1.7,.204,.176],
  [2.265,1.532,.184,.152],[2.286,1.374,.169,.144],[2.311,1.207,.148,.126],[2.32,1.05,.13,.115],
  [2.329,.876,.117,.102],[2.353,.726,.105,.092],[2.403,.582,.101,.086],
  [2.483,.469,.093,.078],[2.563,.421,.082,.072],[2.624,.435,.068,.066]
];
function proboscis(b:RigBuilder,asian:boolean,hide:string,shadow:string){
  const cut=(s:Shape,start:number,end:number)=>{
    s.limb(trunk,(a,i)=>a>137?shadow:i>=12?shadow:hide,
      {seg:8,maxBends:1,span:[start,end],caps:!start?'start':end===14?'end':'none',bends:s.detail>1?3:1});
    if(!s.fine)return;
    if(asian&&!start){
      // The patches of depigmented skin vary in size over the upper trunk.
      const flecks=s.roots(s.detail>1?57:18,714,({at:[,y],out})=>y<2.27&&y>1.81&&out[0]>.28);
      for(const {at,out,odd} of flecks)s.stud(at,out,.016+odd*.026,.007,odd>.5?'#BE9081':'#AE8075',{sides:5});
    }
    if(end!==14)return;
    // Two nostrils between the upper and lower grasping tips. The Asian
    // species has only one finger and a wide pad opposite it.
    for(const z of [-1,1])s.stud([2.634,.431,.027*z],[.9,.369,.023*z],.02,.022,'#3E3431',{sides:8});
    s.jointed([[2.58,.473,0],[2.622,.507,0],[2.656,.512,0]],[.03,.023,.009],hide,6);
    if(!asian)s.jointed([[2.582,.377,0],[2.627,.378,0],[2.657,.39,0]],[.027,.023,.008],shadow,6);
  };
  b.part('trunk','head',[2,2.3,0],s=>cut(s,0,4),{preserveProfile:true});
  b.part('trunk2','trunk',[2.23,1.7,0],s=>cut(s,4,8),{preserveProfile:true});
  b.part('trunk3','trunk2',[2.32,1.05,0],s=>cut(s,8,14),{preserveProfile:true});
}

const ears:V2[][]=[
  [[.04,.4],[-.31,.618],[-.846,.579],[-1.253,.268],[-1.342,-.164],
    [-1.262,-.632],[-.973,-.984],[-.514,-1.288],[-.242,-.822],[-.08,-.463]],
  [[.039,.251],[-.275,.417],[-.63,.331],[-.825,.148],[-.864,-.215],
    [-.706,-.565],[-.553,-.712],[-.306,-.692],[-.124,-.438]],
  [[.05,.34],[-.196,.55],[-.627,.58],[-.968,.366],[-1.096,.024],
    [-1.061,-.391],[-.863,-.704],[-.562,-.85],[-.264,-.766],[-.073,-.427]]
];

function fan(s:Shape,asian:boolean,light:string,forest:boolean){
  const outline=ears[forest?2:Number(asian)];
  const face=forest?'#816E73':asian?'#9F8176':'#998C82',edge=forest?'#63585D':asian?'#906F62':'#85796E';
  const a=asian?.801:.716,d=asian?.6:.698,base:V3=[1.287,2.742,.565];
  s.plate(outline,base,[a,0,-d],[0,1,.045],face,{back:edge,bow:.18,thick:.038,round:true});
  if(!s.fine)return;
  const m=Math.max(...outline.map(q=>Math.hypot(...q)));
  const point=(u:number,v:number,h:number):V3=>{
    const t=.18*(u*u+v*v)/m+h;
    return [base[0]+a*u+d*t,base[1]+v-a*.045*t,base[2]-d*u+.045*v+a*t];
  };
  // Folds in the fan get finer toward the rim. Each fork starts on
  // a main vein, and the soft rolled upper edge catches the sunlight.
  for(let i=1;i<outline.length-1;i++){
    const [u,v]=outline[i],q=(t:number,w:number)=>point(u*t+v*w,v*t-u*w,.032);
    const orient:V3=[d,-a*.045,a];
    const middle=q(.437+.035*Math.sin(i),.021*Math.cos(i));
    s.lock(q(.154,.011),middle,.023,orient,edge);
    s.lock(middle,q(.86,.024*Math.sin(i)),.016,orient,edge,face);
    if(s.detail>1){
      s.lock(middle,q(.639,-.105),.014,orient,edge,face);
      s.lock(q(.632,.015),q(.795,.101),.009,orient,edge,face);
    }
  }
  s.tube(outline.slice(0,5).map(([u,v])=>point(u,v,.019)),[.019,.055,.041,.028,.006],light,4);
}

function tusks(s:Shape,tusk:number,hide:string,shadow:string,forest:boolean){
  for(const z of [-1,1]){
    const w=.091*(.65+.35*tusk);
    if(s.fine)s.limb([[1.601,2.199,.178,.105],[1.794,2.095,.194,.136],[1.997,1.93,.125,.118],[2.078,1.864,.111,.094]],
      shade(hide,hide,shadow,43,103),{seg:6,z:[.259*z,.303*z,.342*z,.34*z],maxBends:1});
    if(forest){
      // Narrow, downward pointing ivory passes through the understorey.
      s.tube([[1.873,2.012,.291*z],[2.052,1.855,.339*z],
        [2.071+.121*tusk,1.844-.226*tusk,.368*z],[2.089+.239*tusk,1.841-.521*tusk,.396*z],
        [2.098+.394*tusk,1.838-.839*tusk,.418*z]],
        [w,w*.85,w*.66,w*.43,.004],bands('#BD9F7F','#EDCE93','#FFECBB','#FFF5D6'),6);
      continue;
    }
    s.tube([[1.873,2.012,.291*z],[2.052,1.855,.339*z],
      [2.077+.202*tusk,1.832-.151*tusk,(.343+.036*tusk)*z],
      [2.098+.481*tusk,1.829-.173*tusk,(.342+.064*tusk)*z],
      [2.104+.747*tusk,1.815+.031*tusk,(.344+.046*tusk)*z]],
      [w,w*.921,w*.818,w*.552,.008],'#F0E4CB',6);
  }
}

export function elephantRig(asian:boolean,forest=false):RigSpec{
  const [hide,shadow,light]=forest?['#756E75','#57525B','#958C88']:asian?['#827874','#655E5C','#95867B']:['#9D9389','#776E66','#B0A394'];
  return {
    size:forest?1.326:asian?1.38:1.45,len:forest?5.58:asian?5.43:5.8,young:.34,female:forest?.89:.84,
    plan:{skin:'hide',softTrunk:true,run:'amble',eat:'trunk',drink:'trunk',sleep:['stand'],
      sit:'sternal',walkNeck:0,runNeck:0,look:.45,tail:'swish',shy:.1,heave:.035,stride:.95,lift:.8,
      pose:(j,c)=>{
        const reach=c.act==='drink'?Math.min(.17,c.p.df*.48):0;
        j.grow[j.rig.trunk[0]]=(.68+.32*c.grown)*(1+reach);
        const t=forest?c.observing??0:0,call=Math.sin(Math.PI*t)**1.4;
        if(call){
          j.rz[j.rig.head]+=.205*call;
          const trunk=j.rig.trunk;
          for(let i=0;i<trunk.length;i++){
            const f=call*(1+.087*Math.sin(16*t-.78*i));
            j.rz[trunk[i]]+=(i===0?.77:i===1?.82:.31)*f;
            j.ry[trunk[i]]+=.124*Math.sin(t*11-.73*i)*call;
          }
        }
        for(const e of j.rig.ears){
          const side=j.rig.parts[e].side;
          const f=.5+.5*Math.sin(c.t*1.64+c.seed*9+side*.196);
          const display=c.act==='run'||c.act==='court'||c.act==='roar';
          j.rz[e]=.035*Math.sin(c.t*.816+side*.4)*(1-c.p.still);
          j.rx[e]=-.052*side*f;
          j.ry[e]=side*(.179+.29*f*(1-c.p.still)+(display?.549:.586*call))*(1-.8*c.p.ears);
        }
      }
    },
    sitter(cue){
      cue.mv=.252;cue.phase=.206;
      cue.p.nyaw=.095;cue.p.hyaw=.206;cue.p.trunk=cue.grown>.69?.17:.29;
      cue.p.curl=cue.grown>.69?.286:.417;
    },
    build(b){
      const calf=b.v.young,tusk=calf?0:asian?(b.v.male?.793:0):b.v.male?1:.62;
      const tag=calf?'calf':b.v.male?'bull':'cow';
      b.part('torso',null,[-.1,2.1,0],s=>{
        // African backs dip behind the shoulder. Asian elephants have
        // a higher, rounder spine and a lower shoulder crest.
        s.hull([[-1.831,2.331,1.701,.243],[-1.68,2.715,1.349,.606],[-1.37,2.952,1.215,.818],
          [-1.058,asian?3.148:3.064,1.19,.882],[-.643,asian?3.26:2.991,1.084,.962],
          [-.124,asian?3.319:2.925,.998,1.009],[.342,asian?3.281:2.989,1.02,.969],
          [.836,asian?3.146:3.218,1.137,.801],[1.17,3.129,1.283,.689],[1.457,2.865,1.669,.426]],
          shade(light,hide,shadow,39,119),{square:.909,maxBends:2});
      });
      b.part('head','torso',[1.15,2.7,0],s=>{
        s.hull([[.934,3.024,1.995,.437],[1.216,3.302,1.823,.586],[1.509,asian?3.416:3.394,1.716,.574],
          [1.737,asian?3.4:3.333,1.728,.505],[1.946,3.104,1.708,.43],[2.055,2.838,1.746,.338],[2.122,2.559,2.042,.243]],
          shade(light,hide,shadow,43,125),{seg:8,maxBends:2});
        if(asian){
          for(const z of [-1,1])s.hull([[1.233,3.234,2.94,.097],[1.414,3.452,2.94,.224],
            [1.609,3.512,2.926,.232],[1.755,3.414,2.934,.201],[1.901,3.146,2.859,.112]],
            light,{seg:7,z:[.206*z,.218*z,.206*z,.192*z,.156*z],maxBends:2});
          if(s.fine)for(const {at,out,odd} of s.roots(s.detail>1?135:45,953,({at:[x,y],out})=>
            x>1.483&&x<2.024&&y>2.113&&y<2.489&&Math.abs(out[2])>.41)){
            s.stud(at,out,.008+odd*.039,.008,odd>.45?'#C39684':'#AF7E71',{sides:5,long:.94});
          }
        }
        s.limb([[1.533,1.987,.245,.194],[1.844,1.788,.157,.128],[2.003,1.697,.064,.082]],
          shadow,{seg:5,maxBends:1});
        if(tusk)tusks(s,tusk,hide,shadow,forest);
        if(s.fine){
          s.stamp(stripe([[1.575,2.656],[1.74,2.777],[1.868,2.765],[1.972,2.694]],
            [.001,.057,.043,.004]),light);
          s.stamp(stripe([[1.62,2.56],[1.749,2.503],[1.857,2.482],[1.937,2.524]],
            [.003,.026,.019,.002]),shadow);
          for(let i=0;i<(s.detail>1?6:3);i++){
            const y=2.881+i*.091,x=2.116-.052*i;
            s.stamp(stripe([[x-.234,y+.058],[x-.101,y],[x+.01,y-.042]],[.002,.014,.006]),shadow);
          }
        }
        s.gaze(1.814,2.625,calf?.076:.058,'#231D1C',{iris:'#67432E',lid:'#514238',fold:shadow,tilt:.032});
      },{tag});
      b.pair('ear','head',[1.287,2.742,.565],s=>fan(s,asian,light,forest),{chiral:true});
      proboscis(b,asian,hide,shadow);
      b.part('tail','torso',[-1.773,2.412,0],s=>{
        s.limb([[-1.709,2.509,.076],[-1.874,2.078,.047],[-1.944,1.516,.036],[-1.969,1.308,.053],[-1.994,1.113,.02]],
          bands(hide,shadow,shadow,'#413738'),{seg:5,maxBends:1});
        if(s.fine)for(let i=0;i<13;i++)s.lock([-1.96,1.344,.017*Math.cos(i)],[-2.029+i*.006,1.027+.057*(i%3),.095*Math.sin(i)],.024,[-1,0,.06],'#403433');
      });
      hoofLeg(b,'front',{x:.88,y:1.85,k:.92,z:.459,top:.472,wide:.301,arm:.327,bone:.211,hoof:.278,
        foot:0,up:hide,low:bands(hide,shadow,shadow,shadow),nails:'#B9A996',seg:6});
      hoofLeg(b,'hind',{x:-1.15,y:1.9,k:.86,z:.47,top:.564,wide:.365,arm:.356,bone:.217,hoof:.284,
        back:-.06,foot:-.1,bend:-1,up:hide,low:bands(hide,shadow,shadow,shadow),nails:'#B9A996',seg:6});
      b.muzzle=[2.05,1.5];
    }
  };
}
