// Andean plazas. The low stone plinth, dark timber and amber lanterns
// continue around the back so every camera turn gets a finished facade.
import { gable, plinth, post, type Build, type Site } from './models-parts.ts';
import type { Kit } from './kit.ts';
import { lathe, rod, TAU, type V3, type V2 } from './models-util.ts';

const walnut='#674331',bark='#3C342B',honey='#DC9B4A',copper='#B66B39',oat='#F8E6BE',stone='#A18872';
const pool='#5DAEA6',deep='#265352',pearl='#FFF7D9',rose='#DE6657',pine='#296257',gold='#E4AF53';
const side=[-1,1];

function lantern({b,g}:Site,x:number,z:number,y:number,h=.24){
  post(b,x,z,y,y+h,.022,bark);
  b.cyl(.094,.08,.033,bark,{p:[x,y+h,z],seg:6});
  g.cyl(.078,.063,.161,'#FFDD88',{p:[x,y+h+.031,z],seg:6});
  b.cyl(.035,.118,.062,copper,{p:[x,y+h+.186,z],seg:6});
}

function vase(b:Kit,x:number,z:number,flower:string,scale=1,y=.055){
  b.cyl(.175*scale,.12*scale,.212*scale,copper,{p:[x,y,z],seg:9});
  b.cyl(.185*scale,.19*scale,.056*scale,oat,{p:[x,y+.19*scale,z],seg:9});
  for(let j=0;j<8;j++){
    const a=j*2.4,dx=Math.cos(a)*scale,dz=Math.sin(a)*scale;
    const u=x+dx*.127,v=z+dz*.127;
    b.ball(.112*scale,j%2?'#5A853C':'#83A847',{p:[u,y+.291*scale,v],s:[.88,1.21,.89],detail:0});
    if(j%2)b.ball(.069*scale,j===3?pearl:flower,{p:[u,y+.4*scale,v],detail:0});
  }
}

// An arched iron frame over the door or over a row of small panes.
function arch(b:Kit,x:number,y:number,z:number,r:number,bar:number,c:string){
  const pts:V3[]=[];
  for(let i=0;i<=10;i++){
    const a=Math.PI*i/10;
    pts.push([x+r*Math.cos(a),y+r*Math.sin(a),z]);
  }
  b.tube(pts,pts.map(()=>bar),c,{seg:5});
}
function portal({b,g}:Site,x:number,z:number,c:string,trim:string){
  b.box(.586,.875,.069,bark,{p:[x,.497,z]});
  b.box(.522,.854,.049,c,{p:[x,.479,z+.04]});
  g.box(.427,.465,.032,'#F8CC83',{p:[x,.627,z+.063]});
  for(const d of side){
    b.box(.048,.835,.067,trim,{p:[x+d*.292,.478,z+.064]});
    b.ball(.024,honey,{p:[x+d*.061,.4,z+.108],detail:0});
  }
  b.box(.04,.864,.03,bark,{p:[x,.495,z+.09]});
  b.box(.554,.038,.024,bark,{p:[x,.69,z+.092]});
  b.box(.668,.056,.114,trim,{p:[x,.927,z+.064]});
  b.box(.814,.072,.215,stone,{p:[x,.089,z+.11],top:oat});
}

