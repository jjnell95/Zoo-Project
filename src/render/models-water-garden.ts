// Models for the midground of a tank. A stand is a small colony rather
// than a single stem. Keep its footprint open above the animal's route.
import type { WATER_GARDEN } from '../content/ids.ts';
import { lathe, orb, pipe, rod, TAU, type Tones, type V3 } from './models-util.ts';
import { rgb, blend, ramp, shade, type Plant } from './models-foliage.ts';
import type { Grow } from './models-trees.ts';

const origin:V3=[0,0,0];
const polar=(a:number,r:number,h:number,p:V3=origin):V3=>[p[0]+Math.cos(a)*r,p[1]+h,p[2]+Math.sin(a)*r];
const rock=(k:Plant,v:number,r:number,c='#7f6147')=>
  k.add(lathe([[r,0],[r*.86,r*.26],[r*.41,r*.43],[0,r*.45]],9,{wob:.28,seed:v}),c);
const along=(n:number,f:(u:number)=>V3)=>Array.from({length:n+1},(_,i)=>f(i/n));

// Long stipe, one gas-filled bladder and a crown of strap-shaped blades.
// Young plants around it break up the bare lower metre of a kelp bed.
const bull:Grow=(k,v,_s,r)=>{
  rock(k,v,.195);
  for(let i=0;i<3;i++){
    const a=v*1.1+i*2.4, h=(i?.39+r()*.46:1.56), d=.088+.105*r();
    const at=(t:number)=>polar(a+.64*t,d*t*t+.056*Math.sin(TAU*t),h*t);
    const p=at(1);
    k.add(pipe(along(5,at),[.018,.012,.011,.013,.019,.034],5),'#685522');
    k.dress(orb(.058,7,4),(_,y)=>ramp(['#cead3e','#93721f','#584216'],(y-h)*7+.5),{p,s:[1,1.4,1]});
    for(let j=0;j<(i?6:10);j++){
      const b=a+j*2.4, drift=.152+r()*.19, lift=.273+r()*.18;
      k.bladeSurface('ribbon',5,1,(x,t)=>{
        const m=polar(b+.48*t,drift*t*(1.35-.4*t),.036+lift*t*(1.93-1.49*t),p);
        return polar(b+1.68+.9*t,x*(.01+.044*Math.sin(t*2.92)),.015*x*Math.sin(t*8+b),m);
      },rgb('#76631c'),shade(rgb('#e5b744'),.54+r()*.51));
    }
  }
};

// Wavy, pleated margins on sugar kelp. Oarweed fans split into fingers.
function blades(split:boolean):Grow {
  return (k,v,_s,r)=>{
    rock(k,v,.152);
    for(let i=0;i<(split?9:12);i++){
      const a=i*2.4+v, h=.34+r()*.71,d=.13+r()*.23;
      const bend=(t:number)=>polar(a+.41*t,.025+d*t**1.8,h*t*(1.74-.91*t));
      const gold=shade(rgb(split?'#ba9a3a':'#cf9c43'),.55+.6*r());
      if(split){
        k.add(rod(bend(0),bend(.26),.012,4),'#65461b');
        for(let j=-2;j<=2;j++) k.frond('ribbon',[bend(.26),bend(.56),
          polar(a+1.7,.055*j,.009*j,bend(.79)),polar(a+1.83,.064*j,.026*j,bend(1))],
          [.025,.054,.041,.026],rgb('#4c4c1d'),{tip:gold});
      } else k.bladeSurface('ribbon',8,2,(x,t)=>{
        const b=a+1.57+.82*t, w=.072*Math.sin(Math.PI*(.01+.96*t))**.58;
        const out=polar(b,w*x,.031*x*Math.sin(a+t*15),bend(t));
        return polar(b+1.57,Math.abs(x)*.035*Math.sin(t*12+a),.015*Math.abs(x),out);
      },rgb('#65441e'),gold);
    }
  };
}

