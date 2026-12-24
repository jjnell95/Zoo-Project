// Folded primaries slide over the flanks and fan out with the wing joint.
import type { RigSpec } from './animals-motion.ts';
import { BIRD, birdLeg } from './animals-birds.ts';
import { bands, blot, shade, stripe, type Shape, type V3 } from './animals-rig.ts';

const ink = '#211F26', white='#FFFAE5', blue='#17649D', gold='#F0BD32';
/** Pins around a curved leading edge and overlapping rows of flight feathers. */
function feathers(s:Shape,center:V3,len:number,reach:number,colors:string[],angle:number) {
  const [a,b,z]=center;
  const count=s.fine?12:6;
  for(let layer=0;layer<colors.length-1;layer++) {
    const r=layer/(colors.length-1);
    for(let i=0;i<count;i++) {
      const f=i/(count-1),x=a+len*(.154*f+.147*r),y=b-reach*(.446*f-.11*r),w=z*(1-.175*f*f+.065*r);
      const l=len*(1.02-.258*f-.515*r);
      s.lock([x,y,w],[x-l,y-l*angle-reach*.325+.056*reach*Math.sin(i*7.3),w*(.62+.31*r)],reach*(s.fine?.29:.435),
        [-.12,-.06,1],colors[layer+1],colors[layer]);
    }
  }
}

function wader(kind:'shoebill'|'scarlet_ibis'|'secretary_bird'):RigSpec {
  const secretary=kind==='secretary_bird', ibis=kind==='scarlet_ibis';
  const grey=secretary?'#C2C4C0':'#778594', slate=secretary?'#9298A0':'#4F5D6B';
  const y=secretary?1.036:ibis?.81:.864, top=secretary?1.6:ibis?1.244:1.303;
  const x=secretary?.304:ibis?.377:.294;
  return {
    size:secretary?.4:ibis?.2:.36,len:secretary?1.692:ibis?1.214:1.293,young:.378,female:.935,
    plan:{...BIRD,neckW:[.58,.42],neckMax:3.09,bob:secretary?.222:.079,headDown:secretary?-1.36:-1.29,
      eat:'peck',sleep:['stork'],oneLeg:secretary?.08:.42,shy:ibis?.47:.61,wade:!secretary,stride:secretary?1.197:.928},
    build(b) {
      const chick=b.v.young,tag=chick?'chick':'adult';
      const red=ibis&&!chick, main=red?'#EF4033':chick?'#977C6B':grey, back=red?'#BF2323':chick?'#766153':slate;
      const pale=red?'#F66642':chick?'#E7CCB6':secretary?white:'#A0ACB7', toe=ibis?'#BF5657':secretary?'#CC8B4E':'#4E4E4A';
      const wide=ibis?.121:secretary?.134:.158;
      b.part('torso',null,[-.04,y,0],s=>{
        s.hull([[-.384,y+.09,y+.021,.04],[-.267,y+.138,y-.063,wide*.747],[-.052,y+.163,y-.131,wide],
          [.117,y+.166,y-.153,wide*.942],[.204,y+.162,y-.116,wide*.846],[.269,y+.113,y-.021,.061]],shade(back,main,pale,39,117),{seg:10});
      },{tag});
      b.pair('wing','torso',[.132,y+.104,wide*.775],s=>{
        s.hull([[-.332,y+.052,y,.021],[-.213,y+.143,y-.039,.051],[.008,y+.154,y-.079,.057],[.164,y+.126,y-.042,.039],[.193,y+.097,y+.033,.018]],
          shade(back,main,back),{z:[wide*.34,wide*.63,wide*.86,wide*.839,wide*.762],seg:7});
        feathers(s,[.034,y+.134,wide+.046],.455,.198,[ink,secretary?ink:back,main,main],.056);
      },{chiral:true,tag});
      b.part('tail','torso',[-.288,y+.086,0],s=>{
        for(let i=-4;i<=4;i++){
          const z=.019*i;
          s.lock([-.261,y+.089,z],[-.485-.097*Math.cos(i*.452),y-.021+.014*i,z*1.83],.091,[0,1,.12],
            secretary?ink:back,secretary?white:back);
        }
        if(secretary)for(const side of [-1,1])s.lock([-.328,y+.091,.019*side],[-.957,y-.241,.051*side],.068,[0,.61,side],ink,white);
      },{tag});
      b.part('neck','torso',[.169,y+.109,0],s=>{
        s.limb([[.116,y+.036,.134,.118],[.244,y+.188,.088,.077],[.234,y+.258,.064,.057],[.172,y+.303,.057,.049]],
          shade(main,main,pale,31,127),{seg:8});
        for(let j=0;j<6;j++)s.lock([.288,y+.224,.013],[.264-j*.021,y-.096,.058],.053,[1,0,.5],pale,main);
      },{tag});
      b.part('neck2','neck',[.185,y+.297,0],s=>{
        s.limb([[.194,y+.27,.063,.057],[.173,y+.34,.057,.052],[x-.108,top-.063,ibis?.043:.057,.054],
          [x-.02,top,.056,.049]],shade(back,main,pale),{seg:8});
      },{tag});
      b.part('head','neck2',[x-.021,top,0],s=>{
        const r=ibis?.071:secretary?.083:.109;
        s.limb([[x-.946*r,top+.026,.059,.054],[x-.019,top+.034,r,r*.902],[x+.047,top+.018,.85*r,r*.81],
          [x+.086,top+.012,.59*r,r*.644]],shade(main,main,pale),{seg:10});
        if(secretary){
          s.stamp(blot(x+.057,top+.025,.053,12,.03,1.261,.87),chick?'#DAA17A':'#E36617');
          for(let i=0;i<12;i++) {
            const f=i/11;
            s.lock([x-.059,top+.062,.013*Math.cos(i*5)],[x-.196-.111*f,top+.222-f*.247,.071*Math.sin(i*2.3)],.031,[0,.419,1],slate,ink);
          }
          s.limb([[x+.061,top+.025,.041,.037],[x+.114,top+.019,.034,.03],[x+.146,top-.003,.017,.017],[x+.141,top-.039,.004,.006]],bands('#CEB877','#C99F54',ink));
        } else if(ibis) {
          s.stamp(blot(x+.055,top+.006,.032,9,.055,1.36,.84),'#742727');
          s.limb([[x+.043,top+.006,.026,.022],[x+.155,top-.019,.019,.019],[x+.264,top-.084,.013,.013],[x+.367,top-.21,.005,.008]],bands('#772622','#5D2B2B',ink));
        } else bill(s,x,top);
        s.gaze(x+.044,top+.039,ibis?.013:.018,ibis?ink:'#EAD69D').gaze(x+.046,top+.039,.01);
      },{tag});
      birdLeg(b,{hip:[-.022,y-.037,.083],ankle:[-.123,y*.466],sole:[.008,0],thigh:.094,shin:.039,bone:secretary?.019:.016,toe:secretary?.131:ibis?.143:.206,
        up:bands(secretary?ink:main,toe),low:toe,claws:true,tag});
      b.muzzle=[x+(ibis?.37:secretary?.149:.394),top-(ibis?.211:secretary?.037:.118)];
    }
  };
}

