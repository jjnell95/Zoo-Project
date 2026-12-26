// Small structures for the edge of a woodland path. Keep the front
// open and build to the same seat and hand heights as the figures.
import { Kit } from './kit.ts';
import { rod, type V3 } from './models-util.ts';
import { C, gable, pick, plinth, post, type Build, type Site } from './models-parts.ts';
import type { Spot } from './models-shows.ts';
import { shelterSeats } from './models-promenade-garden.ts';
const cedar='#874B35',cut='#D39261',iron='#3D484A',teal='#296A70',seafoam='#A2D4C9',cream='#FBEAC9',brass='#C78947',bone='#E8D5AC';
const amber='#E2C286',peach='#D66D38',vanilla='#FFE2A4',olive='#61793F',pine='#384F40';
const greens=['#456737','#718940','#9BAB58','#769348','#587641'],side=[-1,1];
const brown=['#995644','#8C483B','#AC6452'],green=['#46604B',pine,'#526E57'];
const seatSides=[-.365,0,.365];
export const TRAIL_SEATS = {
  forest_table:shelterSeats.picnic_pavilion,
  quiet_garden:side.flatMap(s=>seatSides.map((z):Spot=>({x:s*1.112,y:.215,z,heading:s>0?Math.PI:0,sit:true}))),
};
function leaf(k:Kit,x:number,y:number,z:number,r:number,i:number){
  k.ball(r,greens[i%5],{p:[x,y,z],detail:0,s:[1.16,.7,.92],r:[i*.13,i,2.4*i]});
}
function droplet(b:Kit,x:number,y:number,z:number,r:number){
  b.ball(r,seafoam,{p:[x,y,z],s:[1,1,.28]});
  b.cone(r*.96,r*1.72,seafoam,{p:[x,y+.19*r,z],s:[1,1,.28],seg:10});
}
function lantern(q:Site,x:number,y:number,z:number){
  q.b.cyl(.05,.04,.014,iron,{p:[x,y,z]});
  q.g.cyl(.041,.039,.08,'#FFE5A5',{p:[x,y+.011,z]});
  q.b.cyl(.026,.067,.049,teal,{p:[x,y+.115,z]});
}
const refill:Build=({b})=>{
  for(const s of side){
    const x=s*.292;
    b.cyl(.129,.149,.045,'#979183',{p:[x,0,-.326]});
    b.cyl(.087,.112,.53,teal,{p:[x,.042,-.326],seg:10});
    b.cyl(.112,.094,.072,seafoam,{p:[x,.54,-.326],seg:10});
    b.cyl(.086,.095,.028,C.steel,{p:[x,.262,-.24],seg:10});
    b.cyl(.072,.072,.006,iron,{p:[x,.29,-.24],seg:10});
    b.tube([[x,.515,-.273],[x,.516,-.2],[x,.484,-.178],[x,.443,-.178]],[.021,.021,.018,.016],C.steel);
    b.cyl(.027,.027,.12,s===1?'#317CA2':brass,{p:[x,.293,-.185],seg:9});
    b.cyl(.015,.027,.02,C.steel,{p:[x,.413,-.185]});
    post(b,x,-.326,.584,.916,.025,cedar);
  }
  b.box(.764,.249,.072,teal,{p:[0,.803,-.325]});
  b.box(.84,.046,.195,cedar,{p:[0,.943,-.325],top:cut});
  droplet(b,0,.78,-.283,.063);
  for(const s of side)for(let j=0;j<2;j++)b.box(.17,.014,.013,seafoam,{p:[s*.203,.779+j*.037,-.281]});
};
const mister:Build=({b})=>{
  for(const s of side){
    for(const z of [-.185,.185]){
      b.cyl(.066,.082,.132,C.stone,{p:[s*.415,0,z]});
      post(b,s*.415,z,.102,1.083,.033,teal,8);
      post(b,s*.415,z,.753,.826,.035,seafoam,8);
      b.add(rod([s*.415,.746,z],[s*.237,1.066,z],.019),teal);
    }
    b.box(.116,.054,.59,cedar,{p:[s*.408,1.081,0]});
    b.tube([[s*.412,.1,0],[s*.407,.978,0],[s*.356,1.057,0],[s*.31,1.026,0]],[.014,.014,.014,.014],brass);
    b.add(rod([s*.317,1.033,0],[s*.292,1.002,0],.027,7),iron);
  }
  for(let j=-2;j<=2;j++)b.box(1.001,.046,.07,teal,{p:[0,1.127,j*.13],top:'#487D71'});
  b.box(.216,.202,.036,teal,{p:[0,1.109,.315]});
  droplet(b,0,1.085,.333,.055);
  for(let i=0;i<37;i++){
    const s=i%2?1:-1,x=(.149+pick(i,9)*.303)*s;
    leaf(b,x,1.152-pick(i)*.084,.21-pick(i,2)*.469,.045+pick(3,i)*.034,i);
  }
};
const fruit:Build=({b})=>{
  b.box(.76,.243,.578,cedar,{p:[0,.3,0]});
  for(let i=-3;i<=3;i++)b.box(.102,.185,.024,i%2?peach:vanilla,{p:[i*.107,.29,.292]});
  for(const s of side){
    b.add(rod([s*.384,.152,0],[s*.438,.152,0],.15,12),iron);
    b.add(rod([s*.437,.152,0],[s*.451,.152,0],.108,12),cut);
    b.add(rod([s*.437,.152,0],[s*.468,.152,0],.036,7),C.steel);
    for(const z of [-.249,.249])post(b,s*.336,z,.035,1.012,.027,cedar);
  }
  b.box(.868,.049,.72,cut,{p:[0,.42,0]});
  for(let i=-1;i<=1;i++){
    const x=i*.273;
    for(const s of side)b.box(.265,.077,.022,cedar,{p:[x,.477,s*.259]});
    b.box(.02,.094,.562,cedar,{p:[x+.127,.472,0]});
    for(let j=0;j<11;j++){
      const dx=(j%2?-.055:.055)+pick(1,i,j)*.023, z=j>7?(j-9)*.12:-.185+Math.floor(j/2)*.123;
      const h=j>7?.593:.519;
      b.ball(.058,i===0?olive:i<0?'#E65633':'#FFB534',{p:[x+dx,h,z],detail:0,s:[1,i>0?1.14:.95,1]});
      if(j>7)leaf(b,x+dx+.025,h+.06,z,.024,j);
    }
  }
  for(let i=0;i<8;i++){
    const c=i%2?peach:vanilla;
    b.box(.122,.041,.864,c,{p:[(i-3.5)*.121,1.027,0],r:[.24,0,0]});
    b.box(.121,.086,.034,c,{p:[(i-3.5)*.121,.892,.42]});
    b.ball(.061,c,{p:[(i-3.5)*.121,.856,.42],s:[1,.56,.23],detail:0});
  }
  b.ball(.173,'#EC7C32',{p:[0,1.181,0],s:[1,.945,.897]});
  b.ball(.096,olive,{p:[.108,1.349,0],s:[1.07,.334,.598],r:[0,0,.31]});
  post(b,0,0,1.317,1.38,.016,cedar);
};
const shelter:Build=q=>{
  const {b}=q;
  plinth(b,1.98,1.98,.049,C.stone,'#CBB7A0');
  for(const x of side)for(const z of side){
    b.box(.158,.175,.158,C.stone,{p:[x*.885,.116,z*.867]});
    post(b,x*.885,z*.867,.156,1.125,.06,cedar,8);
    b.add(rod([x*.885,.793,z*.867],[x*.565,1.125,z*.867],.035,7),cut);
    b.add(rod([x*.885,.793,z*.867],[x*.885,1.116,z*.57],.033,7),cut);
    b.box(.142,.063,.142,amber,{p:[x*.885,1.023,z*.867]});
  }
  for(const z of [-.46,.46]){
    for(let i=-1;i<=1;i++)b.box(1.55,.044,.098,i?cut:cedar,{p:[0,.357,z+.106*i]});
    for(const s of side){
      for(let j=-1;j<=1;j++)b.box(1.55,.054,.052,cedar,{p:[0,.209,z+s*.29+j*.055],top:cut});
      for(const x of [-.61,.01,.61])b.add(rod([x,.053,z+s*.317],[x,.354,z+s*.071],.031,6),iron);
    }
    lantern(q,0,.381,z);
  }
  for(const s of side)b.box(1.916,.103,.128,cedar,{p:[0,1.108,s*.865]});
  gable(b,{w:2.009,d:2.049,y:1.145,h:.367,tones:brown,board:amber,fill:null,turn:true});
};

