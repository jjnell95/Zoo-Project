// Kestrels and condors share a wrist and a grasping foot, with different
// wing loading, tail fans and flight cycles. Measurements are in metres.
import type { SKY_BIRDS_ANIMALS } from '../content/ids.ts';
import { BIRD, birdLeg } from './animals-birds.ts';
import { coat, eye, flightBird } from './animals-forest.ts';
import { pelicanRig } from './animals-waterlife.ts';
import { bands, blot, shade, stripe, type Shape } from './animals-rig.ts';
import type { RigSpec } from './animals-motion.ts';

const dark='#251F24', cream='#FFF1CE', lead='#363640', rust='#B65A29', slate='#566D86', gold='#F1B632';

function kestrel(american:boolean):RigSpec {
  return flightBird({
    size:american?.15:.165, length:.709, tail:.473, beat:american?5.3:4.9, wing:1.14,
    female:1.09, glide:.44, tailPattern:dark, terminalBand:true,
    colors(b){
      const male=b.v.male&&!b.v.young, blue=american&&male;
      return coat(rust, american?'#FAD3A1':'#E7B77E',cream,blue?slate:rust,blue?'#657E97':'#D18043',
        blue?'#435472':'#693E2C','#332C30',lead,male&&!american?slate:rust,gold);
    },
    markings:()=>({spots:dark,streaks:'#753F25',bars:'#DBBC93'}),
    pose(j,c){
      const w=c.p.flight, t=c.crossing??0;
      // Tail opens like a fan and the head stays level over the hunting spot.
      const hold=(c.hover?w:0)*Math.min(1,Math.max(0,(.32-Math.abs(t-.5))*10));
      const tail=j.rig.tail[0];
      j.sz[tail]+=hold*.65;
      j.rz[tail]+=hold*.32;
      j.rz[0]+=.22*hold;
      j.rz[j.rig.head]-=.89*hold;
      j.ry[j.rig.head]+=.147*Math.sin(c.t*2.7)*hold;
    },
    face(b,p,tag){
      const male=b.v.male&&!b.v.young, cap=american||male?'#6A7785':'#B47240';
      b.part('head','neck',[.079,.364,0],s=>{
        s.hull([[-.023,.398,.316,.032],[.012,.44,.283,.072],[.068,.463,.268,.095],
          [.119,.458,.283,.0945],[.17,.423,.31,.068],[.198,.394,.34,.043]],
          shade(cap,cream,cream,56,102),{seg:10,maxBends:2});
        // The two cheek bars of F. sparverius stop below the eye, leaving
        // the cheek white. Common kestrels have a single moustachial stripe.
        s.stamp(stripe([[.14,.382],[.13,.348],[.117,.313],[.111,.294]],[.012,.016,.01,.002]),dark,{eps:.003});
        if(american){
          s.stamp(stripe([[.053,.406],[.041,.37],[.034,.332],[.03,.31]],[.008,.016,.012,.002]),dark,{eps:.003});
          s.stamp(blot(.06,0,.05,15,.09,1.14,.72),'#BE642F',{from:'top',eps:.0021});
        }
        s.stamp(stripe([[.038,.394],[.086,.41],[.142,.416],[.174,.404]],[.001,.009,.006,.002]),cream,{eps:.003});
        s.stamp(blot(.133,.38,.023,13,.022,1.07,1),gold,{eps:.0035});
        eye(s,.133,.38,.017,'#563323',.864);
        s.hull([[.163,.404,.343,.045],[.19,.404,.34,.047],[.214,.392,.348,.036],
          [.231,.378,.339,.021],[.238,.347,.312,.01]],
          bands(gold,'#DB9A37','#676565',lead,lead),{seg:8});
        s.stamp(blot(.202,.381,.005,7,.02,1.23,.84),dark,{last:true,eps:.0024});
        s.limb([[.233,.349,.01,.014],[.232,.322,.011,.01],[.221,.303,.002,.002]],dark,{seg:6});
      },{tag});
      b.part('jaw','head',[.175,.343,0],s=>s.hull([[.154,.346,.311,.044],[.193,.346,.314,.031],
        [.223,.341,.325,.015]],shade(lead,'#645850',dark,65,112),{seg:6}),{tag});
      b.muzzle=[.228,.318];
    }
  });
}