// Raised octagonal winter garden. The glass, lit windows and ironwork
// have separate surfaces, so silhouettes stay legible against the sky.
const conservatory:Build=q=>{
  const {b,t,g}=q,n=16;
  plinth(b,2.982,2.982,.055,stone,'#D7C6A2');
  const glass:V2[]=[[1.293,.324],[1.293,1.286],[1.19,1.656],[.96,1.965],[.628,2.179],[.312,2.302]];
  t.add(lathe(glass,n),'#7FC3B4');
  b.cyl(1.355,1.407,.284,pine,{p:[0,.053,0],seg:n});
  b.cyl(1.383,1.383,.081,gold,{p:[0,.28,0],seg:n});
  b.cyl(1.232,1.223,.06,pool,{p:[0,.316,0],seg:n});
  for(const [r,y] of glass.slice(1)){
    const lip=y<1.3?.072:.029;
    b.add(lathe([[r+.014,y-lip],[r+.035,y-lip*.83],[r+.038,y],[r+.021,y+lip*.48],[r-.022,y+lip*.48]],n),
      y<1.3||y>2.27?pine:gold);
  }
  for(let i=0;i<n;i++){
    const a=i*TAU/n,cs=Math.cos(a),sn=Math.sin(a);
    const meridian:V3[]=glass.map(([r,y])=>[(r+.006)*cs,y,(r+.006)*sn]);
    b.tube(meridian,[.042,.037,.026,.026,.022,.024],pine,{seg:5});
    if(i%2===0){
      b.cyl(.064,.077,.117,gold,{p:[1.299*cs,1.219,1.299*sn],seg:6});
      // Ferns behind the glass. A dozen large leaves read from normal zoom.
      const x=cs*.816,z=sn*.816,h=.747+.424*Math.sin(13*a);
      for(let j=0;j<5;j++){
        const v=a+1.24*j;
        b.ball(.16,j%2?'#548449':'#8DAB54',{p:[x+.139*Math.cos(v),h+.311,z+.139*Math.sin(v)],
          r:[.45*Math.sin(v),0,-.47*Math.cos(v)],s:[.73,1.86,.73],detail:0});
      }
      b.cyl(.037,.08,h,walnut,{p:[x,.294,z]});
    }
  }
  b.cyl(.438,.588,1.14,'#447D43',{p:[0,.36,0],seg:10});
  for(let i=0;i<12;i++){
    const a=i*2.4;
    b.ball(.339,i%2?'#77A843':'#B9CC5C',{p:[.37*Math.cos(a),1.49+.127*Math.sin(a),.37*Math.sin(a)],
      s:[1.05,.63,.57],r:[.33,-a,.39],detail:0});
  }
  b.cyl(.361,.382,.104,pine,{p:[0,2.246,0],seg:12});
  g.cyl(.259,.289,.225,'#FFD47E',{p:[0,2.34,0],seg:12});
  for(let i=0;i<8;i++)post(b,.278*Math.cos(i*TAU/8),.278*Math.sin(i*TAU/8),2.336,2.574,.022,pine);
  b.cyl(.079,.394,.16,pine,{p:[0,2.56,0],seg:12});
  b.cyl(.017,.062,.201,gold,{p:[0,2.712,0]});
  b.ball(.057,gold,{p:[0,2.884,0]});
  for(const d of side)for(const e of side){
    vase(b,d*1.206,e*1.191,e>0?'#C95583':'#E4A426',1.1);
    lantern(q,d*.8,e*1.312,.048,.45);
  }
  for(const z of [-1.29,1.29]){
    b.box(.798,1.04,.255,pine,{p:[0,.544,z]});
    b.box(.92,.084,.402,gold,{p:[0,1.058,z]});
    b.ball(.426,pine,{p:[0,1.035,z],s:[1,.88,.4]});
    arch(b,0,1.046,z+Math.sign(z)*.166,.377,.033,gold);
    if(z<0)g.box(.614,.725,.025,'#FFC77F',{p:[0,.606,-1.424]});
  }
  portal(q,0,1.389,pine,gold);
  b.ball(.098,gold,{p:[0,1.205,1.465],s:[.78,1,.52]});
};

