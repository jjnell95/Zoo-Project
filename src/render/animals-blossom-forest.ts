import { bands, blot, nosePad, shade, stripe, type Shape } from './animals-rig.ts';
import type { RigSpec } from './animals-motion.ts';
import { fingers } from './animals-river-monkeys.ts';
import { pawLeg } from './animals-limbs.ts';
import { pelt } from './animals-pelt.ts';

const coal='#221C21',black='#332A29',ivory='#FFEAC5';

export const tanuki:RigSpec={
  size:.22,len:.82,young:.398,female:.96,
  plan:{run:'bound',sit:'haunch',eat:'hold',sleep:['curl','side'],tail:'sway',tailUp:.52,
    tailRun:.51,look:1.17,headDown:-.51,walkNeck:-.09,sentry:.28,
    pose(j,c){
      const t=c.observing??0,sniff=Math.sin(Math.PI*t);
      j.rz[j.at('neck')]+=.46*sniff;
      j.rz[j.rig.head]+=sniff*(.27+.068*Math.sin(t*46));
      j.ry[j.rig.head]+=sniff*.54*Math.sin(9*t);
      j.rx[j.rig.head]-=.25*sniff;
      j.ry[j.at('tail')]+=.54*sniff*Math.sin(16*t);
    }},
  build(b){
    const pup=b.v.young,tag=pup?'pup':'adult',back=pup?'#504038':'#644939',tan=pup?'#8E694D':'#BD915D',
      pale=pup?'#D1A272':'#DEBD82',leg='#3E302B',guard=pup?'#80614C':'#A17C58';
    b.part('torso',null,[0,.291,0],s=>{
      s.hull([[-.345,.333,.224,.061],[-.282,.421,.155,.143],[-.154,.479,.145,.184],
        [.008,.47,.141,.179],[.133,.471,.128,.163],[.243,.427,.171,.129],[.274,.353,.25,.085]],
        (a,i)=>a<41?back:a>131?leg:i>=4?black:tan,{seg:10,soft:14});
      pelt(s,{n:82,close:218,both:true,long:.076,wide:.054,seed:42,flow:(x,y)=>[-.63,y>.4?-.18:-.79,.03],
        tint:.36,hang:.21,lift:.26});
    },{tag});
    b.part('neck','torso',[.169,.312,0],s=>{
      s.limb([[.135,.286,.148,.128],[.198,.357,.161,.148],[.263,.399,.135,.135],[.312,.411,.101,.085]],
        shade(guard,black,leg,52,143),{seg:8});
    },{tag});
    b.part('head','neck',[.292,.403,0],s=>{
      s.hull([[.165,.463,.344,.075],[.233,.529,.287,.142],[.307,.542,.26,.166],
        [.387,.497,.283,.126],[.437,.433,.302,.084],[.486,.392,.317,.051]],
        shade(tan,pale,ivory,48,112),{seg:11});
      s.stamp(stripe([[.17,.409],[.249,.378],[.328,.392],[.389,.402],[.451,.369],[.481,.365]],
        [.025,.06,.058,.051,.027,.008]),black);
      s.stamp(blot(.383,.394,.051,11,.07,1.04,1.03),coal,{eps:.0014});
      s.stamp(stripe([[.255,.428],[.31,.457],[.376,.453],[.42,.431]],[.003,.016,.016,.002]),ivory);
      s.stamp(stripe([[.203,.316],[.303,.303],[.371,.333],[.429,.35]],[.01,.025,.02,.002]),ivory);
      s.orb(.389,.403,.118,pup?.031:.026,[.44,.07,.89],'#874B28',coal,.66,.41);
      nosePad(s,.483,.361,.033);
      for(const z of [-1,1]){
        for(let k=0;k<7;k++){
          const f=k/6;
          s.lock([.293,.451-.135*f,z*(.15-.029*f)],[.169+.032*f,.451-.197*f,z*(.169+.012*Math.sin(f*4))],
            .057,[.38,.21-f*.5,z],k<1?tan:k<5?black:ivory,k<5?coal:pale);
        }
        if(s.fine)for(let k=0;k<3;k++)
          s.tube([[.453,.343+.009*k,.069*z],[.438-.018*k,.346+.017*k,z*.174]],[.0014,.0002],ivory,3);
      }
    },{tag});
    b.pair('ear','head',[.255,.491,.097],s=>{
      s.leaf([.258,.457,.073],[.217,.592,.15],.14,[.93,.16,.4],back,black,{cup:.041,broad:.61});
      s.leaf([.267,.475,.082],[.233,.567,.14],.089,[.93,.16,.4],pale,guard,{cup:.026,broad:.54});
    },{chiral:true,tag});
    b.part('tail','torso',[-.281,.345,0],s=>{
      s.limb([[-.268,.34,.063],[-.361,.303,.079],[-.444,.228,.09],[-.529,.184,.071],[-.601,.161,.021]],
        bands(back,guard,tan,black),{seg:8});
      pelt(s,{n:37,close:76,both:true,seed:5,long:.069,wide:.05,flow:()=>[-1,-.31,.02]});
    },{tag});
    pawLeg(b,'front',{x:.188,y:.299,k:.121,z:.093,top:.091,arm:.056,bone:.029,paw:.035,toe:1.89,
      up:bands(leg,black),low:coal,toes:black,tag});
    pawLeg(b,'hind',{x:-.202,y:.315,k:.115,z:.107,top:.121,arm:.067,bone:.032,paw:.037,
      up:bands(tan,back,leg),low:coal,toes:black,tag});
    b.muzzle=[.489,.322];
  }
};