function condor(andes:boolean):RigSpec {
  const black='#211F24',charcoal='#36343B', white='#F2F0E8', dun='#6B5242';
  return flightBird({
    size:andes?.429:.392, length:.689, tail:.37, beat:1.87, wing:andes?1.96:1.82,
    female:andes?.923:1, young:.377, glide:1,
    pose(j,c){
      const bank=c.circle?Math.sign(c.circle)*c.p.flight*Math.sin(Math.PI*(c.crossing??0))**2:0;
      j.rx[0]+=.37*bank;
      j.rx[j.rig.head]-=.33*bank;
      j.ry[j.rig.head]-=.18*bank;
    },
    colors(b){
      return b.v.young?coat(dun,'#574239','#4A372D',dun,'#81624E','#51423E','#392C28','#493834',dun,'#8D7A68'):
        coat(charcoal,black,black,black,andes?white:charcoal,andes?'#ECE9E3':black,'#181920',charcoal,black,'#867B75');
    },
    markings:b=>({broad:true,fingers:true,underwing:!andes&&!b.v.young?white:undefined}),
    face(b,p,tag){
      const young=b.v.young, comb=andes&&b.v.male&&!young, ruff=young?dun:andes?white:black,
        bare=young?'#534642':andes?'#8E4E45':'#DF7040', crown=young?'#403536':andes?'#734337':'#FFA850',
        fold=young?'#524741':andes?'#5D342F':'#A84137';
      b.part('ruff','neck',[.103,.356,0],s=>{
        s.hull([[-.006,.376,.282,.034],[.023,.414,.26,.083],[.074,.427,.244,.12],
          [.12,.4,.244,.126],[.168,.37,.26,.097],[.2,.31,.289,.049]],shade(ruff,ruff,young?'#46362D':andes?'#BEBCB6':black,64,123),{seg:7,maxBends:2});
        if(s.fine) for(const r of s.roots(s.detail>1?68:8,435,r=>r.at[1]>.277)){
          const [x,y,z]=r.at;
          s.lock(r.at,[x-.013-.011*r.odd,y-.013+.011*r.out[1],z*1.035],.027,r.out,ruff,ruff,true);
        }
      },{tag});
      b.part('head','neck',[.117,.361,0],s=>{
        s.hull([[.071,.395,.325,.024],[.099,.428,.316,.063],[.142,.451,.327,.071],
          [.178,.453,.337,.072],[.206,.445,.346,.063],[.238,.412,.353,.04]],
          shade(crown,bare,fold,56,133),{seg:8,maxBends:2});
        s.stamp(stripe([[.141,.422],[.142,.395],[.13,.361],[.134,.343]],[.001,.007,.009,.002]),fold,{eps:.002});
        s.stamp(blot(.192,.402,.019,13,.06,1.28,.84),fold,{eps:.002});
        eye(s,.193,.4,.0128,young?dun:andes&&!b.v.male?'#D74233':'#AE6C32',.72);
        if(comb)s.hull([[.117,.441,.422,.004],[.14,.456,.424,.011],[.177,.493,.439,.015],
          [.209,.478,.423,.015],[.236,.434,.395,.004]],shade('#AC5D48',bare,fold,42,118),{seg:6,maxBends:2});
        s.limb([[.159,.358,.033,.026],[.167,.33,.022,.017],[.166,comb?.29:.308,.005,.005]],fold,{seg:7});
        // Thick cutting beak with a hooked ivory tip and open nostril.
        s.hull([[.207,.423,.355,.041],[.24,.422,.361,.046],[.267,.411,.358,.04],[.304,.391,.349,.029],
          [.32,.366,.33,.014]],bands(fold,lead,'#B6A389',cream,'#D3B792'),{seg:9});
        s.stamp(blot(.248,.399,.007,8,.05,1.62,.67),dark,{last:true,eps:.003});
        s.limb([[.301,.373,.02,.019],[.314,.35,.013,.014],[.311,.331,.01,.009],[.295,.312,.001,.001]],
          '#D1B892',{seg:7});
      },{tag});
      b.part('jaw','head',[.2,.364,0],s=>s.hull([[.171,.366,.336,.035],[.225,.362,.336,.036],
        [.26,.363,.337,.033],[.297,.356,.344,.012]],bands(fold,'#766B62','#CBB792',cream),{seg:7}),{tag});
      b.muzzle=[.309,.329];
    }
  });
}

