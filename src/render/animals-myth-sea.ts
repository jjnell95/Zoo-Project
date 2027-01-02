import type { RigSpec } from './animals-motion.ts';
import { afloat, wing } from './animals-marine.ts';
import { bands, blot, DOE, shade, stripe, type Shape, type Slice, type V3 } from './animals-rig.ts';
import { profile, side, up } from './animals-paleo.ts';

const blue='#152848',pearl='#FCF2D2',deep='#162134',foam='#74E4DC',gold='#FFB222';
const ink='#28143C',grape='#63328F',mauve='#9C498C',coral='#F1717E',sucker='#FFBB88';
const armNames=['upper','sweep','coil','trailing'] as const;
const arms:V3[][]=[
  [[.298,.206,.179],[.84,.54,.319],[1.28,.88,.621],[1.78,1.067,1.015],[2.255,1.003,1.241],
    [2.493,.746,1.323],[2.416,.431,1.357],[2.168,.396,1.331],[2.13,.566,1.292]],
  [[.326,.09,.323],[.642,.199,.606],[.938,.229,1.161],[1.359,.215,1.626],
    [1.892,.111,1.916],[2.21,-.182,2.161],[2.186,-.468,2.329],[1.893,-.492,2.394],[1.773,-.314,2.257]],
  [[.276,-.168,.336],[.629,-.398,.589],[1.039,-.655,.789],[1.426,-.901,1.044],
    [1.619,-1.085,1.288],[1.487,-1.248,1.579],[1.159,-1.213,1.637],[.999,-1.022,1.552],[1.118,-.982,1.421]],
  [[.087,-.301,.117],[.214,-.512,.613],[.056,-.629,1.044],[-.289,-.494,1.468],
    [-.59,-.144,1.749],[-.892,.12,1.854],[-1.139,.073,1.83],[-1.298,-.23,1.687],[-1.171,-.386,1.577]],
];
function tentacle(s:Shape,k:number){
  const path=arms[k];
  s.tube(path,[.252,.249,.194,.166,.137,.094,.072,.048,.009],
    (_,i)=>i>5?coral:i<2?grape:mauve,5,3);
  // Suction discs diminish toward the curl. Keep the dots pale so the
  // undersides read even below the dark surface in a deep tank.
  for(let i=1;i<7;i+=s.fine?1:2){
    const [x,y,z]=path[i],r=.256-.029*i;
    const a:V3=[x+.48*r,y-.652*r,z+.413*r],n:V3=[.452,-.697,.527];
    s.stud(a,n,r*.532,.061,sucker,{sides:6});
    if(s.detail>1)s.stud([a[0]+.028,a[1]-.041,a[2]+.029],n,r*.287,.026,grape,{sides:5});
  }
}

