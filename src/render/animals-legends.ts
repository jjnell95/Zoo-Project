// The folklore cabinet. All four use the same skeleton and contact
// calculations as the animals on the other pages of the field guide.
import type { LEGENDS_ANIMALS } from '../content/ids.ts';
import { cupHand,limbsOf,reach } from './animals-climbing.ts';
import { jackalope } from './animals-hare.ts';
import { afloat } from './animals-marine.ts';
import type { Cue,Joints,RigSpec } from './animals-motion.ts';
import { pelt } from './animals-pelt.ts';
import { flippers } from './animals-propulsion.ts';
import { blot,shade,stripe,type Shape,type V3 } from './animals-rig.ts';

const TAU=2*Math.PI;
const dark='#20181C';
const lerp=(a:number,b:number,t:number)=>a+(b-a)*t;

/** Meet the cupped hand at the mouth or the chest. On the move the
 * reaching hand is on the same side as the leg trailing behind. */
function giantMotion(j:Joints,c:Cue,snow:boolean){
  const p=c.p,reachUp=c.observing===undefined?0:Math.min(1,Math.sin(c.observing*Math.PI)*2.53);
  const beam=Math.sin(c.t*2.7+c.seed*23);
  const beats=c.observing===undefined?0:c.observing*TAU*4;
  j.rz[j.rig.head]+=(snow?.29:-.19)*reachUp;
  j.rz[j.rig.jaw]-=reachUp*(snow?.35+.05*beam:.07+.086*Math.sin(2*beats));
  // When squatting, fold both knees under the shoulders. There are
  // no forelegs to support the chest above the seated pelvis.
  j.rz[0]=lerp(j.rz[0],-.107,p.foldH);
  const hands=limbsOf(j.rig);
  for(let i=0;i<2;i++){
    const arm=hands[i],side=arm.side;
    const stride=side*Math.sin(c.phase*TAU+.215)*c.mv;
    const bent=Math.max(p.foldH,p.lap),holding=p.reach*(i?1:.844);
    let x=.199+.356*stride+.037*beam*side;
    let y=.671+.07*c.run+.13*stride*stride+.017*beam;
    let z=.433+.059*c.mv;
    x=lerp(x,.475,bent);y=lerp(y,1.121,bent);z=lerp(z,.198,bent);
    x=lerp(x,.531,holding);y=lerp(y,1.349,holding);z=lerp(z,.117,holding);
    const thump=Math.sin(beats+Math.PI*i);
    x=lerp(x,snow?.447:.481+.104*thump,reachUp);
    y=lerp(y,snow?1.583+.013*beam:1.354+.037*thump,reachUp);
    z=lerp(z,snow?.167:.246,reachUp);
    const frame=reach(j,arm,x,y,z,[-.28,-.77,side*(.832+.553*reachUp)]);
    const hand:V3=[.081,-.227,-.029*side];
    const across:V3=[1-.93*reachUp,reachUp*.913,.085*side];
    const tip:V3=[lerp(.043+.139*bent-.232*holding,snow?-.029:-.051,reachUp),
      lerp(-.219+.088*bent+.328*holding,snow?.212:.025,reachUp),
      side*lerp(-.024-.097*bent,snow?-.049:-.223,reachUp)];
    cupHand(j,arm,frame,hand,tip,across);
  }
}