const grapes:Grow=(k,v,_s,r)=>{
  rock(k,v,.115);
  for(let j=0;j<10;j++){
    const a=j*2.4+v,base=polar(a,.068*Math.sqrt(j),.0);
    const top=polar(a,.057,.143+.18*r(),base);
    k.add(rod(base,top,.0065,3),'#456726');
    for(let i=0;i<7;i++){
      const t=.28+.12*i, b=i*2.39+a;
      const p=polar(a,.057*t,(top[1]-base[1])*t,base);
      k.bunch('puff',polar(b,.026,.02,p),.029+r()*.015,shade(ramp(['#c5e44f','#53a84c','#346e40'],t),.6+r()*.5),[Math.cos(b),.28,Math.sin(b)]);
      if (i===5)k.add(orb(.031,5,3),v===1?'#a0d64a':'#83bb4a',{p:polar(b,.02,.015,p)});
    }
  }
};
const fernweed:Grow=(k,v,_s,r)=>{
  for(let i=0;i<11;i++){
    const a=i*2.39+v, d=.08+.22*r(),h=.258+r()*.29;
    const at=(t:number)=>polar(a+.56*t,d*(.33+.67*t*t),h*t);
    k.add(pipe(along(3,at),[.009,.007,.006,.001],4),'#50762c');
    for(let j=1;j<11;j++){
      const t=j/11,w=.073*Math.sin(Math.PI*t)**.69;
      for(const side of [-1,1])k.frond('ribbon',[at(t),polar(a+1.63+.74*t,side*w,.039,at(t))],.019,
        ramp(['#b8d951','#5fa534','#24654a'],t),{tip:rgb('#b0d95f')});
    }
  }
};
// Gracilaria branches from its own axes. Keep the first couple of forks
// round even edge-on, and bring the finer branchlets up into the current.
const redOgo:Grow=(k,v,_s,r)=>{
  rock(k,v,.098,'#60453b');
  k.round(133);
  const dyes:Tones[]=[['#ff9064','#ca4645','#711f47'],['#ee6b67','#aa2749','#491943'],['#e47e63','#b43e47','#611729']];
  const dye=dyes[v%3];
  for(let i=0;i<7;i++){
    const a=i*2.39996+v,phase=r()*TAU,p=polar(a,.045,.022),spread=.068+r()*.13,h=(.238+.15*r())*(1-i*.063);
    const grow=(t:number)=>{
      const q=polar(a,spread*t*(1.48-.54*t),t*h,p);
      return polar(a+1.57,.031*t*Math.sin(t*8+phase),0,q);
    };
    const tint=.72+.38*r();
    const stalk=(pts:V3[],widths:number[])=>k.dress(pipe(pts,widths,3),(_,y)=>shade(ramp(dye,y/h*.78),tint));
    stalk(along(5,grow),[.013,.011,.009,.007,.005,.001]);
    for(let j=0;j<3;j++){
      const t=.2+j*.2, b=a+(j%2===0?1.13:-1.13)+r()*.83;
      const q=grow(t),d=.047+r()*.044,up=h*(.36+.19*r());
      const leaf=(u:number)=>polar(b+.58*u,d*u*(1.61-.76*u),up*u,q);
      stalk(along(3,leaf),[.008,.0065,.0045,.001]);
      const fork=leaf(1/3);
      stalk([fork,polar(b-1.29,.033,.042,fork),polar(b-1.58,.048,.066,fork)],[.005,.004,.001]);
    }
  }
};

function bed(kind:'shoal'|'hair'|'manatee'):Grow {
  return (k,v,_s,r)=>{
    const short=kind!=='manatee', fine=kind==='hair';
    const leaf=rgb(fine?'#9bc945':short?'#a7ce6b':'#9abe5b');
    for(let j=0;j<9;j++){
      const root=polar(v+j*2.4,.085*Math.sqrt(j),0);
      for(let i=0;i<7;i++){
        const h=(.47+.53*r())*(short?.26:.72),d=(.074+.095*r())*(fine?.51:1),a=j+i*2.4;
        const points=along(4,t=>{
          const p=polar(a,d*t*t,h*t*(1.29-.4*t),root);
          p[0]+=.21*h*t*t+.037*Math.sin(t*4)*t;p[2]-=.12*h*t;
          return p;
        });
        const w=fine?.011:short?.021:.014;
        k.frond('ribbon',points,[w*.43,w,w,w*.77,w*.17],rgb('#23523c'),{tip:shade(leaf,.42+.72*r())});
      }
    }
  };
}

