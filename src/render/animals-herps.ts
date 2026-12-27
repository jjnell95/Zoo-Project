// Small reptiles. Place the feet in a wide stance and let the IK chain
// follow the slope. The two hind feet drive the lizard, not the belly.
import { reptileLeg } from './animals-lizards.ts';
import { bands,blot,shade,stripe,type RigBuilder,type Shape,type Ring } from './animals-rig.ts';
import type { RigSpec } from './animals-motion.ts';

const ink='#241C19', parchment='#E4CA85', ochre='#B75A23', moss='#5D6944', green='#8D9359';
const cap=(n:number)=>Math.max(0,Math.min(1,n));

function feet(b:RigBuilder,x:number,y:number,z:number,w:number,r:number,skin:string,tag:string,turtle=false){
  for(const front of [true,false]){
    const side=front?1:-1,along=x*side;
    reptileLeg(b,front,[along,y,z],[along-side*.11,y*.86,w*1.14],[along+side*.06,0,w],r,
      turtle?.105:.141,skin,ink,turtle?'claw':'fan',tag);
  }
}

function thorn(s:Shape,x:number,y:number,z:number,w:number,h:number,color:string){
  const sign=Math.sign(z);
  s.stud([x,y,z],[-.21,1,.67*sign],w,h,color,{sides:s.fine?7:4});
  if(s.detail>1)s.stud([x-h*.13,y+h*.61,z+h*sign*.41],[-.34,1,sign*.67],w*.53,h*.43,ink,{sides:5});
}

