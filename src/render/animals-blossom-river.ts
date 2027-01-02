import type { RigSpec } from './animals-motion.ts';
import { afloat, wing } from './animals-marine.ts';
import { bands, blot, shade, stripe, type Shape, type Slice, type V3 } from './animals-rig.ts';
import { profile } from './animals-paleo.ts';

const tau=Math.PI*2,across:V3=[0,0,1],up:V3=[0,1,0];
const pearl='#FFF6E2',silver='#D1D7DE',rouge='#FA3D1D',brick='#B92C16',ink='#2E2025';

const carp:Slice[]=[
  [-.802,.083,-.082,.042],[-.711,.112,-.095,.052],[-.625,.116,-.099,.069],
  [-.464,.148,-.136,.104],[-.213,.208,-.188,.141],[.034,.269,-.208,.182],
  [.279,.291,-.195,.202],[.452,.25,-.166,.191],[.584,.193,-.139,.157],
  [.683,.138,-.112,.126],[.774,.081,-.088,.083],[.832,.03,-.052,.069],
];
const carpBody=profile(carp,shade(pearl,pearl,silver,48,132),{seg:14,soft:14});

// The markings wrap over the back so they can be followed both from
// the underwater window and from a boardwalk looking straight down.
export const koi:RigSpec={
  size:.204,len:2.03,young:.383,continuous:true,
  sitter:c=>{c.p.roll=.5;c.phase=.352;c.mv=.63;},
  plan:afloat({stride:1.19,amp:.318,idle:.27,limber:1.19},{
    pose(j,c){
      const t=tau*c.phase+c.seed*2.7,open=.38+.33*(1-c.mv),roll=Math.sin(t)*open;
      wing(j,'fin',-.14+.44*roll,-.613+.48*open*Math.cos(t),-.22+.28*roll,
        -.14+.44*open*Math.sin(t+.42),-.613+.48*open*Math.cos(t+.42));
      wing(j,'pelvic',-.29+.11*Math.sin(t-.52),-.195,-.13);
      j.rz[j.rig.jaw]=-Math.max(c.p.jaw,.117*(.5+.5*Math.sin(c.t*6.8+c.seed*7))**2);
    },
  }),
  build(b){
    const young=b.v.young,tag=young?'fry':'adult';
    b.part('torso',null,[0,0,0],s=>{
      carpBody(s,3,carp.length-1);
      for(const [x,z,r,k,col] of [
        [.545,.018,.126,1.19,rouge],[.295,-.14,.072,1.06,brick],[.109,.023,.165,1.214,rouge],
        [-.025,-.061,.109,1.33,rouge],[-.227,.055,.086,1.18,brick],[-.381,-.013,.091,1.21,rouge],
      ] as const)s.stamp(blot(x,z,r,11,.115,k),col,{from:'top'});
      s.stamp(blot(.093,.139,.11,11,.26,1.38,.99),rouge);
      s.stamp(blot(-.341,.057,.071,9,.116,1.106,.96),rouge);
      s.stamp(blot(.292,.029,.062,8,.221,.87,1.04),brick,{side:1});
      s.stamp(blot(-.22,.063,.05,9,.246,1.22,.94),brick,{side:-1});
      s.stamp(stripe([[.459,.161],[.424,.11],[.42,.005],[.457,-.081]],[.002,.009,.012,.003]),'#B69D8D');
      s.stamp(stripe([[.723,-.043],[.787,-.028],[.838,-.021]],[.002,.01,.007]),'#86534B');
      s.gaze(.64,.046,young?.044:.036,ink,{iris:'#B48D53',lid:'#A5826B'});
      if(s.detail>1.3)for(let i=0;i<12;i++)for(let j=0;j<3;j++){
        const x=.359-.061*i+.022*(j%2),y=.052-.047*j;
        s.stamp(stripe([[x,y+.017],[x-.013,y],[x,y-.014]],[.001,.004,.001]),'#F5CBB3',{eps:.0011});
      }
      for(const z of [-1,1]){
        s.tube([[.769,-.029,.079*z],[.755,-.079,.093*z],[.706,-.121,.119*z]],
          [.009,.008,.002],'#D79E76',4);
        s.tube([[.811,-.013,.062*z],[.849,-.048,.092*z],[.857,-.092,.086*z]],
          [.009,.006,.002],'#C88764',4);
      }
      s.fin([[[.316,.249,0],[-.424,.121,0],.019],[[.225,.387,0],[-.388,.213,0],.011],
        [[.175,.415,0],[-.307,.239,0],.004]],across,['#DFC5AC',pearl],16);
      s.fin([[[-.246,-.139,0],[-.432,-.116,0],.012],[[-.391,-.241,0],[-.512,-.159,0],.003]],
        across,[silver,pearl],7);
    },{tag});
    b.part('jaw','torso',[.668,-.061,0],s=>s.hull([[.637,-.065,-.115,.105],[.74,-.037,-.106,.084],
      [.817,-.037,-.067,.056],[.838,-.028,-.049,.039]],shade('#955B58','#EBB295','#F6E5D4'),{seg:7}));
    b.part('tail','torso',[-.463,0,0],s=>{
      carpBody(s,0,3);
      s.stamp(blot(-.548,.057,.052,9,.087,1.42,1),brick);
    });
    b.part('tail2','tail',[-.763,.002,0],s=>{
      for(const sign of [1,-1])s.fin([
        [[-.742,.089*sign,0],[-.774,-.016*sign,0],.028],
        [[-.934,.181*sign,0],[-.928,-.01*sign,0],.019],
        [[-1.119,.241*sign,0],[-1.032,.026*sign,0],.011],
        [[-1.193,.243*sign,0],[-1.132,.134*sign,0],.002],
      ],across,['#EDCDBA',silver,pearl],9);
    });
    b.pair('fin','torso',[.38,-.054,.168],s=>{
      s.fin([[[.429,.01,.171],[.313,-.098,.169],.022],[[.376,-.016,.358],[.148,-.139,.356],.015],
        [[.322,-.029,.484],[.149,-.112,.44],.01],[[.253,-.044,.515],[.208,-.083,.489],.004]],
        up,['#EEB992',pearl,silver],10);
    },{chiral:true});
    b.pair('pelvic','torso',[-.037,-.15,.089],s=>s.fin([
      [[.029,-.165,.049],[-.139,-.131,.092],.019],[[-.119,-.267,.183],[-.254,-.216,.148],.012],
      [[-.22,-.273,.217],[-.29,-.235,.175],.003]],up,[silver,pearl],6),{chiral:true});
    b.muzzle=[.836,-.024];
  }
};

