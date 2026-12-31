import { afloat, wing } from './animals-marine.ts';
import type { RigSpec } from './animals-motion.ts';
import { bands, blot, shade, stripe, type V3 } from './animals-rig.ts';
import { side } from './animals-paleo.ts';

const pearl='#FFF7DE', night='#272033', aqua='#38BACC', tau=2*Math.PI;

// These two stocky fish steer with their pectorals and use short bursts
// of the caudal fin. The cowfish's box of bony plates stays rigid.
function reefFish(box:boolean):RigSpec{
  const gold=box?'#F5BE33':'#CD9962',rust=box?'#C68226':'#75503B',ochre=box?'#FFC72D':'#D4A96D';
  return {
    size:box?.174:.181,len:1,young:box?.425:.37,continuous:true,
    plan:afloat({axis:'side',amp:box?.18:.247,stride:box?.446:.563,idle:.35,limber:.62},{
      pose(j,c){
        const f=c.phase*tau*2.24+c.seed*3.14, bank=c.turn*.29;
        wing(j,'fin',-.12+.24*Math.sin(f)-bank,-.419+.415*Math.cos(f),.39*Math.sin(f+.9),
          -.12+.24*Math.sin(f+.5)+bank,-.419+.415*Math.cos(f+.5));
        j.ry[j.at('sail')]=.27*Math.sin(f-.93);
        j.rz[j.rig.jaw]=-Math.max(c.p.jaw,.074*(1+Math.sin(c.t*7.5+2*c.seed)));
        j.ry[j.rig.head]*=.22;
      },
    }),
    sitter:c=>{c.mv=.35;c.p.roll=.123;c.phase=.28;c.climb=.087;},
    build(b){
      const young=b.v.young, tag=young?'young':'', paint=shade(rust,gold,pearl,34,119);
      b.part('torso',null,[0,0,0],s=>{
        s.hull(box?[
          [-.242,.042,-.058,.061,.34],[-.188,.082,-.131,.111,.18],[-.114,.154,-.171,.158,.18],
          [.027,.184,-.181,.179,.174],[.168,.199,-.179,.182,.169],[.289,.156,-.166,.155,.203],
        ]:[
          [-.25,.05,-.038,.038],[-.193,.092,-.083,.083],[-.087,.153,-.138,.136],
          [.039,.212,-.185,.193],[.191,.232,-.202,.215],[.301,.179,-.174,.177],
        ],paint,{seg:box?9:12,soft:6});
        for(let i=0;i<(s.fine?22:12);i++){
          const x=-.148+.397*((i*.619+.063)%1),y=.117*Math.cos(i*1.158);
          s.stamp(blot(x,y,box?.016:.009,6,.121,1.102,1),box?'#EBFCDB':night,{eps:.002});
          if(box&&s.fine)s.stamp(blot(x,y,.011,6,.07),aqua,{eps:.0041});
        }
        for(const z of [-1,1]){
          if(box){
            const length=young?.076:.204;
            s.jointed([[-.097,-.133,.14*z],[-.158,-.147,.161*z],[-.148-length,-.17,.219*z]],[.042,.031,.003],gold,7);
          }else{
            // Flattened spines run in staggered rows down the back.
            for(let i=0;i<(s.fine?15:7);i++){
              const a=(i%3)*.51+.082,x=.201-Math.floor(i/3)*.074-(i%3)*.017,r=.217-.428*(x-.21)**2;
              const y=Math.cos(a)*r,w=Math.sin(a)*r*z;
              s.jointed([[x,y*.92,w*.89],[x-.041,y*1.06,w*.992],[x-.121,y*1.129,w*1.077]],
                [.017,.013,.002],i%3===0?'#C49367':'#E7C28D',4);
            }
          }
        }
        if(!box){
          s.stamp(blot(.088,.124,.066,10,.33,1.24,.791),'#613C32');
          s.stamp(blot(-.123,.081,.045,7,.22),'#76503B');
        }
        s.foil([[[-.151,-.091,0],[-.23,-.049,0],.011],[[-.219,-.171,0],[-.291,-.093,0],.009],
          [[-.28,-.146,0],[-.298,-.114,0],.002]],side,[ochre,pearl]);
      },{tag});
      b.part('sail','torso',[-.131,.102,0],s=>{
        s.foil([[[-.068,.113,0],[-.19,.072,0],.012],[[-.134,.218,0],[-.253,.122,0],.009],
          [[-.221,.208,0],[-.26,.164,0],.004]],side,[ochre,pearl]);
      });
      b.part('head','torso',[.208,.009,0],s=>{
        s.hull(box?[[.161,.157,-.172,.154],[.248,.206,-.173,.158],[.327,.194,-.151,.131],
          [.384,.11,-.114,.11],[.421,.008,-.095,.082],[.483,-.027,-.081,.043]]:
          [[.105,.166,-.147,.152],[.224,.237,-.198,.205],[.322,.21,-.184,.189],
            [.41,.139,-.155,.158],[.466,.039,-.104,.094],[.486,-.029,-.066,.049]],
          paint,{seg:12,soft:6});
        if(box){
          for(const z of [-1,1])s.jointed([[.297,.135,z*.098],[.348,.206,z*.137],
            young?[.368,.244,z*.151]:[.48,.358,z*.195]],[.046,.029,.004],'#F3BC34',8);
          s.orb(.338,.113,.127,.054,[.67,.23,.72],'#4A908D',rust,.736,.48);
          for(const [x,y] of [[.23,.107],[.316,-.014],[.354,-.081],[.388,-.037],[.273,-.101]])
            s.stamp(blot(x,y,.014),pearl);
        }else{
          s.stamp([ [.186,.218],[.334,.203],[.39,.12],[.329,.032],[.288,-.021],[.225,.161] ],'#603B28');
          for(let i=0;i<8;i++)s.stamp(blot(.235+i*.024,-.061+.043*Math.cos(i*1.88),.009,6,.13),night);
          s.orb(.336,.079,.169,.067,[.62,.18,.79],'#679293',rust,.77,.53);
        }
        s.stamp(stripe([[.398,-.059],[.443,-.071],[.485,-.057]],[.003,.009,.005]),night);
      },{tag});
      b.part('jaw','head',[.348,-.078,0],s=>s.limb([[.347,-.099,.039,.092],[.451,-.086,.031,.064],[.49,-.071,.013,.039]],
        shade('#8B5946','#E7BE82',pearl),{seg:7}));
      b.pair('fin','torso',[.167,-.023,.15],s=>{
        s.foil([[[.207,-.007,.13],[.124,-.043,.134],.018],[[.146,.005,.234],[.044,-.076,.221],.014],
          [[.068,.032,.273],[-.013,-.067,.273],.004]],[.11,.958,.21],[rust,ochre,pearl]);
      },{chiral:true});
      b.part('tail','torso',[-.183,.003,0],s=>{
        s.hull([[-.351,.032,-.034,.02],[-.28,.051,-.047,.041],[-.214,.059,-.054,.053],[-.169,.074,-.053,.069]],paint,{seg:9});
      });
      b.part('tail2','tail',[-.31,0,0],s=>{
        s.foil([[[-.465,.137,0],[-.497,.116,0],.004],[[-.361,.056,0],[-.538,.081,0],.011],
          [[-.277,.002,0],[-.551,-.008,0],.017],[[-.354,-.041,0],[-.526,-.087,0],.01],
          [[-.466,-.128,0],[-.491,-.114,0],.003]],side,[pearl,ochre,gold,ochre,pearl]);
        if(s.fine)for(let i=-3;i<=3;i++)for(const z of [-1,1])s.jointed([[-.341,.009*i,.012*z],[-.511+.009*Math.abs(i),.034*i,.009*z]],[.002,.003],rust);
      });
      b.muzzle=[.487,-.065];
    },
  };
}

