import { PTEROSAUR_LENGTH, PTEROSAUR_SPAN, membranePose } from '../core/pterosaur.ts';
import { clamp } from '../core/grid.ts';
import { bands, blot, shade, stripe } from './animals-rig.ts';
import type { Cue, Joints, RigSpec } from './animals-motion.ts';

// Q. lawsoni. A rigid, tapering beak, short torso, long cervical column
// and a wing membrane from shoulder to wrist to the end of digit IV.
// Drawn open in the XZ plane. The rest pose folds the two sections back
// upon one another, leaving the small three-fingered wrists on the ground.
const shoulder=.235, high=1.068, socket=.135, wrist=1.292, arm=wrist-socket;
const ash='#3F3735', slate='#394146', cream='#FFE1AC', coal='#291E21';
function wings(j:Joints,c:Cue){
  const x=c.crossing??.5;
  const {open,tip,bank,sweep}=membranePose(x,c.flightTime??c.t);
  const u=open*c.p.flight;
  const pitch=j.rz[0],b=j.rig.parts[0].at;
  const h=b[1]+j.oy[0]+(shoulder-b[0])*Math.sin(pitch)+(high-b[1])*Math.cos(pitch);
  for(const n of j.rig.wings){
    const d=j.rig.parts[n].side;
    const w=j.at(d===1?'digitR':'digitL');
    const phase=2*Math.PI*c.phase+(d===1?Math.PI:0);
    const lift=.132*c.mv*Math.max(0,Math.cos(phase));
    const lean=Math.asin(clamp((h-.049-lift)/arm,.05,.992));
    const stride=.63+.38*c.mv*Math.sin(phase)-.46*pitch;
    j.rx[n]=d*((1-u)*lean-u*bank);
    j.ry[n]=d*((1-u)*stride-u*sweep);
    j.rz[n]=.098*u*Math.sin(x*6.28);
    // Gather the loose trailing edge against the arm as the wing closes.
    j.sx[n]=.39+.61*u;
    j.ry[w]=-d*(2.819*(1-u)+u*.108);
    j.rx[w]=-d*(.157*(1-u)+tip*u);
    j.sx[w]=.29+.71*u;
  }
  if(u){
    // The neck reaches forward while the legs stream behind it. The
    // head lifts on the approach and the fingers fold before touchdown.
    for(const i of j.rig.neck)j.rz[i]-=.215*u;
    j.rz[j.at('head')]+=.136*u;
  }
}

