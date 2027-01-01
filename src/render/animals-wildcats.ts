// The adult side elevations are in metres. These cats use the feline
// stride and shoulder joints, with very different distal proportions.
import { CAT, cat, type Cat } from './animals-hunters.ts';
import type { RigSpec } from './animals-motion.ts';
import { bands, blot, shade, stripe, type Shape, type V2, type V3 } from './animals-rig.ts';
import { pelt } from './animals-pelt.ts';

const ink='#302724', soot='#211B1C', milk='#F5ECDA';
type Kind='wildcat'|'sand'|'lynx'|'bobcat';
type HeadPart = (s:Shape, x:number, y:number, k:number)=>void;

/** Cupped ears. Sand cats have a low, unusually wide set. The lynx
 * has several tapering guard hairs that diverge at the tip of the ear. */
function pinna(kind:Kind):HeadPart {
  return (s,x,y,k)=>{
    const sand=kind==='sand',lynx=kind==='lynx';
    const p=(u:number,v:number,d:number):V3=>[x+u*k,y+v*k,d*k];
    const base=p(-.125,sand?.149:.219,sand?.258:.195);
    const end=p(lynx?-.185:-.167,lynx?.59:sand?.446:.515,sand?.484:.301);
    const edge=lynx||kind==='bobcat'?soot:sand?'#B88251':'#5F503F';
    s.leaf(base,end,(sand?.365:lynx?.289:.306)*k,[.92,.08,sand?.15:.32],
      edge,sand?'#E0BA97':lynx?'#AEA28F':'#C19B7E',{cup:.084*k,broad:sand?.54:.32,foot:.8});
    if(kind==='bobcat'){
      s.tube([p(-.16,.449,.28),p(-.172,.517,.303),p(-.202,.596,.303)],[.032*k,.024*k,.001*k],soot,4);
    }
    if(lynx){
      s.tube([p(-.167,.498,.282),p(-.183,.576,.304),p(-.224,.683,.321),p(-.28,.747,.321)],
        [.04*k,.033*k,.012*k,.001*k],soot,4);
      if(s.detail>1)for(let i=0;i<11;i++){
        const a=.041*Math.sin(i*2.41),d=.029*Math.cos(i*2.41);
        s.lock(p(-.177+a,.53,.293+d),p(-.254+a*1.96,.703+.049*Math.sin(i*.97),.337+d*1.74),
          k*.018,[.87,.24,.3],ink,soot,true);
      }
    }
    if(s.detail>1){
      for(let i=0;i<8;i++){
        const q=i/7,root=p(-.063-.014*q,sand?.195:.244,(sand?.22:.139)+q*.157);
        const tip=p(-.085+.036*Math.sin(i*5),(sand?.289:.396)+.039*Math.cos(i*2),
          (sand?.32:.228)+q*.093);
        s.lock(root,tip,.027*k,[1,.2,.15],i%2?'#C8B8A0':'#E7D5B5',milk,true);
      }
    }
  };
}

