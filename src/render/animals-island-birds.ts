// Three crests with different roots and displays. The crown feathers have
// their own joint, leaving both wrists free to unfold on takeoff.
import { coat, flightBird } from './animals-forest.ts';
import { bands, blot, shade, stripe, type V3 } from './animals-rig.ts';

const snow='#FFFDF1', pearl='#E3E5E2', slate='#3D4659', coal='#21202A', bill='#857A70';
const marine='#305690', indigo='#273064', cobalt='#5579BC', sky='#A6CFF4';

export const crowned_pigeon=flightBird({
  size:.21,length:.743,beat:3.8,wing:1.08,tail:.406,tailPattern:sky,terminalBand:true,
  colors:b=>coat(marine,b.v.young?'#86455D':'#952A50',marine,cobalt,'#ABBFD9',marine,indigo,cobalt,marine,'#BF4A56'),
  markings:()=>({collar:cobalt,broad:true,underwing:'#788CC8'}),
  pose(j,c){
    const t=c.observing??0,bow=Math.sin(Math.PI*t)**2,beat=.54+.46*Math.cos(t*15);
    j.rz[j.at('neck')]-=.86*bow*beat;
    j.rz[j.rig.head]+=.13*bow*beat;
    j.rz[j.at('tail')]-=.61*bow*beat;
    j.rz[j.at('crest')]+=.24*bow*beat-.29*c.p.flight;
    j.rz[j.at('jaw')]-=.139*bow*beat;
  },
  face(b,p,tag){
    const chick=b.v.young;
    b.part('head','neck',[.093,.375,0],s=>{
      s.hull([[-.002,.401,.33,.052],[.055,.477,.305,.09],[.126,.483,.299,.097],
        [.193,.454,.334,.082],[.229,.407,.359,.047]],shade(cobalt,marine,cobalt,62,119),{seg:9,maxBends:1});
      s.stamp(stripe([[.052,.376],[.132,.402],[.171,.414],[.235,.389]],[.004,.044,.067,.009]),indigo);
      s.gaze(.168,.409,.027,coal,{iris:chick?'#A44F37':'#E54237',lid:indigo});
      s.hull([[.194,.41,.371,.034],[.247,.409,.371,.029],[.298,.388,.367,.016],
        [.329,.373,.358,.005]],shade('#D1BCC0','#907988',slate,49,138),{seg:7});
    },{tag});
    b.part('jaw','head',[.207,.372,0],s=>s.limb([[.188,.36,.015,.032],[.241,.366,.012,.028],
      [.312,.362,.005,.009]],slate,{seg:6}));
    b.part('crest','head',[.086,.454,0],s=>{
      const count=s.fine?12:9,r=chick?.119:.204;
      for(let i=0;i<count;i++){
        const u=i/(count-1),angle=(u-.5)*2.17-.55,k=r*(1+.068*Math.cos(i*6.2)),
          x=Math.sin(angle)*k,y=Math.cos(angle)*k,z=.061*Math.sin(i*2.48),
          root:V3=[.093+.039*(u-.5),.446,z*.52],
          at=(n:number):V3=>[root[0]+x*n,root[1]+y*n,z*(1+.48*n)];
        s.jointed([root,at(.67),at(.96)],[.0038,.0023,.0016],sky,3);
        if(s.fine)for(const side of [-1,1]){
          const a=at(.84);
          s.lock(at(.35),[a[0]+side*y*.093,a[1]-side*x*.093,a[2]],.011,[0,0,1],cobalt,sky,true);
        }
        s.lock(at(.74),at(1.05),s.fine?.032:.045,[.3,0,.96],marine,indigo,true);
        s.lock(at(.96),at(1.088),.031,[.3,0,.96],sky,snow,true);
      }
    },{tag});
    b.muzzle=[.327,.36];
  }
});

