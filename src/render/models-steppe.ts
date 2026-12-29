// Shops on the steppe walk. Large silhouettes double as signs at park scale.
// The studio faces the afternoon sun and the club has a shaded front porch.
import { C, gable, plinth, post, type Build, type Site } from './models-parts.ts';
import type { Kit } from './kit.ts';
import { rod } from './models-util.ts';

const signs = [-1,1], walnut='#694330', birch='#EAC995', shadow='#372A2A', pearl='#FFF2D4';
const teal='#287C88', honey='#E7A54D', forest='#386344', sunset='#D4813E', brick='#AF4938', bay='#397D7B';

function lantern({b,g}:Site,x:number,y:number,z:number) {
  b.cyl(.066,.052,.034,shadow,{p:[x,y,z],seg:6});
  g.cyl(.073,.052,.128,'#FFE398',{p:[x,y+.028,z],seg:6});
  b.cyl(.028,.09,.049,walnut,{p:[x,y+.15,z],seg:6});
}
function door({b,g}:Site,x:number,z:number,color:string){
  b.box(.56,.902,.08,walnut,{p:[x,.488,z]});
  b.box(.476,.855,.032,color,{p:[x,.47,z+.045]});
  g.box(.344,.356,.021,'#F6C87A',{p:[x,.643,z+.064]});
  b.box(.034,.4,.035,walnut,{p:[x,.65,z+.078]});
  b.box(.38,.034,.035,walnut,{p:[x,.653,z+.078]});
  b.box(.376,.228,.024,walnut,{p:[x,.247,z+.069]});
  b.ball(.037,C.gold,{p:[x+.172,.406,z+.094]});
}
function windows({b,g}:Site,w:number,z:number,y:number,trim:string){
  for(const s of signs){
    const x=s*w;
    b.box(.052,.622,.646,walnut,{p:[x,y,z]});
    g.box(.031,.536,.567,'#FCDA8F',{p:[x+s*.028,y,z]});
    b.box(.069,.57,.045,trim,{p:[x+s*.023,y,z]});
    b.box(.072,.039,.6,trim,{p:[x+s*.025,y+.074,z]});
    b.box(.13,.05,.737,trim,{p:[x+s*.034,y-.315,z]});
  }
}
function planter(b:Kit,x:number,z:number,c:string){
  b.cyl(.16,.119,.19,c,{p:[x,.053,z],seg:9});
  b.cyl(.17,.17,.049,walnut,{p:[x,.222,z],seg:9});
  for(let i=0;i<7;i++){
    const dx=Math.sin(i*2.4)*.106,dz=Math.cos(i*2.4)*.095;
    b.ball(.1,i%2?'#577A39':'#789642',{p:[x+dx,.311,z+dz],s:[.81,1.11,.86],detail:0});
    if(i%2)b.ball(.051,i===3?C.yellow:'#EA6551',{p:[x+dx,.421,z+dz],detail:0});
  }
}
const studio:Build=q=>{
  const {b}=q;
  plinth(b,1.984,1.96,.047,C.stone,'#D3B688');
  b.box(1.714,1.13,1.248,teal,{p:[0,.61,-.233]});
  for(let i=0;i<11;i++)b.box(.148,1.09,.03,i%2?birch:'#E7BE83',{p:[(i-5)*.152,.6,.396]});
  windows(q,.856,-.184,.627,birch);
  door(q,.108,.42,teal);
  gable(b,{w:1.953,d:1.49,y:1.14,h:.404,z:-.234,tones:[teal,'#43999D','#3B8590'],board:pearl,fill:[honey],wall:1.714});
  // Striped canvas canopy with a scalloped edge.
  for(let i=-5;i<=5;i++){
    const x=i*.167,c=i%2===0?honey:pearl;
    b.box(.168,.042,.684,c,{p:[x,1.103,.632],r:[.249,0,0]});
    b.ball(.086,c,{p:[x,1.026,.949],s:[1.02,.974,.39]});
  }
  for(const s of signs)post(b,s*.858,.882,.04,1.054,.026,walnut);
  // Framed miniature of a red fox propped on an easel.
  for(const s of signs)b.add(rod([-.445+s*.197,.049,.833],[-.445+s*.046,.889,.754],.026),walnut);
  b.box(.472,.522,.038,walnut,{p:[-.445,.55,.86]});
  b.box(.419,.461,.022,pearl,{p:[-.445,.55,.884]});
  for(const s of signs)b.cone(.063,.164,'#BA512F',{p:[-.445+s*.093,.603,.909],s:[1,.79,.25],r:[0,0,-s*.36]});
  b.ball(.161,'#DC6930',{p:[-.445,.536,.91],s:[1,.77,.178]});
  b.ball(.085,pearl,{p:[-.445,.485,.938],s:[1,.84,.12]});
  for(const s of signs)b.ball(.022,shadow,{p:[-.445+s*.064,.554,.944],detail:0});
  b.ball(.03,shadow,{p:[-.445,.477,.95],detail:0});
  planter(b,.628,.711,teal);
  // A giant palette and brush above the counter.
  b.ball(.367,honey,{p:[.208,1.536,.392],s:[1.35,.713,.202],r:[0,0,.21],detail:2});
  for(const [i,c] of [brick,C.yellow,forest,teal,'#734989'].entries()){
    b.ball(.066,c,{p:[.193+.36*Math.cos(i*.72),1.527+.177*Math.sin(i*.72),.458],s:[1,.86,.324]});
  }
  b.add(rod([.684,1.33,.52],[-.233,1.57,.529],.027),walnut);
  b.ball(.088,teal,{p:[-.275,1.591,.528],s:[1.45,.74,.45],r:[0,0,-.26]});
  lantern(q,.562,.742,.495);
};
const club:Build=q=>{
  const {b}=q;
  plinth(b,1.969,1.956,.052,C.stone,'#C0A388');
  b.box(1.697,1.112,1.277,forest,{p:[0,.603,-.221]});
  for(let i=0;i<10;i++)b.box(1.74,.102,.082,i%2?'#B77B4D':'#C48C58',{p:[0,.111+i*.108,.43]});
  windows(q,.847,-.153,.626,sunset);
  door(q,0,.474,forest);
  for(const s of signs){
    post(b,s*.808,.787,.059,1.227,.067,walnut,8);
    b.add(rod([s*.808,.777,.79],[s*.526,1.121,.79],.049),birch);
    lantern(q,s*.506,.675,.541);
    planter(b,s*.564,.738,sunset);
  }
  b.box(1.755,.141,.112,walnut,{p:[0,1.089,.797]});
  gable(b,{w:1.98,d:1.98,y:1.146,h:.636,turn:true,tones:[forest,'#426E51','#537649'],board:birch,fill:[forest],wall:1.726});
  // Club badge over the porch and spotting scopes on either side.
  b.cyl(.245,.222,.069,sunset,{p:[0,1.314,.946],seg:6,r:[Math.PI/2,0,0]});
  b.ball(.085,pearl,{p:[0,1.284,1.019],s:[1.24,.804,.21]});
  for(let j=0;j<4;j++)b.ball(.039,pearl,{p:[(j-1.5)*.076,j===0||j===3?1.354:1.408,1.026],s:[.81,1.1,.46]});
  for(const s of signs){
    post(b,s*.461,.92,.051,.65,.022,walnut);
    b.add(rod([s*.46,.632,.806],[s*.46,.684,1.007],.037,7,.068),shadow);
    b.add(rod([s*.46,.684,1.005],[s*.46,.69,1.02],.048,7),C.sky);
  }
  post(b,0,-.415,1.8,2.011,.016,walnut);
  b.box(.264,.139,.026,sunset,{p:[.134,1.93,-.415],r:[0,-.124,0]});
};
const kitchen:Build=q=>{
  const {b,g}=q;
  plinth(b,2.989,2.989,.053,C.stone,'#CCB18E');
  b.box(2.651,1.334,2.142,'#F0C17A',{p:[0,.707,-.319]});
  b.box(2.691,.283,2.195,brick,{p:[0,.184,-.319]});
  for(const z of [-.817,.14])windows(q,1.325,z,.76,bay);
  door(q,0,.771,bay);
  for(const s of signs){
    b.box(.67,.582,.071,walnut,{p:[s*.846,.692,.762]});
    g.box(.598,.494,.033,'#FFD279',{p:[s*.846,.692,.813]});
    for(let i=-1;i<=1;i++)b.box(.035,.53,.041,bay,{p:[s*.846+i*.157,.692,.833]});
    b.box(.764,.054,.132,bay,{p:[s*.846,.399,.831]});
    b.box(.081,1.265,.102,bay,{p:[s*1.27,.662,1.322]});
    lantern(q,s*.391,.708,.856);
    planter(b,s*.95,1.159,brick);
    planter(b,s*.56,1.159,bay);
  }
  gable(b,{w:3.024,d:2.421,y:1.311,h:.614,z:-.297,tones:[brick,'#963C2C','#BF684C'],board:pearl,fill:[bay],wall:2.675});
  for(let i=-7;i<=7;i++){
    const x=i*.19,c=i%2?bay:pearl;
    b.box(.191,.046,.81,c,{p:[x,1.234,1.044],r:[.208,0,0]});
    b.box(.191,.118,.048,c,{p:[x,1.123,1.432]});
  }
  // Brick flue and a scalloped pastry sign, easy to spot over a crowd.
  b.box(.347,.913,.36,brick,{p:[-.902,1.725,-.72]});
  b.box(.415,.079,.429,walnut,{p:[-.902,2.195,-.72]});
  b.box(.244,.022,.265,shadow,{p:[-.902,2.237,-.72]});
  b.ball(.54,'#F5AB45',{p:[0,1.579,.921],s:[1.11,.62,.242],detail:2});
  for(let i=0;i<=14;i++){
    const a=Math.PI*i/14;
    b.ball(.083,'#FCDD86',{p:[.544*Math.cos(a),1.578+.295*Math.sin(a),.968],s:[1,.937,.924]});
  }
  b.box(1.21,.065,.28,pearl,{p:[0,1.524,1.004],r:[0,0,0]});
  for(let i=-1;i<=1;i++)b.box(.038,.104,.028,'#B66A27',{p:[i*.137,1.729,1.036],r:[0,0,-.46]});
};
export const STEPPE_BUILDINGS={wildlife_studio:studio,ranger_club:club,steppe_kitchen:kitchen};