// Invertebrate colonies. The stems and blades of algae take the current,
// while hard coral plates and siliceous sponge walls keep their shape.
const carnation:Grow=(k,v,_s,r)=>{
  rock(k,v,.151);
  const tones:Tones=[['#ffd5b2','#ff6571','#86314c'],['#eab6ff','#a140a3','#643975'],['#ffe09e','#fd7746','#bc3d54']][v] as Tones;
  for(let i=0;i<5;i++){
    const a=i*2.4+v, h=i?.3+.29*r():.67,d=i?.15+.047*r():.028;
    const mid=polar(a+.32,d*.5,h*.49), tip=polar(a,d,h);
    k.dress(pipe([[0,.048,0],mid,tip],[.049,.038,.018],5),(_,y)=>ramp(tones,y*1.1));
    for(let j=0;j<4;j++){
      const b=a+j*2.4,q=polar(b,.098-.015*j,.064-j*.049,tip);
      k.add(rod(j===3?mid:tip,q,.017,4),tones[1]);
      for(let f=0;f<6;f++){
        const p=polar(b+f*2.4,f?.042:0,f?.034:.066,q);
        k.bunch('umbels',p,.049,ramp(tones,.48+.47*r()),[Math.cos(b+f),.67,Math.sin(b+f)]);
      }
    }
  }
};
const scroll:Grow=(k,v,_s,r)=>{
  rock(k,v,.205);
  for(let j=0;j<5;j++){
    const a=j*2.4+v;
    const p=polar(a,j?.161:.014,j?.09+.11*r():.185);
    const h=j?.108+.093*r():.237;
    k.bladeSurface('solid',3,13,(x,t)=>{
      const b=a+x*4.99, d=.16+t*.048+.085*x;
      return polar(b,Math.max(.015,d*t),t*h+.09*t*x+.036*Math.sin(b*3.6)*t,p);
    },rgb('#a06129'),shade(rgb('#ffee54'),.73+r()*.32));
  }
};
const starMat:Grow=(k,v,_s,r)=>{
  rock(k,v,.23,'#755276');
  for(let i=0;i<42;i++){
    const a=i*2.397+v, d=Math.sqrt(i)*.043;
    const base=polar(a,d,.073*(1-d*3.3)),p=polar(a,.026,.093+.048*r(),base);
    k.add(rod(base,p,.006,3),'#78678c');
    for(let f=0;f<2;f++)k.bunch('bloom',p,.047+r()*.021,shade(rgb(f?'#e1faa0':'#7bdd62'),.69+r()*.4),
      f?[0,1,0]:[Math.cos(a),.2,Math.sin(a)],i%4,f?.61:1);
  }
};
const spiral:Grow=(k,v,_s,r)=>{
  rock(k,v,.126);
  for(let i=0;i<3;i++){
    const a=i*2.39+v, h=i?.54+.26*r():1.01;
    const at=(t:number)=>polar(t*TAU*(2.49+.37*i)+a,.059+.03*t,t*h,polar(a,.112+.06*t,0));
    k.dress(pipe(along(25,at),Array(26).fill(.009),4),(_,y)=>ramp(['#fbdb83','#dc8061','#893f4f'],y));
    for(let j=1;j<=30;j++)k.bunch('puff',at(j/30),.015,shade(rgb('#ffeec1'),.68+.37*r()),[Math.cos(a),.7,Math.sin(a)],j%4);
  }
};
function vessel(glass:boolean):Grow {
  return (k,v,_s,r)=>{
    rock(k,v,.182,glass?'#92877a':'#995c44');
    const color:Tones=glass?['#fffce8','#b0d0cf','#697c91']:['#dab2ff','#93599c','#4b385e'];
    for(let i=0;i<(glass?3:5);i++){
      const a=i*2.4+v, p=polar(a,i?.165:0,0);
      const h=i?.241+r()*.21:.55, q=(glass?.063:.097)*(.93+.21*r());
      k.dress(lathe([[q*.47,.005],[q*.83,h*.34],[q*.7,h*.58],[q*1.05,h*.92],[q,h],[q*.83,h*.967],[q*.57,h*.46],[0,h*.449]],
        glass?12:10,{wob:glass?.088:.19,seed:i+v*5}),(_,y)=>ramp(color,y/h),{p,r:[.18*Math.cos(a),0,.25*Math.sin(a)]});
      if(glass)for(let j=0;j<8;j++){
        const a0=j*TAU/8, pts=along(4,t=>polar(a0+.866*t,q*(.65+t*.44),h*t,p));
        k.frond('strand',pts,.007,rgb('#d2ebec'));
      }
    }
  };
}
// Each soft coral has a single fleshy stalk with paired rows of polyps.
const pen:Grow=(k,v,_s,r)=>{
  k.round(95);
  for(let i=0;i<4;i++){
    const a=i*2.4+v, h=i?.28+.189*r():.546;
    const at=(t:number)=>polar(a,(i?.144:0)+t*t*(.034+.127*i/4),h*t);
    const root=rgb('#b24224'),tip=rgb('#ffdb94');
    k.dress(pipe(along(6,at),[.014,.018,.018,.016,.013,.009,.004],5),(_,y)=>ramp(['#ffbf72','#de672d','#bc3624'],y/h));
    for(let j=0;j<17;j++){
      const t=.215+j*.0445,spread=Math.sin((t-.162)*3.56)**.61;
      const w=h*spread*(.148-.029*t+.014*r()),p=at(t);
      const base=blend(root,tip,t*.62);
      for(const d of [-1,1]){
        const b=a+1.57*d+.31*t;
        k.frond('ribbon',[p,polar(b,w*.48,h*.046,p),polar(b-.24*d,w,h*(.09+.026*r()),p)],
          [.012,.018,.012],base,{tip:blend(base,tip,.58+.38*r())});
      }
    }
  }
};