function groundLizard(devil:boolean):RigSpec {
  const tail=devil?.707:.914, nose=devil?.69:.766;
  return {
    size:devil?.15:.223,len:tail+.38+nose,young:.437,female:devil?1.12:.872,
    plan:{
      skin:'hide',walk:'sprawl',run:'sprawl',eat:'graze',sit:'sternal',sleep:['prone'],
      headDown:-.173,walkNeck:.08,tail:'still',tailRun:0,tailUp:.17,heave:.01,look:.41,stride:devil?.79:1.06,
      pose(j,c){
        const t=c.observing,n=j.rig.neck[0],h=j.rig.head;
        if(devil){
          // Thorny devils pause mid-step and sway back before each footfall.
          const rock=Math.sin(c.phase*4*Math.PI)*c.mv;
          j.rz[0]+=.057*rock;j.ox[0]+=.042*rock;j.rz[n]-=.063*rock;
        }
        const bite=t===undefined?0:Math.max(0,Math.sin(t*Math.PI*(devil?12:4)))**6;
        j.rz[n]-=bite*(devil?.51:.36);
        j.rz[h]-=bite*.14;j.rz[j.rig.jaw]-=.33*bite;
        if(devil){
          const tip=j.at('tongue');
          j.sx[tip]=.02+.98*bite;
        }
      }
    },
    build(b){
      const young=b.v.young,male=!young&&b.v.male,tag=young?'young':male?'male':'female',
        back=devil?(male?'#BB6128':'#CB873D'):young?'#92834F':moss,side=devil?'#DF9951':green,
        belly=devil?'#FAD797':'#CFBD80',shade1=devil?'#793922':'#41492F',
        skin=shade(back,side,belly,63,125);
      b.part('torso',null,[0,.207,0],s=>{
        s.hull([[-.417,.257,.117,.104],[-.314,.315,.079,.158],[-.109,.351,.052,.194],
          [.108,.356,.056,.194],[.253,.334,.08,.178],[.372,.297,.126,.125]],skin,{seg:11});
        if(devil){
          for(let i=0;i<5;i++){
            const x=-.315+i*.149,y=.348-x*x*.413;
            s.stamp(stripe([[x-.022,.095],[x+.043,.193],[x-.011,y]],[.009,.039,.019]),shade1);
            s.stamp(blot(x,0,.069,8,.17,.7,1.48),i%2?parchment:shade1,{from:'top'});
            for(const sign of [-1,1]){
              thorn(s,x,y-.031,sign*.081,.048,i%2?.062:.091,i%2?shade1:ochre);
              thorn(s,x+.038,y-.086,sign*(.151-.34*x*x),.034,.057,parchment);
            }
          }
          if(s.fine)for(const p of s.roots(s.detail>1?114:25,614,r=>r.at[1]>.173)){
            s.stud(p.at,p.out,.012,.017+p.odd*.01,p.odd>.47?belly:shade1,{sides:4});
          }
        }else{
          // A broken comb of pale spines. Tallest in adult males.
          for(let i=0;i<13;i++){
            const x=i*.056-.333,y=.353-x*x*.406;
            thorn(s,x,y-.012,0,.028,(male?.093:.056)*(.86+.19*Math.cos(i*4.1)),parchment);
          }
          for(let i=0;i<(s.detail>1?42:12);i++){
            const x=.314*Math.sin(i*7.66),y=.214+.07*Math.sin(i*6.83);
            s.stamp(blot(x,y,.019,6,.16,1.36,.73),i%2?shade1:belly);
          }
        }
      },{tag});
      b.part('neck','torso',[.292,.223,0],s=>{
        s.limb([[.243,.206,.101,.125],[.33,.228,.125,.137],[.421,.237,.097,.13],
          [.51,.252,.084,.109]],skin,{seg:9});
        if(devil){
          // False head tipped with two prominent spines.
          s.limb([[.243,.329,.042,.069],[.316,.354,.088,.094],[.384,.351,.046,.06]],
            shade(ochre,shade1,back,77,120),{seg:8});
          for(const side of [-1,1])thorn(s,.313,.419,side*.032,.042,.064,parchment);
        }else for(let i=0;i<4;i++)thorn(s,.303+i*.047,.34,0,.018,.053,'#DDC67A');
      },{tag});
      b.part('head','neck',[.438,.241,0],s=>{
        s.hull([[.397,.301,.181,.083],[.459,.365,.151,.151],[.542,.371,.176,.153],
          [nose-.057,.31,.189,.112],[nose,.265,.194,.063]],skin,{seg:10});
        s.stamp(stripe([[.431,.226],[.536,.248],[nose-.031,.235]],[.017,.019,.006]),shade1);
        const x=devil?.565:.586;
        s.stamp(blot(x,.283,.053,11,.074,1.06,.823),shade1);
        s.gaze(x,.284,.035,devil?'#D19B4D':'#CCB461').gaze(x+.002,.285,.023,ink);
        s.stamp(blot(nose-.034,.254,.008,6,.08,1.46,.78),ink);
        if(devil)for(const side of [-1,1]){
          s.stud([.517,.332,side*.093],[-.343,.912,side*.46],.068,.166,ochre,{sides:8});
          s.stud([.479,.429,side*.139],[-.39,1,side*.42],.025,.057,shade1,{sides:6});
          thorn(s,.426,.276,.111*side,.042,.068,ochre);
          thorn(s,.604,.322,.054*side,.025,.047,parchment);
        }
        else if(young)s.stamp(blot(.494,0,.027,9,.07,1.1,.88),'#403826',{from:'top'});
      },{tag});
      b.part('jaw','head',[.439,.188,0],s=>s.hull([[.423,.208,.14,.093],
        [.534,.189,.125,.142],[nose-.023,.207,.158,.081],[nose-.007,.21,.178,.055]],
        bands(shade1,belly,belly,back),{seg:7}),{tag});
      if(devil)b.part('tongue','jaw',[nose-.06,.188,0],s=>s.limb([[nose-.06,.191,.009],
        [nose+.046,.179,.014],[nose+.078,.163,.011]],'#BF6A64',{seg:5}));
      for(let i=0;i<3;i++){
        const x=(k:number)=>-.355-k*tail/3, y=(k:number)=>.062+.144*(1-k/3)**1.55,
          slice=(k:number):Ring=>[x(k),y(k),.013+.111*(1-k/3),.007+.103*(1-k/3)];
        b.part(i?'tail'+(i+1):'tail',i?i>1?'tail2':'tail':'torso',[x(i),y(i),0],s=>{
          s.limb([slice(i+1),slice(i+.54),slice(i-.086)],skin,{seg:7});
          for(let n=0;n<4;n++){
            const k=i+n*.25, h=1-k/3;
            if(devil)for(const q of [1,-1])thorn(s,x(k),y(k)+.074*h,h*.054*q,.03*h,.067*h,n%2?shade1:ochre);
            else thorn(s,x(k),y(k)+.109*h,0,.024*h,.06*h,parchment);
          }
        },{tag});
      }
      feet(b,.268,.186,.116,.278,devil?.043:.05,side,tag);
      b.muzzle=[nose,.204];
    }
  };
}

