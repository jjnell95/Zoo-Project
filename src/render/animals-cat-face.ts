import { bands, blot, stripe, type RigBuilder, type Shape, type V2 } from './animals-rig.ts';
import { pelt } from './animals-pelt.ts';

export type BigCat='lion'|'cheetah'|'tiger'|'amur_tiger'|'sumatran_tiger'|'leopard'|'amur_leopard'|'black_panther'|'snow_leopard'|'jaguar';
export interface CatHead {
  id:BigCat; tag:string;
  x:number; y:number; size:number;
  fur:string; crown:string; chin:string;
  iris:string; leather:string; dark:string;
}

const black='#1C1617',shadow='#48291B',mane='#844521',caramel='#B87132';

/** Short hairs at the hairline, long heavy hair down over the breast.
 * A separate layer follows the face as the lion turns his head. */
export function lionMane(s:Shape,x:number,y:number,k:number){
  s.limb([[x-.587*k,y-.081*k,.347*k,.313*k,.47*k],[x-.399*k,y-.036*k,.516*k,.487*k,.66*k],
    [x-.203*k,y+.012*k,.533*k,.49*k,.606*k],[x-.053*k,y+.015*k,.416*k,.421*k,.454*k],
    [x+.063*k,y-.024*k,.305*k,.297*k,.312*k]],(a,i)=>
      a>127?shadow:a>78?(i<2?shadow:mane):i===0?mane:i===1?'#9D5828':caramel,
    {seg:8,caps:'none',maxBends:1});
  pelt(s,{n:79,far:13,close:325,long:(u,v)=>k*(v<y?.378:u<x-.197*k?.304:.233),wide:.148*k,
    flow:(u,v,z)=>[-1,v>y+.276*k?.429:v>y?-.391:-1.372,z>.34*k?.383:.145],
    keep:(u,v,z,n)=>n[0]>-.677,hang:.173,lift:.595,tint:.16,both:true,color:mane,seed:95,last:true});
  // Swept-back tufts above the brow and curling in front of each ear.
  for(const sign of [1,-1])for(let i=0;i<(s.fine?9:3);i++){
    const a=(i+.18)/(s.fine?9:3)*2.21;
    const u=Math.cos(a),v=sign*Math.sin(a),t=i*.917;
    s.lock([x+.014*k,y+.347*k*u,v*.359*k],
      [x-(.196+.048*Math.sin(t))*k,y+(.49*u+.039*Math.cos(t)-.13*v*v)*k,.522*k*v],
      .146*k,[.23,u,v],i%3===1?'#A95A24':caramel,u<0?shadow:i%3?mane:'#D69545');
  }
}

