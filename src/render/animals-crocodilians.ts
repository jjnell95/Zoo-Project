import { shade, stripe, type Shape, type RigBuilder, type Slice, type V3 } from './animals-rig.ts';
import type { RigSpec } from './animals-motion.ts';
import { profile } from './animals-paleo.ts';
import { floatCrocodile } from './animals-croc-motion.ts';

const INK='#201c12';
type Kind='nile'|'alligator'|'gharial'|'caiman'|'estuary';

/** Paired keeled plates converge to a single soft-edged crest. Put a
 * solid hip under each scute, including when the tail turns edge on. */
function keel(s:Shape,knots:Slice[],start:number,end:number,dark:string,light:string){
  for(let j=start;j<end;j++){
    const a=knots[j],b=knots[j+1],n=j<2?1:j<5?2:3;
    for(let i=0;i<n;i++){
      const v=(i+.5)/n,x=a[0]+(b[0]-a[0])*v;
      const top=a[1]+(b[1]-a[1])*v,w=a[3]+(b[3]-a[3])*v;
      const balance=Math.min(1,Math.max(0,(w-.069)/.062));
      const depth=(b[0]-a[0])*.68/n,h=(.038+.037*Math.sin((x+2.19)*1.67))*(1-.36*balance);
      const spread=w*.45*balance,y=top-.018-.013*balance;
      const wide=Math.min(w*.67,.021+.011*balance);
      for(const sign of balance>.035?[-1,1]:[0]){
        const z=spread*sign;
        if(s.fine){
          // A wide base, a narrow swept rim and a broken highlight.
          const base:V3=[x+depth*.93,y,z],back:V3=[x-depth,y-.016,z],
            a:V3=[x,y, z-wide],b:V3=[x,y,z+wide],
            r:V3=[x-depth*.85, y+h,z],f:V3=[x-depth*.12, y+h*.83,z];
          s.face([[back,r,a],[r,f,a],[a,f,base],[f,b,base],[f,r,b],[b,r,back]],(i+j)%3===1?light:dark);
        }else s.stud([x,y,z],[0,1,sign*.14],wide,h,dark,{long:depth/wide,lean:[-depth*.64,0,0]});
      }
    }
  }
}

/** Five toes in front, four with a web at the back. Only three nails
 * on each foot. Mirror the same anatomy on the other side. */
function feet(b:RigBuilder,hind:boolean,brown:string,dark:string){
  const x=hind?-.5:.36,y=hind?.33:.32,z=hind?.2:.22;
  const u=hind?-.393:.291,v=hind?.27:.249,w=hind?.448:.432;
  const r=hind?.084:.069,f=hind?.19:.163,d=hind?.481:.458;
  b.leg(hind?'hind':'front',{
    hip:[x,y,z],knee:[u,v,w],sole:[x,0,d],bend:hind?-1:1,sprawl:true,chiral:true,
    upper:s=>s.tube([[x,y,.72*z],[.5*(x+u),y-.013,.57*w+.43*z],[u,v,w]],[r*1.21,r*1.19,r*.72],brown,6,2),
    lower:s=>{
      s.tube([[u,v+.012,w],[.58*u+.42*x,v*.57,w],[x,f*.169,d]],[r*.82,r*.85,r*.48],brown,6,2);
      s.limb([[x-.034,.024,.016,.034],[x+.018,.03,.027,.063],[x+.068,.019,.013,.053]],brown,{seg:6,z:d});
      if(hind)s.plate([[0,-.19],[.22,-.34],[.69,-.42],[.55,-.24],[.72,-.08],[.57,.07],[.68,.31],[.45,.29],[.51,.49],[.09,.33]],
        [x,.016,d],[f,0,0],[0,0,-f],dark,{thick:.009});
      for(let i=0;i<(hind?4:5);i++){
        const k=i-(hind?1.5:2),u=.06+f*(.61-.068*k*k),z=k*f*.338;
        const end:V3=[x+u,.011,d+z],start:V3=[x+.031,.024,d+z*.35];
        if(s.fine){
          s.jointed([start,[x+u*.66,.019,d+z*.7],end],[.017,.016,.01],brown,4);
          if(i<3)s.stud(end,[.79,-.15,.52*k],.011,.029,dark,{sides:5});
        }else s.tube([start,end],[.019,.008],brown,3);
      }
    },
  });
}