export const bali_myna=flightBird({
  size:.15,length:.736,beat:5.4,wing:.952,tail:.387,tailPattern:coal,terminalBand:true,
  colors:b=>coat(pearl,snow,snow,snow,snow,pearl,coal,slate,snow,b.v.young?bill:'#91A4AB'),
  markings:()=>({collar:snow,underwing:pearl}),
  pose(j,c){
    const t=c.observing??0,up=Math.min(1,Math.sin(t*Math.PI)*2.86),sing=c.act==='roar'?c.p.jaw:0;
    j.rz[j.at('crest')]-=.92*up+.42*sing;
    j.rz[j.rig.head]+=up*(.18+.087*Math.sin(35*t));
    j.rz[j.at('jaw')]-=up*(.1+.069*Math.cos(35*t));
    j.ry[j.rig.head]+=.42*up*Math.sin(t*6);
  },
  face(b,p,tag){
    const chick=b.v.young;
    b.part('head','neck',[.087,.366,0],s=>{
      s.hull([[-.008,.409,.331,.041],[.029,.466,.296,.081],[.116,.489,.298,.103],
        [.187,.456,.323,.083],[.222,.409,.349,.056]],shade(snow,snow,pearl),{seg:10});
      s.stamp(blot(.167,.401,.052,12,.062,1.33,.96),chick?'#6590BE':'#009DE0');
      s.stamp(stripe([[.054,.407],[.137,.413],[.208,.385],[.235,.393]],[.002,.058,.071,.009]),'#037FCB');
      s.gaze(.164,.406,.028,coal,{lid:marine,iris:'#804831'});
      s.limb([[.18,.39,.026,.047],[.224,.39,.028,.038],[.282,.38,.016,.023],[.341,.356,.005,.004]],
        bands('#757879',bill,'#F2C057'),{seg:8});
    },{tag});
    b.part('jaw','head',[.189,.36,0],s=>s.limb([[.181,.359,.018,.04],[.248,.356,.012,.032],
      [.326,.354,.004,.007]],bands(bill,'#E5B853'),{seg:6}));
    b.part('crest','head',[.083,.452,0],s=>{
      for(let i=-5;i<=5;i++){
        const d=i/5,k=chick?.51:b.v.male?1:.786;
        s.lock([.133,.464-.025*d*d,.057*d],[-.151*k+.075*d*d,.406+.072*k-.065*d*d,.072*d],
          .054,[0,1,d*.62],i%2?pearl:snow,snow,true);
      }
    },{tag});
    b.muzzle=[.336,.356];
  }
});

export const harpy_eagle=flightBird({
  size:.343,length:.787,beat:2.1,glide:.96,wing:1.57,tail:.437,tailPattern:pearl,female:1.184,
  colors:b=>coat(slate,b.v.young?pearl:coal,snow,slate,slate,'#363849',coal,slate,coal,'#E9AB36'),
  markings:b=>({broad:true,collar:b.v.young?snow:'#98A1AE',underwing:pearl,fingers:true,bars:'#ADAEB7',talons:true}),
  pose(j,c){
    const t=c.observing??0,scan=Math.min(1,Math.sin(Math.PI*t)*2.86);
    // Longer talons need clearance at the bottom of each downstroke.
    j.oy[0]+=.016*c.p.flight;
    j.ry[j.rig.head]+=scan*1.08*Math.sin(7*t);
    j.rz[j.rig.head]-=.31*scan;
    j.rz[j.at('crest')]+=.35*c.p.flight-.43*scan;
  },
  face(b,p,tag){
    const young=b.v.young,cap=young?pearl:'#99A3AE',mask='#606675';
    b.part('head','neck',[.067,.364,0],s=>{
      s.hull([[-.054,.416,.334,.061],[.007,.476,.286,.105],[.078,.499,.265,.126],
        [.164,.482,.276,.112],[.219,.443,.312,.083],[.237,.394,.321,.061]],shade(cap,cap,young?snow:'#B8BBC2',35,103),
        {seg:10,maxBends:1});
      s.stamp(stripe([[.023,.424],[.143,.415],[.178,.412],[.236,.399]],[.001,.054,.065,.012]),mask);
      s.orb(.187,.401,.086,.026,[.63,.03,.78],young?'#82602B':'#AA8B4F',coal,.69,.49);
      for(const d of [-1,1]){
        s.jointed([[.068,.456,.094*d],[.15,.442,.114*d],[.211,.424,.078*d],[.222,.418,.041*d]],
          [.004,.017,.013,.009],cap,5);
        for(let i=0;i<4;i++)s.lock([.049+i*.026,.327,.09*d],[-.029+i*.036,.237,.088*d],
          .05,[.15,-.24,d],cap,pearl,true);
      }
      s.limb([[.182,.38,.041,.078],[.237,.39,.048,.061],[.291,.374,.041,.043],
        [.327,.34,.025,.026],[.326,.31,.014,.014],[.313,.287,.003]],bands(mask,slate,coal,coal,coal),{seg:9});
      for(const d of [-1,1])s.stud([.256,.408,.051*d],[.21,.28,d],.009,.004,coal,{sides:6,long:1.5});
    },{tag});
    b.part('jaw','head',[.194,.337,0],s=>s.limb([[.185,.337,.022,.055],[.236,.323,.023,.06],
      [.304,.328,.015,.026]],shade(coal,slate,coal),{seg:7}));
    b.part('crest','head',[.059,.456,0],s=>{
      for(const d of [-1,1])for(let i=0;i<6;i++){
        const u=i/5,l=young?.62:1;
        s.lock([.083-.045*u,.45,.054*d],[-.142*l+.123*u,.52+.142*l*u,d*(.124-.046*u)],
          .056,[.46,.82,d*.41],cap,i%2?mask:slate,true);
      }
    },{tag});
    b.muzzle=[.32,.318];
  }
});
