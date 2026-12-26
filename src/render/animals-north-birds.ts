// The long-necked birds carry two independently bending lengths of neck.
// The crane's red cap is bare skin. Young birds keep their cinnamon down.
import type { RigSpec } from './animals-motion.ts';
import { bands, blot, shade, stripe, type Shape, type V3 } from './animals-rig.ts';
import { BIRD, birdLeg, craneDance } from './animals-birds.ts';
import { pelt } from './animals-pelt.ts';

const ink='#26242C',pearl='#FFF8E8';

export const sandhill_crane:RigSpec={
  size:.313,len:1.243,young:.317,female:.92,wingspan:1.904,joinedNeck:true,
  plan:{
    ...BIRD,display:'dance',wade:true,bob:.089,neckW:[.774,.226],neckMax:3.11,headDown:-.893,sleep:['stork','tuck'],oneLeg:.43,shy:.324,
    pose:craneDance
  },
  build(b){
    const chick=b.v.young,tag=chick?'colt':'';
    const back=chick?'#B16A39':'#837E78',side=chick?'#CD8647':'#9D9B98',light=chick?'#EABE80':'#C7C7BE',
      throat=chick?'#F0C788':'#DFE0D7',leg=chick?'#644638':'#414044',burnt=chick?'#9E582E':'#9D6F52',
      slate=chick?'#C28347':'#655F60',bill=chick?'#824D35':'#353031';
    b.part('torso',null,[-.032,.771,0],s=>{
      s.hull([[-.452,.804,.711,.025],[-.317,.89,.655,.089],[-.181,.944,.586,.149],
        [.043,.948,.569,.167],[.221,.893,.624,.123],[.333,.806,.722,.064]],
        shade(back,side,light),{seg:9});
      if(chick)pelt(s,{n:51,long:.044,wide:.029,flow:()=>[-1,-.352,.04]});
    },{tag});
    b.part('tail','torso',[-.314,.78,0],s=>{
      for(let i=-3;i<=3;i++)s.lock([-.248,.792,.027*i],[-.535+.012*i*i,.661,.033*i],.099,[0,1,.18*i],side,slate,true);
    },{tag});
    b.pair('wing','torso',[.193,.852,.119],s=>{
      s.hull([[-.267,.847,.677,.026],[-.124,.93,.648,.063],[.056,.924,.655,.065],[.176,.878,.68,.053],[.238,.827,.737,.022]],
        shade(burnt,side,back),{z:[.147,.144,.143,.115,.098],seg:7});
      for(let i=0;i<8;i++){
        const x=-.126+i*.042,y=.803+.038*Math.sin(i*.42),z=.199-.0021*(i-3)**2;
        s.lock([x,y,z],[x-.164,y-.192+.038*Math.cos(i*.87),z+.008],.098,[.075,.21,1],
          i%3===2?burnt:side,i%2?back:slate,true);
      }
    },{chiral:true,tag});
    b.pair('hand','wing',[-.177,.821,.159],s=>{
      s.hull([[-.55,.688,.661,.012],[-.397,.824,.67,.034],[-.263,.902,.655,.065],[-.116,.871,.703,.038]],
        shade(back,side,slate),{z:[.087,.12,.123,.149],seg:6});
      // The drooping bustle behind a crane is a mass of long inner flight feathers.
      for(let i=0;i<10;i++){
        const f=i/9,x=-.34+.217*f,z=.111+.085*f;
        s.lock([x,.825+.045*f,z],[-.575+.281*f,.566-.049*Math.cos(f*3.8)+.06*Math.sin(i*6.47),z+.031],
          .11,[0,.3,1],i%3?back:side,i%2?slate:back,true);
      }
    },{chiral:true,tag});
    b.part('neck','torso',[.235,.788,0],s=>{
      s.limb([[.172,.741,.112,.09],[.286,.836,.088,.071],[.33,.97,.064,.054],
        [.326,1.079,.05,.043],[.292,1.191,.042,.036]],shade(back,side,light,48,121),{seg:7,caps:'none'});
      for(const z of [-.022,.022])s.lock([.389,.928,z],[.367,.755,z*1.41],.069,[.76,.28,13*z],side,light,true);
    },{tag});
    b.part('neck2','neck',[.292,1.185,0],s=>{
      s.limb([[.294,1.167,.042,.037],[.27,1.287,.039,.034],[.284,1.386,.04,.034],
        [.351,1.471,.049,.04]],(a,i)=>a<53?back:i<1?side:i===1?light:throat,{seg:7,caps:'none'});
    },{tag});
    b.part('head','neck2',[.349,1.464,0],s=>{
      const red=chick?back:'#BD3C2F';
      s.limb([[.302,1.453,.031,.029],[.34,1.486,.054,.049],[.397,1.494,.055,.047],
        [.443,1.487,.034,.034]],(a,i)=>a<51&&i>0?red:throat,{seg:8});
      if(!chick)s.stamp(stripe([[.326,1.509],[.358,1.528],[.399,1.511],[.446,1.508]],[.001,.018,.028,.026]),red);
      s.stamp(stripe([[.366,1.485],[.412,1.492],[.442,1.487]],[.003,.01,.013]),slate);
      s.gaze(.405,1.495,.0128,ink,{iris:chick?'#A26334':'#E99530',lid:'#4B342F'});
      s.limb([[.425,1.485,.019,.029],[.465,1.487,.018,.023],[.58,1.467,.011,.011],
        [.697,1.444,.002,.002]],shade('#847566',bill,ink),{seg:6});
      s.stamp(blot(.488,1.489,.005,7,.073,2.6,.586),ink);
    },{tag});
    b.part('jaw','head',[.438,1.47,0],s=>s.limb([[.408,1.465,.013,.021],[.468,1.463,.011,.017],
      [.586,1.45,.006,.011],[.686,1.44,.002,.002]],bill,{seg:5}),{tag});
    birdLeg(b,{hip:[.012,.704,.066],ankle:[-.041,.362],sole:[.001,0],thigh:.069,shin:.023,
      feather:.417,bone:.013,toe:.139,claws:true,up:bands(side,leg),low:leg,tag});
    b.muzzle=[.694,1.441];
  }
};