function shell(s:Shape,mata:boolean,young:boolean) {
  const shell=mata?'#574434':'#362620', edge=mata?'#8C6546':'#B57928',spot=mata?'#66513D':'#F5A638';
  s.hull(mata?
    [[-.494,.247,.141,.127],[-.406,.329,.109,.288],[-.17,.386,.083,.35],[.134,.4,.087,.354],
      [.331,.346,.12,.307],[.453,.263,.138,.178]]:
    [[-.5,.301,.169,.117],[-.383,.492,.121,.286],[-.233,.611,.105,.339],[.027,.641,.088,.366],
      [.223,.596,.101,.332],[.393,.459,.129,.254],[.48,.286,.156,.103]],
    shade(mata?'#695440':shell,shell,mata?'#976C4D':'#DB9339',56,123),{seg:13,soft:5});
  for(let i=0;i<5;i++){
    const x=i*.162-.34, y=(mata?.397:.64)-(mata?.55:.892)*x*x;
    if(mata){
      for(const side of [-1,0,1]){
        const z=side*(.213-.34*x*x),h=y-.058*Math.abs(side);
        s.stud([x,h-.022,z],[-.542,.93,.37*side],.086,(young?.121:.075)*(side?.71:1),
          (i+side)%3?shell:edge,{long:1.33,sides:7});
      }
      continue;
    }
    // The blotches break at the seams of the individual scutes.
    s.stamp(blot(x,0,.077,8,.14,.945,1.63),'#593825',{from:'top',eps:.002});
    s.stamp(blot(x+.011,.017,.053,9,.26,.86,1.35),spot,{from:'top',eps:.0044});
    s.stamp(blot(x,y-.165,.067,8,.23,.928,1.428),'#503427',{eps:.002});
    s.stamp(blot(x-.007,y-.178,.043,10,.36,.74,1.44),spot,{eps:.004});
    s.stamp(stripe([[x-.055,y-.184],[x-.029,y-.144],[x+.004,y-.144],[x+.055,y-.124]],[.006,.013,.009,.002]),
      edge,{eps:.005});
    if(s.fine){
      s.stamp(blot(x+.042,y-.226,.023,6,.2,.784,1.45),spot,{eps:.004});
      s.stamp(blot(x,.254,.029,7,.37,.981,1.493),edge,{eps:.004});
    }
  }
  if(mata)for(let i=0;i<15;i++){
    const a=i*2*Math.PI/15;
    s.lock([.396*Math.cos(a),.235,.283*Math.sin(a)],
      [.532*Math.cos(a)-.056,.201,.388*Math.sin(a)],.122,[0,1,0],shell,i%3?spot:edge);
  }
  else s.stamp(stripe([[-.458,.236],[-.251,.21],[.1,.19],[.427,.226]],[.011,.024,.019,.012]),edge,{eps:.005});
}