// A tiled market with a high clerestory, covered stalls and an outdoor
// counter. The sign is a cob and husks instead of text baked into the roof.
const market:Build=q=>{
  const {b,g}=q,clay='#B45037',saffron='#E7AC4D';
  plinth(b,2.986,2.986,.061,stone,'#D5B089');
  b.box(2.68,1.163,2.116,oat,{p:[0,.641,-.289]});
  b.box(2.768,.216,2.192,clay,{p:[0,.165,-.289]});
  b.box(2.793,.132,2.201,walnut,{p:[0,1.148,-.289]});
  gable(b,{w:2.948,d:2.29,y:1.194,h:.662,z:-.289,courses:5,size:.251,tones:[clay,'#CE693E','#AC472F'],edge:walnut});
  b.box(2.261,.364,.569,walnut,{p:[0,1.862,-.289]});
  for(const d of side){
    for(let j=0;j<7;j++)g.box(.26,.184,.04,'#FFDB79',{p:[(j-3)*.306,1.913,-.289+.29*d]});
    for(let j=0;j<3;j++){
      const z=-1.007+j*.697;
      b.box(.04,.734,.615,walnut,{p:[d*1.347,.707,z]});
      g.box(.03,.624,.513,'#FFCD78',{p:[d*1.378,.71,z]});
      b.box(.059,.03,.564,walnut,{p:[d*1.382,.721,z]});
      b.box(.06,.671,.042,walnut,{p:[d*1.382,.71,z]});
      b.box(.154,.067,.631,saffron,{p:[d*1.385,.355,z]});
    }
    for(const x of [.481,1.284]){
      b.box(.103,1.091,.103,clay,{p:[d*x,.603,1.333]});
      b.box(.159,.207,.148,walnut,{p:[d*x,.148,1.333]});
      b.box(.171,.07,.174,saffron,{p:[d*x,.927,1.333]});
      b.add(rod([d*x,.832,1.32],[d*(x-.19),1.055,1.32],.034),walnut);
    }
    g.box(.728,.543,.073,'#FFC875',{p:[.868*d,.723,.792]});
    b.box(.734,.345,.365,clay,{p:[.877*d,.262,1.004]});
    b.box(.79,.071,.426,walnut,{p:[.877*d,.449,1.017]});
    for(let i=0;i<2;i++){
      b.box(.29,.057,.281,saffron,{p:[d*(.724+i*.313),.493,1.044]});
      for(let j=0;j<6;j++)b.ball(.059,d<0?i?'#9CB745':'#D75336':i?'#E69032':pearl,
        {p:[d*(.72+i*.313+.11*Math.cos(j*2.4)),.55+.035*(j%2),1.036+.096*Math.sin(j*2.4)],detail:0});
    }
    lantern(q,d*.477,1.414,.345,.151);
    vase(b,d*1.282,1.373,rose,.788);
    b.box(.913,.661,.051,clay,{p:[d*.667,.701,-1.367]});
    g.box(.83,.566,.026,'#E9B256',{p:[d*.667,.701,-1.398]});
    for(const x of [-1,0,1])b.box(.042,.613,.028,walnut,{p:[d*.667+x*.211,.701,-1.428]});
  }
  gable(b,{w:2.47,d:.841,y:2.03,h:.295,z:-.289,courses:3,size:.228,tones:[clay,'#E88B43'],edge:walnut});
  portal(q,0,.775,clay,saffron);
  for(let i=-6;i<=6;i++){
    const c=i%2?pearl:saffron;
    b.box(.223,.056,.81,c,{p:[i*.222,1.105,1.084],r:[.216,0,0]});
    b.box(.216,.116,.042,c,{p:[i*.222,.976,1.469]});
  }
  b.ball(.353,walnut,{p:[0,1.305,1.187],s:[1,.968,.269]});
  b.ball(.307,clay,{p:[0,1.305,1.246],s:[1,.96,.209]});
  b.ball(.135,saffron,{p:[.02,1.334,1.325],s:[.731,1.443,.47],r:[0,0,-.317]});
  for(const d of side)b.ball(.086,'#8AA647',{p:[d*.107,1.215,1.343],r:[0,0,-d*.862],s:[.701,1.753,.47]});
};