/** Layered vanes on the folded wing. Their central shafts give the row a
 * rhythm without drawing a hard outline around the whole bird. */
function primaries(s:Shape,light:string,edge:string){
  for(let i=0;i<8;i++){
    const f=i/7,y=.64-.096*f,z=.196+.031*Math.sin(Math.PI*f);
    s.foil([
      [[.04-.122*f,y+.067,z],[-.034-.114*f,y-.045,z],.009],
      [[-.186-.079*f,y+.069,z+.006],[-.269-.092*f,y-.009,z+.009],.013],
      [[-.418-.047*f,y+.022,z-.073],[-.506-.031*f,y-.041,z-.081],.011],
      [[-.604+.10*f,y-.026,z-.154],[-.618+.103*f,y-.037,z-.154],.004],
    ],[.04,.296,1],i%3===1?edge:light,edge);
  }
}

export const trumpeter_swan:RigSpec={
  size:.442,len:1.664,young:.326,female:.927,wingspan:2.181,joinedNeck:true,
  plan:{
    ...BIRD,display:'bow',walk:'waddle',run:'waddle',bob:.062,stride:1.066,neckW:[.61,.39],neckMax:3.23,headDown:-1.082,
    oneLeg:.035,shy:.293,look:1,waterline:.363,swimPitch:.007,airing:true,
    pose(j,c){
      const wet=1-c.dry,glide=wet*Math.sin(c.t*3.15+c.seed*7);
      j.oy[0]+=.011*glide;j.rx[0]+=.025*glide;
      j.rz[j.at('neck')]+=.071*glide;j.rz[j.at('neck2')]-=.045*glide;
      if(c.p.fan>.001){
        const beat=2.48*(c.displayTime??c.t)-(c.male?0:.67);
        const bow=c.p.fan*(.5-.5*Math.cos(beat));
        j.rz[j.at('neck')]-=.894*bow;
        j.rz[j.at('neck2')]+=.595*bow;
        j.rz[j.at('head')]-=.43*bow;
        j.rz[0]-=.11*bow;
        j.ry[j.at('neck')]=.11*Math.sin(beat)*c.p.fan;
      }
      if(c.act==='sleep'){
        j.ry[j.at('neck')]=1.174;
        j.ry[j.at('neck2')]=.594;
        j.rz[j.at('neck')]=.58;
        j.rz[j.at('neck2')]=-1.45;
        j.rz[j.at('head')]=-.834;
      }
      if(c.act==='roar')j.rz[j.at('jaw')]-=.238*c.p.jaw;
      for(const w of j.rig.wings){
        const side=j.rig.parts[w].side,k=c.p.wing*(c.act==='rear'?1.1:.66)*(1-c.p.fan)+c.p.fan*.219;
        j.ry[w]=side*1.218*k;
        j.rx[w]=-side*(.386+.417*Math.sin(c.t*7))*k;
        j.rz[w]=-.361*k;
      }
    }
  },
  build(b){
    const young=b.v.young,tag=young?'cygnet':'',snow=young?'#BCB3A2':'#FFFDF3',cream=young?'#AA9F8D':'#EFEFE9',
      shadeBlue=young?'#8D8274':'#D1D6DB',feet=young?'#524447':'#343037',bill=young?'#A47669':'#201E22';
    b.part('torso',null,[-.038,.49,0],s=>{
      s.hull([[-.601,.559,.477,.042],[-.455,.66,.387,.153],[-.217,.719,.29,.224],[.085,.705,.26,.219],
        [.29,.665,.315,.178],[.436,.589,.402,.089],[.469,.523,.479,.053]],shade(snow,cream,shadeBlue),{seg:10});
      if(young)pelt(s,{n:55,long:.053,wide:.052,flow:()=>[-1,-.42,.043],tint:.183});
    },{tag});
    b.part('tail','torso',[-.464,.544,0],s=>{
      s.limb([[-.438,.533,.087,.138],[-.567,.539,.065,.124],[-.713,.566,.013,.048]],
        shade(snow,cream,shadeBlue),{seg:7});
      for(let i=-3;i<=3;i++)s.lock([-.49,.574,.037*i],[-.748+.013*i*i,.565,.021*i],.087,[0,1,.192*i],snow,shadeBlue,true);
    },{tag});
    b.pair('wing','torso',[.252,.599,.128],s=>{
      s.hull([[-.49,.574,.49,.029],[-.275,.692,.438,.076],[-.047,.726,.418,.092],[.183,.676,.437,.067],[.325,.566,.49,.044]],
        shade(snow,cream,shadeBlue),{z:[.126,.16,.168,.149,.132],seg:8});
      if(s.fine)primaries(s,snow,cream);
      for(let i=0;i<9;i++){
        const x=.206-.044*i,y=.573+.13*Math.sin(.3+i*.308),z=.262-.003*(i-5)**2;
        s.lock([x,y-.05,z-.029],[x-.141,y+.01,z-.025],.083,[.12,.827,.694],cream,snow,true);
      }
    },{chiral:true,tag});
    b.part('neck','torso',[.341,.523,0],s=>s.limb([[.301,.475,.118,.123],[.411,.623,.099,.096],
      [.441,.78,.072,.07],[.421,.954,.06,.059],[.392,1.103,.056,.055]],
      shade(cream,snow,cream),{seg:9,caps:'none'}),{tag});
    b.part('neck2','neck',[.393,1.091,0],s=>s.limb([[.394,1.075,.057,.055],[.378,1.206,.051,.05],
      [.415,1.347,.053,.05],[.48,1.424,.067,.057]],shade(cream,snow,cream),{seg:9,caps:'none'}),{tag});
    b.part('head','neck2',[.477,1.42,0],s=>{
      s.limb([[.417,1.397,.039,.042],[.48,1.451,.086,.076],[.557,1.462,.084,.067],
        [.643,1.433,.053,.044]],shade(snow,snow,cream,51,145),{seg:9});
      s.stamp(stripe([[.539,1.466],[.594,1.458],[.626,1.447],[.674,1.423]],[.009,.039,.064,.053]),bill);
      s.gaze(.572,1.473,.0149,ink,{iris:'#664A39',lid:'#161419',tilt:.17});
      s.limb([[.585,1.45,.046,.058],[.663,1.419,.036,.037,.022],[.76,1.374,.023,.04,.014],
        [.815,1.35,.017,.034],[.833,1.34,.01,.011]],(a,i)=>a<47&&i>0?(young?'#986758':'#353037'):bill,{seg:8});
      s.stamp(blot(.706,1.413,.009,8,.074,1.624,.613),'#0D0F10');
      s.stamp(stripe([[.626,1.405],[.716,1.366],[.786,1.344],[.813,1.336]],[.002,.005,.005,.001]),'#CC684D');
    },{tag});
    b.part('jaw','head',[.619,1.418,0],s=>s.limb([[.598,1.409,.018,.035],[.691,1.37,.012,.035],
      [.766,1.341,.009,.031],[.818,1.329,.005,.021]],bill,{seg:5}),{tag});
    b.leg('hind',{hip:[-.058,.412,.104],knee:[-.128,.193,.104],sole:[-.031,0,.104],bend:1,tag,
      upper:s=>s.limb([[-.048,.448,.091],[-.078,.302,.074],[-.124,.196,.029,.024]],
        bands(cream,feet),{z:.104,seg:7,caps:'none'}),
      lower:s=>{
        s.limb([[-.125,.21,.026,.023],[-.099,.134,.022,.018],[-.032,.027,.021,.021]],feet,{z:.104,seg:5});
        s.foil([[[.112,.007,.017],[-.056,.019,.092],.004],[[.17,.006,.097],[-.064,.023,.102],.008],
          [[.127,.006,.187],[-.061,.016,.123],.004]],[0,1,0],feet);
        for(const z of [-1,0,1])s.jointed([[-.043,.026,.104],[.051,.016,.104+.052*z],[.182-.057*Math.abs(z),.009,.104+.092*z]],
          [.011,.008,.004],ink,5);
      }});
    b.muzzle=[.828,1.335];
  }
};


