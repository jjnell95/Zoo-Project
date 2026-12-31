import { bands, blot, shade, stripe, type Ring, type RigBuilder } from './animals-rig.ts';
import { pelt } from './animals-pelt.ts';
import { pawLeg } from './animals-limbs.ts';
import { CAT } from './animals-big-cats.ts';
import type { RigSpec } from './animals-motion.ts';

const nose='#281C22',tea='#865238',cream='#FFEBC7',cocoa='#573A31';

export const quokka:RigSpec={
  size:.162,len:.84,young:.421,female:.919,
  plan:{oneLeg:0,walk:'hop',run:'hop',sleep:['side','huddle'],sit:'haunch',headDown:-.9,stoop:[.69,.74],
    walkNeck:0,runNeck:.12,neckMax:2,tail:'counter',tailRun:0,lift:.75,shy:.24,look:1.34,heave:.012,
    pose(j,c){
      const t=c.observing??0,alert=Math.sin(Math.PI*t);
      j.rz[j.at('neck')]+=alert*(.35+.044*Math.sin(t*45));
      j.rz[j.rig.head]+=alert*(.132+.073*Math.cos(t*36));
      j.ry[j.rig.head]+=alert*.45*Math.sin(t*8);
      for(const n of j.rig.arms){
        const d=j.rig.parts[n].side;
        j.rz[n]+=.48*alert-.39*c.p.rear+.16*c.p.df+.32*c.mv*Math.sin(c.phase*Math.PI*2)+.55*c.p.reach;
        j.rx[n]-=d*(.067+.27*alert);
      }
    }},
  build(b){
    const joey=b.v.young,tag=joey?'joey':'grown',fur=joey?'#B58257':'#9D6B48',cheek='#D6A677',dark='#5B392B';
    b.part('torso',null,[-.08,.38,0],s=>{
      s.limb([[-.213,.241,.081,.076],[-.143,.315,.187,.152],[-.054,.386,.211,.171],
        [.026,.461,.178,.146],[.107,.53,.132,.113],[.165,.561,.082,.087]],
        shade(dark,fur,cheek,34,112),{seg:10,soft:6});
      pelt(s,{n:77,far:13,close:227,both:true,color:fur,seed:87,long:.054,wide:.035,tint:.24,
        keep:(x,y,z)=>y>.283&&y<.57&&(Math.abs(z)>.09||x<-.06),flow:()=>[-.7,-1,.152],lift:.27,hang:.23});
    },{tag});
    b.part('neck','torso',[.054,.481,0],s=>{
      s.limb([[.018,.452,.114],[.121,.538,.121,.118],[.18,.569,.111]],shade(tea,fur,cheek),{seg:9});
    },{tag});
    b.part('head','neck',[.152,.569,0],s=>{
      s.hull([[.081,.619,.52,.079],[.129,.682,.479,.128],[.199,.708,.458,.14],[.268,.674,.463,.123],
        [.319,.615,.484,.095],[.367,.585,.503,.061],[.383,.569,.512,.028]],shade(tea,fur,cheek,37,104),{seg:11,soft:6});
      s.stamp(blot(.316,.527,.065,13,.04,1.25,.79),cheek);
      // The corners of the mouth turn up over a round cheek.
      s.stamp(stripe([[.265,.552],[.286,.535],[.314,.523],[.342,.524],[.374,.539]],
        [.003,.012,.012,.009,.003]),cocoa,{eps:.0038});
      s.orb(.294,.606,.096,joey?.036:.032,[.67,.032,.74],'#744226',cocoa,.79,.42);
      s.stud([.37,.563,0],[1,.42,0],.035,.027,nose,{long:1.24,sides:11});
      for(const d of [-1,1]){
        s.stud([.392,.563,.018*d],[.79,.12,.63*d],.009,.003,'#180F13',{sides:7});
        if(s.fine)for(let i=0;i<3;i++)s.jointed([[.326,.536+i*.009,.086*d],[.341+i*.008,.531+i*.013,.122*d],
          [.345+i*.019,.515+i*.017,.171*d]],[.0018,.0011,.0004],cream,3);
      }
    },{tag});
    b.part('jaw','head',[.253,.498,0],s=>{
      s.limb([[.208,.491,.043,.089],[.273,.479,.032,.085],[.326,.489,.02,.065],[.375,.519,.009,.038]],
        shade(cocoa,cheek,cream,37,95),{seg:8});
    });
    b.pair('ear','head',[.15,.65,.078],s=>{
      s.stud([.135,.681,.104],[.72,.19,.68],.071,.033,tea,{sides:11,long:1.07});
      s.stud([.149,.686,.121],[.72,.19,.68],.052,.017,dark,{sides:10});
      s.stud([.154,.678,.134],[.72,.19,.68],.033,.009,'#C47E56',{sides:9});
    },{chiral:true});
    b.pair('arm','torso',[.086,.449,.127],s=>{
      s.limb([[.064,.484,.047],[.085,.433,.051],[.103,.35,.036],[.182,.321,.028],[.211,.308,.024],[.223,.28,.009]],
        bands(fur,fur,tea,cocoa,nose),{z:[.107,.122,.149,.118,.102,.097],seg:7});
      for(let i=-1;i<=1;i++)s.jointed([[.206,.308,.101+i*.013],[.231,.29,.103+i*.013],[.236,.27,.103+i*.013]],[.009,.007,.002],nose,4);
    },{chiral:true,tag});
    b.leg('hind',{hip:[-.119,.342,.121],knee:[.059,.225,.145],ankle:[-.147,.065,.147],sole:[-.147,0,.147],
      bend:-1,inset:true,tag,
      upper:s=>s.limb([[-.216,.406,.073,.053],[-.138,.338,.139,.103],[-.021,.276,.119,.091],[.075,.213,.058,.047]],
        shade(tea,fur,cheek,44,142),{z:[.091,.12,.143,.145],seg:9}),
      lower:s=>s.limb([[.064,.247,.05],[.04,.201,.061],[-.067,.113,.041],[-.156,.057,.031]],bands(fur,fur,tea),{z:.146,seg:7}),
      foot:s=>s.hull([[-.173,.075,.018,.02],[-.136,.062,.002,.029],[-.039,.046,0,.032],[.053,.035,0,.041],[.127,.012,0,.019]],
        bands(tea,cocoa,cocoa,nose),{seg:7,z:.147})});
    b.part('tail','torso',[-.206,.242,0],s=>s.limb([[-.173,.292,.052],[-.268,.19,.043],[-.357,.091,.033],
      [-.41,.06,.027]],shade(tea,fur,cocoa),{seg:7,caps:'none'}),{tag});
    b.part('tail2','tail',[-.406,.061,0],s=>s.limb([[-.397,.067,.029],[-.495,.033,.021],[-.571,.036,.014],[-.629,.065,.006]],bands(tea,cocoa,nose),{seg:6}));
    b.muzzle=[.384,.52];
  }
};

