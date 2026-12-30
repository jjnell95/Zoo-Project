// The ear flap and the large swimming foreflipper distinguish the sea
// lion. True seals have a low forehead, no external ear and paired fans
// on the hind flippers. Rings match exactly at the moving neck joints.
import { profile, up } from './animals-paleo.ts';
import { pelt } from './animals-pelt.ts';
import { blot, nosePad, shade, stripe, type RigBuilder, type Shape } from './animals-rig.ts';

const ink='#221F23';

export function whiskers(s:Shape,x:number,y:number,width:number,length:number,colour:string,sparse=false){
  const rows=s.detail>1&&!sparse?2:1,n=s.detail>1?7:s.fine?(sparse?4:5):2;
  for(const d of [-1,1])for(let row=0;row<rows;row++)for(let i=0;i<n;i++){
    const t=(i+.43*row)/n,u=length*(.79+.21*Math.sin(i*7.83+row)**2-.131*row);
    const a=x+.022*row-.042*t,b=y+.016-.029*t-.012*row,z=width*(.867+.06*Math.sin(i*3))*d;
    if(s.detail>1)s.stud([a,b,z],[.081,.204,d],.0036,.0029,'#82634F',{sides:4});
    const tipX=a+u*(.615-.77*t+.08*row),tipY=b+u*(.351-.867*t-.28*row);
    s.tube([[a,b,z],[a+u*(.276-.225*t),b+u*(.229-.252*t),z+.547*u*d],
      [tipX,tipY,z+u*d]],[.0036,.00199,.00034],colour,3,s.detail>1?1:0);
  }
}

/** Short, dark, overlapping lobes extend beyond the hind webbing.
 * The foot has a round heel to sit against the pelvis as it turns. */
function walkingFoot(s:Shape,c:string,dark:string){
  s.limb([[-.746,.002,.034,.042],[-.797,.001,.056,.061],[-.865,.002,.039,.055],
    [-.929,.002,.016,.033]],c,{z:[.039,.044,.049,.071],seg:7});
  s.foil([[[-.784,.006,.082],[-.814,.009,.011],.03],[[-.918,.018,.146],[-.944,0,.018],.024],
    [[-1.029,.017,.185],[-1.041,-.008,.037],.02],[[-1.112,.006,.177],[-1.092,-.009,.044],.011]],up,[c,c,c],dark);
  if(s.detail>1)for(let i=0;i<5;i++){
    const z=.046+.031*i,x=-1.085-.024*Math.sin(i*.53),y=.004*i-.009;
    s.limb([[-.969,.006,.007],[-1.039,y+.007,.009],[x,y,.008],[x-.004,y,.003]],c,
      {z:[z*.83,z*.938,z,z+.002],seg:5});
  }
}