const copper='#9D6236',bronze='#6A4533',bronzeDark='#382D2D',rim='#DFB67C';
const rump:V3=[-.233,.456,0];

/** Eighteen barred rectrices in five overlapping sections. Each section
 * swings about the same joint at the base of the tail. The outer feathers
 * pass underneath the central ones when the turkey folds its tail. */
function fanFeather(s:Shape,i:number){
  const a=i*.157,r=.532-.05*(Math.abs(i)/8.5)**2;
  const at=(t:number,w:number,h=0):V3=>{
    const radius=r*t,offset=.049*w;
    return [rump[0]-radius*Math.cos(a)+offset*Math.sin(a),
      rump[1]-.0024*Math.abs(i)+h+.026*Math.sin(t*3.6),
      radius*Math.sin(a)+offset*Math.cos(a)];
  };
  const edges=[[.049,.09],[.386,.464],[.689,.85],[.813,.983],[.933,1],[.979,.811],[1,.219]];
  const colors=[bronzeDark,bronze,i%3?copper:'#875133',bronzeDark,rim,rim];
  const quill=(index:number,f:number)=>at(edges[index][0],f*edges[index][1],0);
  for(let k=1;k<edges.length;k++){
    if(!s.fine&&k===2)continue;
    const m=!s.fine&&k===3?1:k-1;
    s.sheet([[quill(m,-1),quill(k,-1),quill(k,1),quill(m,1)]],colors[k-1]);
  }
  if(s.fine){
    for(const side of [-1,1]){
      const h=side*.002;
      s.sheet([[at(.386,-.037,h),at(.689,-.039,h),at(.813,0,h),at(.689,.034,h),at(.386,.05,h)]],'#BE8957');
    }
  }
}

