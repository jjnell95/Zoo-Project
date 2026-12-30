// Built from the same kit as the park. The glazed cedar canopy faces
// the animals, a stone hearth and lower wing shelter the arrival court.
import { BOARD_TOP as floor,CUSHION,TABLE_X,TABLE_Z,TERRACE_SEATS } from '../core/terrace.ts';
import { fieldstone,gable,planks,type Build,type Site } from './models-parts.ts';
import { rod } from './models-util.ts';
import type { Kit } from './kit.ts';

export const ROOF=['#304E46','#2C443E','#3A594D','#426251'];
export const LINEN=['#F2D294','#D4A263','#F7E6BD'];
export const REDWOOD=['#985433','#AD673D','#934C2C','#B87548','#9A5632'];
export const BASALT=['#514941','#756D60','#877968','#645F54','#585955'];
const timber='#673722',grain='#D99A66',rafter='#563727',iron='#303937',bronze='#B47A39',oldGold='#D5AC65',milk='#FFF2D1';
const rock={size:.132,tones:BASALT,mortar:'#393A38'};
const side=[-1,1];

// A dark cap keeps the glow low and narrow at night.
export function lodgeLight({b,g}:Site,x:number,y:number,z:number){
  b.box(.117,.025,.117,iron,{p:[x,y,z]});
  g.box(.082,.137,.082,'#FFE6A7',{p:[x,y+.072,z]});
  b.box(.145,.026,.145,iron,{p:[x,y+.146,z],top:bronze});
  for(const i of side)b.box(.014,.14,.015,iron,{p:[x+i*.043,y+.073,z+i*.043]});
}
// Slender understory beside the stonework. These are decorative parts
// of the structure, never credited as habitat cover or enrichment.
export function bedWall(b:Kit,x:number,z:number,w:number,d:number,y:number){
  fieldstone(b,w,.215,d,[x,y,z],{...rock,size:.102,cap:.04});
  const tones=['#567149','#658044','#89A855','#385C3F','#B1B65D'];
  for(let j=0;j<9;j++){
    const u=(j-4)*w/10,h=.12+.055*Math.cos(j*3.1);
    b.ball(.11,tones[j%5],{p:[x+u,y+.215+h*.28,z+.042*Math.sin(j*2)],detail:0,s:[.74,h*7,.87],r:[0,j,.56*Math.sin(j)]});
    if(j%3===0)b.ball(.033,'#DE9B63',{p:[x+u,y+.293+.48*h,z+.063],detail:0});
  }
}
function tables(b:Kit){
  for(const x of TABLE_X){
    const z=TABLE_Z;
    b.cyl(.066,.117,.294,iron,{p:[x,floor,z],seg:6});
    b.box(.375,.053,.634,timber,{p:[x,floor+.29,z],top:grain});
    b.box(.383,.011,.226,LINEN[0],{p:[x,floor+.321,z]});
    for(const i of side){
      b.cyl(.067,.052,.019,milk,{p:[x+i*.079,floor+.317,z+i*.183],seg:9});
      b.cyl(.054,.041,.01,'#D77A2D',{p:[x+i*.079,floor+.334,z+i*.183]});
    }
    b.cyl(.028,.044,.087,ROOF[0],{p:[x,floor+.326,z],seg:6});
    b.ball(.049,'#A7B259',{p:[x,floor+.418,z],detail:0,s:[1,1.35,1]});
  }
  for(const {x,z,heading} of TERRACE_SEATS){
    const y=CUSHION,angle=-heading;
    b.box(.14,.15,.16,timber,{p:[x,y-.105,z],r:[0,angle,0]});
    b.box(.213,.056,.223,LINEN[1],{p:[x,y-.028,z],r:[0,angle,0],top:LINEN[2]});
    b.box(.032,.264,.23,ROOF[2],{p:[x-.107*Math.cos(heading),y+.032,z-.107*Math.sin(heading)],r:[0,angle,0],top:grain});
  }
}
export const diningTerrace:Build=q=>{
  const {b,g,t}=q;
  b.box(3.9,floor-.015,2.71,rafter,{p:[0,(floor-.015)*.5,-.106]});
  for(let i=0;i<23;i++)
    b.box(3.91,.025,.116,REDWOOD[i%5],{p:[0,floor-.0125,-1.404+i*.118]});
  for(let j=0;j<3;j++)b.box(1.25-j*.046,.046*(j+1),.16,rock.tones[j+1],{p:[0,.023*(j+1),1.422-j*.124],top:'#C1AB87'});
  tables(b);
  // Open-sided covered gallery, with a low bronze rail and skylights.
  const back=-1.397;
  for(const x of [-1.916,-.973,0,.973,1.916]){
    b.box(.081,1.145,.081,timber,{p:[x,.702,back]});
    b.box(.113,.088,.113,iron,{p:[x,.187,back]});
    b.box(.067,.066,1.434,rafter,{p:[x,1.246,-.731]});
    for(const s of side){
      if(Math.abs(x+s*.18)>1.96)continue;
      b.add(rod([x,1.013,back],[x+s*.217,1.203,back],.028,5),REDWOOD[1]);
    }
  }
  b.box(3.92,.047,.075,grain,{p:[0,.48,back]});
  b.box(3.91,.027,.052,iron,{p:[0,.29,back]});
  b.box(3.94,.1,.092,timber,{p:[0,1.205,back],top:bronze});
  // Transparent cover reveals seated parties even in a high management view.
  t.box(3.857,.02,1.36,'#BDDCD6',{p:[0,1.273,-.718]});
  for(let j=0;j<11;j++)b.box(.043,.072,1.405,REDWOOD[2],{p:[(j-5)*.385,1.307,-.735],top:grain});
  for(const s of side){
    const x=s*1.283;
    fieldstone(b,1.188,.415,1.02,[x,floor,.63],{...rock,cap:.043});
    planks(b,1.17,.77,.98,[x,.551,.63],REDWOOD,{size:.121});
    for(const dir of side){
      const z=.63+dir*.506;
      b.box(.86,.454,.036,rafter,{p:[x,.904,z]});
      g.box(.8,.392,.02,'#FFE0A0',{p:[x,.904,z+dir*.024]});
      b.box(.95,.044,.117,grain,{p:[x,.66,z+dir*.026]});
      for(let j=-1;j<=1;j++)b.box(.025,.441,.048,timber,{p:[x+j*.208,.904,z+dir*.041]});
      b.box(.845,.026,.051,timber,{p:[x,1.017,z+dir*.041]});
    }
    bedWall(b,x,1.305,1.17,.252,0);
    b.box(.111,1.196,.155,timber,{p:[s*.616,.73,1.103]});
    lodgeLight(q,s*.614,.892,1.235);
    b.add(rod([s*.615,1.008,1.125],[s*.332,1.293,1.125],.042,5),grain);
    b.box(.079,1.115,.088,timber,{p:[s*1.906,.699,-.056]});
    b.box(.062,.052,1.39,grain,{p:[s*1.92,.477,-.721]});
    b.box(.06,.03,1.39,iron,{p:[s*1.92,.297,-.721]});
  }
  b.box(3.94,.125,.118,timber,{p:[0,1.264,-.02]});
  b.box(3.94,.139,.134,timber,{p:[0,1.275,1.167]});
  gable(b,{w:3.996,d:1.54,y:1.342,h:.46,z:.622,tones:ROOF,courses:5,size:.215,edge:rafter,board:grain,fill:REDWOOD});
  // Projecting entrance gable on a pair of braces. A fir carved in brass.
  gable(b,{w:1.135,d:1.64,y:1.342,h:.488,z:.907,turn:true,tones:ROOF,courses:4,size:.188,edge:rafter,board:grain,fill:REDWOOD});
  b.box(1.22,.215,.09,ROOF[0],{p:[0,1.24,1.281],top:oldGold});
  for(const x of [-.25,0,.25]){
    b.box(.028,.115,.018,oldGold,{p:[x,1.23,1.341]});
    b.cone(.084,.154,LINEN[0],{p:[x,1.194,1.344],s:[1,1,.312],seg:5});
  }
  fieldstone(b,.36,1.88,.35,[-1.482,.14,.419],rock);
  b.box(.437,.06,.433,iron,{p:[-1.482,2.05,.419],top:rock.tones[2]});
};