function sweepTail(b:RigBuilder,tail:Ring[],brush:boolean,fur:string,tag:string){
  const paint=brush?bands(fur,tea,cocoa,cocoa,cocoa,tea,cream,cream):shade(cocoa,fur,tea,30,145);
  for(const tip of [false,true]){
    const start=tip?4:0;
    b.part(tip?'tail2':'tail',tip?'tail':'torso',[tail[start][0],tail[start][1],0],s=>{
      s.limb(tail,paint,{span:[start,start+4],seg:7,caps:tip?'end':'none'});
      if(brush)pelt(s,{n:34,close:97,far:5,both:true,seed:tip?311:442,color:tip?'#ABA49A':'#726055',
        tip:tip?cream:'#D5BBA1',tint:.21,wide:.028,long:tip?.084:.073,flow:()=>[-1,.453,.112],lift:.3,hang:.19});
    },{tag});
  }
}

export const numbat:RigSpec={
  size:.15,len:.835,young:.38,female:.91,
  plan:{...CAT,eat:'gnaw',headDown:-.52,sleep:['curl','huddle'],walkNeck:-.194,tail:'counter',tailRest:.156,tailRun:.238,
    pose(j,c){
      const t=c.observing??0,dip=Math.min(1,Math.sin(Math.PI*t)*2.9);
      j.rz[j.at('neck')]-=.393*dip;
      j.rz[j.rig.head]-=.257*dip;
      j.ry[j.rig.head]+=.23*dip*Math.cos(11*t);
      const i=j.at('tongue');
      const extend=dip>.94?.064+.416*(1+Math.cos(t*58)):.001;
      j.sx[i]=extend*2;j.sy[i]=j.sz[i]=extend;
    }},
  build(b){
    const baby=b.v.young,tag=baby?'kit':'adult',red=baby?'#CB8355':'#BF5D26',grey='#62575A',back='#7E3A23';
    b.part('torso',null,[0,.213,0],s=>{
      s.hull([[-.278,.253,.173,.029],[-.231,.32,.134,.089],[-.154,.344,.107,.114],[-.053,.332,.101,.111],
        [.058,.301,.094,.104],[.169,.293,.114,.089],[.217,.26,.172,.059]],
        (a,i)=>a>127?cream:i<3?grey:a<36?back:red,{seg:10,maxBends:1});
      // The narrow white bars meet on the spine. Stop them at the belly.
      for(let i=0;i<7;i++){
        const x=-.248+i*.047;
        s.stamp(stripe([[x+.019,.125],[x+.021,.204],[x+.009,.262],[x-.004,.316],[x,.38]],
          [.001,.024,.022,.016,.018]),cream);
        s.stamp(stripe([[x+.011,-.108],[x,0],[x+.011,.108]],[.002,.019,.002]),cream,{from:'top'});
      }
    },{tag});
    b.part('neck','torso',[.129,.212,0],s=>s.limb([[.088,.184,.091],[.194,.232,.091],[.282,.242,.069]],
      shade(back,red,cream),{seg:8}),{tag});
    b.part('head','neck',[.244,.25,0],s=>{
      s.hull([[.191,.298,.214,.052],[.251,.339,.178,.086],[.307,.324,.167,.069],
        [.363,.27,.161,.044],[.414,.222,.161,.027],[.475,.2,.171,.016]],shade(back,red,cream,42,94),{seg:10});
      s.stamp(stripe([[.188,.312],[.267,.268],[.316,.247],[.366,.22],[.458,.188]],
        [.001,.054,.047,.029,.003]),nose);
      s.stamp(stripe([[.212,.34],[.281,.299],[.321,.277],[.38,.231],[.423,.218]],[.001,.021,.019,.014,.002]),cream);
      s.gaze(.314,.251,baby?.025:.022,nose,{iris:'#73512E'});
      s.stud([.47,.187,0],[1,.17,0],.016,.017,nose,{sides:8});
      for(const d of [-1,1])s.leaf([.231,.288,.054*d],[.202,.39,.082*d],.068,[.87,.05,d*.35],nose,'#B87A61',{broad:.66});
    },{tag});
    b.part('jaw','head',[.32,.179,0],s=>{
      s.limb([[.276,.181,.029,.049],[.375,.164,.015,.032],[.468,.167,.007,.014]],shade(cocoa,cream,cream),{seg:7});
    });
    b.part('tongue','jaw',[.455,.167,0],s=>s.jointed([[.449,.166,0],[.479,.162,0],[.507,.142,0],[.531,.109,0]],
      [.008,.007,.006,.003],'#F18275',6));
    sweepTail(b,[[-.239,.238,.037],[-.324,.217,.05],[-.406,.222,.065],[-.487,.262,.079],[-.546,.322,.072],
      [-.608,.374,.068],[-.655,.404,.056],[-.704,.417,.031],[-.739,.419,.007]],true,red,tag);
    const leg={arm:.035,bone:.019,paw:.027,up:bands(red,red,tea),low:bands(tea,cocoa,cocoa),toes:cocoa,claw:nose,tag};
    pawLeg(b,'front',{...leg,x:.143,y:.212,k:.111,z:.068,top:.069,wide:.043,back:.018,foot:.011});
    pawLeg(b,'hind',{...leg,x:-.166,y:.228,k:.091,z:.073,top:.083,wide:.051,back:.053,foot:-.017,
      up:bands(grey,grey,tea),mark:s=>{
        for(let i=0;i<3;i++){
          const x=-.249+.047*i;
          s.stamp(stripe([[x+.02,.13],[x+.021,.2],[x+.009,.26],[x-.001,.315]],[.001,.024,.022,.016]),cream);
        }
      }});
    b.muzzle=[.475,.166];
  }
};