function bill(s:Shape,x:number,y:number) {
  const bone='#CFA16D';
  s.hull([[x+.04,y+.043,y-.083,.052],[x+.143,y+.054,y-.127,.086],[x+.298,y+.019,y-.149,.087],
    [x+.358,y-.009,y-.123,.067],[x+.388,y-.058,y-.1,.039]],a=>a>97?'#946245':a<37?'#E8CDA2':bone,{seg:11});
  s.stamp(stripe([[x+.057,y-.021],[x+.211,y-.04],[x+.365,y-.065]],[.004,.011,.006]),'#69422E');
  s.stamp(blot(x+.16,y+.011,.011,8,.1,1.63,.635),'#74553A');
  s.limb([[x+.321,y+.011,.021,.029],[x+.378,y-.018,.024,.028],[x+.411,y-.066,.019,.017],[x+.39,y-.124,.004,.009]],'#665240');
  for(let i=0;i<6;i++)s.lock([x-.073,y+.067,.015],[x-.213,y+.102-.016*i,.03*Math.sin(i*5)],.04,[0,.13,1],'#758492');
}

export const AVIARY = { macaw:shoreBird(true), puffin:shoreBird(false), scarlet_ibis:wader('scarlet_ibis'), shoebill:wader('shoebill'), secretary_bird:wader('secretary_bird') };