// Two family entrances. Stone niches on the sides house the outdoor taps.
const washrooms:Build=q=>{
  const {b,g}=q,c='#287375',a='#ECC078';
  plinth(b,1.981,1.96,.058,stone,'#DDC493');
  b.box(1.689,1.043,1.394,c,{p:[0,.574,-.131]});
  b.box(1.762,.191,1.453,stone,{p:[0,.157,-.131]});
  b.box(1.834,.086,1.529,a,{p:[0,1.089,-.133]});
  gable(b,{w:1.96,d:1.769,y:1.138,h:.443,z:-.048,size:.209,tones:[c,'#408B83','#325F62'],edge:bark});
  for(const d of side){
    portal(q,d*.397,.573,c,a);
    b.box(.091,1.03,.088,walnut,{p:[d*.815,.583,.824]});
    b.box(.117,.061,.12,a,{p:[d*.815,.851,.824]});
    vase(b,d*.764,.832,pearl,.757);
    g.box(.038,.28,.93,'#FFD684',{p:[d*.85,.816,-.147]});
    for(let i=-1;i<=1;i++)b.box(.045,.312,.031,c,{p:[d*.878,.815,i*.288-.147]});
    b.box(.166,.321,.701,stone,{p:[d*.922,.212,-.083],top:oat});
    for(const z of [-.235,.095]){
      b.tube([[.904*d,.37,z],[.904*d,.514,z],[.964*d,.514,z],[.964*d,.475,z]],
        [.016,.018,.016,.016],bark);
      b.ball(.077,pool,{p:[d*.946,.377,z],s:[.81,.17,1]});
    }
    g.box(.642,.217,.042,'#FFD88D',{p:[.41*d,.812,-.846]});
  }
  b.box(1.828,.087,.215,c,{p:[0,1.041,.856]});
  b.ball(.244,a,{p:[0,1.168,.88],s:[1,1,.278]});
  b.cyl(.005,.107,.181,deep,{p:[0,1.168,.95]});
  b.ball(.11,deep,{p:[0,1.144,.95]});
  for(const d of side){
    b.box(.247,.347,.222,c,{p:[d*.645,1.453,-.25]});
    b.box(.308,.07,.263,a,{p:[d*.645,1.638,-.25]});
    b.box(.277,.139,.233,bark,{p:[d*.645,1.725,-.25]});
    b.box(.351,.073,.29,c,{p:[d*.645,1.787,-.25]});
  }
};

// Low open pergolas frame the water on three sides. Leave the centre
// open so the pool and people can still be seen from the ridge path.
const court:Build=q=>{
  const {b,g}=q,c='#724835',violet='#AF67A0';
  plinth(b,2.967,1.963,.058,stone,'#E7D4AF');
  for(let i=-4;i<=4;i++)
    b.box(.011,.008,1.96,stone,{p:[i*.328,.06,0]});
  b.box(1.126,.174,1.224,stone,{p:[0,.114,-.135]});
  b.box(1.18,.051,1.286,oat,{p:[0,.21,-.135]});
  b.box(1.039,.047,1.15,pool,{p:[0,.224,-.135]});
  b.cyl(.174,.215,.053,deep,{p:[0,.25,-.235],seg:10});
  b.cyl(.089,.13,.268,stone,{p:[0,.292,-.235],seg:9});
  b.cyl(.247,.099,.14,oat,{p:[0,.534,-.235],seg:12});
  b.cyl(.207,.22,.025,pool,{p:[0,.674,-.235],seg:12});
  for(let i=0;i<6;i++){
    const dx=.33*Math.cos(i*1.047),dz=.33*Math.sin(i*1.047);
    g.tube([[0,.68,-.235],[.29*dx,.795,-.235+.29*dz],[.58*dx,.73,-.235+.58*dz],[dx,.248,-.235+dz]],
      [.016,.016,.014,.009],'#9DDFCC',{seg:4});
  }
  for(const d of side){
    for(const e of side)for(const x of [.671,1.36]){
      b.box(.083,1.184,.085,c,{p:[x*d,.65,.746*e]});
      b.box(.173,.208,.17,stone,{p:[x*d,.164,.746*e]});
      b.box(.137,.058,.146,honey,{p:[x*d,1.094,.746*e]});
      b.add(rod([x*d,.964,.746*e],[x*d,1.2,.477*e],.036),c);
    }
    for(const e of side){
      const x=d*(1.017+e*.351);
      b.box(.088,.123,1.852,c,{p:[x,1.214,0]});
      b.box(.102,.045,1.896,honey,{p:[x,1.259,0]});
      b.box(.132,.281,.119,c,{p:[d*1.057,.189,e*.401]});
    }
    for(let i=-4;i<=4;i++){
      const z=i*.197;
      b.box(.973,.072,.083,c,{p:[d*1.019,1.318,z]});
      for(let j=0;j<3;j++){
        const x=d*(.673+.338*j+.079*Math.cos(i*3+j));
        b.ball(.196,(j+i)%2?'#618744':'#86AA55',{p:[x,1.38+.05*Math.sin(i+j),z],s:[1.161,.641,.94],detail:0});
        if((j+i)%3!==1)b.ball(.133,(j+i)%2?violet:'#D98BB6',{p:[x,1.478+.086*Math.sin(i*7+j),z],s:[1,.9,1],detail:0});
      }
      for(let j=0;j<4;j++)
        b.ball(.086,j===3?'#EFACC2':i%2?violet:'#975083',{p:[d*1.433,1.329-j*(.061+.019*Math.cos(i)),z],s:[1-j*.13,1.4,1-j*.13],detail:0});
    }
    b.box(.395,.096,1.155,c,{p:[d*1.056,.359,0],top:'#BA8962'});
    b.box(.064,.329,1.132,c,{p:[d*1.248,.531,0]});
    for(let i=-1;i<=1;i++)b.box(.255,.08,.333,pearl,{p:[d*1.04,.439,i*.373]});
    lantern(q,.618*d,.825,.067,.517);
    vase(b,d*1.106,.833,violet,.817);
    vase(b,d*.375,-.808,'#D66D84',.782);
  }
};