// The translucent bell leads. The eight clubbed arms drift out of phase
// and the cream tips lag the recovery stroke.
const spotted_jelly:RigSpec={
  size:.197,len:1.08,young:.27,
  plan:afloat({axis:'none',amp:0,limber:0,idle:.57,stride:.44},{
    pose(j,c){
      const f=tau*c.phase, pulse=((1+Math.cos(f))*.5)**3;
      j.sx[0]=j.sz[0]=1-.18*pulse;
      j.sy[0]=1+.223*pulse-.57*c.dry;
      j.rz[0]=-.268*c.mv+.101*Math.sin(f-.67)*(1-c.dry);
      j.oy[0]=.072*Math.sin(f-1.19)*(1-c.dry)-.102*c.dry;
      for(let i=0;i<8;i++){
        const k=j.at('stream'+i);
        j.rz[k]=-.181*c.mv+.186*Math.sin(f-.91+i*.51);
        j.rx[k]=.217*Math.cos(f-1.72+i*tau/8)+1.4*c.dry*(i%2?1:-1);
        j.sy[k]=1-.53*c.dry+.117*Math.sin(f-1.3);
      }
    },
  }),
  build(b){
    b.part('torso',null,[0,0,0],s=>{
      s.limb([[0,-.038,.49,.49],[0,.004,.524,.524],[0,.104,.491,.491],[0,.228,.4,.4],
        [0,.321,.278,.278],[0,.367,.139,.139],[0,.384,.034,.034]],
        bands('#356980','#83C9D3','#75A8B1','#BC946D','#D0AD8D','#E8D7B8'),{seg:18});
      for(const [r,y,count] of [[.092,.375,6],[.217,.349,10],[.349,.278,14],[.451,.177,17],[.507,.064,19]]){
        const n=s.fine?count:Math.ceil(count/2);
        for(let i=0;i<n;i++){
          const t=tau*i/n+r*3.74,x=r*Math.cos(t),z=r*Math.sin(t);
          s.stud([x,y,z],[x,.447-r*.78,z],s.fine?.021:.028,.009,'#FFFFF1',{sides:5});
        }
      }
    });
    for(let i=0;i<8;i++){
      const t=tau*i/8, x=Math.cos(t),z=Math.sin(t);
      const p=(d:number,y:number,w=0):V3=>[x*d-z*w,y,z*d+x*w];
      const stop=-.643-.151*Math.sin(i*2.37)**2, tip=p(.237,stop);
      b.part('stream'+i,'torso',p(.133,.047),s=>{
        s.jointed([p(.133,.074),p(.21,-.084),p(.233,-.264),p(.194,-.407),p(.192,stop+.173),tip],
          [.038,.057,.068,.045,.018,.023],i%2?'#6FB9CE':'#7C9AA5',6);
        for(let j=0;j<(s.fine?5:3);j++){
          const h=-.12-j*.071,w=.058*Math.cos(j*3.2);
          s.jointed([p(.188,h+.041),p(.26,h,w),p(.282,h-.03,w*1.23)],[.027,.044,.009],j%2?'#B2DFE2':'#91CED4',4);
        }
        s.stud(tip,[.14*x,-1,.14*z],.036,.084,pearl,{sides:7});
      });
    }
    b.muzzle=[.21,-.16];
  },
};