const garden:Build=q=>{
  const {b,t}=q;
  plinth(b,2.978,1.978,.047,'#A3A791','#D9D0B5');
  for(const s of side) {
    const x=s*1.115;
    for(const z of [-.74,.747]){
      post(b,x,z,.03,1.09,.045,cedar,7);
      b.box(.132,.13,.132,cut,{p:[x,.1,z]});
      b.add(rod([x,.695,z],[x,.962,z*.63],.024,6),cedar);
      if(z>0)lantern(q,x,.552,z);
    }
    for(let i=-1;i<=1;i++)b.box(.072,.043,1.23,cedar,{p:[x+i*.08,.193,0],top:cut});
    for(let i=0;i<3;i++)b.box(.037,.056,1.23,cut,{p:[x+(.102+i*.019)*s,.263+.065*i,0],r:[0,0,-s*.24]});
    for(const z of [-.48,.48])b.box(.207,.13,.082,iron,{p:[x,.112,z]});
    for(const i of side)b.box(.085,.088,1.836,cedar,{p:[x+.266*i,.985,0]});
    for(let i=-3;i<=3;i++)b.box(.741,.061,.081,cut,{p:[x,1.055,.261*i]});
    for(let i=0;i<57;i++){
      const z=.8-1.6*pick(i,s),off=(pick(i,2)-.5)*.65;
      leaf(b,x+off,1.147-pick(i)*.088,z,.105+pick(1,i)*.057,i);
      if(i%3===0){
        const top=1.142,a=x-s*.352+.089*off;
        b.cyl(.063,.021,.196+pick(i)*.134,i%2?'#AB8DC7':'#D2B7DF',{p:[a,.828+pick(i)*.092,z],seg:5});
        leaf(b,a,top,z,.076,i);
      }
    }
  }
  // A shallow irregular pool edged by water-worn stones.
  b.cyl(.752,.765,.112,'#417A76',{p:[0,.039,-.14],s:[.83,1,1],seg:25});
  t.cyl(.731,.748,.023,'#7ACCC4',{p:[0,.148,-.14],s:[.83,1,1],seg:25});
  for(let i=0;i<28;i++){
    const a=i*Math.PI/14,x=.624*Math.cos(a),z=.741*Math.sin(a)-.14;
    b.ball(.13,i%3?'#A59387':'#857C69',{p:[x,.122,z],s:[1.032,.715+.42*pick(i),1.27],r:[.2,-a,0],detail:0});
    if(i<11&&i>3)continue;
    leaf(b,x,.231,z+.01,.093,i);
    if(i%2===1)continue;
    const px=x*.58,pz=z*.57-.022;
    b.cyl(.085,.078,.014,olive,{p:[px,.172,pz],seg:9});
    for(let j=0;j<6;j++){
      const a=j*1.047;
      b.ball(.038,'#FFF2DA',{p:[px+.025*Math.cos(a),.208,pz+.025*Math.sin(a)],s:[1,.49,.45],r:[0,-a,.6],detail:0});
    }
    b.ball(.022,'#EBAB3B',{p:[px,.228,pz],detail:0});
  }
};
function wall(k:Kit,x:number,z:number,w:number,height:number,trim:string){
  const n=Math.ceil(w/.12);
  for(let i=0;i<n;i++)k.box(w/n-.004,height,.09,i%2?cedar:'#90553D',{p:[x+((i+.5)/n-.5)*w,height/2,z]});
  for(const y of [.11,height-.048])k.box(w,.09,.14,trim,{p:[x,y,z]});
}
const lodge:Build=q=>{
  const {b,g}=q;
  plinth(b,1.98,1.98,.052,C.stone,'#C7BDAA');
  b.box(1.76,1.17,1.267,cedar,{p:[0,.62,-.24]});
  wall(b,0,.392,1.781,1.214,amber);
  for(const s of side){
    const x=s*.441;
    for(const i of side)b.box(.044,.87,.048,amber,{p:[x+i*.238,.492,.464]});
    b.box(.449,.832,.03,pine,{p:[x,.47,.455]});
    b.box(.326,.175,.019,'#A6D1C2',{p:[x,.705,.479]});
    b.box(.358,.041,.045,amber,{p:[x,.603,.472]});
    b.ball(.032,brass,{p:[x+.152,.43,.489]});
    b.box(.249,.161,.051,green[0],{p:[x,.999,.453]});
    // Paired figures on the washroom signs.
    for(const v of side){
      b.ball(.021,cream,{p:[x+.033*v,1.046,.486],detail:0});
      b.box(.04,.063,.011,cream,{p:[x+.033*v,.98,.485]});
    }
    post(b,s*.819,.779,.049,1.159,.053,cedar,8);
    b.add(rod([s*.819,.856,.779],[s*.819,1.22,.476],.032,7),amber);
    g.box(.052,.101,.058,'#FFDD8B',{p:[s*.819,.945,.834]});
    for(let i=-1;i<=1;i++){
      b.box(.042,.44,.238,'#59958E',{p:[s*.883,.688,-.23+i*.268]});
      b.box(.061,.031,.248,amber,{p:[s*.901,.72,-.23+i*.268]});
    }
  }
  post(b,0,.568,.04,.478,.071,iron);
  b.cyl(.132,.079,.084,C.steel,{p:[0,.391,.564],seg:9});
  b.cyl(.105,.1,.012,'#5D959D',{p:[0,.473,.564],seg:9});
  b.tube([[0,.397,.496],[0,.562,.496],[0,.565,.569]],[.013,.013,.013],C.steel);
  gable(b,{w:2.016,d:2.01,y:1.165,h:.54,tones:green,board:amber,fill:brown,wall:1.752});
};
const nursery:Build=q=>{
  const {b,t,g}=q;
  plinth(b,2,2,.061,iron,'#DBD6C4');
  // A propagation raceway with racks of individually mounted fragments.
  b.box(1.594,.282,.99,teal,{p:[0,.184,-.065]});
  b.box(1.612,.05,1.021,seafoam,{p:[0,.332,-.065]});
  b.box(1.502,.044,.901,'#418D9D',{p:[0,.363,-.062]});
  t.box(1.554,.291,.969,'#93E3E7',{p:[0,.498,-.065]});
  for(const x of side)for(const z of side){
    post(b,.776*x,.48*z-.067,.347,.672,.019,teal);
    post(b,.89*x,.831*z,.049,1.279,.047,teal,7);
    b.box(.132,.057,.132,seafoam,{p:[.89*x,1.12,.831*z]});
  }
  for(const s of side){
    b.box(1.616,.032,.052,teal,{p:[0,.662,-.065+.48*s]});
    b.box(.049,.032,.973,teal,{p:[s*.78,.662,-.065]});
    b.box(.036,.041,1.897,seafoam,{p:[s*.851,1.195,0]});
    b.box(1.317,.075,.185,teal,{p:[0,.984,s*.291]});
    g.box(1.212,.025,.116,'#ADFFFB',{p:[0,.936,s*.291]});
    for(const j of side)post(b,.423*j,s*.291,.998,1.265,.011,iron);
  }
  for(let i=0;i<21;i++){
    const x=(i%7-3)*.199,z=(Math.floor(i/7)-1)*.306-.069;
    b.cyl(.061,.064,.043,cream,{p:[x,.382,z],seg:7});
    const r=.103+.067*pick(i),color=['#E5766C','#AA81C0','#EBAD46','#B2D6AF'][i%4];
    for(const s of side)b.tube([[x,.416,z],[x+s*.008,.46,z],[x+s*.049,.44+r*.54,z+.025*s],[x+s*.055,.435+r,z+.035*s]],[.026,.022,.017,.013],color,{seg:5});
    if(i%2===0)b.tube([[x,.426,z],[x,.49,z-.037],[x,.452+r,z-.043]],[.026,.02,.012],cream);
  }
  for(let i=-6;i<=6;i++)b.box(.138,.053,1.96,i%3?teal:seafoam,{p:[i*.154,1.32,0],r:[0,0,.369]});
  for(const s of side)b.box(2.045,.13,.086,teal,{p:[0,1.23,s*.901]});
  b.box(.965,.329,.074,teal,{p:[0,1.352,.965]});
  for(const s of side)b.tube([[0,1.238,1.013],[0,1.308,1.013],[s*.17,1.366,1.013],[s*.17,1.458,1.013]],[.022,.022,.023,.018],seafoam);
  post(b,0,1.013,1.274,1.466,.022,seafoam);
};