export function seaLionBody(b:RigBuilder, southern=false) {
  const pup=b.v.young,bull=b.v.male&&!pup,k=bull?1:0;
  const tag=pup?'pup':bull?'bull':'cow';
  const back=southern?pup?'#30272B':bull?'#3C2520':'#886046':pup?'#533C31':bull?'#482E26':'#866348';
  const coat=southern?pup?'#4B3B32':bull?'#754527':'#CA8753':pup?'#86614A':bull?'#654336':'#AC8056';
  const throat=southern?pup?'#7C6452':bull?'#B2723C':'#EDBA83':pup?'#AC876A':bull?'#956646':'#D5AB7A';
  const dark=pup?'#372C2B':bull?'#322220':'#5C4032';
  const sand=pup?'#C2A083':bull?'#B98B66':'#E2C495';
  const body=profile([
    [-.849,.039,-.038,.054],[-.718,.075,-.067,.087],[-.555,.117,-.099,.13],
    [-.438,.146,-.136,.157],[-.225,.191,-.184,.193],[.013,.216,-.212,.211],
    [.211,.22+.035*k,-.212,.207+.016*k],[.326,.192+.057*k,-.174,.177+.032*k],
    [.448,.179+.054*k,-.139,.146+.039*k],[.562,.168+.026*k,-.082,.119+.031*k],
    [.641,.177+.039*k,-.045,.101+.016*k],[.688,.19+.042*k,-.029,.095+.006*k],
    [.742,.209+.017*k,-.028,.109],[.795,.185,-.006,.093],[.841,.138,-.004,.078],
    [.915,.105,.002,.069],[.975,.085,.017,.047],[.997,.072,.036,.02]
  ].map(([x,top,low,wide])=>{
    if(!southern)return [x,top,low,wide] as [number,number,number,number];
    const ruff=bull&&x>.21&&x<.74;
    const thick=ruff?1.33:x>=.74?1.19:x>-.45?1.07:1;
    return [x,top*thick,low*(ruff?1.21:1),wide*thick] as [number,number,number,number];
  }),(a,i)=>{
    if(i>=15)return a<82?throat:sand;
    if(i>=12)return a<57?coat:a>135?sand:throat;
    return a<50?back:a>134?throat:coat;
  },{seg:southern?9:11,soft:southern?11:14});
  b.part('torso',null,[0,0,0],s=>body(s,3,7),{tag});
  b.part('tail','torso',[-.438,0,0],s=>body(s,0,3),{tag});
  b.part('neck','torso',[.326,.008,0],s=>{
    body(s,7,11);
    // The bull's shaggy, ochre ruff follows the swimming neck joint.
    if(southern&&bull){
      for(const {at:p,out:n} of s.roots(s.fine?26:17,68,r=>r.at[1]>.007)){
        const l=.097+.078*Math.abs(n[2]);
        s.lock(p,[p[0]-l,p[1]+n[1]*.038-.034,p[2]+n[2]*.049],.08,n,
          n[1]>.55?'#53321D':'#89512F',n[1]>.55?'#955629':'#B37B47',true);
      }
    }
    if(!southern&&bull&&s.detail>1)for(const {at:p,out:n} of s.roots(31,52,r=>r.at[1]>.067)){
      s.stud(p,n,.016,.004,n[1]>.57?'#563A2E':'#67432C',{long:2.35,sides:6});
    }
  },{tag});
  b.part('head','neck',[.688,.074,0],s=>{
    body(s,11,17);
    s.stamp(stripe([[.751,.142],[.808,.144],[.851,.125]],[.006,.02,.006]),throat);
    s.gaze(.818,.107,pup?.027:.023,ink,{iris:'#724935',lid:dark,fold:coat,tilt:-.15});
    for(const d of [-1,1]){
      s.limb([[.75,.093,.014],[.706,.102,.025],[.671,.127,.017],[.657,.139,.006]],coat,
        {z:[.087*d,.102*d,.124*d,.131*d],seg:7});
      if(s.fine&&(!southern||s.detail>1))s.limb([[.731,.099,.007],[.702,.105,.013],[.686,.119,.007]],dark,
        {z:[.102*d,.121*d,.132*d],seg:5});
      s.limb([[.846,.045,.028,.033],[.901,.042,.044,.042],[.946,.044,.039,.037],
        [.979,.044,.023,.023]],sand,{z:[.036*d,.043*d,.039*d,.037*d],seg:8});
    }
    nosePad(s,.971,.079,.04,.667);
    whiskers(s,.944,.049,.079,.127,'#F3DDC1',southern);
  },{tag});
  b.part('jaw','head',[.846,.009,0],s=>{
    s.hull([[.805,.023,-.018,.052],[.87,.019,-.038,.057],[.938,.012,-.029,.052],
      [.969,.01,-.011,.03]],shade(dark,throat,sand,57,114),{seg:7});
    if(s.fine)s.stamp(stripe([[.844,.009],[.913,.003],[.965,.005]],[.005,.009,.002]),dark);
  },{tag});
  b.pair('foot','tail',[-.798,0,.046],s=>walkingFoot(s,coat,dark),{chiral:true,tag});
  // The shoulder lifts the upper arm. The wrist flexes separately so
  // the palm lies along the sand while the chest rises above it.
  b.pair('fin','torso',[.195,-.072,.138],s=>{
    s.foil([[[.323,-.042,.122],[.061,-.081,.107],.071],
      [[.326,-.081,.208],[.04,-.114,.19],.067],[[.271,-.104,.321],[.04,-.131,.313],.061],
      [[.217,-.107,.415],[.017,-.139,.409],.049],[[.195,-.119,.464],[.014,-.134,.454],.035]],
      [0,1,.13],[coat,coat,back,dark],dark);
    s.limb([[.014,-.133,.009,.028],[.06,-.133,.042,.051],[.151,-.123,.046,.053],
      [.199,-.11,.012,.029]],back,{z:.442,seg:southern?5:7});
    s.limb([[.029,-.118,.047,.068],[.172,-.077,.091,.109],[.277,-.079,.067,.07],
      [.309,-.08,.021,.027]],coat,{z:[.145,.167,.176,.183],seg:southern?5:7});
  },{chiral:true,tag});
  b.pair('palm','fin',[.106,-.126,.447],s=>{
    s.foil([[[.206,-.109,.408],[.029,-.128,.407],.029],[[.182,-.111,.456],[.006,-.138,.459],.04],
      [[.128,-.134,.554],[-.032,-.158,.525],.032],[[.069,-.155,.631],[-.064,-.167,.594],.021],
      [[.006,-.166,.68],[-.082,-.174,.636],.014],[[-.037,-.168,.681],[-.078,-.175,.663],.006]],
      [0,1,.18],[back,dark,dark,'#352927','#302726'],dark);
    if(s.detail>1)for(let i=0;i<5;i++){
      const t=i/4;
      s.tube([[.027+.122*t,-.105,.466],[-.012+.111*t,-.117,.531+.019*t],
        [-.068+.072*t,-.166,.638+.021*t]],[.006,.004,.002],dark,5,1);
    }
  },{chiral:true,tag});
  b.muzzle=[.993,.029];
}