/** Short blue muzzle set inside a long golden ruff. The limbs end in
 * separate hand joints for the same knots the troop uses in the simulation. */
export const golden_snub_nosed_monkey:RigSpec={
  size:.302,len:1.23,young:.371,female:.816,
  plan:{walk:'diagonal',run:'bound',stride:1.12,walkNeck:-.02,runNeck:-.114,eat:'hold',hand:[.331,.307,.028],
    palm:[.067,-.02,-.009],sit:'squat',rear:.751,tuck:.154,squat:['groom','enrich'],sleep:['huddle','side'],
    headDown:-.47,tail:'sway',tailRest:.14,tailRun:.16,tailUp:.42,heave:.021,look:1.31,shy:.41,
    voice:'howl',grip:[.032,.026],erect:1.1,neckMax:1.36,oneLeg:0,
    carry:{at:[-.055,.601,.016],how:'back',mine:[0,.224,0]},
    pose(j,c){
      const call=c.act==='roar'?c.p.jaw:0;
      j.rz[j.rig.head]+=.31*call;
      j.rz[j.at('jaw')]-=.09*call;
      j.ry[j.at('tail')]+=.08*Math.sin(2.4*c.t+.63*c.seed);
    }},
  build(b){
    const infant=b.v.young,male=b.v.male&&!infant,tag=infant?'infant':male?'male':'female',
      gold=infant?'#C69A74':'#F8AE39',apricot=infant?'#BD835D':'#D36D18',dark=infant?'#78605F':male?'#8E4820':'#88614F',
      tips=infant?'#F0CD97':'#FFE788',face=infant?'#B1C6CE':'#75BBD9',mouth='#496377',skin='#523A32';
    b.part('torso',null,[0,.401,0],s=>{
      s.hull([[-.345,.496,.334,.056],[-.239,.567,.248,.142],[-.123,.602,.209,.17],
        [.041,.605,.187,.18],[.184,.592,.226,.17],[.275,.539,.313,.109],[.308,.477,.373,.069]],
        shade(dark,apricot,tips,51,104),{seg:9});
      pelt(s,{n:62,close:138,seed:721,both:true,long:male?.132:.088,wide:.075,
        keep:(x,y)=>y>.263,flow:()=>[-.55,-1,.12],hang:.28,lift:.195,tint:.24});
    },{tag});
    b.part('neck','torso',[.201,.473,0],s=>{
      s.limb([[.122,.42,.159,.126],[.237,.502,.186,.161],[.3,.562,.143,.126],[.353,.594,.092]],
        shade(apricot,gold,tips,59,129),{seg:8});
    },{tag});
    b.part('head','neck',[.304,.562,0],s=>{
      s.hull([[.181,.631,.497,.054],[.254,.71,.428,.13],[.327,.744,.408,.158],
        [.395,.709,.431,.138],[.449,.668,.473,.099]],shade(apricot,gold,tips,46,115),{seg:10});
      s.hull([[.347,.638,.477,.094],[.407,.685,.454,.122],[.446,.667,.471,.118],
        [.471,.621,.476,.101],[.498,.569,.496,.064]],shade('#A6D6E6',face,'#9DD4E1',43,124),{seg:9});
      for(const z of [-1,1]){
        s.stud([.274,.583,.147*z],[-.28,0,z],.045,.026,skin,{sides:8});
        s.stud([.276,.583,.165*z],[-.28,0,z],.029,.013,'#A87761',{sides:7});
        for(let i=0;i<8;i++){
          const f=i/7,x=.431-.131*f,y=.602+.123*f,z0=(.119+.028*f)*z;
          s.lock([x,y,z0],[x-.064,(male?.336:.405)+.172*f,z0+.026*z],
            .068,[.52,.065,z],i%2?apricot:gold,i%3?gold:tips);
        }
        for(let i=0;i<3;i++)s.lock([.42-.022*i,.66+.012*i,.073*z],
          [.305-.043*i,.766-.016*i,.107*z],.086,[.47,1,.43*z],gold,apricot);
        s.jointed([[.476,.638,.022*z],[.457,.653,.07*z],[.424,.628,.112*z]],
          [.011,.019,.008],tips,6);
        s.stud([.5,.561,.014*z],[.89,.396,.15*z],.009,.004,mouth,{long:1.4,sides:7});
      }
      s.orb(.466,.604,.068,infant?.03:.023,[.82,.08,.53],'#8B4B1C',coal,.73,.44);
      s.limb([[.435,.526,.05,.076],[.48,.532,.034,.059],[.495,.553,.019,.031]],
        shade(face,'#9CCDD5',mouth),{seg:7});
      s.stamp(stripe([[.437,.501],[.474,.506],[.498,.511]],[.002,.005,.004]),mouth);
    },{tag});
    b.part('jaw','head',[.416,.497,0],s=>s.limb([[.377,.488,.045,.067],[.448,.478,.031,.072],
      [.491,.495,.016,.041]],shade(mouth,face,ivory),{seg:7}),{tag});
    b.part('tail','torso',[-.27,.467,0],s=>{
      s.limb([[-.247,.463,.057],[-.398,.427,.045],[-.53,.284,.041],
        [-.658,.177,.041],[-.781,.135,.038],[-.892,.139,.033],[-.964,.214,.031],
        [-.942,.286,.018]],bands(dark,dark,apricot,apricot,gold,gold,tips),{seg:6,caps:'end'});
    },{tag});
    for(const side of ['front','hind'] as const){
      const arm=side==='front',hx=arm?.186:-.207,ex=arm?.104:-.086,ax=arm?.203:-.204,
        y=arm?.418:.432,ey=.234,z=arm?.121:.132,w=z*1.11;
      const hand=(s:Shape)=>fingers(s,ax,w,1.07,skin);
      b.leg(side,{hip:[hx,y,z],knee:[ex,ey,w],ankle:arm?[ax,.037,w]:undefined,pad:arm?undefined:.034,
        sole:[ax+.021,0,w],bend:arm?1:-1,chiral:true,tag,
        upper:s=>{
          s.limb([[hx-.009,y+.076,.076,.077],[hx,y-.012,arm?.11:.127,.091],
            [ex,ey+.044,arm?.071:.084,arm?.067:.086],[ex,ey-.025,.055,.042]],
            bands(apricot,gold,gold),{seg:7,z:[z*.47,z,w,w],maxBends:1});
        },
        lower:s=>{
          s.limb([[ex,ey+.037,.048],[ex,ey-.007,.06],[(ax+ex)*.5,.134,.053],
            [ax,.064,.039],[ax,.024,.033]],bands(gold,gold,tips,skin),{seg:6,z:w});
          if(!arm)hand(s);
        },foot:arm?hand:undefined});
    }
    b.muzzle=[.491,.501];
  }
};