const umber='#57412F',clay='#967144',sand='#D5B177',marble='#382A2A';
const riverSkin=shade(umber,clay,sand,46,125);
function toes(s:Shape,hind:boolean){
  const x=hind?-.394:.212,d=hind?-1:1;
  s.tube([[x,.151,.111],[x-.05*d,.107,.214],[x+.038*d,.051,.269],[x+.084*d,.034,.282]],
    [.067,.057,.04,.031],bands(umber,clay,clay),6,3);
  const n=hind?5:4;
  for(let i=0;i<n;i++){
    const f=i/(n-1)-.5;
    s.jointed([[x+.06*d,.039,.276+.044*f],[x+.117*d,.027,.287+.086*f],
      [x+(.183-.062*Math.abs(f))*d,.016,.281+.14*f]],[.019,.015,.011],i%2?clay:sand,5);
  }
}

/** Alternate diagonal steps on the stream bed. Swimming tucks the toes
 * back and shifts propulsion onto the flattened, two-part tail. */
export const giant_salamander:RigSpec={
  size:.339,len:2.16,young:.402,continuous:true,
  sitter:c=>{c.phase=.2;c.mv=.51;c.p.roll=.12;},
  plan:afloat({stride:.79,amp:.394,idle:.125,limber:1.16},{
    pose(j,c){
      const swim=c.act==='swim',step=Math.sin(c.phase*tau)*c.mv,raise=Math.cos(c.phase*tau)*c.mv;
      for(const name of ['hand','foot'])for(const z of [-1,1]){
        const ix=j.at(name+(z>0?'R':'L')),sign=name==='hand'?1:-1;
        j.ry[ix]=swim?-.676*z:step*sign*.53;
        j.oy[ix]=swim?.034:.056*Math.max(0,raise*z*sign);
        j.rx[ix]=z*(swim?-.27:-.098*Math.max(0,raise*z*sign));
      }
      if(!swim){j.oy[0]*=.085;j.rz[0]*=.16;j.rx[0]*=.13;}
      if(c.ambush){
        j.rz[0]=-.037*c.ambush.approach+.065*c.ambush.close;
        j.ry[0]=-.041*c.ambush.sideways;
        j.rz[j.at('jaw')]=-.367*c.ambush.close-.072*c.ambush.take;
        j.ry[j.at('tail')]-=.19*c.ambush.lunge;
      }else j.rz[j.at('jaw')]=c.act==='eat'?-.29*Math.max(0,Math.sin(c.t*6.86))**3:-.013+.01*Math.cos(3.1*c.t);
    },
  }),
  build(b){
    const young=b.v.young,tag=young?'larva':'adult';
    b.part('torso',null,[0,0,0],s=>{
      s.hull([[-.576,.209,.072,.084],[-.419,.246,.049,.136],[-.197,.257,.037,.161],
        [.028,.264,.036,.171],[.178,.252,.054,.141],[.236,.234,.065,.158],[.337,.251,.05,.224],
        [.472,.263,.074,.245],[.641,.219,.095,.217],[.756,.177,.112,.146],[.801,.15,.125,.079]],
        riverSkin,{seg:12,square:.79});
      // A continuous wavy seam, including little secondary lobes below.
      for(const z of [-1,1]){
        const points:V3[]=[],widths:number[]=[];
        for(let i=0;i<18;i++){
          const f=i/17,y=.134+.024*Math.sin(i*2.07),w=.129+.035*Math.sin(f*3.4);
          points.push([-.411+.648*f,y,z*(w+.022+.012*Math.sin(i*3.34))]);
          widths.push(.021+.007*Math.cos(i*.946));
          if(i%2===1)s.lock([-.439+.648*f,y+.027,z*w],[-.46+.648*f,y-.052,z*(w+.056)],.108,[0,.61,z],clay,sand,true);
        }
        s.jointed(points,widths,clay,5);
      }
      for(let i=0;i<(s.fine?31:12);i++){
        const x=-.483+1.205*((i*.61803)%1),z=.111*Math.sin(46*i),r=.025+.017*Math.cos(i*1.888);
        s.stamp(blot(x,z,r,6,.242,1.27,.97),i%3?marble:clay,{from:'top'});
        if(i%2)s.stamp(blot(x,.155+.02*Math.cos(4*i),r*.93,6,.207,1.19,.93),marble);
      }
      s.stamp(stripe([[.333,.125],[.474,.123],[.629,.126],[.799,.133]],[.001,.012,.008,.003]),marble);
      s.orb(.591,.214,.166,.022,[.37,.67,.644],'#CB914E',ink,.76,.49);
      for(const z of [-1,1]){
        s.stud([.747,.175,z*.076],[.49,.86,z*.163],.011,.008,marble,{sides:6});
      }
      if(young)for(const z of [-1,1])for(let i=0;i<3;i++)
        s.lock([.265,.19,z*.13],[.18-i*.047,.26-i*.053,z*(.23+i*.021)],.049,[.53,.3,z],'#A6664B','#DF9966');
    },{tag});
    b.part('jaw','torso',[.352,.112,0],s=>s.hull([[.316,.122,.058,.185],[.461,.123,.048,.227],
      [.617,.125,.073,.217],[.742,.129,.099,.142],[.793,.133,.119,.076]],shade(marble,clay,sand,55,98),{seg:10}));
    b.pair('hand','torso',[.198,.144,.113],s=>toes(s,false),{chiral:true});
    b.pair('foot','torso',[-.384,.153,.114],s=>toes(s,true),{chiral:true});
    b.part('tail','torso',[-.494,.14,0],s=>{
      s.hull([[-.936,.229,.037,.048],[-.77,.25,.041,.064],[-.613,.228,.052,.087],
        [-.515,.213,.063,.103],[-.452,.224,.074,.123]],riverSkin,{seg:9});
      for(let k=0;k<5;k++)s.stamp(blot(-.882+.079*k,.137+.046*Math.sin(k*5),.031,7,.198),marble);
    });
    b.part('tail2','tail',[-.883,.133,0],s=>{
      s.hull([[-1.352,.149,.124,.006],[-1.267,.181,.078,.023],[-1.146,.223,.052,.031],
        [-1.022,.229,.04,.038],[-.902,.234,.041,.049],[-.867,.219,.053,.055]],riverSkin,{seg:8});
      for(let k=0;k<4;k++)s.stamp(blot(-1.242+.091*k,.122+.037*Math.cos(k*3),.024,6,.161),marble);
    });
    b.muzzle=[.797,.132];
  },
};