export const fossa:RigSpec={
  size:.332,len:1.436,young:.374,female:.86,
  plan:{...CAT,foldHock:true,tail:'counter',tailRun:.4,walkNeck:-.124,runNeck:-.178,stride:1.26,flexRun:.827,
    pose(j,c){
      if(c.observing===undefined)return;
      const t=c.observing,up=Math.sin(t*Math.PI),sniff=Math.sin(53*t);
      j.rz[j.at('neck')]+=up*(.19+.089*sniff);
      j.rz[j.rig.head]+=up*(.24+.059*sniff);
      j.ry[j.rig.head]+=up*.72*Math.sin(t*7);
      j.ry[j.at('tail2')]-=up*.49*Math.sin(t*9);
    }},
  build(b){
    const young=b.v.young,tag=young?'kit':'adult',fur=young?'#A98261':'#A5542C',
      belly=young?'#EAD0AE':'#DCA36C',muzzle='#F0C292',deep=young?'#79513C':'#75391F';
    b.part('torso',null,[0,.363,0],s=>{
      s.hull([[-.441,.404,.311,.049],[-.373,.486,.267,.118],[-.279,.517,.221,.136],
        [-.119,.501,.223,.115],[.056,.468,.186,.127],[.204,.469,.16,.142],[.32,.48,.211,.128],
        [.395,.421,.269,.073]],shade(deep,fur,belly,36,131),{seg:10});
    },{tag});
    b.part('neck','torso',[.274,.349,0],s=>s.limb([[.209,.326,.137,.119],[.319,.361,.15,.13],
      [.416,.42,.127,.109],[.491,.448,.091]],shade(deep,fur,belly),{seg:9}),{tag});
    b.part('head','neck',[.438,.436,0],s=>{
      s.hull([[.369,.481,.384,.069],[.426,.567,.342,.119],[.506,.574,.321,.137],
        [.582,.535,.332,.107],[.635,.469,.355,.077],[.692,.448,.37,.045]],shade(deep,fur,belly,32,115),{seg:10});
      s.stamp(blot(.637,.398,.059,12,.11,1.26,.78),muzzle);
      s.stamp(stripe([[.485,.496],[.56,.477],[.637,.427]],[.003,.043,.004]),cocoa);
      s.stamp(stripe([[.51,.511],[.563,.511],[.612,.481]],[.002,.021,.003]),belly);
      s.orb(.581,.474,.095,young?.033:.029,[.742,.02,.674],'#C58231',nose,.63,.42);
      s.stud([.681,.429,0],[1,.28,0],.028,.025,'#48252B',{long:1.5,sides:10});
      for(const d of [-1,1]){
        s.stud([.704,.433,.017*d],[1,.21,.34*d],.008,.004,nose,{sides:6});
        if(s.fine)for(let i=0;i<5;i++){
          const x=.612+.011*i,y=.398+.009*(i%2),z=d*(.085-i*.006);
          s.jointed([[x,y,z],[x+.039,y+.01,z+d*.043],[x+.042+i*.006,y-.013+i*.01,z+d*.106]],[.002,.0012,.0004],cream,3);
        }
      }
    },{tag});
    b.pair('ear','head',[.442,.513,.088],s=>s.leaf([.455,.499,.076],[.405,.636,.147],.136,
      [.88,.081,.47],deep,'#C88669',{cup:.24,broad:.745}),{chiral:true,tag});
    b.part('jaw','head',[.54,.364,0],s=>s.limb([[.465,.361,.044,.094],[.557,.348,.041,.089],
      [.618,.347,.027,.061],[.687,.373,.01,.037]],shade(nose,belly,muzzle,52,87),{seg:8}),{tag});
    sweepTail(b,[[-.372,.414,.059],[-.506,.359,.055],[-.654,.244,.047],[-.778,.139,.045],[-.923,.091,.043],
      [-1.077,.099,.041],[-1.251,.152,.039],[-1.394,.26,.034],[-1.457,.354,.015]],false,fur,tag);
    const leg={arm:.06,bone:.039,paw:.046,up:shade(deep,fur,fur),low:bands(fur,fur,tea),toes:tea,toe:1.4,tag};
    pawLeg(b,'front',{...leg,x:.293,y:.352,k:.177,z:.092,top:.117,wide:.071,back:.023,foot:.013});
    pawLeg(b,'hind',{...leg,x:-.297,y:.371,k:.129,z:.089,top:.139,wide:.076,back:.067,foot:-.022});
    b.muzzle=[.682,.372];
  }
};
