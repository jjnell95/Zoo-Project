import { SEADEVIL_MALE } from '../core/bodies.ts';
import type { RigSpec } from './animals-motion.ts';
import { afloat, wing } from './animals-marine.ts';
import { shade, bands, blot, stripe, type Shape, type V3 } from './animals-rig.ts';

const tau=Math.PI*2, across:V3=[0,0,1], up:V3=[0,1,0];
const pink='#EFA9A4', cream='#FFE6CD', throat='#FFF1DC', blush='#D77981';
const skin=shade('#E39997','#F5B9AA',throat,53,121);

function toes(s:Shape,hind:boolean){
  const x=hind?-.356:.194, a=hind?-1:1;
  const heel:V3=[x+.016*a,.043,.233];
  s.tube([[x,.147,.083],[x-.061*a,.108,.198],heel,[x+.055*a,.029,.241]],
    [.048,.04,.026,.023],bands(pink,cream,'#F1A595'),6);
  const count=hind?5:4;
  for(let i=0;i<count;i++){
    const t=i/(count-1)-.5;
    if(s.detail<=1.3){s.stud([x+.04*a,.034,.235+.028*t],[a,-.21,t],.016,.1,cream,{sides:5});continue;}
    s.tube([[x+.041*a,.028,.235+.03*t],[x+.079*a,.018,.239+.083*t],
      [x+(.142-.062*Math.abs(t))*a,.013,.258+.131*t]],[.014,.011,.006],cream,4,2);
  }
}

// Each of the three stalks carries a double row of filaments. The stalks
// flex at the cheek even when the animal is sitting still on the sand.
function gills(s:Shape){
  for(let k=0;k<3;k++){
    const dx=.068+.083*k, dy=.284-.097*k, dz=.196+.07*k;
    const at=(t:number):V3=>[.292-dx*t*t-.039*k,.218+dy*t-.039*k+.047*Math.sin(t*2.54),.138+dz*t];
    s.tube([0,.26,.56,.84,1].map(at),[.026,.023,.019,.014,.004],bands(pink,'#E46079','#ED7386','#FFADB0'),5,3);
    const count=s.detail>1.3?15:7;
    for(let j=0;j<count;j++)for(const sign of [1,-1]){
      const t=.17+j/count*.81,p=at(t);
      const length=(.045+.057*Math.sin(t*3.23))*(.87+.13*Math.sin(5*j+k));
      const tip:V3=[p[0]+length*(.57*sign-.51*t),p[1]+length*(.34+.69*sign),p[2]+length*(.12-sign*.52)];
      s.lock(p,tip,s.detail>1.3?.014:.02,[.51,.32,.78],j%3?'#C6395A':'#D8496D','#FF9A9F',s.detail>1.3);
    }
  }
}

