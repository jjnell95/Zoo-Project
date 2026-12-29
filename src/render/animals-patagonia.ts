// Steppe and forest. Dimensions are local to the rig. The shoulders,
// hips, ears and tail all turn about the roots of their own pieces.
import type { PATAGONIA_ANIMALS } from '../content/ids.ts';
import type { RigSpec } from './animals-motion.ts';
import { bands, blot, shade, stripe } from './animals-rig.ts';
import { hoofLeg, pawLeg } from './animals-limbs.ts';
import { BIRD, birdLeg } from './animals-birds.ts';
import { culpeo } from './animals-wildlife.ts';

const chalk = '#FFF2CE', nose = '#30262B', rose = '#B6795F', sienna = '#C47339';

// A slim, high-shouldered camelid. A narrow fringe of longer hair
// follows the bend of the neck. The dark mask stops above the lips.
const guanaco:RigSpec = {
  size:.5, len:1.79, young:.46, female:.93,
  plan:{walk:'pacing',run:'gallop',eat:'graze',sleep:['sternal'],headDown:-.9,neckW:[.89,.11],
    neckMax:2.81,look:1.25,tail:'still',shy:.31,stride:1.1,
    pose(j,c) {
      if (c.observing === undefined) return;
      const t = c.observing, alert = Math.min(1, 2.8*Math.sin(t*Math.PI));
      const turn = alert*Math.sin(t*Math.PI*2);
      j.ry[j.at('neck')] += .38*turn;
      j.ry[j.rig.head] += .59*turn;
      j.rz[j.rig.head] += alert*(.17+.035*Math.cos(24*t));
    }},
  build(b) {
    const back='#A5512C', cream='#F4DEB9', ash='#65504A', cheek='#908071';
    b.part('torso',null,[0,.8,0],s=>{
      s.hull([[-.71,.888,.687,.086],[-.59,1.067,.584,.183],[-.38,1.115,.513,.225],
        [-.04,1.073,.506,.211],[.27,1.091,.456,.236],[.485,1.092,.482,.195],[.612,.98,.625,.099]],
        shade(back,sienna,chalk,39,112),{seg:10});
      s.stamp([[-.71,.898],[-.51,.782],[-.446,.636],[-.303,.602],[-.17,.455],[-.681,.45]],cream);
      if(s.fine)for(const z of [-1,1]) for(let i=0;i<8;i++){
        const x=-.36+.09*i;
        s.lock([x,.603,z*.141],[x-.066,.496+.019*Math.cos(i*3.2),z*.113],.083,[0,-.7,z],cream,chalk);
      }
    });
    b.part('neck','torso',[.45,.954,0],s=>{
      s.limb([[.351,.787,.222,.168],[.557,1.036,.188,.154],[.61,1.288,.127,.113],
        [.615,1.53,.106,.096],[.661,1.765,.096]],shade(back,sienna,cream,42,132),{seg:9});
      for(const z of [-1,1])for(let i=0;i<5;i++) {
        const y=1.125+.126*i, x=.698+.009*i;
        s.lock([x,y,z*.055],[x+.014,y-.16,z*.071],.095,[1,0,z*.6],cream,chalk);
      }
    });
    b.part('neck2','neck',[.658,1.716,0],s=>{
      s.limb([[.656,1.672,.096],[.67,1.79,.107],[.741,1.859,.116]],shade(ash,sienna,cream,60,119));
    });
    b.part('head','neck2',[.696,1.859,0],s=>{
      s.hull([[.548,1.95,1.824,.054],[.646,2.031,1.749,.136],[.797,1.996,1.752,.139],
        [.914,1.901,1.744,.082],[1.035,1.873,1.746,.075],[1.073,1.841,1.785,.048]],
        shade(ash,cheek,cream,66,122),{seg:10});
      s.stamp([[.61,1.813],[.738,1.834],[.886,1.777],[1.09,1.799],[1.063,1.73],[.73,1.715]],cream);
      s.stamp(stripe([[.752,1.947],[.835,1.935],[.933,1.856]],[.003,.018,0]),chalk);
      s.gaze(.797,1.887,.032,nose,{iris:'#8C5230',lid:ash}).gaze(.81,1.897,.007,'#FFFFFF');
      s.gaze(1.04,1.831,.012,nose);
      s.stamp(stripe([[.953,1.78],[1.005,1.775],[1.079,1.785]],[0,.006,.007]),ash);
    });
    b.pair('ear','head',[.654,1.974,.077],s=>{
      s.leaf([.658,1.957,.076],[.578,2.216,.168],.098,[1,0,.27],ash,rose,{broad:.48,cup:.03});
    },{chiral:true});
    b.part('tail','torso',[-.632,.932,0],s=>{
      s.limb([[-.606,.96,.057],[-.728,.885,.079],[-.774,.732,.065],[-.769,.641,.006]],bands(back,sienna,cream,chalk));
    });
    for(const front of [true,false])hoofLeg(b,front?'front':'hind',{
      x:front?.417:-.486,y:front?.796:.836,z:.122,k:front?.405:.381,top:front?.114:.147,
      arm:.071,bone:.033,hoof:.05,up:bands(sienna,sienna,cream),low:bands(cream,cream,ash),
    });
    b.muzzle=[1.067,1.775];
  }
};

