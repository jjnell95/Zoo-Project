// Coral beds and the freshwater garden. Grade colour along each branch
// so the pale growth edges show where neighbouring colonies overlap.
import type { AQUASCAPE_IDS } from '../content/ids.ts';
import { lathe, orb, pipe, rod, TAU, type V3 } from './models-util.ts';
import { rgb, blend, ramp, shade, type Plant } from './models-foliage.ts';
import type { Grow } from './models-trees.ts';

const radial = (a:number,d:number,y:number,p:V3=[0,0,0]):V3 =>
  [p[0]+Math.cos(a)*d,p[1]+y,p[2]+Math.sin(a)*d];
const stone = (k:Plant, v:number, r:number) =>
  k.add(lathe([[r,0],[r*.9,.048],[r*.45,.093],[0,.098]],9,{wob:.22,seed:v,flat:true}),'#896656');

const elkhorn:Grow = (k,v,_s,r) => {
  stone(k,v,.24);
  const t = ['#E5A556','#D09456','#C4863B'][v];
  for(let i=0;i<6;i++) {
    const a = i*2.4+v, h = .19+r()*.21, p = radial(a,.18,h), q = radial(a,.31,h+.071);
    k.dress(pipe([[0,.04,0],p,q,radial(a,.38,h+.1)],[.092,.078,.089,.028],6),
      (_,y)=>blend(rgb('#845035'),rgb(t),y/(h+.2)));
    for(let j=-1;j<=1;j++) {
      const len = .12+r()*.123, b = a+j*.9;
      k.dress(pipe([q,radial(b,.112,len*.32,q),radial(b,.151,len*.87,q),radial(b,.161,len,q)],[.053,.045,.027,.002],5),
        (_,y)=>ramp(['#FFE0A5',t,'#A96738'],(y-q[1])/len));
    }
  }
};

function colony(sponge:boolean):Grow {
  return (k,v,_s,r) => {
    stone(k,v,sponge?.17:.33);
    for(let i=0;i<(sponge?8:12);i++) {
      const a = 2.4*i+v, d = Math.sqrt(i)*(sponge?.074:.135), h = (sponge?.55:.95)*(.91+r()*.25-d*1.23);
      const w = (.77+r()*.34)*(sponge?.063:.086);
      const tube = sponge ?
        lathe([[w*.65,0],[w,h*.42],[w*.82,h*.91],[w,h],[w*.68,h*.98],[w*.55,h*.72],[0,h*.68]],8,{wob:.093,seed:i}) :
        lathe([[w*1.7,0],[w,h*.2],[w*.87,h*.8],[w*.79,h-w*.49],[w*.51,h],[0,h+.012]],7,{wob:.096,seed:v+i,rib:.09});
      const tint = r()*.3+.84;
      k.dress(tube,(x,y,z) => shade(sponge ? ramp(['#9CCFEC','#4D80B3','#28224A'],Math.hypot(x-Math.cos(a)*d,z-Math.sin(a)*d)<.67*w && y>.65*h?.02:y/h) :
        ramp(['#E3DC87','#B99641','#765237'],y/h),tint),{p:radial(a,d,0),r:[Math.sin(a)*d*.55,0,-Math.cos(a)*d*.55]});
    }
  };
}

// Concentric ruffles. Both lips are visible from below.
function plate(k:Plant,p:V3,w:number,h:number,tilt:number,seed:number,green:boolean) {
  const bod = green?'#7AA851':'#C45A3F', lip = green?'#D4E494':'#FFAF77';
  k.dress(lathe([[0,0],[w*.51,h*.22],[w,h],[w,h+.012],[w*.86,h*.8],[0,.014]],12,
    {wob:.16,rib:.12,seed}), (x,_y,z)=>ramp([lip,bod,'#6B4437'],Math.hypot(x-p[0],z-p[2])/w),
    {p,r:[tilt*.4,seed,tilt]});
}
const lettuce:Grow = (k,v,_s,r) => {
  stone(k,v,.18);
  for(let i=0;i<7;i++) {
    const a = i*2.4+v;
    plate(k,radial(a,i?.127:0,.038+i*.029),.195+r()*.04,.084+r()*.048,r()*.45-.24,i,true);
  }
};

const plume = (feather:boolean):Grow => (k,v,_s,r) => {
  stone(k,v,.11);
  const arms = feather?8:5;
  for(let i=0;i<arms;i++) {
    const a = TAU*i/arms+v, d = (i?1:.33)*(.22+r()*.076), h = (feather?.18:.56)+r()*(feather?.086:.21);
    const at = (t:number) => radial(a+.35*t,d*(feather?t:t*t),.04+h*t*(feather?2.44-1.63*t:1));
    const gold = feather?['#F5AC4B','#FFE4A3','#CF5A27'][v]:'#E48B97';
    k.add(pipe([0,.3,.6,.84,1].map(at),[.016,.013,.011,.008,.003],4),feather?'#8B351E':'#953653');
    for(let j=0;j<(feather?6:11);j++) {
      const t = .18+.76*j/(feather?6:11), p = at(t), w = Math.sin(t*3.1)*(feather?.045:.09);
      for(const sign of [-1,1]) {
        const q = radial(a+sign*1.57,w,0,at(t+.083));
        k.add(rod(p,q,feather?.009:.014,3,.003),gold);
      }
    }
  }
};