function worms(vent:boolean):Grow {
  return(k,v,_s,r)=>{
    rock(k,v,.248,vent?'#403940':'#987358');
    const shells=vent?['#be2025','#fa412b','#ea2532']:['#f4cb49','#499ae8','#ff7844','#c09df5','#fffff0'];
    for(let i=0;i<(vent?12:10);i++){
      const a=v+i*2.4;
      const base=polar(a,.056*Math.sqrt(i),.02),h=vent?.162+.419*r():.053+.09*r();
      const p=polar(a,.082,h,base);
      k.dress(pipe([base,polar(a,.023,h*.61,base),p],[.021,.018,.021],5),(_,y)=>ramp(['#ffeebf','#e2c798','#877062'],y/h));
      const hue=rgb(shells[(i+v)%shells.length]);
      if(vent){
        k.frond('plume',[p,polar(a,.027,.074,p),polar(a,.04,.148,p)],[.019,.038,.017],hue,{tip:shade(hue,1.5)});
        k.add(rod(p,polar(a,.027,.122,p),.011,4),'#c63724');
      }else for(let q=0;q<2;q++)for(let j=0;j<9;j++){
        const s=polar(a+1.57,(q-.5)*.049,j*.016,p);
        k.bunch('rosette',s,.045-.0036*j,blend(hue,rgb('#fff6c9'),(j%3)*.23),[0,1,0],j%4);
      }
    }
  };
}

