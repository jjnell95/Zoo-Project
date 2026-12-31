import { GLIDERS } from '../core/gliders.ts';
import { WATCH_DECK, WATCH_RAILS, WATCH_SPOTS } from '../core/watch.ts';
import { Kit } from './kit.ts';
import { blade, disc, hoop, lathe, pipe, ring, rod, TAU, type V3 } from './models-util.ts';
import { awning, C, canopy, doorway, egg, globe, paste, planter, plinth, post, roof, wedges, type Build } from './models-parts.ts';
import type { Spot } from './models-shows.ts';

const sea='#185474',aqua='#38B6BA',mint='#137C71',orange='#EE6647',forest='#385E38',ochre='#CC6732';
const orbit=1.29;
const rays=[aqua,'#FD7858','#5385C6','#EFA51B','#15A486','#B279C1'].map((color,i)=>({
  a:i*TAU/GLIDERS,y:i%2?.807:.429,color,
}));

// Both the rays and the riders rotate around the spindle. Each craft
// has a bench for two, swept wings and painted cephalic fins.
const gliders:Build=({b,g,s})=>{
  // Fixed wooden corners for those who came along to watch. The safety
  // rails follow the rim just outside the widest part of each ray.
  for(const x of [-1,1])for(const z of [-1,1]){
    b.box(.88,.066,.88,C.logDark,{p:[1.531*x,.033,1.531*z]});
    for(let i=0;i<4;i++)b.box(.875,.026,.213,i%2?C.logLight:'#C49465',{p:[1.531*x,.079,(1.203+i*.219)*z]});
    const rail:V3[]=[[1.853*x,.294,.964*z],[1.478*x,.294,1.478*z],[.964*x,.294,1.853*z]];
    for(const [px,,pz] of rail)post(b,px,pz,0,.307,.023,sea);
    b.add(pipe(rail,[.019,.019,.019],5),C.gold);
  }
  b.add(disc(1.963,.115,54),sea,{top:'#258CB0'});
  for(const [r,h,c] of [[1.89,.172,aqua],[1.822,.148,C.cream],[1.411,.122,C.sky],[.742,.138,aqua]] as const)
    b.add(ring(r+.054,r,h,48),c);
  for(let i=0;i<28;i++){
    const a=i*TAU/28;
    globe(g,1.912*Math.cos(a),.212,1.912*Math.sin(a),.045,i%2?C.cream:C.gold,6,3);
  }
  b.add(lathe([[.327,.13],[.379,.196],[.286,.363],[.163,.426],[.102,1.67],[.174,1.76],[.176,2.08],[0,2.148]],18),sea);
  for(const y of [.38,.63,1.64,1.9])b.add(ring(y===.38?.316:.178,.089,.081,16),C.gold,{p:[0,y,0]});
  wedges(s,lathe([[0,1.956],[.649,1.956],[.64,2.076],[.476,2.13],[.217,2.27],[.084,2.345],[0,2.345]],24),
    12,[aqua,C.cream]);
  s.cyl(.085,.123,.142,C.gold,{p:[0,2.313,0]});
  globe(g,0,2.455,0,.115,C.cream,12,6);
  for(const {a,color,y} of rays){
    const k=new Kit();
    k.add(pipe([[-orbit,1.804-y,0],[-.59,1.574-y,0],[-.44,.229,.055],[-.23,.08,.024]],
      [.052,.038,.032,.039],6),C.gold);
    k.add(rod([-orbit,1.508-y,0],[-.534,1.232-y,0],.026,5),sea);
    egg(k,[0,.03,0],[.349,.135,.454],color);
    egg(k,[0,-.014,-.071],[.317,.096,.391],C.cream);
    k.add(pipe([[0,.05,.281],[0,.022,.503],[.041,-.032,.683],[.096,.057,.794]],[.045,.024,.013,.006],5),sea);
    for(const d of [-1,1]){
      const tip:V3=[.642*d,.201,.128],joint:V3=[.447*d,.113,-.119];
      k.sheet([[[.143*d,.061,-.368],joint,tip,[.248*d,.071,.29]],
        [[.142*d,.07,-.363],[.25*d,.07,.291],[.056*d,.072,.26]]],color);
      k.sheet([[[.29*d,.116,-.221],joint,tip,[.435*d,.142,.037]]],C.cream);
      k.add(pipe([[.169*d,.028,-.296],[.175*d,.058,-.477],[.089*d,.084,-.552]],
        [.077,.053,.016],6),color);
      globe(k,.236*d,.086,-.272,.046,C.cream);
      globe(k,.25*d,.095,-.296,.03,C.ink);
      for(let i=0;i<3;i++)globe(k,(.31+i*.073)*d,.091+i*.026,.101,.021,C.cream,5,3);
    }
    k.box(.5,.079,.266,C.cream,{p:[0,.155,.042]});
    k.box(.506,.171,.056,sea,{p:[0,.234,.172]});
    for(const d of [-1,1])post(k,.238*d,-.108,.126,.291,.014,sea);
    k.add(rod([-.247,.285,-.107],[.247,.285,-.107],.021,6),C.gold);
    paste(s,k,{p:[orbit*Math.cos(a),y,orbit*Math.sin(a)],r:[0,-a,0]});
  }
};
const flyers:Spot[]=rays.flatMap(({a,y})=>[-.127,.127].map(d=>({
  x:(orbit+d)*Math.cos(a)-.042*Math.sin(a),z:(orbit+d)*Math.sin(a)+.042*Math.cos(a),
  heading:a-Math.PI/2,y:y+.195,sit:true,
})));