const polyps:Grow=(k,v,_s,r)=>{
  k.crease=82;
  stone(k,v,.251);
  const c=rgb(['#EBC379','#FC9961','#98CF77'][v]),throat=rgb(['#735065','#8A3C47','#51605F'][v]);
  // A fleshy disc with a central mouth and a ring of short tentacles.
  // Individual cups lean outwards and fold over one another.
  for(let i=0;i<10;i++){
    const a=i*2.4+v,d=Math.sqrt(i)*.082,p=radial(a,d,0);
    const h=.135-d*.238+.023*r(),w=.061+.011*r();
    const tilt=.019+.19*d;
    const lip=shade(c,.69+r()*.39);
    const at=(b:number,f:number,y:number):V3=>{
      const x=w*f*Math.cos(b),z=w*f*Math.sin(b);
      return [p[0]+x,h+y-tilt*(x*Math.cos(a)+z*Math.sin(a)),p[2]+z];
    };
    const cup=lathe([[.61*w,0],[.69*w,h*.61],[w,h-.012],[.79*w,h],[0,h-.008]],8,{phase:a,wob:.036,seed:i+v});
    const verts=cup.attributes.position;
    for(let j=0;j<verts.count;j++){
      const y=verts.getY(j);
      if(y>0)verts.setY(j,y-tilt*(verts.getX(j)*Math.cos(a)+verts.getZ(j)*Math.sin(a)));
    }
    k.dress(cup,(x,y,z)=>{
      const q=Math.hypot(x-p[0],z-p[2])/w;
      return y<.71*h?shade(throat,.47+.26*y/h):blend(throat,lip,Math.min(1,q*.94));
    },{p});
    k.bunch('puff',at(a,0,-.003),.015,rgb('#FFD29E'),[0,1,0],i%4,.54);
    for(let j=0;j<11;j++){
      const b=a+TAU*j/11;
      const base=at(b,.73,-.008),tip=at(b+.1,1.08+r()*.157,.012+.021*r());
      k.frond('solid',[base,tip],[.007,.0029],lip,
        {tip:blend(lip,rgb('#FFEAB0'),.47),n:[Math.cos(b),.69,Math.sin(b)]});
    }
  }
};

const rose:Grow = (k,v,_s,r) => {
  k.add(lathe([[.11,0],[.096,.078],[.2,.115],[0,.126]],10,{wob:.11,seed:v}),'#A24F5D');
  for(let i=0;i<21;i++) {
    const a = i*2.4+v, d = Math.sqrt(i)*.041, h = .28-d*.65+r()*.067;
    const at = (t:number) => radial(a+.23*t,d*(.74+.98*t)+.018*Math.sin(5*t),.094+h*t);
    k.dress(pipe([0,.36,.69,.84,.96,1].map(at),[.022,.018,.021,.039,.025,.002],4),
      (_,y)=>ramp(['#FFB6A7','#D84E68','#714963'],(y-.087)/h));
  }
};

function ridge(arch:boolean):Grow {
  return (k,v,_s,r) => {
    const rock = (p:V3,w:number,h:number,i:number) => {
      k.dress(lathe([[w*1.15,0],[w,h*.31],[w*.78,h*.73],[w*.62,h],[0,h]],8,{wob:.21,stagger:true,seed:v+i,flat:true}),
        (_x,y,_z,up)=>ramp(['#BAA382','#865D60','#463C44'],.23+y*.42+up*.26),{p});
    };
    for(const sign of [-1,1]) rock([sign*(arch?.391:.19),0,0],arch?.206:.34,arch?.62+r()*.086:.89+r()*.14,sign+2);
    if(arch) {
      k.dress(pipe([[-.42,.46,0],[-.275,.612,.03],[.016,.667,0],[.31,.59,-.015],[.404,.38,0]],[.147,.161,.143,.16,.17],9),
        (_,y)=>ramp(['#C0987F','#805961','#4A3942'],(y-.41)*2.47));
    } else rock([0,.31,-.18],.26,.79,4);
    for(let i=0;i<5;i++) {
      const a = i*2.4+v;
      const p:V3 = arch?[Math.cos(a)*.417,.553+r()*.14,Math.sin(a)*.109]:radial(a,.31,.185+.172*i);
      plate(k,p,.17+r()*.103,.074,r()*.61-.32,i,i%3===0);
    }
    // Encrusting sponges and small overhanging cups hide the joins
    // between strata. Keep the opening through the arch unobstructed.
    for(let i=0;i<6;i++) {
      const a = i*2.4+v, x = i%2===0?1:-1;
      const p:V3 = arch?[x*(.41+.054*Math.sin(a)),.19+.14*(i%3),.129*x]:
        radial(a,.26+(i%2)*.061,.16+i*.125);
      const w = .085+r()*.059, h=.084+r()*.065;
      k.dress(lathe([[w*.82,0],[w,h*.6],[w*.61,h],[w*.34,h*.68],[0,h*.55]],5,{wob:.17,seed:i}),
        (_,y)=>ramp(i%2?['#F6AE49','#C8612C','#90443B']:['#87B8F2','#4D729D','#4B4569'],(y-p[1])/h),{p});
    }
  };
}