function turtle(mata:boolean):RigSpec{
  const withdraw=(t?:number)=>mata||t===undefined?0:cap(Math.sin(t*Math.PI)*2.48);
  return {
    size:mata?.241:.151,len:mata?1.733:1.325,female:mata?.94:1.04,young:.398,
    plan:{
      skin:'hide',walk:'sprawl',run:'sprawl',sleep:['prone'],sit:'sternal',tail:'still',tailRun:0,
      headDown:-.11,walkNeck:.094,waterline:.607,swimPitch:0,heave:.014,look:.49,stride:.824,
      pose(j,c){
        const n=j.rig.neck[0],h=j.rig.head;
        if(mata){
          const wet=c.act==='swim'?c.p.limp:0;
          const snap=Math.max(0,Math.sin(c.t*1.56+c.seed))**26*wet;
          j.ox[n]+=.076*snap;j.rz[n]+=.1*wet-.23*snap;
          j.rz[h]+=.055*wet+.22*snap;
          j.rz[j.rig.jaw]-=.87*snap;
        }else{
          const tuck=Math.max(withdraw(c.observing),.667*c.p.still);
          j.ox[n]-=.441*tuck;
          j.oy[n]-=.062*tuck;
          j.rz[j.at('hinge')]+=.594*tuck;
          j.rz[j.at('rearPlate')]-=.435*tuck;
        }
      },
      stroke(j,c){
        const fold=withdraw(c.observing);
        if(!fold)return;
        for(const l of j.rig.legs){
          j.oz[l.upper]-=l.side*.171*fold;
          j.oy[l.upper]+=.135*fold;
          j.ox[l.upper]+=fold*(l.front?-.124:.13);
        }
      },
    },
    build(b){
      const young=b.v.young,tag=young?'young':b.v.male?'male':'female',
        skin=mata?(young?'#BC7657':'#80604C'):'#4F432A', dark=mata?'#594132':'#352619',light=mata?'#DBAE85':'#FDA539';
      b.part('torso',null,[0,mata?.23:.307,0],s=>shell(s,mata,young),{tag});
      if(!mata){
        b.part('hinge','torso',[.03,.127,0],s=>s.hull([[.02,.141,.099,.281],[.248,.147,.112,.286],
          [.416,.169,.136,.212],[.477,.184,.153,.118]],shade(dark,skin,ochre,64,110),{seg:8}));
        b.part('rearPlate','torso',[.03,.127,0],s=>s.hull([[-.468,.194,.163,.138],[-.382,.17,.119,.231],
          [.043,.142,.1,.292]],shade(dark,skin,ochre,64,110),{seg:8}));
      }
      const neck=mata?.665:.542, h=mata?.276:.334, nose=mata?.949:.761;
      b.part('neck','torso',[.315,.246,0],s=>{
        s.limb([[.246,.225,.101,.117],[.418,.221,.108,.098],[neck-.045,h-.026,.082,.09],
          [neck+.053,h,.061,.066]],shade(dark,skin,light,41,136),{seg:8});
        if(mata)for(const side of [-1,1])for(let i=0;i<6;i++){
          const x=.457+i*.042, y=.228+.046*Math.sin(i*4);
          s.lock([x,y,side*.072],[x-.061,y-.036,side*.129],.053,[0,1,side*.569],skin,light,true);
        }
      },{tag});
      b.part('head','neck',[neck,h,0],s=>{
        if(mata){
          s.hull([[.589,.312,.239,.099],[.68,.351,.223,.178],[.74,.346,.231,.19],
            [.843,.315,.239,.112],[nose,.301,.253,.046]],shade(dark,skin,light,55,127),{seg:10});
          s.gaze(.849,.295,.017,'#A18242').gaze(.851,.296,.012);
          for(const side of [-1,1]){
            for(let i=0;i<6;i++)s.lock([.667+i*.027,.261,side*(.165-.007*i)],
              [.536+i*.044,.227-.058*Math.sin(i*5),side*(.261-i*.018)],.063,[0,1,side],skin,i%2?light:dark,true);
          }
          // A tubular snout at the end of a very flat, triangular skull.
          s.limb([[.892,.286,.029,.033],[.943,.302,.026,.022],[.996,.376,.013,.017],[1.003,.411,.013,.013]],
            skin,{seg:7});
          s.stud([1.001,.408,0],[.24,1,0],.01,.006,dark,{sides:6});
        }else{
          s.hull([[.488,.399,.263,.05],[.572,.443,.256,.097],[.643,.447,.303,.103],
            [.714,.417,.31,.077],[nose,.376,.299,.036]],shade(dark,skin,'#DEA35A',66,134),{seg:11});
          s.stamp(stripe([[.508,.311],[.596,.334],[.657,.342],[.713,.337]],[.007,.017,.012,.004]),light);
          for(let i=0;i<8;i++){
            const x=.536+i*.022;
            s.stamp(blot(x,.384+.036*Math.sin(i*5.68),.014,6,.25,.85,1),light);
          }
          s.gaze(.667,.382,.027,b.v.male&&!young?'#DB5129':'#AA813E').gaze(.672,.383,.018);
          s.stamp(blot(.739,.379,.007),ink);
        }
      },{tag});
      b.part('jaw','head',[neck,h-.031,0],s=>{
        if(mata)s.hull([[.658,.258,.201,.146],[.768,.267,.2,.163],[.93,.26,.227,.051]],skin,{seg:7});
        else s.hull([[.528,.309,.252,.067],[.621,.325,.261,.094],[.724,.32,.29,.044]],
          bands(skin,light,parchment),{seg:7});
      },{tag});
      b.part('tail','torso',[-.366,.21,0],s=>s.limb([[-(mata?.731:.562),.126,.009],
        [-.502,.169,.045],[-.378,.196,.075]],skin,{seg:6}),{tag});
      feet(b,.286,.206,.201,.35,.062,skin,tag,true);
      b.muzzle=[nose,mata?.252:.309];
    }
  };
}

export const HERPS_RIGS={
  thorny_devil:groundLizard(true),tuatara:groundLizard(false),
  box_turtle:turtle(false),mata_mata:turtle(true),
};