// The quiet hide has a low plinth and a single long slit. A recessed
// sill screens the row of visitors without turning it into an elevated deck.
export const cedarHide:Build=q=>{
  const {b,t}=q;
  b.box(2.89,.038,.86,REDWOOD[0],{p:[0,.019,0]});
  fieldstone(b,2.87,.23,.13,[0,.01,-.387],rock);
  b.box(2.91,.038,.195,grain,{p:[0,.257,-.367]});
  t.box(2.748,.474,.021,'#839993',{p:[0,.505,-.379]});
  for(const x of [-1.4,-.473,.473,1.4]){
    b.box(.077,.796,.078,timber,{p:[x,.582,-.38]});
    b.box(.091,.043,.092,bronze,{p:[x,.304,-.38]});
  }
  for(const s of side){
    const x=s*.939;
    fieldstone(b,.977,.27,.193,[x,.03,.316],rock);
    planks(b,.941,.636,.172,[x,.3,.316],REDWOOD,{size:.109,back:timber});
    planks(b,.097,.719,.608,[s*1.362,.199,-.049],REDWOOD,{size:.106,back:timber});
    b.box(1.035,.041,.191,grain,{p:[x,.303,.348]});
    b.box(.085,.919,.127,rafter,{p:[s*.464,.514,.353]});
    b.box(.076,.933,.16,rafter,{p:[s*1.405,.529,.354]});
    b.add(rod([s*.483,.693,.389],[s*.735,.946,.389],.033,5),timber);
    lodgeLight(q,s*.88,.69,.437);
  }
  b.box(2.939,.155,.099,timber,{p:[0,.836,-.386]});
  b.box(2.949,.039,.178,LINEN[1],{p:[0,.766,-.397]});
  for(const s of side)b.box(2.967,.089,.133,rafter,{p:[0,.946,s*.4]});
  gable(b,{w:2.985,d:.998,y:.984,h:.348,tones:ROOF,edge:timber,courses:4,size:.19,board:grain,fill:REDWOOD});
  b.box(.763,.148,.069,ROOF[2],{p:[0,.935,.447]});
  for(const x of [-.163,0,.163]){
    b.box(.018,.091,.016,LINEN[0],{p:[x,.931,.488]});
    b.cone(.057,.092,LINEN[0],{p:[x,.91,.495],s:[1,1,.26],seg:5});
  }
};