function giant(snow:boolean):RigSpec{
  const coat=snow?'#DDDAD1':'#734531',low=snow?'#9699A1':'#321F20';
  const gold=snow?'#F6F3E3':'#AD7750',midtone=snow?'#BCBABC':'#523025';
  const skin=snow?'#484952':'#593934',face=snow?'#727077':'#976349',lip=snow?'#34343C':'#422624';
  const brush=(s:Shape,n:number,len:number,head=false)=>pelt(s,{
    n:Math.ceil(n*.39),close:Math.ceil(n*.91),wide:len*.396,long:len,hang:.7,lift:.096,tint:.092,
    flow:(x,y,z)=>[-.32,-1,.207*z],
    keep:(x,y)=>!head||x<.233||y>1.881,
  });
  return {
    size:snow?1.09:.96,len:1.194,young:.413,female:.855,
    plan:{
      walk:'biped',run:'sprint',stride:1.037,tilt:.15,tail:'still',walkNeck:.027,runNeck:.073,
      sit:'squat',sleep:['huddle'],rear:-.08,eat:'hold',hand:[.483,1.596,.082],palm:[.073,-.169,-.031],
      swimPitch:-.43,waterline:.73,headDown:-.63,stoop:[0,.97],heave:.052,
      pose:(j,c)=>giantMotion(j,c,snow),
    },
    sitter:c=>{c.phase=.174;c.mv=.41;},
    build(b){
      const adult=b.v.male&&!b.v.young,tag=adult?'crest':b.v.young?'cub':'';
      const wool=shade(gold,coat,low,43,139);
      // A high collar behind the head melts into a low, pear-shaped
      // waist. Snow dwellers carry a thick pale mantle over the back.
      b.part('torso',null,[-.034,.801,0],s=>{
        const width=adult?.402:.355;
        s.limb([[-.035,.573,.111,.168],[-.061,.695,.242,.266],
          [-.031,.887,.264,.256],[.041,1.137,.273,.285],[.057,1.356,.284,width],
          [.025,1.449,.257,width*.969],[.014,1.546,.207,.255],[.063,1.649,.155,.196]],
          (a,k)=>k>=6?gold:k>=4&&a<65?coat:a>113?low:k<=2?midtone:coat,{seg:10,maxBends:1});
        brush(s,173,.128);
      },{tag});
      b.part('neck','torso',[.068,1.535,0],s=>s.limb([[.051,1.407,.229,.229],
        [.096,1.549,.224,.217],[.164,1.733,.163,.191]],wool,{seg:9}));
      b.part('head','neck',[.158,1.704,0],s=>{
        const crown=adult?.074:b.v.young?.027:0;
        s.hull([[-.047,1.812,1.594,.122],[.064,1.932+crown,1.512,.207],[.156,1.98+crown,1.481,.246],
          [.24,1.941+crown*.74,1.508,.224],[.302,1.882,1.584,.178],[.341,1.789,1.616,.123]],wool,{seg:10,maxBends:1});
        brush(s,54,.088,true);
        // One dark facial mask around both eyes, with wrinkles across
        // the bridge of the nose and a warm, projecting muzzle.
        s.hull([[.222,1.829,1.518,.117],[.286,1.874,1.533,.163],[.335,1.851,1.562,.176],
          [.371,1.785,1.576,.141,.64],[.407,1.707,1.59,.109],[.441,1.659,1.601,.088]],
          shade(face,skin,lip,47,131),{seg:10,maxBends:1});
        for(const side of [-1,1]){
          const z=.071*side;
          s.stamp(blot(z,1.742,.042,11,.042,1.27,.722),lip,{from:'front',last:true,eps:.002});
          s.frontEye(z,1.739,b.v.young?.024:.0189,snow?'#CA773A':'#C7894D',.0126);
          s.jointed([[.368,1.768,0],[.374,1.78,z*.82],[.348,1.794,z*1.74],
            [.269,1.748,.181*side]],[.029,.034,.033,.012],skin,5);
          s.jointed([[.394,1.726,0],[.424,1.693,z*.355],[.422,1.68,z*.84]],
            [.022,.031,.019],lip,5);
          s.jointed([[.43,1.678,z*.578],[.447,1.686,z*.559]],[.012,.008],dark);
          s.jointed([[.384,1.635,.102*side],[.432,1.615,.063*side],[.439,1.616,0]],
            [.004,.009,.011],lip);
          // Hair falls away from the cheekbones in curved sideburns.
          for(let i=0;i<(s.detail>1?5:s.fine?3:1);i++){
            const w=.113+i*.019;
            s.jointed([[.294-.016*i,1.722,w*side],[.31-.009*i,1.62,(w+.028)*side],
              [.256-.009*i,1.49+.021*i,(w+.007)*side]],[.041,.042,.009],i%2?coat:gold,4);
          }
        }
      },{tag});
      b.part('jaw','head',[.282,1.631,0],s=>{
        s.hull([[.248,1.61,1.502,.138],[.36,1.609,1.52,.129],[.425,1.61,1.56,.077]],shade(dark,skin,low,31,131),{seg:9});
        s.hull([[.303,1.611,1.58,.072],[.403,1.616,1.586,.061]],'#9C5D56',{seg:6});
      });
      b.pair('arm','torso',[.055,1.426,.327],s=>{
        s.limb([[.069,1.548,.107,.093],[.055,1.435,.17,.175],[.014,1.296,.158,.151],
          [-.074,1.123,.122,.117],[-.083,1.006,.095,.1]],wool,{z:[.27,.327,.366,.397,.403],seg:8,maxBends:1});
        brush(s,47,.098);
      },{chiral:true});
      b.pair('fore','arm',[-.077,1.057,.41],s=>{
        s.limb([[-.097,1.133,.072,.085],[-.076,1.066,.126,.12],[-.017,.933,.143,.126],
          [.044,.753,.112,.101],[.081,.656,.084,.077]],shade(coat,midtone,low),{z:.41,seg:8,maxBends:1});
        brush(s,38,.086);
      });
      b.pair('hand','fore',[.065,.689,.41],s=>{
        s.limb([[.046,.744,.056,.058],[.084,.661,.094,.08],[.12,.563,.089,.059]],skin,{z:.41,seg:8});
        for(let i=0;i<4;i++){
          const x=.052+.043*i,y=.443+.013*(i-1)**2;
          s.jointed([[x,.594,.417],[x+.026,.52,.418],[x+.018,y,.384],[x+.012,y,.362]],
            [.024,.023,.019,.009],lip,4);
        }
        s.jointed([[.123,.652,.374],[.195,.578,.327],[.159,.533,.32]],[.036,.029,.013],skin);
      },{chiral:true});
      const z=.147;
      b.leg('hind',{
        hip:[-.031,.808,z],knee:[.087,.456,z],ankle:[-.061,.127,z],sole:[.023,0,z],
        bend:-1,chiral:true,
        upper:s=>{
          s.limb([[-.077,.92,.148,.112],[-.058,.782,.202,.166],[.011,.621,.18,.139],
            [.087,.464,.12,.118],[.091,.392,.095,.079]],shade(coat,midtone,low),{z:[.1,.126,z,z,z],seg:8,maxBends:1});
          brush(s,47,.085);
        },
        lower:s=>s.limb([[.103,.532,.071,.073],[.089,.464,.117,.113],[.02,.334,.124,.108],
          [-.053,.19,.092,.084],[-.061,.097,.086,.091]],shade(midtone,low,low),{z,seg:8,maxBends:1}),
        foot:s=>{
          s.hull([[-.165,.118,.042,.05],[-.087,.16,.007,.093],[-.014,.154,.006,.091],
            [.054,.119,.019,.094],[.158,.091,.009,.111],[.179,.078,.013,.074]],
            skin,{z,seg:6,maxBends:1});
          for(let i=0;i<5;i++){
            const w=i===0?.031:.024-.0011*i,ax=.188-.007*i,t=z-.082+.043*i;
            s.jointed([[.118,.052,t],[ax,.039,t],[ax+.016,.032,t]],[w*.914,w,w*.7],lip,5);
          }
        },
      });
      b.muzzle=[.44,1.604];
    },
  };
}