function face(kind:Kind,cub:boolean):Pick<Cat,'eyes'|'ear'|'face'>{
  const lynx=kind==='lynx'||kind==='bobcat',sand=kind==='sand';
  return {
    ear:pinna(kind),
    eyes(s,x,y,k){
      const iris=cub?'#87A39E':lynx?'#CCA458':sand?'#BEBB77':'#A8B85E';
      s.orb(x+.178*k,y+.121*k,.166*k,(cub?.083:sand?.077:.069)*k,
        [.84,.086,.518],iris,soot,cub?.75:.553,.46);
    },
    face(s,x,y,k) {
      const line=(ps:V2[],w:number[],col:string,lift=.006)=>
        s.stamp(stripe(ps.map(([u,v])=>[x+u*k,y+v*k]),w.map(r=>r*k)),col,{eps:lift*k});
      const stripeColor=sand?'#A15C30':lynx?'#443A36':ink;
      // The pale brows run into the tear line and the two stripes
      // converge behind the whisker bed.
      line([[.245,.129],[.158,.191],[.089,.198],[-.011,.179]],[.008,.047,.055,.002],milk);
      line([[.181,.079],[.084,.026],[-.033,.017],[-.189,-.037]],[0,.034,.056,.02],milk);
      line([[.152,.103],[.014,.061],[-.128,.067],[-.258,.013]],[.012,.028,.031,0],stripeColor,.01);
      line([[.161,.026],[.039,-.037],[-.093,-.063],[-.189,-.136]],[.003,.027,.035,.003],stripeColor,.011);
      line([[.221,.089],[.242,.067],[.292,.034]],[.016,.023,.002],stripeColor);
      if(!sand)line([[.172,.209],[.09,.244],[.035,.243],[-.032,.226]],[0,.024,.019,.001],stripeColor);
      if(!s.fine)return;
      // Four bars between the ears. The bars are painted down from
      // above so they wrap over the forehead as the head turns.
      for(const side of [-1,1]){
        for(let i=0;i<2;i++){
          const d=(.048+i*.104)*side;
          s.stamp(stripe([[x-.269*k,k*d*1.11],[x-.11*k,k*d],[x+.061*k,k*d*.9],[x+.205*k,k*d*.6]],
            [.001,.03,.027,.002].map(r=>r*k)),sand?'#B58F57':stripeColor,{from:'top'});
        }
        const n=s.detail>1?26:7;
        if(lynx)for(let i=0;i<n;i++){
          const t=i/(n-1),h=.074-t*.28,j=.026*Math.sin(i*3.7);
          s.lock([x-(.084-.086*t)*k,y+h*k,side*(.317-.046*t)*k],
            [x-(.271+j-.16*t)*k,y+(h-.204-.096*t+j)*k,side*(.51-.134*t+j)*k],
            (s.detail>1?.079:.15)*k,[-.11,-.1,side],t<.36?'#AA9A86':milk,t<.47?'#938779':t>.82?ink:'#BFB9AB',true);
        }
      }
    }
  };
}

// A broad, blunt brush with three closed rings and a dark terminal cap.
// Both joints use the same radius at the middle band, even when curled.
export const scottish_wildcat:RigSpec={
  size:.218,len:.68,young:.355,female:.895,
  plan:{...CAT,headDown:-.35,tailRest:.065,tailRun:.36,walkNeck:-.143,stride:.984,look:1.23},
  build(b){
    const cub=b.v.young,fur=cub?'#B09E83':'#998670',buff='#C8B598';
    cat(b,{
      L:.524,H:.344,D:.206,W:.101,rump:1.023,tuck:.023,neck:[.297,.345],nr:.089,S:.234,nose:.67,
      leg:.033,paw:.04,coat:shade('#70614F',fur,buff,30,117),main:fur,pale:milk,dark:ink,inner:buff,
      leather:'#A4655F',pawColor:buff,tag:cub?'kitten':'adult',
      tail:[[-.214,.3,.033],[-.261,.291,.036],[-.306,.263,.04],[-.329,.231,.041],
        [-.35,.191,.041],[-.369,.155,.042],[-.395,.128,.043],[-.425,.114,.042],
        [-.461,.112,.042],[-.491,.122,.042],[-.511,.139,.04],[-.526,.157,.03],[-.53,.166,.014]],
      tailPaint:bands('#807361',fur,ink,buff,ink,buff),
      tail2Paint:bands(ink,buff,buff,soot,soot,soot),
      ...face('wildcat',cub),
    });
  }
};

// A low, short-legged desert specialist. Large ears extend beyond the
// cheeks, and the pale undersides of the paws reach past the wrists.
export const sand_cat:RigSpec={
  size:.168,len:.55,young:.367,female:.922,
  plan:{...CAT,headDown:-.327,stride:1.084,tailRest:.08,tailRun:.227,walkNeck:-.109,look:1.281},
  build(b){
    const cub=b.v.young,gold=cub?'#E9C18B':'#DCAE72',cream='#F9EED9';
    cat(b,{
      L:.434,H:.256,D:.156,W:.086,rump:1.04,tuck:.017,neck:[.247,.263],nr:.081,S:.211,nose:.567,
      leg:.026,paw:.035,coat:shade('#BF8D5A',gold,cream),main:gold,pale:cream,dark:ink,inner:cream,
      leather:'#894F41',pawColor:cream,tag:cub?'kitten':'adult',
      tail:[[-.185,.227,.025],[-.215,.222,.024],[-.255,.199,.024],[-.29,.162,.025],[-.315,.129,.025],
        [-.35,.112,.026],[-.392,.113,.026],[-.421,.131,.024],[-.444,.154,.023],[-.451,.18,.019],[-.453,.19,.008]],
      tailPaint:bands(gold,gold,'#A0744B',gold,'#815131'),
      tail2Paint:bands(gold,ink,gold,ink,ink),
      ...face('sand',cub),
    });
  }
};