export function sealBody(b:RigBuilder,harbor:boolean){
  const pup=b.v.young,bull=b.v.male&&!pup;
  const tag=pup?'pup':bull?'bull':'cow';
  const fur=harbor?pup?'#C7BFB2':'#9B9387':pup?'#E6DECF':bull?'#292936':'#776258';
  const back=harbor?pup?'#A79F91':'#736F6A':pup?'#CEC1B2':bull?'#1E212A':'#514743';
  const flank=harbor?'#C4BAAA':pup?'#F1EBD9':bull?'#454351':'#9F8773';
  const web=harbor?pup?'#A29385':'#675C59':back;
  const cream=harbor?'#E0D7C4':'#F3EDDC';
  const ribbon=pup?'#D7CBBB':bull?'#EEECE4':'#D6C4A6';
  const body=profile([
    [-.813,.046,-.045,.051],[-.694,.085,-.074,.097],[-.542,.151,-.127,.136],
    [-.417,.205,-.183,.177],[-.332,.219,-.204,.197],[-.231,.234,-.223,.211],
    [-.107,harbor?.269:.239,harbor?-.251:-.223,harbor?.238:.219],
    [.068,.251,-.226,.203],[.221,.234,-.202,.193],[.359,.192,-.163,.164],
    [.446,.179,-.138,.149],[.528,.168,-.114,.146],[.61,.185,-.079,.142],
    [.679,.224,-.045,.139],[.731,harbor?.268:.243,-.048,.143],
    [.793,harbor?.255:.229,-.047,.136],[.861,.188,-.032,.105],
    [.905,.124,.003,.091],[.96,.097,.01,.052],[.981,.072,.033,.023],
  ],(a,i)=>{
    if(!harbor&&(i===3||i===4||i===11||i===12))return ribbon;
    if(i>15)return a>99?cream:flank;
    return a<54?back:a>143?harbor?cream:flank:a>107?flank:fur;
  },{seg:11,soft:13});
  const dapple=(s:Shape,start:number,n:number,width:number,row:number)=>{
    if(!harbor)return;
    for(let i=0;i<n;i++){
      const x=start+i*.068;
      const t=Math.sin((i+1)*7.38+row*.429);
      const y=width*(-.09+.044*t);
      const colour=i%3===1?'#5B5552':'#49494B';
      s.stamp(blot(x+.012*t,y,.011+.005*t*t,5,.31,1.37,.89),colour);
      if(!s.fine)continue;
      s.stamp(blot(x-.011*t,.057*width+.041*t,.021+.006*t,7,.32,1.24,1.04),colour);
      if(s.detail>1&&i%3!==1)s.stamp(blot(x+.023,.116*width+.038*t,.014,6,.22,1.33),flank);
      if(s.detail>1||i%2===0)s.stamp(blot(x-.016,.067*Math.sin(i*9.7)*width,.02+.009*t,7,.34,1.38),colour,{from:'top'});
      if(s.detail>1)for(let p=0;p<6;p++){
        const wave=Math.sin(i*19.41+p*4.69);
        const h=(-.155+.056*p+.019*wave)*width;
        s.stamp(blot(x+.026*wave,h,.008+.003*t,5,.23),p>2&&wave>.13?cream:colour);
      }
    }
  };
  b.part('torso',null,[0,0,0],s=>{
    body(s,2,10);
    dapple(s,-.473,13,1,0);
    if(!harbor){
      // Both shoulder loops are wider above the flipper than below it.
      const count=s.detail>1?34:18;
      const edge=(n:number,d:number):[number,number]=>{
        const a=2*Math.PI*n/count,width=.032+.007*Math.sin(a);
        return [.181+(.163+width*d)*Math.cos(a),-.027+(.163+width*d)*Math.sin(a)];
      };
      for(let n=0;n<count;n++)s.stamp([edge(n,1),edge(n+1,1),edge(n+1,-1),edge(n,-1)],ribbon,{exact:true,crumb:2e-7,eps:.004});
    }
  },{tag});
  b.part('tail','torso',[-.542,0,0],s=>{body(s,0,2);dapple(s,-.709,3,.51,1);},{tag});
  b.part('neck','torso',[.446,.021,0],s=>{body(s,10,13);dapple(s,.478,3,.718,2);},{tag});
  b.part('head','neck',[.679,.08,0],s=>{
    body(s,13,19);
    if(harbor){
      s.stamp(blot(.743,.205,.017,6,.37,1.16),'#585251');
      s.stamp(blot(.706,.136,.012,5,.28),'#69635C');
      s.stamp(blot(.735,.058,.011,6,.28),'#544D48');
    }
    s.gaze(.837,.14,pup?.037:.032,ink,{iris:'#543D31',lid:back,tilt:.046});
    for(const d of [-1,1]){
      s.limb([[.829,.056,.031,.028],[.89,.049,.061,.057],[.938,.047,.052,.049],[.98,.049,.034,.034]],
        cream,{z:[.059*d,.055*d,.051*d,.038*d],seg:8});
      // Two inward sloping nostrils on the raised nasal pad.
      s.limb([[.929,.095,.028,.014],[.954,.1,.031,.02],[.968,.099,.015,.01]],web,
        {z:[.023*d,.025*d,.022*d],seg:6});
      s.limb([[.951,.117,.014],[.971,.103,.012],[.978,.084,.005]],ink,
        {z:[.032*d,.02*d,.011*d],seg:6});
    }
    whiskers(s,.93,.055,.102,.135,'#FFF5DA');
  },{tag});
  b.part('jaw','head',[.837,.013,0],s=>{
    s.hull([[.807,.038,-.029,.056],[.846,.024,-.046,.082],[.92,.005,-.044,.066],
      [.968,.018,-.021,.041]],shade(ink,flank,cream,37,99),{seg:7});
  },{tag});
  b.pair('fin','torso',[.235,-.073,.153],s=>{
    s.foil([[[.344,-.048,.116],[.142,-.074,.122],.057],[[.316,-.094,.21],[.142,-.094,.204],.054],
      [[.248,-.134,.306],[.096,-.128,.281],.035],[[.171,-.167,.391],[.048,-.164,.347],.016],
      [[.113,-.185,.422],[.061,-.177,.396],.007]],up,[fur,back,web,web],web);
    if(s.detail>1)for(let i=0;i<5;i++){
      const t=i/4;
      s.tube([[.128+.096*t,-.106,.283],[.072+.086*t,-.156,.355+.024*t],
        [.051+.067*t,-.185,.382+.037*t]],[.011,.008,.003],web,4,1);
    }
  },{tag,chiral:true});
  b.pair('foot','tail',[-.751,0,.051],s=>{
    // Long outer toes on both edges of the fan surround a shallow notch.
    s.limb([[-.721,.003,.033,.034],[-.777,-.004,.054,.046],[-.852,.001,.032,.019]],
      fur,{z:[.04,.056,.08],seg:6});
    s.foil([[[-.718,.033,.049],[-.735,-.056,.05],.038],[[-.871,.101,.081],[-.894,-.096,.083],.035],
      [[-.976,.14,.127],[-.974,-.127,.121],.027],[[-1.057,.153,.157],[-1.044,-.124,.159],.016],
      [[-1.1,.155,.167],[-1.08,-.119,.174],.006]],[0,0,1],[fur,back,web,web],web);
    if(s.detail>1)for(let i=0;i<5;i++){
      const y=.145-i*.066,t=Math.abs(2-i);
      s.tube([[-.881,y*.668,.103],[-1.003,y*.894,.146],[-1.066-.017*t-.005*y,y,.172]],
        [.008,.009,.006],web,6,1);
    }
  },{tag,chiral:true});
  b.muzzle=[.976,.016];
}