function scope(k:Kit,x:number,whales:boolean){
  const trim=whales?sea:forest;
  post(k,x,-.773,WATCH_DECK,.59,.029,C.steelDark,8);
  k.cyl(.068,.059,.045,trim,{p:[x,.574,-.773]});
  for(const side of [-1,1]){
    const u=x+side*.045;
    k.add(rod([u,.623,-.657],[u,.694,-.875],.038,8,.048),C.ink);
    k.add(rod([u,.679,-.803],[u,.701,-.888],.05,8,.055),whales?aqua:ochre);
    k.add(rod([u,.701,-.889],[u,.706,-.904],.042,8),C.sky);
  }
  globe(k,x,.633,-.77,.057,trim);
}

function lookout(whales:boolean):Build{
  return ({b,g,t})=>{
    const body=whales?sea:forest,edge=whales?aqua:ochre;
    plinth(b,2.94,1.663,.174,body,C.log);
    for(let i=0;i<14;i++)b.box(2.93,.068,.115,i%3?C.logLight:C.log,{p:[0,WATCH_DECK-.035,-.88+.121*i]});
    for(let i=0;i<3;i++)b.box(1.03,.082,.168,C.logLight,{p:[0,.041+.066*i,.943-i*.155]});
    for(const x of [-1.38,-.465,.465,1.38]){
      post(b,x,-.907,WATCH_DECK,.585,.036,body,6);
      globe(g,x,.598,-.907,.048,C.cream);
    }
    for(const y of [.354,.51])b.box(2.817,.042,.037,whales?C.cream:C.logEnd,{p:[0,y,-.916]});
    for(const x of WATCH_RAILS)scope(b,x,whales);
    for(const d of [-1,1]){
      const x=1.387*d;
      for(const z of [-.724,.668]){
        post(b,x,z,.16,1.238,.059,body,7);
        for(const y of [.264,.975,1.151])post(b,x,z,y,y+.069,.075,edge,7);
      }
      b.box(.073,.056,1.456,edge,{p:[x,.609,-.053]});
      b.box(.864,.49,.077,body,{p:[.956*d,.482,.708]});
      for(let i=0;i<4;i++)b.box(.859,.036,.096,i===3?edge:C.logLight,{p:[.956*d,.321+.133*i,.71]});
      b.box(.813,.067,.184,C.logEnd,{p:[.956*d,.751,.708]});
      globe(g,.646*d,.961,.643,.086,'#FFDB89',8,5);
      post(b,.646*d,.643,.977,1.222,.012,C.ink);
      if(whales){
        t.box(.03,.318,1.373,C.window,{p:[x,.411,-.012]});
        b.add(hoop(.187,.187,.049,16,6),C.white,{p:[1.469*d,.703,.192],r:[0,Math.PI/2,0]});
        for(const side of [-1,1])b.box(.101,.099,.116,C.red,{p:[1.469*d,.703+.18*side,.192]});
      }else{
        for(let i=0;i<13;i++)post(b,x,-.685+.11*i,.233,.747+.071*Math.cos(i*5),.045,i%3?C.thatch:C.straw);
        planter(b,1.05*d,.891,.714,.237,[C.orange,C.cream,C.yellow],{h:.147});
      }
    }
    if(whales){
      // A striped canvas canopy and a breaching whale on the ridge.
      b.box(2.916,.088,1.49,body,{p:[0,1.24,.095]});
      awning(b,3.021,1.656,1.188,1.407,.307,12,8,[edge,C.cream],{z:.103});
      b.box(2.439,.064,1.101,sea,{p:[0,1.391,.103]});
      // A pale inlay keeps the dark whale readable from the overhead map.
      b.box(2.346,.017,1.007,'#92DDDC',{p:[0,1.425,.103]});
      for(const side of [-1,1])for(let i=0;i<3;i++){
        const x=side*(.782+.12*(i%2)),z=.103+.209*(i-1);
        b.box(.316,.015,.041,C.white,{p:[x,1.437,z]});
      }
      egg(b,[.042,1.585,.088],[.457,.226,.23],sea,[0,0,.18],14,7);
      egg(b,[.121,1.499,.104],[.342,.098,.221],C.cream,[0,0,.218],14,6);
      b.add(pipe([[-.197,1.534,.091],[-.46,1.521,.091],[-.587,1.666,.091]],[.172,.089,.047],8),sea);
      for(const d of [-1,1]){
        egg(b,[-.643,1.71,.096+d*.117],[.103,.048,.204],aqua,[.25*d,0,.19],9,4);
        egg(b,[-.052,1.522,.103+.232*d],[.147,.036,.059],aqua,[0,.52*d,.295],9,4);
        globe(b,.276,1.606,.095+.197*d,.038,C.white);
        globe(b,.284,1.611,.095+.223*d,.024,C.ink);
      }
    }else{
      roof(b,{w:3.054,d:1.891,y:1.159,h:.479,ridge:1.423,round:24,n:32,courses:4});
      b.box(1.54,.076,.132,body,{p:[0,1.637,0]});
      // A paw mark visible from the entrance.
      b.box(.71,.497,.089,forest,{p:[0,1.461,.754]});
      egg(b,[0,1.409,.813],[.13,.104,.035],C.gold);
      for(let i=-1;i<=1;i++)egg(b,[.129*i,1.56-.037*Math.abs(i),.81],[.056,.076,.027],C.cream);
      for(const d of [-1,1])b.add(rod([.628*d,1.562,-.138],[.836*d,1.844,.083],.041,6),C.logDark);
    }
  };
}