// Swept ears, orange muzzle, a white belt just below a black rump.
// Powerful haunches lift clear of the fine front legs on the bound.
const mara:RigSpec = {
  size:.225,len:1.31,young:.41,
  plan:{walk:'diagonal',run:'bound',eat:'graze',sit:'dog',sleep:['sternal'],tail:'still',
    lift:1.24,headDown:-.42,shy:.62,look:1.19,heave:.035,
    pose(j,c) {
      if (c.observing === undefined) return;
      const t=c.observing, perk=Math.sin(Math.PI*t);
      j.rz[j.rig.head]+=.24*perk;
      j.ry[j.rig.head]-=.46*perk*Math.sin(t*7.2);
      for(const ear of ['earL','earR']) {
        const i=j.at(ear), d=j.rig.parts[i].side;
        j.rz[i]-=(.31+.19*Math.cos(t*23+d))*perk;
        j.ry[i]+=d*perk*(.48+.27*Math.cos(t*12+d));
      }
    }},
  build(b) {
    const gray='#837666', dark='#534945', rust='#D78C49', sand='#D5B187';
    b.part('torso',null,[-.034,.51,0],s=>{
      s.hull([[-.57,.546,.431,.105],[-.501,.719,.296,.218],[-.328,.807,.258,.235],
        [-.084,.793,.28,.213],[.143,.736,.271,.2],[.303,.662,.354,.13],[.343,.56,.417,.08]],
        shade(gray,sand,chalk,72,117),{seg:10});
      s.stamp([[-.586,.704],[-.36,.769],[-.289,.716],[-.399,.571],[-.579,.558]],dark);
      s.stamp([[-.57,.584],[-.393,.587],[-.28,.667],[-.36,.514],[-.57,.461]],chalk);
      if (s.fine) for(let i=0;i<16;i++){
        const x=-.385+.034*i;
        s.stamp(stripe([[x,.69-.042*Math.sin(i*3)],[x-.058,.64-.042*Math.sin(i*3)]],[.008,.001]),i%3?gray:sand);
      }
    });
    b.part('neck','torso',[.217,.554,0],s=>{
      s.limb([[.153,.513,.16],[.307,.621,.175],[.384,.797,.133]],shade(gray,rust,chalk,66,104));
    });
    b.part('head','neck',[.396,.779,0],s=>{
      s.hull([[.267,.862,.702,.083],[.385,.957,.608,.167],[.515,.927,.605,.144],[.659,.812,.636,.096],
        [.712,.766,.678,.082]],shade(gray,rust,chalk,50,121),{seg:10});
      s.stamp(blot(.516,.809,.067,9,.08,1.1,.85),sand);
      s.stamp(stripe([[.394,.745],[.573,.695],[.703,.709]],[.003,.043,.018]),chalk);
      s.gaze(.517,.808,.041,nose,{iris:'#7F512E',lid:dark}).gaze(.528,.821,.009,'#FFFFFF');
      s.stud([.7,.75,0],[1,.27,0],.035,.021,nose,{long:1.47});
      if (s.fine)for(const z of [-1,1])for(let k=0;k<4;k++)
        s.tube([[.632,.718+k*.006,z*.081],[.697,.671+k*.02,z*(.181+.021*k)]],[.002,.0007],chalk,3);
    });
    b.pair('ear','head',[.376,.909,.079],s=>{
      s.leaf([.385,.882,.083],[.187,1.237,.174],.146,[.91,.33,.44],gray,'#D39070',{broad:.64,cup:.04});
    },{chiral:true});
    b.part('tail','torso',[-.52,.549,0],s=>s.limb([[-.491,.601,.041],[-.585,.551,.049],[-.61,.469,.016]],bands(dark,gray,chalk)));
    pawLeg(b,'front',{x:.226,y:.48,k:.279,z:.109,top:.093,arm:.049,bone:.027,paw:.035,up:bands(sand,rust),
      low:bands(rust,sand,dark),toes:dark});
    pawLeg(b,'hind',{x:-.334,y:.536,k:.199,z:.125,top:.167,wide:.103,arm:.085,bone:.037,paw:.043,back:.16,foot:-.07,
      up:bands(gray,sand,rust),low:bands(rust,sand,dark),toes:dark});
    b.muzzle=[.697,.677];
  }
};