const axolotl:RigSpec={
  size:.155,len:2.08,young:.45,continuous:true,
  sitter:c=>{c.phase=.31;c.mv=.32;c.p.roll=.1;},
  plan:afloat({stride:.69,amp:.38,idle:.19,limber:1.15},{
    pose(j,c){
      const swimming=c.act==='swim', step=Math.sin(c.phase*tau)*c.mv, raise=Math.cos(c.phase*tau)*c.mv;
      const flick=Math.sin(c.t*2.7+c.seed*9)*.11+.13*Math.sin(c.t*.96)**18;
      wing(j,'gill',flick,.04*step,.05,flick*.85,-.04*step);
      for(const name of ['hand','foot'])for(const side of [-1,1]){
        const n=j.at(name+(side>0?'R':'L')),front=name==='hand', dir=front?1:-1;
        j.ry[n]=swimming?-.74*side:step*dir*.55;
        j.oy[n]=swimming?.033:.046*Math.max(0,raise*side*dir);
        j.rx[n]=side*(swimming?-.31:-.08*Math.max(0,raise*side*dir));
      }
      if(!swimming){
        j.oy[0]*=.12;j.rz[0]*=.18;j.rx[0]*=.13;
      }
      if(c.ambush){
        // A short suction strike. The gills fold back at the instant
        // the jaw opens, then fan out as water leaves the mouth.
        const {lunge,approach,close,take,t}=c.ambush;
        j.rz[0]=-.036*approach+.073*close;
        j.ry[0]=-.047*c.ambush.sideways;
        j.rz[j.at('jaw')]=-.384*close-.072*take*Math.sin(t*1.43)**4;
        j.ry[j.at('tail')]-=.23*lunge;
        j.sy[0]+=.056*close;
        wing(j,'gill',flick+.27*close,-.23*close,.05);
      }else j.rz[j.at('jaw')]=c.act==='eat'?-.39*Math.max(0,Math.sin(c.t*7.31))**3:-.024*flick;
    },
  }),
  build(b){
    b.part('torso',null,[0,0,0],s=>{
      s.hull([[-.49,.202,.067,.066],[-.397,.235,.048,.109],[-.239,.253,.041,.137],
        [.009,.257,.044,.14],[.151,.241,.067,.124],[.234,.251,.084,.139],[.33,.308,.082,.209],
        [.449,.319,.085,.229],[.536,.293,.118,.201],[.631,.24,.158,.114],[.663,.204,.167,.05]],skin,{seg:14,square:.86});
      s.foil([[[-.49,.175,0],[.066,.229,0],.016],[[-.49,.258,0],[-.087,.255,0],.011],
        [[-.49,.295,0],[-.296,.258,0],.004]],across,'#F5B3AE');
      s.stamp(stripe([[.416,.176],[.49,.158],[.588,.161],[.665,.173]],[.005,.008,.005,.004]),'#964B55');
      for(let i=0;i<10;i++)s.stamp(blot(.305+.022*i,.227+.055*Math.sin(i*4.65),.009+(i%3)*.002,6),blush);
      s.gaze(.485,.236,.043,'#251624',{lid:'#AD6364',iris:'#773D32'});
      s.stamp(blot(.606,.084,.01,7),blush,{from:'top'});
      if(s.detail>1.3)for(let i=0;i<10;i++)s.stamp(stripe([[-.32+.04*i,.162],[-.332+.04*i,.114],[-.324+.04*i,.092]],[.001,.004,.002]),'#DA9289');
    });
    b.part('jaw','torso',[.36,.143,0],s=>s.hull([[.305,.172,.1,.121],[.428,.168,.082,.199],[.56,.16,.107,.159],[.644,.17,.141,.079]],shade(blush,cream,throat),{seg:10}));
    b.pair('gill','torso',[.236,.18,.141],gills,{chiral:true});
    b.pair('hand','torso',[.194,.14,.092],s=>toes(s,false),{chiral:true});
    b.pair('foot','torso',[-.356,.14,.09],s=>toes(s,true),{chiral:true});
    b.part('tail','torso',[-.441,.143,0],s=>{
      s.hull([[-.91,.169,.083,.031],[-.675,.202,.075,.053],[-.47,.216,.062,.082],[-.37,.205,.074,.098]],skin,{seg:10});
      s.foil([[[-.402,.174,0],[-.93,.121,0],.026],[[-.403,.269,0],[-.93,.266,0],.016],[[-.44,.29,0],[-.93,.31,0],.005]],across,[pink,'#FFD1BC']);
      s.foil([[[-.46,.091,0],[-.91,.126,0],.02],[[-.62,.058,0],[-.91,.043,0],.007]],across,cream);
    });
    b.part('tail2','tail',[-.883,.122,0],s=>{
      s.hull([[-1.417,.137,.126,.004],[-1.327,.193,.058,.012],[-1.137,.276,.037,.024],[-.928,.308,.039,.031],[-.869,.292,.067,.032]],shade('#FFD9C8',pink,cream,74,118),{seg:9});
    });
    b.muzzle=[.659,.169];
  },
};