function shoreBird(macaw:boolean):RigSpec {
  const orange='#EC6127',red='#D82722',h=macaw?.354:.214;
  const y=macaw?.563:.361,x=macaw?.153:.119,w=macaw?.104:.094;
  return {
    size:macaw?.25:.17,len:macaw?.867:.51,young:.396,female:.968,
    plan:{...BIRD,headDown:-.91,oneLeg:0,bob:macaw?.172:.266,walkNeck:0,neckMax:2.42,waterline:.594,
      swimPitch:macaw?0:-.19,shy:macaw?.253:.377,look:1.34,stride:macaw?.83:.73},
    build(b) {
      const young=b.v.young,tag=young?'fledgling':'';
      const breast=macaw?red:white, back=macaw?'#B21D22':ink, crown=macaw?'#F53423':'#211F22';
      const toe=macaw?'#695968':young?'#916052':orange;
      b.part('torso',null,[-.034,h,0],s=>{
        s.limb([[-.213,h-.089,.043,.049],[-.142,h-.053,.089,.086],[-.064,h,.126,.119],
         [.029,h+.021,.139,.124],[.119,h+.079,.103,.084],[.155,h+.136,.048,.062]],shade(back,breast,breast,71,121),{seg:11});
      });
      b.part('neck','torso',[.062,h+.084,0],s=>s.limb([[.019,h+.051,.098,.09],[.099,y-.078,.102,.094],
        [x,y-.015,.077,.084]],shade(back,breast,breast,54,123)));
      b.part('head','neck',[x-.037,y-.012,0],s=>{
        s.hull([[x-.136,y+.025,y-.046,.046],[x-.088,y+.092,y-.089,.094],[x-.016,y+.102,y-.102,.101],
         [x+.059,y+.078,y-.082,.079],[x+.096,y+.016,y-.048,.048]],shade(crown,crown,breast,81,129),{seg:12});
        s.stamp(blot(x+.012,y+.008,.083,14,.035,1.008,.772),young?'#AC998C':white);
        if(macaw) {
          for(let j=0;j<5;j++) {
            const a=x-.049+j*.018;
            s.stamp(stripe([[a-.011,y+.038],[a,y-.024],[a+.019,y-.052]],[.001,.003,.001]),'#B47B64');
          }
          s.limb([[x+.065,y+.011,.046,.064],[x+.116,y+.004,.064,.061],[x+.16,y-.029,.042,.046],[x+.18,y-.086,.019,.017],[x+.155,y-.142,.004,.01]],bands('#F3DCAA','#ECD8AA','#AA805E',ink),{seg:11});
          s.limb([[x+.061,y-.062,.045,.063],[x+.138,y-.065,.043,.049],[x+.14,y-.106,.016,.026]],ink);
        } else {
          s.limb([[x+.061,y+.004,.05,.055],[x+.097,y-.006,.072,.053],[x+.145,y-.029,.057,.033],[x+.199,y-.052,.026,.018],[x+.222,y-.079,.007,.01]],
            young?'#514447':bands('#E9BC4D','#3E5262',orange,'#DB4918'),{seg:10});
          s.stamp(stripe([[x+.071,y-.021],[x+.164,y-.051],[x+.219,y-.076]],[.003,.009,.003]),'#572819');
          s.stamp([[x-.032,y+.041],[x+.034,y+.044],[x,y-.035]],ink);
          s.stamp(blot(x+.079,y-.042,.014,8,.05),gold);
        }
        s.gaze(x+.011,y+.024,.017,macaw?gold:'#BC6840').gaze(x+.013,y+.023,.011);
      },{tag});
      b.pair('wing','torso',[.064,h+.08,w],s=>{
        s.limb([[-.22,h-.098,.021,.014],[-.107,h+.017,.064,.041],[.021,h+.074,.084,.044],
          [.093,h+.126,.041,.037]],macaw?bands(blue,gold,red):'#2F2B31',{z:[.061,.105,w,w*.854],seg:8});
        const colors=macaw?[blue,'#1760A9','#289F93',gold,red]:['#211F22','#363139','#302D36'];
        feathers(s,[.028,h+.112,w+.049],.313,.144,colors,.481);
      },{chiral:true});
      b.part('tail','torso',[-.161,h-.063,0],s=>{
        for(let j=-4;j<=4;j++){
          const f=Math.abs(j)/4;
          s.lock([-.142,h-.042,.016*j],[-(macaw?.576-.181*f:.285-.046*f),h-(macaw?.273-.094*f:.125),.027*j],.063,[0,1,.07],
            macaw?red:ink,macaw?(f>.39?blue:red):ink);
        }
      });
      birdLeg(b,{hip:[-.035,h-(macaw?.058:.066),.064],ankle:[-.093,macaw?.125:.077],sole:[-.027,0],
        thigh:.052,shin:.037,bone:.014,toe:.113,up:bands(breast,toe),low:toe,claws:macaw,tag});
      b.muzzle=[x+(macaw?.174:.221),y-(macaw?.119:.073)];
    }
  };
}