const row=flippers('paddle',2.18,.961,.886);
const blue='#1B414B',aqua='#276C68',teal='#399183',cream='#DFD39F',wave='#95D4AF';
const nessie:RigSpec={
  size:1.97,len:7.842,young:.331,female:1.055,
  plan:afloat({stride:.564,amp:.18,idle:.224,limber:.54,ride:.13},{
    neckW:[.38,.31,.191,.119],look:.79,
    pose(j,c){
      row(j,c);
      // Fold four spans into an S at the surface. Counter-rotate the
      // skull to keep both eyes fixed on the far bank.
      const up=c.air*(.84+.157*Math.sin(c.t*1.863+c.seed));
      const angles=[.45,.642,.172,-.581];
      for(let i=0;i<4;i++){
        const n=j.rig.neck[i];
        j.rz[n]+=up*angles[i];
        j.ry[n]+=.094*Math.sin(c.t*1.74+c.seed*17-i*.61);
      }
      j.rz[j.rig.head]-=.779*up;
      j.ry[j.rig.head]+=.212*Math.sin(c.t*1.24)*up;
      j.rz[j.rig.jaw]-=up*.159*(.51+.49*Math.sin(c.t*3.18));
    },
  }),
  sitter(c){c.air=.79;c.phase=.74;c.mv=.42;c.p.roll=.154;},
  build(b){
    const hide=shade(b.v.young?'#336668':blue,b.v.young?teal:aqua,cream,47,124);
    const tag=b.v.young?'young':'';
    b.part('torso',null,[0,0,0],s=>{
      s.hull([[-1.426,.24,-.207,.238],[-1.078,.431,-.326,.404],[-.664,.621,-.379,.531],
        [-.237,.678,-.463,.596],[.154,.574,-.474,.567],[.609,.432,-.377,.451],
        [.901,.339,-.255,.34],[1.19,.29,-.211,.258]],hide,{seg:12});
      const line:[number,number][]=[];
      for(let i=0;i<8;i++){
        const x=-1.22+.306*i,y=.159+.138*Math.sin(i*.725);
        line.push([x,y]);
        s.stamp(blot(x,y-.113,.044+i%3*.022,8,.217,1.39,.863),wave);
      }
      s.stamp(stripe(line,[.01,.021,.027,.042,.055,.043,.029,.009]),teal);
      for(let i=0;i<8;i++){
        const x=-1.394+.22*i,h=.245+.434*Math.sin(i*.223);
        s.foil([[[x,h-.091,0],[x+.226,h-.058,0],.061],
          [[x-.084,h+.094,0],[x+.075,h+.081,0],.038],
          [[x-.054,h+.135,0],[x-.019,h+.143,0],.01]],[0,0,1],[blue,teal,wave]);
      }
    },{tag});
    const radii=[.282,.231,.197,.169,.151];
    for(let i=0;i<4;i++){
      const x=1.038+i*.555,r=radii[i],q=radii[i+1];
      b.part(i?'neck'+(i+1):'neck',i===0?'torso':i===1?'neck':'neck'+i,[x,.034,0],s=>{
        s.limb([[x-.112,.034,r*.83,r*.84],[x,.034,r,r],[x+.27,.034,.5*(r+q),.5*(r+q)],
          [x+.571,.034,q,q],[x+.66,.034,q*.79,q*.79]],hide,{seg:9});
        s.stamp(blot(x+.239,.077,.042,8,.17,1.74,.745),wave);
        s.stamp(blot(x+.391,.039,.018,6,.09),wave);
        if(i<3)s.jointed([[x+.157,r*.781,0],[x+.12,r+.13,0],[x+.025,r+.19,0]],[.068,.047,.005],teal);
      },{tag});
    }
    b.part('head','neck4',[3.247,.034,0],s=>{
      s.hull([[3.123,.153,-.063,.091],[3.279,.245,-.112,.184],[3.436,.309,-.104,.225],
        [3.595,.246,-.054,.205],[3.756,.157,-.037,.171],[3.944,.17,-.043,.157],
        [4.024,.123,-.012,.102]],shade(teal,aqua,cream,43,131),{seg:12});
      s.stamp(blot(3.552,.146,.095,11,.021,1.13,.89),blue);
      s.gaze(3.564,.156,b.v.young?.071:.052,dark,{iris:'#EEB557',lid:aqua,fold:teal});
      s.stamp(blot(3.947,.115,.029,7,.087,1.42,.74),blue);
      for(const side of [-1,1]){
        s.jointed([[3.419,.207,.109*side],[3.337,.338,.174*side],[3.208,.426,.202*side]],
          [.067,.036,.009],wave);
        s.foil([[[3.391,.131,.186*side],[3.347,-.062,.184*side],.033],
          [[3.203,.175,.269*side],[3.192,.015,.249*side],.023],
          [[3.097,.149,.294*side],[3.124,.118,.268*side],.009]],[0,0,side],[teal,aqua,wave]);
      }
    },{tag});
    b.part('jaw','head',[3.496,-.048,0],s=>s.hull([[3.343,-.025,-.108,.134],
      [3.536,-.047,-.17,.174],[3.83,-.033,-.139,.153],[3.985,-.025,-.084,.12]],shade('#B46456',cream,cream),{seg:9}));
    b.part('tail','torso',[-1.266,0,0],s=>{
      s.hull([[-2.238,.155,-.103,.104],[-1.767,.191,-.143,.164],
        [-1.374,.272,-.203,.243],[-1.112,.323,-.227,.31]],hide,{seg:9});
    },{tag});
    b.part('tail2','tail',[-2.112,.022,0],s=>s.hull([[-3.114,.122,-.064,.07],
      [-2.566,.122,-.08,.086],[-2.177,.151,-.113,.118],[-2.026,.141,-.109,.107]],hide,{seg:8}),{tag});
    b.part('tail3','tail2',[-3.023,.025,0],s=>{
      s.hull([[-3.813,.061,.034,.01],[-3.444,.126,-.063,.046],[-2.952,.112,-.065,.072]],hide,{seg:7});
      s.foil([[[-3.321,.026,0],[-2.916,.026,0],.033],
        [[-3.808,.183,0],[-3.264,.286,0],.027],[[-3.896,.309,0],[-3.72,.338,0],.01]],[0,0,1],[blue,teal,wave]);
    },{tag});
    for(const front of [true,false]){
      const x=front?.682:-.885,len=front?1:.826;
      b.pair(front?'fin':'paddle','torso',[x,-.144,.382],s=>{
        s.foil([[[x+.172,-.102,.285],[x-.225,-.093,.278],.09],
          [[x+.104,-.142,.728],[x-.301,-.128,.712],.074],
          [[x-.088,-.196,1.085*len],[x-.479,-.216,1.047*len],.053],
          [[x-.409,-.233,1.368*len],[x-.589,-.256,1.283*len],.032],
          [[x-.684,-.242,1.45*len],[x-.705,-.247,1.397*len],.008]],
          [0,1,0],[aqua,blue,blue,teal,wave],[cream,cream,wave,teal,wave]);
      },{chiral:true});
    }
    b.muzzle=[4.024,-.036];
  },
};

export const LEGENDS_RIGS:Record<typeof LEGENDS_ANIMALS[number],RigSpec>={
  jackalope,sasquatch:giant(false),yeti:giant(true),nessie,
};