function roots(mangrove:boolean):Grow {
  return(k,v,_s,r)=>{
    const tones:Tones=mangrove?['#926447','#614638','#32232a']:['#786347','#453727','#212a24'];
    // The prop roots are arched, leaving a dark hollow under the trunk.
    const top:V3=mangrove?[-.095,1.51,.116]:[.38,.53,-.058];
    k.round(58,()=>{
      k.dress(pipe([[-.15,.03,.19],[-.05,.31,.13],[.03,.76,.01],top],[.136,.108,.125,.071],8,.13),(_,y)=>ramp(tones,y*.82));
      for(let j=0;j<7;j++){
        const a=j*2.4+v*.77,d=.364+.15*r();
        const high=mangrove?.69+.63*r():.31+.3*r();
        const root=polar(a,.046,high);
        const at=(t:number)=>polar(a+.17*Math.sin(5*t),d*t**.77,high*(1-t**2.24),origin);
        const leg=[root,at(.35),at(.64),at(.85),at(1)];
        k.dress(pipe(leg,[.069,.061,.048,.033,.054],6,.14),(_,y)=>ramp(tones,y/high*.78));
        const twig=polar(a+.63,d*.88,.012);
        k.add(rod(leg[2],twig,.022,5),tones[1]);
        for(let q=0;q<10;q++){
          const t=.57+r()*.36;
          const p=polar(q*2.4,.044,.015,at(t));
          if(mangrove){
            k.bunch('puff',p,.043,q%3?rgb('#dc8050'):rgb('#bd496a'),[Math.cos(a),.2,Math.sin(a)]);
          }else k.frond('pine',[p,polar(a,.042,.153*r()+.053,p)],.046,rgb('#235039'),{tip:rgb('#83be51')});
        }
      }
    });
  };
}
function broad(kind:'sword'|'lotus'|'java'):Grow{
  return (k,v,_s,r)=>{
    const lotus=kind==='lotus', java=kind==='java';
    const color:Tones=lotus?['#ef986d','#b34b47','#733840']:
      java?['#79b540','#286747','#194836']:['#c2d968','#65aa42','#336038'];
    rock(k,v,.134,java?'#59403a':'#836a4a');
    for(let i=0;i<(java?15:12);i++){
      const a=i*2.4+v*.9, d=.076+.201*r(), h=.361+r()*.48-.48*d;
      const stem=lotus?.55:java?.17:.29;
      const at=(t:number)=>polar(a+.17*Math.sin(4*t+a),d*t**1.63,h*t*(1.51-.62*t));
      k.add(rod([0,.024,0],at(stem),.012,3),color[2]);
      const w=(lotus?.14:java?.054:.073)*(.83+r()*.43);
      k.bladeSurface(lotus?'solid':'ribbon',6,2,(s,t)=>{
        const bulge=lotus?Math.sin(.29+t*2.82)**.58:Math.sin(.06+3.05*t)**.84;
        const p=at(t*(1-stem)+stem);
        if(lotus)p[1]-=.14*t;
        return polar(a+1.57+.61*t,w*s*bulge,w*Math.abs(s)*(.36+.16*Math.sin(14*t+a))+.009*s,p);
      },shade(rgb(color[1]),.66+r()*.22),shade(rgb(color[0]),.59+r()*.5));
    }
  };
}
function stemPlant(red:boolean):Grow{
  return (k,v,_s,r)=>{
    const tones:Tones=red?['#ff8569','#b95a42','#5b6635']:['#a7d65b','#5c9b47','#255238'];
    for(let i=0;i<(red?7:6);i++){
      const a=i*2.4+v, h=.54+.44*r();
      const at=(t:number)=>polar(a+.39*Math.sin(t*5),.068*Math.sqrt(i)+.087*t,h*t);
      k.add(pipe(along(4,at),[.013,.012,.011,.008,.005],4),tones[2]);
      for(let j=0;j<11;j++){
        const t=.166+j*.081, m=red?2:4;
        for(let q=0;q<m;q++){
          const b=a+j*1.39+q*TAU/m, d=(red?.086:.101)*(j>9?.52:1);
          k.frond(red?'ribbon':'fern',[at(t),polar(b,d,.042,at(t))],red?.032:.06,ramp(tones,t*.77),{tip:ramp(tones,t)});
        }
      }
    }
  };
}
export const WATER_PLANTS={
  bull_kelp:bull,sugar_kelp:blades(false),sea_grapes:grapes,feather_caulerpa:fernweed,gracilaria:redOgo,
  manatee_grass:bed('manatee'),shoal_grass:bed('shoal'),oarweed:blades(true),carnation_coral:carnation,
  scroll_coral:scroll,star_polyps:starMat,wire_coral:spiral,vase_sponge:vessel(false),glass_sponge:vessel(true),
  sea_pen:pen,tree_worms:worms(false),tube_worms:worms(true),mangrove_root:roots(true),
  amazon_sword:broad('sword'),tiger_lotus:broad('lotus'),fanwort:stemPlant(false),red_rotala:stemPlant(true),
  java_fern:broad('java'),hairgrass:bed('hair'),sunken_root:roots(false),
} satisfies Record<typeof WATER_GARDEN[number],Grow>;