export const quetzalcoatlus:RigSpec={
  size:.94,len:PTEROSAUR_LENGTH,wingspan:PTEROSAUR_SPAN,young:.36,
  plan:{walk:'biped',run:'sprint',eat:'peck',drink:'peck',sleep:['stand'],sit:'perch',stride:.91,lift:.97,
    rear:.13,neckMax:1.78,headDown:-1.02,peck:[-.415,.16,-.647,-.47],tail:'still',heave:.009,
    oneLeg:0,walkNeck:-.044,runNeck:-.158,shy:.13,look:.47,skin:'hide',pose:wings},
  build(b){
    const baby=b.v.young,tag=baby?'juvenile':'adult',rust=baby?'#9B785C':'#AC4931',light=baby?'#E4C99F':'#F5C580',
      feather=baby?'#9D8B73':'#746451', back=baby?'#6B625C':'#454545',skin=baby?'#CC9863':'#EA8B42',
      horn=baby?'#684F41':'#592C26', wing=baby?'#948474':'#665249', buff=baby?'#C7B095':'#C8A474';
    b.part('torso',null,[-.08,.922,0],s=>{
      s.hull([[-.54,.88,.799,.056],[-.453,.993,.727,.127],[-.277,1.098,.697,.17],
        [-.064,1.177,.706,.216],[.123,1.213,.779,.205],[.266,1.167,.886,.155],
        [.345,1.112,.979,.093]],shade(back,feather,light),{seg:12});
      if(s.fine)for(let i=0;i<5;i++)s.stamp(blot(-.338+i*.105,.943+i*.042,.026,5,.17,1.928,.5),buff);
    },{tag});
    b.part('neck','torso',[.212,1.042,0],s=>{
      s.limb([[.158,.991,.136,.123],[.261,1.138,.151,.117],[.403,1.352,.123,.095],
        [.524,1.529,.103,.082],[.553,1.549,.082,.069]],shade(back,feather,cream,49,102),{seg:10});
    },{tag});
    b.part('neck2','neck',[.501,1.491,0],s=>{
      s.limb([[.458,1.405,.104,.084],[.519,1.525,.112,.086],[.66,1.732,.101,.076],[.749,1.848,.108,.091],
        [.83,1.913,.097,.079]],(a,i)=>a<40?back:a>118?cream:i>1?rust:feather,{seg:10});
    },{tag});
    b.part('head','neck2',[.782,1.878,0],s=>{
      const tip=baby?1.851:2.113;
      s.hull([[.661,1.992,1.881,.044],[.746,2.063,1.79,.102],[.879,2.053,1.769,.113],
        [1.045,2.021,1.794,.095],[1.137,1.965,1.804,.078],[1.285,1.91,1.797,.062],
        [1.654,1.831,1.778,.034],[tip,1.771,1.755,.007]],
        (a,i)=>i<2?(a<33?rust:a<92?slate:cream):i===2?rust:i>5?horn:a<52?light:skin,{seg:11,soft:4});
      // The colors of the crest and bare face are artistic choices.
      s.limb([[baby?.835:.643,baby?2.079:2.222,.012,.012],[.857,baby?2.035:2.132,baby?.052:.087,.036],
        [1.029,2.042,baby?.042:.107,.054],[1.147,1.954,.027,.029]],bands(rust,rust,skin),{seg:7});
      s.stamp(stripe([[.684,1.942],[.851,1.932],[1.015,1.936],[1.126,1.927]],
        [.017,.066,.052,.006]),slate);
      s.stamp(blot(1.125,1.867,.031,8,.05,2.05,.48),horn);
      s.gaze(.887,1.937,.037,coal,{iris:'#FFBB45',lid:'#452D29',fold:skin,tilt:-.07});
    },{tag});
    b.part('jaw','head',[.881,1.803,0],s=>{
      const end=baby?1.841:2.094;
      s.limb([[.805,1.824,.041,.081,.076],[.962,1.805,.028,.084,.068],[1.172,1.808,.014,.059,.065],
        [1.499,1.786,.01,.041,.04],[end,1.753,.006,.01,.011]],(a,i)=>a<48?horn:i<2?cream:i===3?horn:skin,{seg:8});
    },{tag});
    b.pair('wing','torso',[shoulder,high,socket],s=>{
      s.foil([[[.24,1.066,.064],[-.491,.889,.089],.036],
        [[.201,1.071,.407],[-.381,.996,.407],.043],
        [[.15,1.112,.702],[-.263,1.049,.702],.034],
        [[.207,1.089,1.019],[-.217,1.036,1.019],.025],
        [[.239,high,wrist],[-.184,1.042,wrist],.017]],[0,1,0],[back,wing,wing,rust],buff);
      s.tube([[.214,1.063,.088],[.119,1.124,.644],[.138,1.118,.724],[shoulder,high,wrist]],
        [.094,.064,.067,.039],back,7);
      for(let k=0;k<3;k++){
        const z=wrist-.011-k*.029;
        s.jointed([[.222,high,z],[.29,high+.024*(k-1),z+.009],[.33,high+.02*(k-1),z+.025]],
          [.018,.013,.004],ash,4);
      }
    },{chiral:true,tag});
    b.pair('digit','wing',[shoulder,high,wrist],s=>{
      const far=PTEROSAUR_SPAN/2;
      s.foil([[[.249,high,wrist-.026],[-.185,1.042,wrist-.028],.023],
        [[.236,high,1.561],[-.172,1.041,1.561],.025],
        [[.175,1.056,1.863],[-.184,1.024,1.863],.017],
        [[.125,1.033,2.115],[-.151,1.017,2.115],.012],
        [[.061,1.017,2.451],[-.129,1.016,2.451],.009],
        [[-.053,1.014,far],[-.075,1.015,far],.003]],[0,1,0],[rust,wing,wing,rust,slate],buff);
      s.tube([[shoulder,high,wrist],[.164,1.058,1.858],[.064,1.03,2.41],[-.054,1.014,far]],
        [.042,.026,.016,.003],slate,6);
    },{chiral:true,tag});
    // Long hind limbs and four forward toes. Toes fall away when airborne.
    b.leg('hind',{hip:[-.28,.857,.126],knee:[-.407,.438,.167],ankle:[-.234,.067,.17],sole:[-.207,0,.171],
      bend:1,chiral:true,tag,
      upper:s=>s.limb([[-.281,.909,.122,.104],[-.268,.764,.098,.083],[-.282,.628,.062,.049],
        [-.36,.511,.039,.035],[-.407,.422,.036,.031]],bands(feather,feather,ash),{z:[.078,.117,.146,.158,.166],seg:8}),
      lower:s=>s.limb([[-.419,.455,.028],[-.396,.406,.037],[-.276,.139,.023],[-.23,.046,.026]],ash,{z:.17,seg:7}),
      foot:s=>{
        for(const k of [-1.5,-.5,.5,1.5]){
          const x=-.036-.026*Math.abs(k);
          s.jointed([[-.235,.066,.17],[-.159,.022,.17+.016*k],[x,.014,.17+.043*k],[x+.03,.009,.17+.043*k]],
            [.022,.018,.012,.006],horn,5);
        }
      }});
    b.muzzle=[baby?1.844:2.107,1.765];
  }
};