// A short, deep chest, sloping back and nearly hidden tail. Fawns
// lose their rows of white spots, and adult bucks grow two spikes.
const pudu:RigSpec = {
  size:.25,len:1.42,young:.38,female:.94,
  plan:{walk:'diagonal',run:'bound',eat:'browse',sleep:['sternal'],tail:'still',shy:.78,
    neckMax:2,headDown:-.57,look:1.32,stride:.88,
    pose(j,c) {
      if(c.observing === undefined) return;
      const t=c.observing, pause=Math.sin(t*Math.PI), sniff=.5+.5*Math.cos(48*t);
      j.rz[j.at('neck')]+=.26*pause;
      j.rz[j.rig.head]+=pause*(.102+.068*sniff);
      j.ry[j.rig.head]+=pause*.56*Math.cos(t*5.82);
    }},
  build(b){
    const young=b.v.young,buck=b.v.male&&!young, tag=young?'fawn':'';
    const russet=young?'#CD7837':'#974A26',chest='#D99453',back='#673521',leg='#4E3028';
    b.part('torso',null,[0,.54,0],s=>{
      s.hull([[-.597,.634,.475,.084],[-.526,.778,.313,.191],[-.35,.848,.277,.227],
        [-.081,.817,.258,.243],[.208,.774,.248,.223],[.367,.738,.287,.158],[.432,.648,.354,.088]],
        shade(back,russet,chest,34,137),{seg:10});
      s.stamp([[-.571,.642],[-.506,.53],[-.482,.357],[-.524,.324],[-.608,.501]],chest);
      if(young)for(let i=0;i<7;i++){
        const x=-.448+i*.104, y=.703-.069*(i/7);
        s.stamp(blot(x,y,.027,6,.13,1.22),chalk);
        if(i<6)s.stamp(blot(x+.05,y-.09,.02,5),chalk);
      }
    },{tag});
    b.part('neck','torso',[.303,.61,0],s=>s.limb([[.256,.486,.175],[.392,.686,.155,.127],
      [.486,.862,.122,.102]],shade(back,russet,chest,58,115)),{tag});
    b.part('head','neck',[.488,.859,0],s=>{
      s.hull([[.362,.951,.789,.088],[.47,1.032,.712,.149],[.587,.976,.696,.131],
        [.692,.869,.68,.093],[.771,.823,.702,.062]],shade(back,russet,chest,46,123),{seg:9});
      s.stamp(stripe([[.454,.91],[.552,.937],[.669,.859]],[.009,.027,.004]),chest);
      s.gaze(.566,.862,.043,nose,{iris:'#763A1F',lid:leg}).gaze(.582,.874,.009,'#FFF9EB');
      s.stud([.761,.784,0],[1,.25,0],.049,.025,nose,{long:1.32});
      if(buck)for(const z of [-1,1]){
        s.tube([[.482,.971,z*.062],[.45,1.055,z*.069],[.424,1.193,z*.079],[.427,1.237,z*.082]],
          [.038,.03,.018,.003],bands(leg,'#9C7647','#DBC89A'),6);
      }
    },{tag:buck?'buck':tag});
    b.pair('ear','head',[.411,.94,.093],s=>s.leaf([.434,.929,.082],[.305,1.09,.232],.171,
      [.89,.15,.364],back,'#D99462',{broad:.69,cup:.044}),{chiral:true});
    b.part('tail','torso',[-.539,.661,0],s=>s.limb([[-.516,.69,.049],[-.608,.616,.043],[-.609,.548,.014]],bands(russet,chest)),{tag});
    for(const front of [true,false])hoofLeg(b,front?'front':'hind',{
      x:front?.259:-.369,y:front?.483:.54,z:.123,k:front?.236:.203,top:front?.106:.144,arm:.064,
      bone:.032,hoof:.05,up:bands(russet,russet,leg),low:bands(leg,leg,nose),tag,
    });
    b.muzzle=[.764,.735];
  }
};