export const kraken:RigSpec={
  size:2.64,len:6.014,young:.273,female:1.024,
  sitter:c=>{c.phase=.391;c.p.roll=.077;c.mv=.41;},
  plan:afloat({restOnLimbs:true,axis:'none',stride:1.19,idle:.256,amp:0,limber:.593},{
    pose(j,c){
      const t=c.observing??0,open=Math.sin(Math.PI*t),breathe=2*Math.PI*c.phase,
        catchUp=open*Math.sin((t-.12)*2*Math.PI);
      j.rx[0]+=.179*open*Math.sin(10*t);
      j.rz[0]+=.114*open;
      j.sy[0]=1+.023*Math.sin(breathe);
      j.sz[0]=1+.052*Math.sin(breathe+.258);
      armNames.forEach((name,k)=>{
        for(const w of j.rig.duos.get(name)!){
          const d=j.rig.parts[w].side,p=breathe-k*1.17+d*.421;
          j.ry[w]=d*(.167*Math.cos(p)+.373*c.mv-.476*catchUp);
          j.rx[w]=d*(.196*Math.sin(p)+open*(k-1.5)*.251);
          j.rz[w]=.124*Math.sin(p-.263)+.184*open*Math.sin(t*12+k);
        }
      });
      for(const w of j.rig.duos.get('club')!){
        const d=j.rig.parts[w].side,p=breathe+.326*d;
        j.ry[w]=d*(.167*Math.cos(p)-.64*catchUp-.034);
        j.rz[w]=.211*Math.sin(p)+open*.306;
        j.sx[w]=1+.166*open;
      }
      for(const w of j.rig.duos.get('tip')!){
        const d=j.rig.parts[w].side;
        j.ry[w]=d*(.142*Math.cos(breathe-.716)-.406*catchUp+.273*open);
        j.rz[w]=.277*Math.sin(breathe-.483)+.277*open;
      }
      wing(j,'fin',.23*Math.sin(breathe),.08,0);
    },
  }),
  build(b){
    const young=b.v.young,tag=young?'spawn':b.v.male?'titan':'queen',spots=young?'#FFDD92':b.v.male?foam:'#8CCFFF';
    b.part('torso',null,[-.334,.057,0],s=>{
      s.hull([[-2.373,.712,.307,.143],[-2.132,1.062,-.048,.428],[-1.604,1.253,-.41,.621],
        [-1.051,1.136,-.572,.811],[-.686,.899,-.587,.761],[-.493,.723,-.456,.613],[-.147,.663,-.524,.702],
        [.194,.531,-.537,.578],[.599,.335,-.393,.388],[.772,.194,-.212,.251]],
        (a,i)=>i===4?mauve:i>4?a<54?grape:ink:a<43?ink:a<116?grape:mauve,{seg:9,maxBends:1});
      s.stamp(stripe([[-2.308,.578],[-1.815,.782],[-1.18,.733],[-.763,.44]],[.002,.051,.058,.007]),mauve);
      for(let i=0;i<10;i+=s.detail>1?1:2){
        const x=-2.158+.142*i,y=.342+.164*Math.sin(4.681*i);
        s.stamp(blot(x,y,.054+.028*Math.cos(i),7,.044),i%3?spots:coral);
      }
      if(s.detail>1)s.stamp(blot(.007,.121,.361,10,.037,1.028,.936),'#9C4082');
      s.gaze(.014,.112,young?.276:.236,deep,{iris:gold,lid:ink,tilt:-.271});
      for(const d of [-1,1]){
        s.tube([[.327,.204,.468*d],[.161,.383,.589*d],[-.15,.524,.661*d],
          [-.487,.713,.736*d]],[.043,.139,.116,.016],bands(grape,mauve,coral),4,2);
        for(let k=0;k<4;k++){
          const x=-.826-.293*k;
          s.jointed([[x,.845,.304*d],[x-.142,1.166,.348*d],[x-.29,1.417,.514*d]],
            [.151,.121,.002],k%2?grape:mauve,5);
        }
      }
    },{tag});
    b.pair('fin','torso',[-1.371,.313,.458],s=>s.foil([
      [[-.93,.286,.373],[-2.273,.453,.133],.071],[[-1.263,.542,.84],[-2.537,.54,.629],.057],
      [[-1.848,.716,1.292],[-2.601,.721,.976],.032],[[-2.326,.779,1.451],[-2.492,.745,1.338],.009]],
      up,[ink,grape,coral],[grape,mauve,coral]),{chiral:true});
    armNames.forEach((name,k)=>b.pair(name,'torso',arms[k][0],s=>tentacle(s,k),{chiral:true}));
    b.pair('club','torso',[.417,-.112,.161],s=>{
      s.tube([[.289,-.071,.134],[.788,-.184,.238],[1.264,-.389,.339],
        [1.741,-.526,.461],[2.189,-.474,.479],[2.693,-.251,.519]],
        [.156,.167,.124,.094,.097,.131],bands(grape,mauve,mauve,coral,coral),4,2);
    },{chiral:true});
    b.pair('tip','club',[2.574,-.296,.506],s=>{
      s.tube([[2.511,-.338,.5],[2.894,-.139,.513],[3.216,-.07,.564],
        [3.478,-.153,.661],[3.552,-.393,.819],[3.399,-.536,.942],[3.239,-.451,.929]],
        [.109,.195,.206,.162,.113,.073,.008],bands(coral,mauve,grape,mauve,coral,sucker),4,3);
      for(let i=0;i<5;i+=s.fine?1:2)s.stud([2.808+.133*i,-.247+.056*Math.sin(i*.949),.627+.034*i],
        [.11,-.511,.711],.079,.051,sucker,{sides:6});
    },{chiral:true});
    b.muzzle=[.784,-.16];
  }
};