// Ten walking legs, alternating their support in two offset waves.
// The long antennae turn independently of the shorter sensory feelers.
const spiny_lobster:RigSpec={
  size:.192,len:1.51,young:.33,
  plan:afloat({axis:'none',amp:0,limber:0,idle:.167,stride:.31},{
    pose(j,c){
      j.rz[0]=j.ry[0]=j.rx[0]=j.oy[0]=0;
      const t=c.phase*tau;
      for(let k=0;k<5;k++)for(const n of j.rig.duos.get('step'+k)!){
        const sign=j.rig.parts[n].side,u=t+2.71*k+sign*1.48;
        j.ry[n]=sign*.233*Math.sin(u)*c.mv;
        j.rx[n]=-sign*.156*Math.max(0,Math.cos(u))*c.mv;
      }
      wing(j,'feel',.158*Math.cos(c.t*2.4),.169*Math.sin(t),.09*Math.sin(t*.487),
        -.114*Math.sin(c.t*1.7),.223*Math.cos(t*.849));
      j.rz[j.at('tail')]=.083*Math.sin(t-.56)*c.mv;
    },
  }),
  sitter:c=>{c.phase=.31;c.mv=.19;},
  build(b){
    const teal='#127578', moss='#44857E',navy='#162E44',saffron='#EE9026';
    b.part('torso',null,[0,0,0],s=>{
      s.hull([[-.142,.285,.116,.108],[-.061,.334,.104,.162],[.116,.343,.098,.165],
        [.264,.318,.124,.142],[.337,.246,.126,.101],[.398,.176,.135,.054]],shade(teal,moss,pearl),{seg:11});
      for(let i=0;i<11;i++)s.stamp(blot(-.071+.346*((i*.618)%1),.22+.071*Math.cos(i*1.65),.016,6,.16),pearl);
      for(const z of [-1,1]){
        s.jointed([[.219,.27,z*.082],[.286,.326,z*.106],[.379,.393,z*.125]],[.044,.035,.004],saffron,6);
        s.jointed([[.338,.175,z*.036],[.484,.145,z*.074],[.69,.213,z*.079]],[.013,.008,.002],saffron);
        for(let i=0;i<6;i++)s.stud([-.086+i*.056,.314,z*.063],[.39,1,.36*z],.022,.049,i%2?pearl:saffron,{sides:5});
      }
      s.orb(.335,.251,.088,.044,[.76,.37,.54],'#745734',navy,.86,.55);
    });
    b.part('tail','torso',[-.073,.193,0],s=>{
      for(let i=0;i<6;i++){
        const x=-.089-i*.078,y=.204-.014*i,r=.119-.006*i;
        s.limb([[x+.038,y+.007,r*.72,r],[x-.016,y,r,r*1.23],[x-.048,y-.002,r*.97,r*1.21],[x-.059,y-.005,r*.76,r]],
          bands(teal,i%2?navy:moss,pearl),{seg:8});
        s.stamp(blot(x-.023,y+.033,.012,7,.16),saffron);
      }
      for(let i=-2;i<=2;i++){
        const x=-.721+.043*Math.abs(i),z=.074*i;
        s.foil([[[-.458,.139,.024*i],[-.487,.104,.018*i],.042],
          [[x+.087,.093,z+.056],[x+.056,.094,z-.056],.027],[[x,.067,z+.041],[x,.065,z-.041],.011]],
          [0,1,0],[navy,saffron,pearl]);
      }
    });
    b.pair('feel','torso',[.321,.203,.116],s=>{
      s.jointed([[.289,.204,.086],[.413,.247,.171],[.555,.293,.236]],[.042,.032,.021],teal,7);
      const p=(u:number):V3=>[.535+.507*u,.284+.228*u-.136*u*u,.219+.24*u+.053*u*u];
      for(let i=0;i<10;i++)s.jointed([p(i/10),p((i+1)/10)],[.021-i*.0019,.0191-i*.0019],i%2?navy:pearl);
    },{chiral:true});
    for(let k=0;k<5;k++){
      const x=.238-.077*k,reach=.32-.144*k,z=.252+.051*Math.sin(k*.72);
      b.pair('step'+k,'torso',[x,.174,.095],s=>{
        const knee:V3=[x+reach*.36,.248,z],shin:V3=[x+reach*.69,.135,z+.078],foot:V3=[x+reach,.006,z+.136];
        s.jointed([[x,.177,.091],knee,shin,foot],[.026,.027,.019,.006],navy,5);
        s.jointed([knee,[knee[0]+reach*.11,.211,z+.027]],[.027,.026],pearl,5);
        s.jointed([shin,[shin[0]+reach*.131,.082,z+.102]],[.02,.017],saffron,5);
      },{chiral:true});
    }
    b.muzzle=[.389,.135];
  },
};

export const ISLAND_REEF = {cowfish:reefFish(true),porcupinefish:reefFish(false),spiny_lobster,spotted_jelly};