// A black seadevil's entire lower face is a hinged trap. Only the female
// has a fishing rod. A frogfish instead plants an elbow on the reef.
function angler(reef:boolean):RigSpec{
  const high=reef?'#E7A94A':'#41334A',mid=reef?'#E47F27':'#211D2C',low=reef?'#FBCE82':'#463445';
  const ink=reef?'#803717':'#100E17',edge=reef?'#F7CA75':'#70495D';
  return {
    size:reef?.157:.16,len:2.17,young:.45,male:reef?1:SEADEVIL_MALE,female:reef?1.07:1,continuous:true,
    sitter:c=>{c.phase=.16;c.mv=.35;c.p.roll=.09;},
    plan:afloat({stride:.86,amp:reef?.26:.23,idle:reef?.17:.32,limber:.72},{
      pose(j,c){
        const step=Math.sin(c.phase*tau), bite=c.act==='eat'?Math.max(0,Math.sin(c.t*6.4))**4:0;
        const rod=j.at('lure'), jaw=j.at('jaw');
        if(rod>=0){
          j.rz[rod]=.09*Math.sin(c.t*2.51)+.14*Math.sin(c.t*4.3)*(c.act==='sit'?.91:.36)+bite*.27;
          j.ry[rod]=.125*Math.cos(c.t*1.7);
          const n=j.at('beacon');
          j.grow[n]=.97+.051*Math.sin(c.t*3.1)+.134*bite;
        }
        j.rz[jaw]=-(reef||rod<0?.017:.138)-bite*.46-.041*Math.sin(c.t*2.62);
        if(reef&&c.act!=='swim'){
          j.rx[0]*=.15;j.rz[0]*=.15;j.oy[0]*=.2;
          wing(j,'fin',Math.max(0,step)*.26*c.mv,.48*step*c.mv,0,Math.max(0,-step)*.26*c.mv,-.48*step*c.mv);
        }else wing(j,'fin',-.12+.24*step,-.21+.18*Math.sin(c.t*2.58),-.26);
      },
    }),
    build(b){
      const male=!reef&&b.v.male, tag=male?'dwarf':'';
      b.part('torso',null,[0,0,0],s=>{
        const hump=male?.66:1;
        s.hull([[-.627,.135,-.083,.083],[-.43,.218,-.153,.164],[-.287,.329*hump,-.304*hump,.26],
          [-.09,.461*hump,-.453*hump,.353],[.169,.556*hump,-.505*hump,.421],[.42,.587*hump,-.409*hump,.408],
          [.599,.546*hump,-.242*hump,.34],[.758,.426*hump,-.112*hump,.264],[.885,.273*hump,.036*hump,.171],
          [.938,.168*hump,.096*hump,.062]],shade(high,mid,low,45,132),{seg:16,square:reef?.88:.94});
        if(reef){
          for(let i=0;i<28;i++){
            const x=-.314+1.01*((.618*i)%1), y=.075+.342*Math.sin(7.41*i), r=.031+(i%4)*.011;
            s.stamp(blot(x,y,r,7,.34),i%2?'#F8BA5B':'#9C4419');
            if(i%2===0)s.stamp(blot(x,y,r*.61,7),ink,{lift:1.6});
          }
          // Soft rays along the back, rising out of a low membrane.
          s.foil([[[.176,.47,0],[-.502,.19,0],.059],[[.062,.682,0],[-.526,.393,0],.033],
            [[-.073,.679,0],[-.47,.485,0],.01]],across,[mid,high]);
          for(let i=0;i<8;i++)s.tube([[-.46+.074*i,.244+i*.029,0],[-.444+.08*i,.48+i*.033+.046*Math.sin(i*2.4),0]],[.027,.014],edge,4,2);
        }else{
          s.foil([[[-.32,.22,0],[-.621,.061,0],.05],[[-.351,.382,0],[-.671,.23,0],.026],
            [[-.494,.435,0],[-.617,.309,0],.005]],across,[mid,high]);
          for(let i=0;i<18;i++){
            const x=-.349+.057*i,y=(.12+.2*Math.sin(1.97*i))*hump;
            s.stamp(blot(x,y,.013+.007*(i%3),6),i%2?high:ink);
          }
        }
        const eye=male?.104:reef?.069:.052;
        s.gaze(.609,.303*hump,eye,ink,{iris:reef?'#FCB647':'#7897AF',lid:ink});
        s.stamp(stripe([[.348,-.214*hump],[.563,-.135*hump],[.722,-.059*hump],[.922,.103*hump]],[.003,.042,.056,.02]),ink);
        if(!reef&&!male)for(const side of [-1,1])for(let i=0;i<8;i+=s.detail>1.3?1:2){
          const t=i/7, x=.52+t*.389, y=-.18+.29*t, z=side*(.255-.162*t*t);
          s.tube([[x,y+.052,z],[x+.007,y-.056,z*.94],[x-.036,y-.092-.078*(i%3)/2,z*.81]],[.014,.009,.001],'#DBD3AC',4,2);
        }
      },{tag});
      b.part('jaw','torso',[.34,-.204,0],s=>{
        if(male){
          s.hull([[.27,-.05,-.289,.219],[.45,-.073,-.271,.313],[.736,.004,-.191,.234],
            [.926,.071,-.058,.113],[.99,.1,.013,.048]],shade(ink,low,mid),{seg:11});
          return;
        }
        s.hull([[.257,-.105,-.4,.222],[.45,-.167,-.408,.298],[.7,-.083,-.304,.27],[.909,.049,-.137,.172],[.989,.118,.024,.081]],
          shade(ink,low,mid,61,125),{seg:12,square:.81});
        if(!reef&&!male)for(const side of [-1,1])for(let i=0;i<8;i+=s.detail>1.3?1:2){
          const u=i/7, x=.529+.45*u,y=-.223+.3*u,z=side*(.238-.143*u*u);
          s.tube([[x,y-.065,z],[x,y+.059,z*.94],[x-.054,y+.127+.079*(i%3)/2,z*.86]],[.014,.009,.001],'#FFF3CE',4,2);
        }
      },{tag});
      if(!male){
        const tip:V3=reef?[1.005,.49,0]:[1.032,.502,0];
        b.part('lure','torso',[.529,.455,0],s=>{
          s.tube([[.52,.419,0],[.576,.647,0],[.687,.792,0],[.851,.843,0],[1.003,.753,0],tip],
            [.035,.029,.025,.021,.016,.012],bands(high,edge,edge,high,edge),6);
        });
        b.part('beacon','lure',tip,s=>{
          s.hull([[tip[0]-.071,tip[1]+.024,tip[1]-.024,.026],[tip[0]-.044,tip[1]+.087,tip[1]-.063,.059],
            [tip[0]+.021,tip[1]+.085,tip[1]-.077,.074],[tip[0]+.079,tip[1]+.02,tip[1]-.02,.018]],
            reef?shade('#E49238','#FFE7A0','#BD642C'):shade('#73FFFF','#DCFFFD','#51D9E5'),{seg:9});
          if(reef)for(let i=0;i<5;i++)s.lock([1,.47,0],[.94+.038*i,.381+.014*Math.sin(i),.042*Math.cos(i)],.018,across,high,cream);
        });
      }
      b.pair('fin','torso',[.161,-.163,.269],s=>{
        if(reef){
          s.tube([[.155,-.126,.289],[-.038,-.173,.437],[-.162,-.361,.481],[-.094,-.468,.47]],
            [.099,.104,.08,.06],bands(mid,high,mid),7);
          s.foil([[[-.168,-.397,.438],[-.162,-.401,.496],.043],[[.014,-.487,.34],[-.079,-.493,.623],.024],
            [[.108,-.5,.37],[.027,-.514,.631],.007]],up,[mid,edge]);
          for(let j=0;j<6;j++)s.tube([[-.124,-.432,.469],[.098-.014*j,-.507,.376+.052*j]],[.019,.009],edge,4,2);
        }else s.foil([[[.315,-.107,.348],[.115,-.03,.329],.041],[[.037,-.191,.501],[-.124,.04,.479],.032],
          [[-.157,-.171,.578],[-.236,.084,.511],.007]],up,[mid,high]);
      },{chiral:true});
      b.part('tail','torso',[-.41,.03,0],s=>{
        s.hull([[-.782,.112,-.055,.049],[-.652,.128,-.097,.088],[-.53,.172,-.129,.128],[-.347,.222,-.177,.159]],shade(high,mid,low),{seg:9});
      });
      b.part('tail2','tail',[-.714,.043,0],s=>{
        s.foil([[[-.657,.148,0],[-.657,-.08,0],.054],[[-.957,.307,0],[-.933,-.182,0],.028],
          [[-1.127,.269,0],[-1.138,-.139,0],.017],[[-1.187,.171,0],[-1.184,-.049,0],.004]],
          across,[mid,high,edge]);
        for(let i=0;i<9;i++){
          const h=i/8;
          s.tube([[-.702,.13*h-.027,0],[-1.109,.388*h-.121,0]],[.016,.004],mid,4,2);
        }
      });
      b.muzzle=[.945,.097];
    },
  };
}
export const AQUARIA_RIGS={axolotl,anglerfish:angler(false),frogfish:angler(true)};