export const canada_lynx:RigSpec={
  size:.31,len:1.036,young:.335,female:.91,
  plan:{...CAT,headDown:-.405,tail:'still',tailRun:.126,walkNeck:-.23,look:1.164,stride:1.103},
  build(b) {
    const cub=b.v.young,fur=cub?'#B99F7F':'#A99D89',cream='#E6DFD0',dark='#645B51';
    cat(b,{
      L:.747,H:.584,D:.297,W:.146,rump:1.136,tuck:.055,neck:[.417,.601],nr:.135,S:.332,nose:.619,
      leg:.049,paw:.078,coat:shade('#766B5E',fur,cream,26,118),main:fur,pale:milk,dark:ink,inner:cream,
      leather:'#73483F',pawColor:cream,tag:cub?'kitten':'adult',
      tail:[[-.337,.594,.042],[-.398,.562,.047],[-.436,.511,.046],[-.449,.461,.042],[-.452,.424,.026]],
      tailPaint:bands(fur,dark),tail2Paint:bands(soot,soot),
      body(s){
        const n=s.detail>1?(cub?14:8):4;
        for(let i=0;i<n;i++)s.stamp(blot(-.277+i*.51/n,.405+.054*Math.cos(i*4.8),.017,5,.29),cub?'#79583B':'#928671');
        pelt(s,{n:26,far:12,close:374,long:.064,wide:.04,both:true,tint:.185,seed:125,
          flow:(x,_,z)=>[x>.17?-.35:-.9,-1,z*.2],hang:.24,lift:.28,color:fur});
      },
      ...face('lynx',cub),
    });
  }
};

// The last band has a white underside that shows when the bobcat turns.
export const bobcat:RigSpec={
  size:.254,len:.913,young:.348,female:.895,
  plan:{...CAT,headDown:-.41,walkNeck:-.198,tail:'still',tailRun:.183,look:1.24,
    pose(j,c){
      const t=c.observing??0,alert=Math.sin(Math.PI*t);
      j.ry[j.rig.head]+=alert*.83*Math.sin(t*7.6);
      j.rz[j.at('neck')]+=alert*.21;
      for(const n of j.rig.ears)j.ry[n]+=alert*.55*Math.sin(t*17+j.rig.parts[n].side);
    }},
  build(b){
    const cub=b.v.young,fur=cub?'#DBA775':'#C78854',spot=cub?'#653A2B':'#4C3027';
    cat(b,{
      L:.636,H:.482,D:.254,W:.126,rump:1.09,tuck:.039,neck:[.356,.493],nr:.117,S:.296,nose:.68,
      leg:.037,paw:.054,coat:shade('#875136',fur,milk,34,116),main:fur,pale:milk,dark:ink,inner:'#F6CC99',
      leather:'#8C4941',pawColor:'#E3B882',tag:cub?'kitten':'adult',
      tail:[[-.257,.441,.037],[-.328,.43,.043],[-.383,.398,.041],[-.415,.353,.038],[-.431,.317,.021]],
      tailPaint:bands(fur,spot),tail2Paint:(a,i)=>a>99?milk:i===0?fur:soot,
      body(s){
        for(let row=0;row<3;row++)for(let i=0;i<8;i++){
          const x=-.238+.064*i+.021*(row%2),y=.284+.063*row+.016*Math.sin(i*5.3+row);
          s.stamp(blot(x,y,.013+.004*Math.cos(i*2),6,.18,1.18,.81),spot);
        }
      },
      arm(s){
        for(let i=0;i<3;i++)s.stamp(stripe([[.154,.28-.033*i],[.21,.271-.033*i],[.267,.29-.033*i]],[.003,.016,.005]),spot);
      },
      ...face('bobcat',cub),
    });
  }
};