// Loose overlapping strands run aft and down, like the hair-like feathers
// of a kiwi. Its very small wings are hidden under these feathers.
function mantle(s:Shape,shade1:string,shade2:string){
  if(!s.fine)return;
  s.thin=true;
  for(const root of s.roots(s.detail>1?302:57,71,r=>r.at[1]>.19)){
    const [x,y,z]=root.at,n=root.out,l=.028+.018*root.odd;
    // Project the direction of growth onto the local tangent, so the
    // feathers lie flat even as the rump curves back under the body.
    const lift=l*(.87*n[0]+.54*n[1])+.002;
    s.lock(root.at,[x-l*.87+n[0]*lift,y-l*.54+n[1]*lift,z+n[2]*lift],.011,n,
      x>0&&y<.33?'#95734E':root.odd>.53?shade1:shade2,shade2);
  }
  s.thin=false;
}
const kiwi:RigSpec={
  size:.193, len:.966, female:1.19, young:.49, joinedNeck:true,
  plan:{...BIRD,stride:.83,headDown:-.45,neckMax:1.71,oneLeg:0,look:.93,bob:.123,
    pose(j,c){
      const h=j.rig.head;
      if(c.dig){
        const tap=Math.sin(c.t*12.6);
        j.rz[h]-=.076*tap;
        j.ry[h]+=.042*Math.sin(c.t*5);
      }else if(c.act==='idle'){
        j.rz[h]+=.045*Math.sin(c.t*5.2)*Math.sin(c.t*1.37);
      }
    }},
  build(b){
    const young=b.v.young,tag=(young?'chick':b.v.male?'cock':'hen'),
      tan=young?'#C99662':'#8C6039', brown=young?'#926541':'#583B29',
      straw=young?'#E4C08E':'#B29368', horn='#E7B782', bone='#88644D';
    b.part('torso',null,[-.034,.344,0],s=>{
      s.hull([[-.319,.359,.269,.05],[-.278,.473,.211,.118],[-.193,.529,.17,.173],
        [-.071,.543,.142,.2],[.063,.517,.169,.171],[.182,.452,.214,.116],[.212,.399,.31,.062]],
        shade(brown,tan,straw,62,121),{seg:14});
      mantle(s,tan,brown);
    },{tag});
    b.part('neck','torso',[.127,.37,0],s=>{
      s.hull([[.043,.461,.266,.085],[.109,.479,.213,.137],[.17,.482,.243,.117],
        [.222,.475,.279,.094],[.276,.453,.302,.073]],shade(brown,tan,straw,73,123),{seg:10});
      mantle(s,brown,tan);
    },{tag});
    b.part('head','neck',[.246,.381,0],s=>{
      s.hull([[.177,.445,.31,.043],[.213,.473,.276,.087],[.26,.479,.275,.101],
        [.308,.46,.281,.089],[.351,.425,.305,.063],[.367,.387,.329,.045]],
        shade(brown,tan,straw,67,131),{seg:12});
      s.stamp(stripe([[.214,.379],[.268,.4],[.301,.401],[.347,.381]],[.003,.012,.012,.001]),'#AB8863',{eps:.0015});
      s.stamp(blot(.306,.369,.021,13,.03,1.19,.89),brown,{eps:.0022});
      eye(s,.306,.369,.014,'#3A251B',.86);
      // Sex-specific bill length, paired sensory pits near the tip.
      const tip=young?.516:b.v.male?.592:.644;
      s.hull([[.33,.371,.303,.041],[.378,.36,.293,.034],[.452,.319,.277,.024],
        [(tip+.452)*.5,.278,.244,.018],[tip-.028,.235,.206,.014],[tip,.214,.192,.011]],
        shade('#F4CE97',horn,'#BF805D',57,124),{seg:8});
      s.stamp(blot(tip-.014,.213,.0048,6,.01,1.41,.68),'#724738',{last:true,eps:.001});
      if(s.fine)for(const side of [1,-1])for(let i=0;i<7;i++){
        const y=.314+.008*i;
        s.tube([[.334,y,side*.051],[.37,y-.008,side*.071],[.407+.025*Math.sin(i*8),y-.028+.011*Math.sin(i),side*(.079+.024*Math.cos(i*4))]],
          [.00185,.0014,.00034],i%3===0?straw:dark,4);
      }
      b.muzzle=[tip,.198];
    },{tag});
    birdLeg(b,{hip:[-.033,.294,.103],ankle:[-.091,.128],sole:[.016,0],thigh:.101,shin:.058,
      bone:.0195,toe:.142,up:bands(tan,brown,bone),low:bone,claws:true,feather:.68,tag});
  }
};

export const SKY_BIRDS_RIGS:Record<typeof SKY_BIRDS_ANIMALS[number],RigSpec>={
  american_kestrel:kestrel(true), kestrel:kestrel(false),
  california_condor:condor(false), andean_condor:condor(true), kiwi,
  brown_pelican:pelicanRig('brown'), australian_pelican:pelicanRig('australian')
};