/** The bull is drawn at full size. A cow and a pup have a short round face and no trunk, and the spine bends at the chest and
 * again behind the skull so that the forequarters can stand upright. */
export function elephantSealBody(b:RigBuilder){
  const pup=b.v.young,bull=b.v.male&&!pup,k=bull?1:0;
  const tag=pup?'pup':bull?'bull':'cow';
  const back=pup?'#26201F':bull?'#54463C':'#7C6A57';
  const coat=pup?'#332B28':bull?'#77624F':'#A08B72';
  const belly=pup?'#453A34':bull?'#957C65':'#C6B498';
  const hide=pup?coat:bull?'#92765F':'#A8947B';            // the calloused shield of a bull
  const web=pup?'#201C1C':bull?'#463B35':'#5E5147';
  const face=pup?'#3D332F':bull?'#836B57':'#B09C82';
  const fat=pup?-.022:0;                                    // a pup is all skin until its mother's milk fills it out
  const body=profile([
    [-.84,.046,-.05,.068],[-.7,.096,-.1,.118],[-.54,.158+fat,-.156,.172],
    [-.38,.212+fat,-.205-fat,.226],[-.2,.25+fat,-.24-fat,.262],[0,.27+fat,-.262-fat,.283],
    [.16,.268+.022*k+fat,-.262-fat,.278+.024*k],[.29,.254+.045*k,-.247-.021*k,.254+.047*k],
    [.42,.237+.057*k,-.207-.036*k,.217+.062*k],[.54,.225+.05*k,-.156-.044*k,.183+.062*k],
    [.63,.222+.046*k,-.112-.042*k,.16+.054*k],[.71,.233+.04*k,-.082-.03*k,.15+.044*k],
    [.79,.242+.02*k,-.065-.012*k,.149+.027*k],[.86,.213+.012*k,-.054,.131+.014*k],
    [.918,.152+.024*k,-.043,.105+.007*k],[.957,.112+.03*k,-.029,.078],[.978,.083+.02*k,-.004,.044]
  ],(a,i)=>{
    if(i>12)return a<58?coat:a>118?belly:face;
    if(i===5&&bull)return a<48?'#61503F':a>128?belly:'#846C57';
    if(i>5&&i<12&&bull)return a<38?coat:hide;
    return a<48?back:a>128?belly:coat;
  },{seg:11,soft:15});
  // Old fights leave pale nicks and seams across the throat and shoulders. Deep folds run round the neck between them.
  const scars=(s:Shape,from:number,to:number,n:number,low:number,high:number,seed:number)=>{
    if(!bull)return;
    for(let i=0;i<n;i++){
      const f=(i*.618+seed)%1,g=(i*.381+seed*1.7)%1,x=from+(to-from)*f,y=low+(high-low)*g;
      if(i%3===0){s.stamp(blot(x,y,.012+.009*g,6,.3,.8,1.35),i%2?'#A68A72':'#7E6552',{eps:.0018,min:.1});continue;}
      const l=.02+.03*((i*.73+seed)%1),t=.95+.8*((i*.47+seed)%1),u=l*Math.cos(t),v=l*Math.sin(t);
      s.stamp(stripe([[x-u,y-v],[x+.007,y+.002],[x+u,y+v]],[.001,.007,.001]),i%5===1?'#C6A18A':'#AC8E76',{eps:.002,min:.1});
    }
  };
  const fold=(s:Shape,x:number,low:number,high:number)=>{
    if(!bull)return;
    s.stamp(stripe([[x-.019,low],[x-.002,low*.7+high*.3],[x+.007,low*.3+high*.7],[x-.007,high]],[.001,.008,.008,.001]),'#735B49',{eps:.002,min:.1});
  };
  // Sparse short hair on a cow or bull. A pup is born in crinkled black wool.
  const wool=(s:Shape,n:number)=>{
    if(pup)pelt(s,{n,far:Math.round(n*.3),color:coat,long:.047,wide:.02,flow:()=>[-1,-.34,.07],tint:.22,lift:.1});
  };
  b.part('torso',null,[0,0,0],s=>{body(s,2,6);scars(s,.02,.14,5,-.12,.13,.21);wool(s,118);},{tag});
  b.part('tail','torso',[-.54,0,0],s=>{body(s,0,2);wool(s,30);},{tag});
  b.part('neck','torso',[.16,0,0],s=>{
    body(s,6,9);
    for(let i=0;i<5;i++)fold(s,.21+.069*i,-.19+.015*i,.11+.05*Math.sin(i*2.3));
    scars(s,.19,.51,11,-.17,.16,.07);wool(s,58);
  },{tag});
  b.part('neck2','neck',[.54,.03,0],s=>{
    body(s,9,11);fold(s,.572,-.13,.15);fold(s,.625,-.09,.12);scars(s,.56,.69,5,-.1,.16,.4);wool(s,30);
  },{tag});
  b.part('head','neck2',[.71,.07,0],s=>{
    body(s,11,16);
    s.gaze(bull?.815:.822,bull?.166:.147,pup?.035:bull?.021:.03,ink,{iris:bull?'#4A3228':'#3A2A26',lid:pup?ink:back,fold:bull?'#5F4C3F':undefined,tilt:.05});
    for(const d of [-1,1]){
      s.limb([[.858,.034,.034,.037],[.912,.024,.049,.052],[.955,.018,.042,.044],[.984,.018,.026,.027]],pup?'#4B403A':bull?'#9D8069':'#C2AF95',
        {z:[.058*d,.051*d,.043*d,.031*d],seg:8,maxBends:bull?2:4});
      if(!bull)s.limb([[.944,.093,.014],[.969,.092,.014],[.984,.079,.006]],ink,{z:[.03*d,.023*d,.012*d],seg:6});
    }
    if(!bull)nosePad(s,.968,.078,.034,.6);
    else s.limb([[.77,.222,.05,.082],[.83,.226,.076,.098],[.89,.202,.08,.096],[.925,.17,.05,.07]],shade(coat,face,face,60,128),{seg:7,maxBends:2});
    // Bright inside the mouth, but only seen when the jaw drops.
    s.stamp(blot(.9,0,.066,12,.02,1.05,1),'#C86F72',{from:'bottom',eps:.003,min:.2});
    whiskers(s,.931,.03,.096,bull?.09:.118,pup?'#8A7C70':bull?'#3B2E29':'#54463C');
  },{tag});
  // A bull's trunk: two swollen folds over the bridge of the nose and a loose tip that hangs across the mouth.
  if(bull)b.part('nose','head',[.86,.175,0],s=>{
    s.limb([[.835,.187,.058,.084],[.884,.207,.086,.097],[.928,.205,.086,.093],[.966,.188,.068,.08],[1.008,.177,.077,.087],
      [1.055,.137,.075,.083],[1.077,.078,.062,.071],[1.076,.027,.045,.058],[1.066,-.003,.024,.04]],shade('#5F4F45','#725E50','#8D7463',66,132),{seg:8,maxBends:2});
    for(const d of [-1,1]){
      s.limb([[1.108,.024,.009,.013],[1.107,.006,.01,.013],[1.093,-.009,.006,.008]],'#2C2422',{z:.025*d,seg:5,maxBends:1});
      s.stamp(stripe([[.968,.115],[.964,.18],[.972,.24]],[.002,.012,.002]),'#5B483C',{side:d as 1|-1,eps:.002,min:.1});
      s.stamp(stripe([[1.02,.062],[1.066,.08],[1.12,.108]],[.002,.009,.002]),'#5B483C',{side:d as 1|-1,eps:.002,min:.1});
    }
  },{tag});
  b.part('jaw','head',[.83,.006,0],s=>{
    s.hull([[.795,.03,-.056-.012*k,.1],[.855,.012,-.075-.012*k,.099],[.92,.002,-.068,.078],[.962,.002,-.044,.05],[.976,-.007,-.03,.027]],
      shade('#C86F72',belly,belly,49,99),{seg:8});
    // The gums only show when it bellows. Its lower canines are thick pegs.
    if(bull)for(const d of [-1,1])s.stud([.936,-.002,.041*d],[.1,1,0],.013,.05,'#E9DDBF',{sides:6});
  },{tag});
  b.pair('fin','torso',[.135,-.13,.2],s=>{
    s.foil([[[.215,-.128,.165],[.055,-.15,.17],.056],[[.2,-.158,.268],[.046,-.167,.262],.046],
      [[.158,-.186,.354],[.02,-.187,.337],.029],[[.099,-.206,.412],[-.006,-.2,.385],.014],[[.046,-.21,.428],[.002,-.204,.413],.006]],
      up,[coat,coat,web,web],web);
    const n=s.detail>1?5:3;
    if(s.fine)for(let i=0;i<n;i++){
      const t=i/(n-1);
      s.jointed([[.018+.126*t,-.182+.006*t,.36+.012*Math.sin(3*t)],[.004+.122*t,-.2,.408-.02*t],[-.008+.118*t,-.212,.436-.028*t]],[.008,.007,.002],'#1F1B1A',4);
    }
  },{chiral:true,tag});
  b.pair('foot','tail',[-.78,0,.052],s=>{
    // Two long outer lobes with a deep notch between them. They fold together like hands when it lies on the beach.
    s.limb([[-.745,.002,.036,.036],[-.8,-.002,.054,.047],[-.87,.001,.032,.021]],coat,{z:[.041,.056,.077],seg:6});
    s.foil([[[-.745,.031,.05],[-.76,-.049,.05],.037],[[-.88,.092,.08],[-.9,-.088,.081],.034],
      [[-.976,.128,.12],[-.97,-.119,.116],.025],[[-1.047,.141,.147],[-1.036,-.119,.15],.014],[[-1.086,.142,.156],[-1.069,-.113,.163],.006]],
      [0,0,1],[coat,web,web,web],web);
  },{chiral:true,tag});
  b.muzzle=[.984,.012];
}
