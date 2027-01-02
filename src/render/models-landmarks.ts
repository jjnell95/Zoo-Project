import type { LANDMARKS } from '../content/ids.ts';
import { RICE_PAPER } from './models-blossom-gardens.ts';
import type { Grow } from './models-trees.ts';
import { disc, lathe, pipe, ring, rod, type V3 } from './models-util.ts';

export const MOONSTONE='#96F4FF';
const gold='#ECAE48',slate='#464058',sandstone='#F7D9AD';

// Three peaked towers. Set the high one behind the entrance so the
// stepped roofs and the narrow lit windows read from across a lake.
const starfall_keep:Grow=(k,v)=>{
  const tile=['#3A4987','#19676D','#8F3052'][v],edge=['#313353','#153F48','#5D2549'][v],
    stone=['#FFDEAE','#EFDCC2','#E7D6D6'][v],shade=['#A17B78','#7F767D','#847085'][v];
  k.crease=37;
  k.box(1.146,.156,.973,slate,{p:[0,.078,0],top:shade});
  k.box(.968,1.119,.739,stone,{p:[0,.677,-.047],top:shade});
  k.box(.991,.096,.817,shade,{p:[0,.333,-.046]});
  const tower=(x:number,z:number,w:number,h:number,rise:number)=>{
    const base:V3=[x,0,z];
    k.add(lathe([[w,.123],[w*.913,.378],[w*.913,h-.244],[w*1.096,h-.164],
      [w*1.096,h],[0,h]],8),stone,{p:base});
    k.add(lathe([[w*1.124,h-.177],[w*1.124,h-.127]],8),shade,{p:base});
    k.add(lathe([[w*1.338,h-.071],[w*1.338,h]],8),edge,{p:base});
    k.add(lathe([[w*1.342,h],[w*.868,h+.159],[w*.368,h+.666*rise],[0,h+rise]],8),tile,
      {p:base,top:edge});
    k.add(lathe([[w*.596,h+.481*rise],[w*.526,h+.535*rise]],8),gold,{p:base});
    k.ball(.041,gold,{p:[x,h+rise,z],detail:0});
    k.box(.071,.187,w*1.854,RICE_PAPER,{p:[x,h-.476,z]});
    k.box(w*1.855,.153,.069,RICE_PAPER,{p:[x,h-.486,z]});
  };
  tower(0,-.162,.353,2.234,.787);
  tower(-.32,.206,.208,1.522,.596);
  tower(.32,.206,.208,1.439,.589);
  // Pennant, pole and gate under the parapet.
  k.add(rod([0,3.003,-.162],[0,3.251,-.162],.016,4),gold);
  k.sheet([[[0,3.234,-.162],[.327,3.169,-.162],[.018,3.102,-.162]]],'#EF423A');
  k.box(.449,.123,.456,tile,{p:[0,1.243,.235]});
  for(let i=-1;i<=1;i++)k.box(.078,.104,.098,stone,{p:[.145*i,1.351,.411]});
  k.box(.273,.514,.109,edge,{p:[0,.415,.404]});
  k.cyl(.136,.136,.116,edge,{p:[0,.668,.404],r:[Math.PI/2,0,0],seg:8});
  k.box(.17,.397,.032,RICE_PAPER,{p:[0,.391,.459]});
};

const moon_crystals:Grow=(k,v)=>{
  const shell=['#835AD2','#117AAE','#21A599'][v],shadow=['#452979','#214778','#155960'][v];
  k.crease=14;
  for(let i=0;i<6;i++){
    const a=i*2.4+v*.69,h=i===0?.788:.354+.134*Math.cos(a),w=i===0?.136:.083,
      base:V3=[Math.cos(a)*(i?.212:0),.015,Math.sin(a)*(i?.212:0)],
      r:V3=[i?.424*Math.sin(a):.074,a,i?-.412*Math.cos(a):-.038];
    k.add(lathe([[w,0],[w*.967,h*.595],[w*.899,h*.742]],5),shell,{p:base,r,top:shadow});
    k.add(lathe([[w*.899,h*.742],[0,h]],5),MOONSTONE,{p:base,r});
    k.add(lathe([[w*1.021,h*.196],[w*1.017,h*.267]],5),gold,{p:base,r});
    k.ball(.127,shadow,{p:base,s:[1,.528,1],detail:0});
  }
};