// A sea horse of legend. Two jointed forelegs prance independently
// while the forked fluke makes a continuous swimming stroke.
const azure='#287FAB',lagoon='#159992',mint='#72DBCA',dew='#D7FDEB',keel='#465E9B';
const horse:Slice[]=[
  [-1.769,-.311,-.561,.095],[-1.437,-.409,-.674,.123],[-1.111,-.31,-.704,.172],
  [-.872,-.136,-.682,.246],[-.506,.111,-.523,.288],[-.174,.349,-.414,.329],
  [.182,.512,-.346,.351],[.48,.591,-.267,.38],[.735,.519,-.096,.284],[.872,.47,.117,.21],
];
const hippoBody=profile(horse,(a,i)=>a<39?keel:a<78?azure:a<117?i<5?lagoon:mint:dew,{seg:11,soft:13});
function platelets(s:Shape,first:number,last:number){
  hippoBody(s,first,last);
  for(let i=first;i<Math.min(last,6);i++){
    const [x,y,b]=horse[i],[end,h,l]=horse[i+1],r=(y-b)*.087;
    const mid=(y+b+h+l)/4;
    for(let k=0;k<(s.detail>1?4:s.fine?3:2);k++){
      const v=(k%2===0?.188:.661);
      s.stamp(blot(x+(end-x)*v,mid+r*(k*1.423-.337),r,7,.016,1.262,.936),k%2?mint:dew);
    }
  }
}
export const hippocampus:RigSpec={
  size:1.218,len:4.12,young:.401,female:.924,continuous:true,
  sitter:c=>{c.phase=.268;c.p.roll=.083;c.mv=.418;},
  plan:afloat({restOnLimbs:true,axis:'up',stride:1.313,idle:.389,amp:.247,limber:1.132},{
    pose(j,c){
      const t=c.observing??0,show=Math.sin(Math.PI*t),phase=2*Math.PI*c.phase+4*Math.PI*t;
      j.rz[0]+=.316*show;
      j.rz[j.at('neck')]+=.166*show+.061*Math.sin(phase);
      j.rz[j.rig.head]-=.227*show;
      j.ry[j.rig.head]+=.36*Math.sin(7*t)*show;
      for(const i of j.rig.duos.get('paddle')!){
        const d=j.rig.parts[i].side,w=j.at(d===1?'hoofR':'hoofL'),cycle=Math.sin(phase)*d;
        j.rz[i]=.291+.252*cycle+.567*show*(1+.467*cycle);
        j.rz[w]=-.437-.221*cycle-.473*show*(1+.527*cycle);
        j.ry[i]=-d*(.106+.094*show);
      }
      wing(j,'fin',.151*Math.cos(phase),-.171+.171*Math.sin(phase),-.116);
    },
  }),
  build(b){
    const foal=b.v.young,tag=foal?'foal':'adult';
    b.part('torso',null,[0,0,0],s=>{
      platelets(s,4,9);
      s.stamp(stripe([[-.419,-.252],[-.073,-.126],[.249,-.043],[.504,.091]],[.003,.043,.026,.003]),gold);
      s.fin([[[.061,.412,0],[-.441,.033,0],.044],[[-.226,.51,0],[-.563,.172,0],.026],
        [[-.412,.498,0],[-.641,.219,0],.009]],side,[keel,azure,foam],9);
    });
    b.part('neck','torso',[.543,.212,0],s=>{
      s.limb([[.298,.054,.382,.294],[.536,.374,.32,.284],[.636,.765,.264,.229],
        [.817,1.007,.229,.178],[1.024,1.061,.148,.134]],shade(azure,mint,dew,58,127),{seg:9});
      const n=foal?.524:1;
      for(let i=0;i<9;i++){
        const f=i/8,x=.826-.547*Math.sqrt(f),y=1.163-.769*f;
        s.fin([[[x+.088,y-.104,0],[x-.094,y-.247,0],.06],
          [[x-.151*n,y+.176*n,0],[x-.389*n,y+.031*n,0],.041],
          [[x-.338*n,y+.326*n,0],[x-.403*n,y+.261*n,0],.003]],side,[i%2?keel:lagoon,i%2?foam:gold],4);
      }
    },{tag});
    b.part('head','neck',[.966,1.078,0],s=>{
      s.limb([[.79,1.138,.118,.117],[1.015,1.084,.243,.186],[1.223,.959,.206,.166],
        [1.387,.823,.161,.124],[1.536,.697,.129,.124],[1.602,.624,.091,.113]],
        (a,i)=>i>3?keel:a<42?azure:a>124?dew:mint,{seg:10,square:.867});
      s.stamp(stripe([[.957,1.146],[1.133,1.177],[1.364,1.066]],[.011,.038,.006]),gold);
      s.stamp(blot(1.577,.738,.028,7,.069,1.417,.739),blue);
      s.gaze(1.171,1.067,foal?.068:.056,deep,{...DOE,iris:gold,tilt:-.122});
      for(const d of [-1,1]){
        s.leaf([.952,1.195,.081*d],[.811,1.447,.236*d],.144,[.917,.042,.331*d],keel,gold,{cup:.052});
        for(let i=0;i<3;i++)s.jointed([[1.001,.951,.137*d],[.913,.941-.064*i,.246*d],
          [.79,.923-.127*i,.34*d]],[.034,.027,.003],i%2?azure:foam);
      }
    },{tag});
    b.part('jaw','head',[1.125,.888,0],s=>s.limb([[1.049,.888,.113,.133],
      [1.319,.711,.083,.108],[1.469,.579,.057,.091],[1.556,.556,.038,.091]],
      bands(dew,dew,blue),{seg:6}));
    b.pair('paddle','torso',[.54,.023,.172],s=>{
      s.limb([[.525,.198,.179,.104],[.567,-.07,.107,.091],[.73,-.319,.085,.067],
        [.921,-.473,.074,.056]],bands(mint,mint,dew),{z:[.196,.247,.277,.311],seg:7});
      s.jointed([[.778,-.356,.285],[.829,-.405,.296],[.859,-.424,.306]],[.093,.088,.076],gold,6);
    },{chiral:true});
    b.pair('hoof','paddle',[.903,-.456,.306],s=>{
      s.limb([[.904,-.399,.062,.051],[.912,-.499,.067,.057],[.787,-.761,.048,.045],
        [.802,-.837,.059,.057],[.887,-.935,.072,.067],[.934,-.977,.073,.072]],
        bands(mint,dew,mint,gold,keel),{seg:7,z:.311});
    },{chiral:true});
    b.pair('fin','torso',[.277,.196,.267],s=>s.fin([
      [[.403,.261,.238],[.097,.087,.264],.026],[[.147,.312,.486],[-.309,.077,.458],.023],
      [[-.239,.294,.71],[-.523,.111,.637],.011],[[-.575,.203,.842],[-.611,.169,.758],.002]],
      up,[keel,azure,foam],9),{chiral:true});
    b.part('tail','torso',[-.506,-.204,0],s=>platelets(s,2,4));
    b.part('tail2','tail',[-1.111,-.509,0],s=>platelets(s,0,2));
    b.part('tail3','tail2',[-1.721,-.454,0],s=>{
      for(const z of [-1,1])s.fin([[[-1.51,-.461,.032*z],[-1.804,-.498,0],.073],
        [[-1.736,-.232,.396*z],[-2.08,-.228,.194*z],.061],
        [[-2.027,-.033,.593*z],[-2.213,-.074,.489*z],.041],
        [[-2.376,.077,.721*z],[-2.454,.024,.651*z],.003]],up,[keel,azure,foam],10);
    });
    b.muzzle=[1.608,.596];
  }
};