export function catFace(b:RigBuilder,o:CatHead){
  const {id,x,y,tag,fur,crown,chin,dark,leather}=o;
  const cub=b.v.young,lion=id==='lion',king=lion&&!cub&&b.v.male,spotted=id==='cheetah',
    snow=id==='snow_leopard',panther=id==='black_panther',bars=id==='tiger'||id==='amur_tiger'||id==='sumatran_tiger';
  const k=o.size*(cub?1.177:b.v.male?1:.965),X=(n:number)=>x+n*k,Y=(n:number)=>y+n*k;
  const w=(id==='jaguar'?1.096:spotted?.961:1)*(cub?1.052:1);
  const end=(lion?.522:spotted?.414:bars?.473:.446)-(cub?.043:0);
  const fore=X(end),c=panther?'#494047':chin;
  b.part('head','neck',[X(-.234),y,0],s=>{
    s.limb([[X(-.451),Y(.017),.165*k,.185*k],[X(-.308),Y(.026),.301*k,.31*w*k,.308*k],
      [X(-.097),Y(.051),.342*k,.361*w*k,.344*k],[X(.074),Y(.05),.313*k,.341*w*k,.319*k],
      [X(.188),Y(.029),.244*k,.272*w*k,.281*k],[X(.27),Y(-.01),.149*k,.184*w*k,.208*k],
      [X(end-.084),Y(-.074),.128*k,.149*k,.144*k],[fore,Y(-.103),.09*k,.126*k,.099*k]],
      (a,i)=>i>=5?(a<65?fur:a>142?black:c):a<36?crown:a<108?fur:chin,
      {seg:8,caps:'end',maxBends:1});
    const line=(pts:V2[],widths:number[],ink:string,lift=.005)=>{
      s.stamp(stripe(pts.map(([u,v])=>[X(u),Y(v)]),widths.map(a=>a*k)),ink,{eps:lift*k});
    };
    // Cream rims below the eyes, a dark canthus and a pad over the
    // socket. Both eyes aim mostly forward across the bridge of the nose.
    line([[-.057,.042],[.066,.071],[.197,.036],[.267,.003]],[.016,.11,.101,.03],c);
    line([[.025,.176],[.131,.207],[.219,.172],[.263,.125]],[.007,.049,.042,.009],
      bars||snow?chin:panther?c:lion?'#E2B373':'#E9C383');
    line([[-.028,.143],[.087,.148],[.187,.111],[.244,.072],[.259,.031]],
      [.007,.027,.07,.051,.019],lion?'#55301C':dark,.01);
    if(spotted){
      // The tear line turns toward the lip, leaving a clean white
      // patch on the cheek beside the small black spots.
      line([[.23,.101],[.252,.023],[.224,-.072],[.224,-.136],[.184,-.202]],
        [.051,.07,.075,.073,.036],dark,.014);
    }
    if(s.fine){
      if(spotted)for(const side of [-1,1]){
        s.stamp(stripe([[.164*side*k,Y(.105)],[.157*side*k,Y(.01)],[.149*side*k,Y(-.082)],[.192*side*k,Y(-.179)]],
          [.045*k,.044*k,.051*k,.032*k]),dark,{from:'front',min:.32,eps:.009*k});
      }
      if(lion){
        line([[-.132,.176],[.055,.156],[.163,.168],[.24,.125]],[.009,.021,.039,.011],'#8C4E23',.012);
        if(cub||s.detail>1)for(const [u,v] of [[-.098,.287],[-.175,.134],[-.052,.257],[-.09,-.046]])
          s.stamp(blot(X(u),Y(v),k*.021,5),cub?'#96613D':crown);
      }else if(bars){
        for(let i=0;i<3;i++){
          const u=-.016+.089*i;
          s.stamp(stripe([[X(u),-.117*k],[X(u+.024),0],[X(u),.117*k]],
            [.004*k,.034*k,.004*k]),dark,{from:'top',eps:.009*k});
        }
        line([[-.323,.251],[-.227,.145],[-.126,.069],[-.074,-.035],[-.03,-.141]],
          [.018,.084,.063,.051,.009],dark);
        line([[-.229,.35],[-.136,.202],[-.071,.174],[.003,.117]],[.021,.054,.064,.008],dark,.011);
        line([[-.33,.116],[-.236,.042],[-.197,-.075],[-.118,-.153],[-.103,-.214]],
          [.011,.066,.073,.048,.003],dark);
        line([[-.037,.387],[-.042,.294],[.062,.243],[.092,.211]],[.053,.064,.024,.004],dark,.011);
        line([[.092,.357],[.062,.306],[.127,.265],[.175,.216]],[.037,.036,.024,.005],dark,.014);
      }else{
        const list=[[-.214,.175],[-.17,.293],[-.089,.153],[-.232,.012],[-.053,.287],
          [-.107,-.025],[-.031,-.114],[.028,.249],[.079,-.019],[-.231,-.122]];
        for(let i=0;i<(s.detail>1?list.length:7);i++){
          const [u,v]=list[i];
          s.stamp(blot(X(u),Y(v),k*(spotted?.022:.033)*(1+.238*Math.sin(i*2)),5,.176,1,.859),dark);
        }
      }
    }
    if(s.fine&&bars){
      // Split bands join the cheek stripes across the forehead.
      for(const z of [-1,1])for(const [v,r] of [[.282,.114],[.235,.089],[.183,.051]]){
        s.stamp(stripe([[.007*k*z,Y(v+.029)],[.056*k*z,Y(v-.004)],[r*k*z,Y(v)]],
          [.014*k,.031*k,.006*k]),dark,{from:'front',min:.47,eps:.009*k});
      }
    }
    if(s.fine&&!lion&&!bars){
      // Short marks on top of the head. These are visible from the
      // player's overhead view, including on kittens wearing a mantle.
      for(const [u,v] of [[-.264,.069],[-.154,.157],[-.061,.084],[.047,.096],[.071,.16]]){
        for(const sign of [-1,1])s.stamp(blot(X(u),k*sign*v,(spotted?.019:.028)*k,5,.163),dark,{from:'top',min:.144,eps:.006*k});
      }
      for(let i=0;i<6;i++){
        const z=(i%2?1:-1)*(.033+.017*i),v=.154+.094*Math.sin(i*4.71);
        s.stamp(blot(z*k,Y(v),k*(spotted?.014:.018),5),dark,{from:'front',min:.443,eps:.008*k});
      }
    }
    const iris=cub?(spotted?'#776447':'#888D76'):o.iris;
    s.orb(X(.217),Y(.114),.171*k*w,(cub?.069:.058)*k,[.911,.082,.454],iris,black,cub?.678:.579,.461);
    if(king)lionMane(s,x,y,k);
    else pelt(s,{n:id==='amur_tiger'?77:bars||snow||id==='amur_leopard'?54:32,far:7,close:snow||bars?187:98,color:chin,seed:16,both:true,
      keep:(u,v,z,n)=>u<X(.087)&&v<Y(.038)&&z>.114*k&&n[2]>.12,
      long:k*(id==='sumatran_tiger'?(tag==='male'?.442:.352):id==='amur_tiger'?.383:id==='amur_leopard'?.248:bars?.29:snow?.257:spotted?.116:.181),wide:.104*k,flow:()=>[-1,-.696,.297],
      lift:id==='sumatran_tiger'?.613:id==='amur_tiger'?.546:snow||bars?.417:.322,hang:.169,tint:.17});
    // Paired whisker pads and the dark line at the corners of the mouth.
    for(const z of [1,-1]){
      s.limb([[X(.083),Y(-.115),.051*k,.061*k],[X(end-.16),Y(-.124),.111*k,.118*k],
        [X(end-.061),Y(-.143),.104*k,.103*k],[X(end+.018),Y(-.162),.049*k,.056*k]],
        a=>a>148?black:c,{seg:6,z:z*.111*k,maxBends:1});
      if(!s.fine)continue;
      for(let i=0;i<5;i++){
        const u=X(end-.073-i*.031),v=Y(-.117-.034*(i%2)),d=(.19+.026*Math.sin(.66*i))*k;
        s.stud([u,v,z*d],[.31,-.06,z],.009*k,.008*k,panther?dark:'#6E543B',{sides:5});
        const q=(i-1.7)*.072;
        if(s.detail>1)s.jointed([[u,v,z*d],[u+(.109+q)*k,v+q*.39*k,z*.336*k],
          [u+(.131+q*1.35)*k,v+(q-.106)*k,z*.494*k]],[.0038*k,.0024*k,.00064*k],
          panther?'#958887':'#FEF1D6',3);
        else s.sheet([[[u,v,z*d],[u-.004*k,v+.006*k,z*d],[u+(.122+q)*k,v+(q-.106)*k,z*.464*k]]],
          panther?'#958887':'#F6EAD3');
      }
      // Upper canines stay inside the lips until the jaw opens.
      s.jointed([[X(end-.072),Y(-.156),z*.091*k],[X(end-.074),Y(-.239),z*.096*k],
        [X(end-.088),Y(-.302),z*.088*k]],[.032*k,.021*k,.006*k],'#F0DEC1',5);
    }
    s.limb([[X(end-.095),Y(.006),.033*k,.052*k],[X(end-.013),Y(-.017),.05*k,.111*k],
      [X(end+.032),Y(-.037),.051*k,.095*k],[X(end+.049),Y(-.072),.022*k,.034*k]],
      bands(fur,leather,leather),{seg:7,maxBends:1});
    for(const z of [-1,1])s.stud([X(end+.03),Y(-.044),z*.059*k],[.872,.056,.487*z],
      .024*k,.009*k,black,{sides:7,long:.63});
    s.jointed([[X(end+.042),Y(-.074),0],[X(end+.018),Y(-.132),0],[X(end+.006),Y(-.184),0]],
      [.013*k,.011*k,.009*k],black,4);
  },{tag});
  b.part('jaw','head',[X(.009),Y(-.178),0],s=>{
    s.limb([[X(-.112),Y(-.204),.069*k,.147*k],[X(.109),Y(-.223),.077*k,.184*k],
      [X(end-.182),Y(-.253),.083*k,.156*k],[X(end-.061),Y(-.257),.071*k,.119*k],
      [X(end+.006),Y(-.242),.041*k,.063*k]],a=>a<42?'#74302E':a<71?black:c,{seg:6,maxBends:1});
    if(s.fine)s.limb([[X(.073),Y(-.184),.022*k,.084*k],[X(end-.168),Y(-.191),.036*k,.105*k],
      [X(end-.065),Y(-.219),.023*k,.081*k]],'#CD7069',{seg:5,maxBends:1});
    if(s.detail>1)for(const sign of [-1,1])s.jointed([[X(end-.107),Y(-.224),sign*.101*k],
      [X(end-.097),Y(-.187),sign*.101*k],[X(end-.086),Y(-.142),sign*.092*k]],
      [.024*k,.016*k,.003*k],'#F6E6CC',5);
  },{tag});
  const high=king?.338:.223,ear=king?.508:spotted?.415:cub?.512:snow?.417:.466;
  b.pair('ear','head',[X(-.15),Y(high),.233*k],s=>{
    s.leaf([X(-.143),Y(high-.028),.221*k],[X(-.227),Y(ear),(king?.413:.338)*k],
      (spotted?.237:.268)*k,[.843,.233,.502],lion?shadow:dark,panther?'#503838':lion?'#9D623F':'#95604D',
      {broad:.671,foot:.794,cup:.061*k});
    if(s.fine){
      for(let i=0;i<4;i++)s.lock([X(-.132-i*.019),Y(high),(.17+.029*i)*k],
        [X(-.139-i*.013),Y(high+.058+.041*Math.sin(i*.984)),(.15+.046*i)*k],
        .056*k,[.76,.313,.566],crown,c);
      if(!lion&&!panther)s.stud([X(-.238),Y((high+ear)/2),.265*k],[-.868,.045,-.433],.049*k,.017*k,chin);
    }
  },{tag,chiral:true});
  b.muzzle=[X(end+.011),Y(-.235)];
}