// An upturned wave roof with an illuminated tide chart and small rocky
// pools to either side. The shell above the door is the sign.
const lab:Build=q=>{
  const {b,g}=q,c='#35798C',a='#E98A58';
  plinth(b,1.984,1.971,.06,stone,oat);
  b.box(1.733,1.123,1.407,c,{p:[0,.616,-.136]});
  b.box(1.787,.181,1.47,deep,{p:[0,.155,-.136]});
  b.box(1.86,.092,1.615,oat,{p:[0,1.168,-.124]});
  for(const d of side){
    b.box(.064,.783,1.118,bark,{p:[d*.873,.691,-.151]});
    g.box(.035,.637,1.057,'#87CAC2',{p:[d*.907,.689,-.151]});
    for(const i of [-1,1])b.box(.046,.641,.045,deep,{p:[d*.916,.702,-.151+.182*i]});
    b.box(.11,.093,1.236,a,{p:[d*.896,.337,-.151]});
    b.box(.388,.716,.088,deep,{p:[d*.614,.692,.595]});
    g.box(.316,.624,.047,'#FFE7AC',{p:[d*.614,.687,.649]});
    for(let i=0;i<3;i++)b.box(.247,.036,.044,i?pool:a,{p:[d*.617,.533+i*.124,.683]});
    b.cyl(.236,.201,.196,stone,{p:[d*.679,.056,.82],seg:9});
    b.cyl(.216,.221,.045,pool,{p:[d*.679,.249,.82],seg:9});
    for(let i=0;i<5;i++){
      const x=d*(.677+.148*Math.cos(i*2.23)),z=.819+.128*Math.sin(i*2.23);
      b.ball(.082,i%2?oat:stone,{p:[x,.284,z],s:[1,.53,.881],detail:0});
    }
    b.cyl(.054,.061,.162,rose,{p:[d*.682,.296,.82],seg:5});
    b.box(.624,.538,.066,deep,{p:[d*.42,.736,-.861]});
    g.box(.551,.432,.038,'#70BCBB',{p:[d*.42,.736,-.906]});
    b.box(.031,.512,.049,a,{p:[d*.42,.736,-.93]});
  }
  // Follow the same shallow sweep with every beam and the leading fascia.
  const wave=(u:number)=>1.286+.434*u*u+.097*u;
  for(let i=-7;i<=7;i++){
    const x=i*.131;
    const y=wave(x),angle=Math.atan(.868*x+.097);
    b.box(.182,y-1.077,1.453,c,{p:[x,(y+1.077)/2,-.121]});
    b.box(.221,.061,1.861,i%3===0?'#2B6D7A':c,{p:[x,y+.012,-.031],r:[0,0,angle]});
    b.box(.221,.08,.062,a,{p:[x,y,.896],r:[0,0,angle]});
    if(i%2)b.box(.019,.032,1.846,'#82BCB0',{p:[x,y+.049,-.031],r:[0,0,angle]});
  }
  portal(q,0,.635,c,oat);
  b.ball(.313,deep,{p:[0,1.173,.91],s:[1,.96,.28]});
  for(let i=-3;i<=3;i++){
    const v=i*.32;
    b.ball(.073,i%2?a:oat,{p:[.141*Math.sin(v),1.087+.107*Math.cos(v),.992],
      s:[.747,1.972,.475],r:[0,0,-v]});
  }
  b.ball(.072,a,{p:[0,1.057,1]});
};

export const ANDES_BUILDINGS={
  valley_market:market,spring_washrooms:washrooms,orchid_court:court,cloud_glasshouse:conservatory,tide_lab:lab
};