const cafe:Build=({b,g,t})=>{
  plinth(b,2.953,1.945,.088,C.logDark,C.logLight);
  b.box(2.57,.984,1.469,mint,{p:[0,.552,-.152]});
  for(let i=0;i<6;i++)b.box(2.66,.038,1.506,i===4?orange:C.logLight,{p:[0,.161+.144*i,-.152]});
  doorway(b,.538,.828,{p:[.799,.088,.617]},C.cream);
  b.box(1.476,.472,.067,C.logDark,{p:[-.431,.753,.613]});
  t.box(1.372,.354,.029,C.window,{p:[-.424,.778,.658]});
  for(const x of [-1.13,-.643,-.171,.292])b.box(.038,.442,.059,C.cream,{p:[x,.748,.681]});
  b.box(1.577,.083,.274,C.logEnd,{p:[-.429,.548,.732]});
  for(let i=0;i<4;i++){
    const x=-.988+i*.329;
    b.cyl(.089,.064,.089,C.cream,{p:[x,.591,.771]});
    globe(b,x-.028,.686,.771,.045,orange);
    globe(b,x+.032,.689,.781,.041,C.yellow);
  }
  for(const d of [-1,1]){
    b.box(.082,.403,.873,C.logDark,{p:[1.316*d,.723,-.154]});
    for(let i=0;i<4;i++)b.box(.108,.045,.85,orange,{p:[1.342*d,.612+.084*i,-.151]});
    post(b,1.344*d,.813,.053,1.14,.042,C.logDark);
    globe(g,1.203*d,.901,.852,.073,'#FFE3A6');
    planter(b,1.19*d,.853,.465,.231,[C.yellow,C.orange,C.pink],{h:.144});
  }
  canopy(b,2.773,.492,1.021,1.166,12,[orange,C.cream],{p:[0,0,.518]});
  roof(b,{w:2.972,d:1.903,y:1.067,h:.516,z:-.062,ridge:1.461,n:32,round:15,courses:5});
  egg(b,[.01,1.647,0],[.317,.264,.273],'#81AC36',[0,0,0],12,7);
  b.cyl(.189,.228,.064,C.cream,{p:[0,1.847,0],seg:12});
  b.add(rod([.038,1.85,.024],[.118,1.997,.058],.017,6),orange);
  for(let i=0;i<8;i++)b.sheet(blade([-.22,1.584,.033],i*.785,.423,.123,1.312,1.963,5,undefined,.28),i%2?C.greenDark:C.green);
};

export const ISLAND_VENUES={manta_gliders:gliders,whale_watch:lookout(true),predator_hide:lookout(false),coconut_cafe:cafe};
export const ISLAND_SEATS={manta_gliders:flyers,whale_watch:WATCH_SPOTS,predator_hide:WATCH_SPOTS};