export function crocodilian(kind:Kind):RigSpec {
  const long=kind==='gharial',broad=kind==='alligator',caiman=kind==='caiman',salt=kind==='estuary';
  const [OLIVE,OLIVE_D,BUFF]=salt?['#695E48','#393F39','#E8C998']:caiman?['#83804B','#464830','#FFE3A1']:broad?['#464D46','#2D3432','#C7B48F']:long?['#86784F','#514D36','#F1D996']:['#6B7048','#4A5036','#C9BE8E'];
  return {
    continuous:true,
    size:salt?1.236:caiman?.596:long?1.17:broad?.93:1, len:salt?4.15:long?4.52:broad?3.89:caiman?3.84:4,
    young:.22,female:salt?.742:caiman?.817:.96,
    plan: { skin: 'hide', walk: 'sprawl', run: 'sprawl', tailUp: 0.3, eat: 'gnaw', sleep: ['prone'], sit: 'sternal', neckW: [1], neckMax: 0.5, headDown: -0.05, walkNeck: 0, runNeck: 0, tail: 'still', tailRun: 0, heave: 0, shy: 0.9, look: 0.45, waterline: .759, croc:true, swimPitch: 0, stride: 1.4,
      pose:floatCrocodile },
    build(b) {
      const juvenile=b.v.young&&(caiman||salt), tag=juvenile?'hatchling':'';
      const back = juvenile?shade('#86713B','#DAA94F','#F4DBA9',57,113):shade(OLIVE_D, OLIVE, BUFF, 40, 110);
      const end = salt?1.97:caiman?1.661:long ? 2.338 : broad ? 1.718 : 1.8;
      const barrel=long?.048:broad?.151:salt?.137:caiman?.122:.111;
      const bulb=long && b.v.male && !b.v.young;
      // One lateral profile, cut at moving joints. Neighbouring spans
      // share the exact ring of vertices and the surface tangents.
      const slices:Slice[]=[
        [-2.18,.146,.111,.007],[-2.064,.192,.095,.019],[-1.88,.274,.086,.039],
        [-1.712,.331,.089,.061],[-1.52,.383,.101,.083],[-1.307,.409,.113,.109],
        [-1.08,.437,.126,.135],[-.884,.448,.128,.168],[-.68,.462,.137,.205],
        [-.47,.498,.104,.281],[-.212,.52,.09,.327],[.043,.518,.091,.322],
        [.293,.506,.12,.283],[.5,.482,.146,.227],[.661,.471,.162,.204],
        [.84,.456,.221,.201],[.982,.464,.24,.207],[1.092,.444,.253,.194],
        [1.208,long?.379:.397,.255,long?.1:broad?.185:.154],
        [1.33,long?.325:.373,.259,barrel],[end-.193,long?.322:.359,.246,barrel*.994],
        [end-.107,.369,.237,barrel*1.02],[end-.057,.397,.246,barrel*.897],
        [end,.334,.264,barrel*.44]
      ];
      const body=profile(slices,back,{seg:10,square:.798,soft:10});
      const scale=juvenile?'#80683C':broad?'#545D51':long?'#776F4A':salt?'#756951':'#858357';
      b.part('torso',null,[0,.32,0],s=>{
        body(s,8,13);
        const n=s.fine?12:7;
        for(let j=0;j<n;j++){
          const x=-.604+j*(1.056/(n-1)),h=.522-.152*x*x;
          for(const side of [-1,1]){
            const z=side*(.059+.008*Math.sin(2.3*j));
            s.stud([x,h-.014,z],[0,1,.18*side],.056,.046,j%4===0?OLIVE_D:OLIVE,
              {long:1.21,sides:6,lean:[-.022,0,0]});
            s.stud([x-.017,h-.044,.151*side],[0,1,.54*side],.053,.037,OLIVE_D,{long:1.25,sides:6});
            if(s.fine){
              const gap=.254-.21*x*x;
              s.stud([x+.026,h-.098,gap*side],[0,.8,.75*side],.042,.024,j%3?scale:OLIVE_D,{sides:5});
            }
          }
          if(j%3===0&&(b.v.young||caiman||s.fine&&salt))
            s.stamp(stripe([[x,h-.078],[x-.03,.33],[x+.041,.187]],[.026,.048,.007]),caiman||salt?OLIVE_D:'#B39851');
        }
      },{tag:b.v.young?'hatchling':''});
      b.part('neck','torso',[.5,.32,0],s=>{
        body(s,13,15);
        for(const side of [-1,1])for(let i=0;i<3;i++){
          s.stud([.551+i*.107,.464-i*.012,side*.068],[0,1,.25*side],.058,.035,i===1?OLIVE:OLIVE_D,{sides:6});
          if(s.fine)s.stud([.565+i*.098,.424-i*.009,side*.142],[0,1,.66*side],.041,.023,OLIVE,{sides:5});
        }
      },{tag});
      b.part('head','neck',[.84,.31,0],s=>{
        body(s,15,23);
        for(const z of [-1,1]){
          // The orbits rise from the roof of the skull, not separate
          // spheres on the back. Light catches the rim and nostrils.
          s.limb([[.904,.434,.017,.061],[.989,.449,.046,.071],[1.059,.465,.059,.061],
            [1.128,.438,.045,.051],[1.192,.397,.011,.024]],scale,{z:z*.111,seg:7});
          s.stud([end-.063,.385,barrel*.342*z],[.18,.95,.32*z],.022,.017,OLIVE,{long:1.48,sides:8});
          s.stud([end-.061,.399,barrel*.389*z],[.16,.95,.32*z],.013,.007,INK,{long:1.28,sides:6});
        }
        if(caiman){
          // The transverse bar just ahead of the eyes.
          s.jointed([[1.102,.489,-.119],[1.117,.47,-.063],[1.132,.454,0],[1.117,.47,.063],[1.102,.489,.119]],
            [.018,.024,.025,.024,.018],juvenile?'#DBBD64':'#ADA05D',6);
        }
        if(salt)for(const side of [-1,1]){
          s.limb([[1.067,.461,.031,.021],[1.201,.402,.034,.023],[1.425,.381,.016,.022],[1.707,.354,.003,.003]],
            OLIVE,{seg:6,z:[side*.092,side*.074,side*.069,side*.05]});
        }
        if(bulb)s.limb([[end-.123,.336,.044,.056],[end-.064,.382,.081,.073],[end-.013,.379,.042,.059]],OLIVE,{seg:9});
        s.gaze(1.076,.472,.0235,INK,{iris:'#E2B041',lid:'#766A41',tilt:.14});
        for(let i=0;i<(long?17:8);i++)for(const z of [-1,1]) {
          const f=i/(long?17:8), x=(long?1.333:1.231)+f*(end-(long?1.341:1.279)),w=barrel*(.96-.13*f)*z;
          s.stud([x,.281,w],[.22,-1,.075*z],long?.011:.015,i%4?.043:.062,'#F4E8CE',{sides:5});
        }
      },{tag:bulb?'ghara':tag});
      b.part('jaw','head',[.84,.25,0],s=>{
        s.hull([[.781,.27,.167,.188],[1.068,.269,.17,.176],[1.33,.267,.192,barrel*.887],
          [end-.108,.259,.207,barrel*.817],[end-.029,.258,.23,barrel*.55]],a=>a<43?'#BB7772':a>82?BUFF:OLIVE,{square:.78});
        if(salt)for(const z of [-1,1])s.stud([1.732,.24,z*.129],[.19,1,.09*z],.023,.122,'#E0CB9E',{sides:6});
        if(s.fine)for(let i=0;i<9;i++) for(const z of [-1,1]) {
          const f=i/9;
          s.stud([1.323+f*(end-1.38),.248,barrel*(.85-.12*f)*z],[.14,1,.126*z],.011,.046,'#E9D9C1',{sides:4});
        }
      });
      const tail=['tail','tail2','tail3','tail4'];
      for(const [i,name] of tail.entries()){
        const to=8-i*2,first=to-2,x=slices[to][0];
        b.part(name,i?tail[i-1]:'torso',[x,[.31,.283,.235,.17][i],0],s=>{
          body(s,first,to);
          keel(s,slices,first,to,OLIVE_D,scale);
          if(s.fine){
            const k=slices[first+1];
            const ink=i%2===1?OLIVE_D:juvenile?'#DDAF54':scale;
            s.stamp(stripe([[k[0],k[1]-.047],[k[0]-.048,k[1]*.62],[k[0]-.028,k[2]+.02]],[.015,.051,.014]),ink);
          }
        },{tag});
      }
      feet(b,false,OLIVE,OLIVE_D);feet(b,true,OLIVE,OLIVE_D);
      b.muzzle=[end-.014,.244];
    },
  };
}