// A small outdoor fossil mount with a continuous spine, four pillar
// legs and paired ribs arching round the belly.
const titan_fossil:Grow=(k,v)=>{
  const fossil=['#F7E7BA','#C3C5C2','#E8C395'][v],base=['#783D32','#255964','#70485F'][v];
  k.crease=27;
  k.box(1.244,.071,.591,slate,{p:[0,.036,0],top:base});
  k.box(1.17,.071,.526,base,{p:[0,.099,0],top:sandstone});
  k.add(pipe([[-.628,.396,0],[-.391,.488,0],[-.209,.633,0],[.036,.659,0],
    [.219,.623,0],[.308,.74,0],[.323,.926,0],[.422,1.118,0],[.516,1.146,0]],
    [.009,.028,.047,.052,.049,.045,.036,.029,.027],6),fossil);
  for(let i=0;i<6;i++){
    const x=-.222+.079*i,y=.653-.81*x*x;
    k.add(rod([x,y,0],[x-.026,y+.099,0],.03,4,.006),fossil);
    for(const d of [-1,1])k.add(pipe([[x,y,0],[x,y-.065,.131*d],[x+.022,y-.223,.138*d],
      [x+.084,y-.281,.021*d]],[.018,.018,.012,.006],4),fossil);
  }
  for(const d of [-1,1])for(const f of [-1,1]){
    const x=f*.177;
    k.add(pipe([[x,.587,.093*d],[x+f*.028*d,.36,.141*d],[x+f*.047*d,.166,.141*d]],
      [.054,.042,.029],5),fossil);
    k.ball(.064,fossil,{p:[x+f*.047*d,.161,.141*d],s:[1,.503,.755],detail:0});
    k.ball(.093,fossil,{p:[x,.569,.081*d],s:[.91,.811,.732],detail:0});
  }
  k.ball(.083,fossil,{p:[.522,1.146,0],s:[1,.914,.756],detail:0});
  k.box(.108,.057,.09,fossil,{p:[.596,1.124,0]});
  k.box(.155,.02,.128,base,{p:[.084,.16,.221],r:[.577,0,0],top:gold});
  k.cyl(.024,.024,.139,slate,{p:[.53,1.154,0],r:[Math.PI/2,0,0],seg:5});
};

const elephant_fountain:Grow=(k,v)=>{
  const metal=['#4E9991','#987049','#82798C'][v],stone=['#E3C69C','#C7B998','#CEAB9F'][v];
  k.add(disc(.651,.093,16),slate);
  k.add(disc(.571,.154,16),'#41939F',{top:'#4CCFD5'});
  k.add(ring(.624,.544,.121,16),stone,{p:[0,.082,0],top:sandstone});
  k.add(disc(.237,.135,10),stone,{p:[-.136,.138,-.046]});
  for(const d of [-1,1])for(const f of [-1,1])
    k.cyl(.073,.061,.273,metal,{p:[-.144+d*.126,.381,-.038+f*.093],seg:6});
  k.ball(.219,metal,{p:[-.143,.556,-.038],s:[1.251,1,.826],detail:1,top:'#67A68E'});
  k.ball(.179,metal,{p:[.084,.659,-.038],detail:1});
  for(const d of [-1,1]){
    k.ball(.174,metal,{p:[.027,.662,-.038+d*.176],s:[.51,1,.767],r:[0,.38*d,.11],detail:0});
    k.ball(.023,slate,{p:[.208,.687,-.038+d*.114],detail:0});
    k.add(pipe([[.186,.598,-.038+d*.086],[.312,.511,-.038+d*.118],[.401,.541,-.038+d*.127]],
      [.026,.02,.004],5),sandstone);
  }
  k.add(pipe([[.201,.694,-.038],[.328,.591,-.038],[.414,.673,-.038],[.393,.809,-.038]],
    [.076,.059,.046,.038],7),metal);
  for(const d of [-1,1])k.add(pipe([[.396,.79,-.038],[.377,.954,.091*d-.038],
    [.305,1.018,.224*d-.038],[.183,.954,.324*d-.038],[.103,.727,.401*d-.038],
    [.098,.16,.446*d-.038]],[.018,.015,.016,.015,.011,.006],4),MOONSTONE);
};

export const LANDMARK_MODELS:Record<typeof LANDMARKS[number],Grow>={
  starfall_keep,moon_crystals,titan_fossil,elephant_fountain,
};