const lace:Grow = (k,v,_s,r) => {
  stone(k,v,.12);
  for(let i=0;i<5;i++) {
    const a = i*2.4+v, h = .21+r()*.19;
    const at = (t:number) => radial(a,.156*t,.04+h*t);
    k.add(rod(at(0),at(1),.028,5,.012),'#B74038');
    for(let j=-2;j<=2;j++) {
      const p = at(1-.18*Math.abs(j)), q = radial(a+1.55,j*.082,.087+r()*.049,p);
      k.dress(pipe([p,q,radial(a,j*.012,.064,q)],[.017,.013,.003],4),
        (_,y)=>blend(rgb('#CD372D'),rgb('#FFB985'),(y-p[1])/.197));
      if(j!==0) k.add(rod(q,radial(a+1.55,-.076*Math.sign(j),.034,q),.008,4,.005),'#E45A49');
    }
  }
};

const grass = (tall:boolean):Grow => (k,v,_s,r) => {
  for(let i=0;i<26;i++) {
    const a = 2.4*i+v, h = (tall?.85:.4)*(.56+.44*r()), w = .014+r()*.021, d = Math.sqrt(i)*.034;
    const tip = r()*.13, sway = r()*.11, roll = r()*3.14;
    k.bladeSurface('ribbon',5,1,(x,t)=>{
      const p = radial(a,d+tip*t*t+.029*t*Math.sin(t*6.28+roll),h*t);
      p[0] += sway*t*t;
      return radial(a+roll+3*t,w*x*(1-.61*t**4),0,p);
    },rgb(tall?'#204E36':'#236050'),ramp(['#CAD568','#75AD4F','#397340'],r()));
  }
};

function whorl(fine:boolean):Grow {
  return (k,v,_s,r) => {
    for(let i=0;i<6;i++) {
      const a = i*2.4+v, h = (.42+r()*.24), d = i*.04;
      const at = (t:number) => radial(a,d+t*.064+.043*Math.sin(5*t+i),h*t);
      k.add(pipe([0,.3,.66,1].map(at),[.012,.01,.008,.003],4),'#5F7B39');
      for(let j=0;j<7;j++) {
        const p = at(.14+.12*j), w = .051+r()*.045;
        for(let l=0;l<4;l++) {
          const b = l*1.57+j*2.4;
          k.frond(fine?'pine':'ribbon',[p,radial(b,w,.064,p)],fine?.027:.041,
            ramp(['#B1DA6C','#58A04C','#156045'],j*.101+r()*.26),{tip:rgb('#A0C459')});
        }
      }
    }
  };
}
const moss:Grow = (k,v,_s,r) => {
  for(let i=0;i<7;i++) {
    const p = radial(i*2.4+v,Math.sqrt(i)*.082,0), h = .14+r()*.061;
    k.dress(orb(.114,7,3),(_,y)=>ramp(['#7CB24C','#3A7738','#24402F'],y/h),{p,s:[1,h/.228,1]});
    for(let j=0;j<12;j++) {
      const a = j*2.4, q = radial(a,.069,h*.68,p);
      k.frond('pine',[q,radial(a,.041,.082*r()+.031,q)],.038,shade(rgb('#76A34B'),r()*.6+.56));
    }
  }
};
export const AQUASCAPES = {
  elkhorn_coral:elkhorn, pillar_coral:colony(false), lettuce_coral:lettuce, sea_plume:plume(false),
  button_polyps:polyps, rose_anemone:rose, blue_sponge:colony(true), feather_star:plume(true),
  turtle_grass:grass(false), coral_knoll:ridge(false), coral_bridge:ridge(true), sea_lace:lace,
  vallisneria:grass(true), waterweed:whorl(false), hornwort:whorl(true), willow_moss:moss,
} satisfies Record<typeof AQUASCAPE_IDS[number],Grow>;