// Loose tips on the spotted wing spread for balance as the bird runs.
const rhea:RigSpec = {
  size:.35,len:1.46,young:.31,female:.92,
  plan:{...BIRD,bob:.097,neckW:[.885,.115],neckMax:3.06,stride:1.09,headDown:-.91,shy:.67,oneLeg:0,
    pose(j,c){
      const t=c.observing ?? 0, fan=Math.min(1,Math.sin(t*Math.PI)*2.65);
      const show=Math.max(c.p.wing,.78*c.run*c.mv,fan);
      j.rz[j.rig.head]-=.32*fan;
      for(const w of j.rig.wings){
        const dir=j.rig.parts[w].side;
        j.ry[w]=dir*show*(.79+fan*.61);
        j.rx[w]=-dir*show*(.48+.16*Math.cos(c.phase*6.28+t*28)+fan*.32);
        j.rz[w]=show*-.19;
      }
    }},
  build(b){
    const chick=b.v.young, cock=b.v.male&&!chick, tag=chick?'chick':cock?'male':'';
    const ash=chick?'#D8AE6D':cock?'#837667':'#A8997A', dark=chick?'#785539':'#574C43';
    const bone='#C19D69', pearl='#F9EBCB',bill='#6F604A';
    b.part('torso',null,[0,.919,0],s=>{
      s.hull([[-.582,1.012,.903,.07],[-.44,1.157,.702,.216],[-.215,1.246,.623,.299],
        [.074,1.256,.592,.294],[.327,1.136,.697,.232],[.486,1.034,.809,.084]],
        shade(dark,ash,pearl,42,116),{seg:10});
      if(chick)s.stamp(stripe([[-.45,1.075],[-.15,1.155],[.275,1.074]],[.006,.039,.012]),dark);
    },{tag});
    b.pair('wing','torso',[.263,1.079,.195],s=>{
      s.hull([[-.491,1.053,.951,.021],[-.29,1.177,.768,.074],[-.036,1.206,.728,.128],
        [.199,1.173,.776,.098],[.353,1.072,.933,.042]],shade(ash,ash,dark,46,119),
        {seg:9,z:[.177,.245,.235,.209,.148]});
      for(let k=0;k<9;k++){
        const t=k/8,x=-.35+.073*k,z=.299+.071*Math.sin(t*Math.PI)-.045*t;
        s.lock([x,.98,z-.051],[x-.137,.734-.052*Math.sin(t*3.14)+.035*Math.cos(k*3.4),z],
          .119,[0,-.18,1],ash,k%2?dark:pearl,true);
      }
      for(let row=0;row<(s.fine?3:2);row++)for(let i=0;i<(cock?6:4);i++){
        const x=-.334+i*(cock?.108:.143)+row*.042;
        s.stamp(blot(x,.895+.098*row+.016*Math.sin(i*5),.022,5,.15,1.12,.87),pearl,{side:1});
      }
    },{chiral:true,tag});
    b.part('tail','torso',[-.438,1.037,0],s=>{
      for(let i=-2;i<=2;i++)s.lock([-.414,1.084,i*.068],[-.727+.064*Math.abs(i),.854+.036*Math.cos(i*5),i*.088],
        .134,[-.46,.86,0],ash,i%2?pearl:dark,true);
    },{tag});
    b.part('neck','torso',[.362,.988,0],s=>{
      s.limb([[.239,.963,.183,.146],[.431,1.131,.109,.102],[.496,1.341,.064],[.51,1.502,.058]],
        shade(dark,ash,pearl,54,135),{seg:8});
    },{tag});
    b.part('neck2','neck',[.509,1.475,0],s=>{
      s.limb([[.51,1.448,.059],[.482,1.615,.054],[.504,1.764,.054],[.555,1.803,.062]],
        shade(dark,ash,pearl,46,106),{seg:8});
    },{tag});
    b.part('head','neck2',[.543,1.773,0],s=>{
      s.hull([[.469,1.835,1.74,.045],[.545,1.887,1.71,.083],[.622,1.859,1.722,.075],
        [.669,1.82,1.747,.05]],shade(dark,ash,pearl,65,109),{seg:9});
      s.stamp(stripe([[.5,1.829],[.591,1.843],[.66,1.806]],[.003,.013,.003]),pearl);
      s.gaze(.597,1.807,.026,nose,{iris:'#D7A33E'}).gaze(.606,1.815,.005,'#FFFFFF');
      s.limb([[.633,1.789,.031,.049],[.714,1.774,.027,.04],[.79,1.752,.008,.022]],bands(bone,bill),{seg:7});
    },{tag});
    birdLeg(b,{hip:[.002,.877,.125],ankle:[-.106,.422],sole:[.042,0],thigh:.145,shin:.065,bone:.029,
      toe:.168,up:bands(ash,pearl,bone),low:bone,feather:.5,tag});
    b.muzzle=[.785,1.738];
  }
};

export const PATAGONIA_RIGS:Record<typeof PATAGONIA_ANIMALS[number],RigSpec>={
  guanaco, patagonian_mara:mara, lesser_rhea:rhea, southern_pudu:pudu, culpeo,
};