export const wild_turkey:RigSpec={
  size:.25,len:1.259,young:.327,female:.731,
  sitter(c){if(c.male){c.p.fan=1;c.mv=0;c.speed=0;}},
  plan:{
    ...BIRD,display:'fan',neckMax:2.363,bob:.217,walkNeck:-.07,runNeck:-.475,shy:.369,headDown:-.91,
    pose(j,c){
      const train=j.at('train');
      if(train<0)return;
      const p=c.p,fan=p.fan,ease=fan*fan*(3-2*fan);
      j.rz[train]=.143-1.59*ease;
      j.ry[train]=.036*Math.sin(c.t*7.116)*ease;
      for(const z of [-1,1]){
        const side=z>0?'R':'L';
        j.ry[j.at('fanInner'+side)]=-z*.446*(1-ease);
        j.ry[j.at('fanOuter'+side)]=-z*.978*(1-ease);
        const wing=j.at('wing'+side);
        j.rz[wing]+=.573*ease;
        j.ry[wing]+=z*.246*ease;
      }
      if(c.act==='roar'){
        const gobble=p.jaw*(.5+.5*Math.cos(28*c.t));
        j.rz[j.at('jaw')]-=.17*gobble;
        j.rz[j.at('head')]+=.128*gobble;
      }
    }
  },
  build(b){
    const poult=b.v.young,tom=b.v.male&&!poult,tag=poult?'poult':tom?'tom':'hen';
    const breast=poult?'#D9AC67':tom?'#34413E':'#665750',down=poult?'#EFCA8A':tom?'#403736':'#89745D',
      back=poult?'#B07742':tom?'#59382E':'#82624C',leg=poult?'#C5894C':'#A66257',skin=poult?down:tom?'#9CBBCD':'#806867',
      red=poult?'#AD653A':tom?'#C43834':'#9C6862';
    b.part('torso',null,[-.05,.419,0],s=>{
      s.hull([[-.34,.473,.386,.047],[-.234,.562,.305,.124],[-.051,.626,.22,.178],[.106,.638,.219,.176],
        [.243,.61,.297,.144],[.311,.532,.407,.098],[.332,.467,.422,.047]],
        (a,i)=>a<49?back:a>126?down:i>2?breast:bronze,{seg:9});
      if(poult){
        s.stamp(stripe([[-.309,.462],[-.17,.498],[.077,.523],[.256,.49]],[.003,.027,.022,0]),bronze);
        pelt(s,{n:43,long:.046,wide:.043,flow:()=>[-1,-.363,0]});
      }else{
        for(let i=0;i<4;i++){
          const y=.328+.051*i;
          s.stamp(stripe([[.055,y+.03],[.147,y],[.237,y-.007],[.341,y+.061]],[.002,.008,.012,.005]),tom?copper:'#BF976C');
        }
      }
      if(tom)s.limb([[.307,.417,.023,.021],[.33,.303,.015,.019],[.281,.164,.006,.008]],ink,{seg:5});
    },{tag});
    if(tom){
      b.part('train','torso',rump,s=>{for(const i of [-1.5,-.5,.5,1.5])fanFeather(s,i);},{tag});
      b.pair('fanInner','train',rump,s=>{for(const i of [2.5,3.5,4.5])fanFeather(s,i);},{chiral:true,tag});
      b.pair('fanOuter','train',rump,s=>{for(const i of [5.5,6.5,7.5,8.5])fanFeather(s,i);},{chiral:true,tag});
    }else{
      b.part('tail','torso',rump,s=>{
        s.limb([[-.249,.492,.077,.088],[-.421,.471,.047,.122],[-.556,.46,.026,.108],
          [-.643,.464,.018,.089],[-.67,.463,.009,.071]],poult?back:bands(back,bronze,bronzeDark,rim),{seg:6});
      },{tag});
    }
    b.pair('wing','torso',[.129,.519,.137],s=>{
      s.hull([[-.356,.434,.386,.021],[-.169,.556,.339,.052],[-.06,.591,.322,.064],
        [.103,.581,.369,.059],[.175,.489,.433,.021]],shade(back,poult?down:bronze,breast),{z:[.101,.145,.173,.145,.122],seg:7});
      const count=s.detail>1?8:6;
      for(let i=0;i<count;i++){
        const f=i/(count-1),z=.199+.027*Math.sin(3.14*f)-.044*f;
        const point=(k:number,v:number):V3=>[.116-.127*f-.272*k,.447-.11*f-.081*k+.056*v,z-.043*k];
        s.foil([[point(0,.544),point(0,-.452),.008],[point(.633,.772),point(.633,-.579),.009],
          [point(1,-.086),point(1,-.493),.005]],[0,.21,1],poult?down:i%2?bronzeDark:ink);
        if(!poult)for(let q=0;q<4;q++){
          const t=.232+.153*q;
          const edge=(u:number,v:number)=>{const p=point(u,v);p[2]+=.013;return p;};
          s.sheet([[edge(t,-.39),edge(t+.049,-.358),edge(t-.053,.528),edge(t-.101,.528)]],pearl);
        }
      }
      for(let k=0;k<6;k++){
        const x=.091-.039*k,y=.524+.017*Math.sin(k);
        s.lock([x,y,.192],[x-.113,y-.091,.218-.0016*k*k],.119,[0,.262,1],back,poult?down:k%2?breast:copper,true);
      }
    },{chiral:true,tag});
    b.part('neck','torso',[.182,.546,0],s=>{
      s.limb([[.166,.483,.129,.115],[.241,.593,.093,.072],[.258,.668,.063,.054],
        [.284,.758,.046,.042],[.329,.821,.041,.037]],
        (a,i)=>i===0?breast:i===1?(tom?bronzeDark:back):i===2?red:skin,{seg:7,caps:'none'});
      if(tom){
        s.limb([[.316,.763,.024,.029],[.343,.661,.046,.044],[.308,.545,.019,.022]],red,{seg:6});
        for(const z of [-1,1])s.tube([[.308,.749,z*.035],[.302,.676,z*.064],[.269,.619,z*.052]],[.011,.022,.008],'#A32829',5);
      }
    },{tag});
    b.part('head','neck',[.326,.811,0],s=>{
      s.limb([[.278,.804,.036,.038],[.333,.84,.062,.06],[.389,.843,.049,.047],[.422,.829,.03,.03]],
        (a,i)=>tom&&a<44?pearl:skin,{seg:8});
      if(poult)s.stamp(stripe([[.289,.865],[.363,.851],[.399,.856]],[.014,.021,.003]),bronze);
      s.gaze(.379,.851,.014,ink,{iris:'#966338',lid:'#3D2826'});
      s.limb([[.393,.834,.025,.024],[.433,.831,.02,.021],[.467,.813,.007,.007],[.468,.801,.003,.002]],
        bands('#D69C5B',rim,'#794938'),{seg:6});
      if(tom)s.limb([[.384,.871,.018,.02],[.423,.857,.019,.021],[.431,.816,.012,.014],
        [.407,.748,.012,.011],[.392,.712,.005,.007]],red,{z:[0,.012,.024,.035,.039],seg:5});
    },{tag});
    b.part('jaw','head',[.392,.824,0],s=>s.limb([[.367,.813,.014,.026],[.408,.81,.011,.021],[.46,.805,.003,.008]],
      '#CB9456',{seg:5}));
    birdLeg(b,{hip:[.004,.326,.086],ankle:[-.048,.155],sole:[.023,0],thigh:.092,shin:.062,feather:.604,
      bone:.015,toe:.101,claws:true,up:bands(down,leg),low:leg,tag});
    b.muzzle=[.471,.804];
  }
};