const gallery:Build=q=>{
  const {b,t,g}=q,slate='#476365',dark='#263F41';
  plinth(b,2.99,1.97,.06,iron,'#B9B7AA');
  b.box(2.858,1.46,1.72,dark,{p:[0,.774,-.054]});
  for(const s of side){
    for(let i=0;i<7;i++)b.box(.046,1.24,.212,slate,{p:[s*1.432,.773,-.734+i*.239]});
    b.box(2.966,.135,1.819,brass,{p:[0,.79+s*.648,0]});
    b.box(2.908,.086,.12,slate,{p:[0,.741+s*.536,.826]});
    b.box(.104,1.365,.149,slate,{p:[s*1.397,.735,.907]});
  }
  // Recess the front of the hall behind a glass specimen bay.
  b.box(1.946,.897,.076,'#173642',{p:[-.339,.798,.8]});
  b.box(1.99,.205,.325,slate,{p:[-.351,.231,.862],top:brass});
  t.box(1.915,.911,.016,'#A5D5DE',{p:[-.36,.796,1.021]});
  for(const x of [-1.34,-.639,.126,.635])b.box(.03,.986,.041,brass,{p:[x,.801,1.026]});
  for(const x of [.825,1.144]){
    b.box(.311,1.102,.097,slate,{p:[x,.625,.87]});
    b.box(.251,.691,.023,'#659A9E',{p:[x,.765,.924]});
    b.box(.031,.188,.037,brass,{p:[x+(x<1?.098:-.098),.47,.96]});
  }
  g.box(1.902,.03,.107,'#FFF1B8',{p:[-.361,1.225,.922]});
  // Curved tail, sacrum, raised neck and open jaws. The mount stands on
  // its own hind feet, with two narrow steel props behind the vertebrae.
  const spine:V3[]=[[-1.25,.54,.917],[-1.066,.663,.919],[-.782,.802,.912],[-.59,.831,.917],[-.37,.809,.916],[-.144,.827,.919],[.061,.963,.929],[.206,1.037,.931],[.332,1.062,.939]];
  b.tube(spine,[.009,.018,.024,.038,.032,.031,.028,.025,.019],bone,{seg:7});
  for(let i=1;i<spine.length;i++){
    const [x,y,z]=spine[i-1],[u,v]=spine[i];
    for(let k=0;k<3;k++){
      const a=x+(u-x)*k/3,c=y+(v-y)*k/3;
      b.add(rod([a,c,z],[a-.018,c+(i<2?.04:.078),z],.011,5),bone);
    }
  }
  for(let i=0;i<8;i++){
    const x=-.551+.066*i,depth=.114+.097*Math.sin(i*.504+.31);
    b.tube([[x,.814,.918],[x-.023,.755,.963],[x-.018,.665,.965],[x,.814-depth,.924]],[.016,.013,.011,.008],bone,{seg:5});
  }
  for(const s of side){
    const x=-.635+.065*s,z=.923+s*.045;
    const leg:V3[]=[[x,.822,z],[x+.09,.611,z],[x-.092,.463,z],[x-.011,.354,z],[x+.128,.354,z]];
    b.tube(leg,[.044,.04,.022,.02,.011],bone);
    for(const i of [1,2,3])b.ball(i===1?.042:.027,bone,{p:leg[i],detail:0});
    b.tube([[-.136,.789,z],[-.136+.037*s,.686,z],[.01,.671,z]],[.021,.014,.009],bone);
  }
  b.ball(.089,bone,{p:[.321,1.056,.931],s:[1.11,.984,.52]});
  b.ball(.04,dark,{p:[.329,1.083,.968],s:[1,.8,.32]});
  b.tube([[.311,1.06,.93],[.435,1.053,.93],[.502,1.044,.93]],[.051,.049,.035],bone);
  b.add(rod([.292,.994,.93],[.491,.944,.93],.015,6),bone);
  for(let i=0;i<5;i++)b.add(rod([.379+i*.026,1.018,.951],[.388+i*.026,.994,.951],.007,5),bone);
  for(const x of [-.76,-.121])post(b,x,.885,.315,.798,.008,iron);
  for(const x of [-1.032,-.27,.364])b.box(.201,.079,.015,cream,{p:[x,.24,1.029]});
  gable(b,{w:3.029,d:2.015,y:1.464,h:.328,tones:[slate,'#345153','#587072'],edge:brass,board:brass,fill:[slate],wall:2.838});
};
export const TRAIL_BUILDINGS={
  refill_station:refill,mist_arch:mister,orchard_cart:fruit,forest_table:shelter,
  quiet_garden:garden,trail_lodge:lodge,coral_nursery:nursery,fossil_gallery:gallery,
};
