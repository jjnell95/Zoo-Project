// Rocky reefs and kelp forests. Branches and tubes carry a fine
// pattern of pores in the world material. The fans are open mesh.
import { lathe, orb, pipe, rod, TAU, type Tones, type V3 } from './models-util.ts';
import { ramp, rgb, shade, blend, type Plant } from './models-foliage.ts';
import type { Grow } from './models-trees.ts';

const origin: V3 = [0,0,0];
const radial = (a:number,d:number,y:number,b:V3=origin): V3 => [b[0]+Math.cos(a)*d,b[1]+y,b[2]+Math.sin(a)*d];
const holdfast = (k:Plant, v:number, radius:number, c = '#816448') =>
  k.add(lathe([[radius,0],[radius*.84,.044],[radius*.36,.068],[0,.075]],10,{seed:v,wob:.23}),c);

// Giant kelp has a float at the base of each blade. Leaves twist into
// the current. The topmost ones lie along the surface of the water.
const kelp: Grow = (k,v,_s,r) => {
  holdfast(k,v,.134);
  const tones: Tones = ['#d5b842','#947e24','#49421b'];
  const n = 3;
  for (let i = 0; i<n; i++) {
    const ang = TAU*i/n+v, phase = r()*TAU, H = i?1.2+r()*.49:1.77;
    const at = (t:number): V3 => {
      const p = radial(ang,.052+.114*t,t*H);
      return [p[0]+.059*Math.sin(t*7+phase),p[1],p[2]+.054*Math.cos(t*6+phase)];
    };
    k.add(pipe([0,1/6,2/6,3/6,4/6,5/6,1].map(at),[.016,.014,.012,.011,.01,.008,.005],4),'#74611c');
    for (let j=0;j<9;j++) {
      const t = .04+j*.12, p = at(t), a = j*2.4+phase, upper = j===8;
      const len = .227+r()*.15, height = upper ? .054 : len*(.64+.39*r()), twist = r()*1.27-.63;
      const w = .053+r()*.036, arc=upper?1.01:.66;
      const path=(u:number)=>{
        const q = radial(a+.38*u,len*(arc*u+.15*u*u),height*(1.73*u-.91*u*u),p);
        return radial(a+1.57,.043*Math.sin(u*4.8+phase)*u,.035*u*Math.sin(u*6+phase),q);
      };
      k.bladeSurface('ribbon',5,1,(x,u) => {
        const roll = twist*(u*2-1)+.77*Math.sin(phase+u*4);
        const wide=x*w*(.18+.89*Math.sin(2.72*u));
        return radial(a+1.57+.38*u,wide*Math.cos(roll),wide*Math.sin(roll),path(u));
      },ramp(tones,.28+t*.19),ramp(tones,.45+r()*.51));
      if (j%2===0) k.add(orb(.018,4,2),'#b69733',{p:path(.109),s:[1,1.56,1]});
    }
  }
};

function algae(kind:'bladder'|'ribbon'|'lettuce'|'mermaid'): Grow {
  return (k,v,_s,r) => {
    const ribbon = kind==='ribbon', leaf = kind==='lettuce', fan = kind==='mermaid';
    const T: Tones = leaf ? ['#BCF36A','#71C632','#2B7337'] : fan ? ['#B7F3AA','#56AF7E','#216451'] :
      ribbon ? ['#D6CE3E','#8B9124','#493B1B'] : ['#B0A847','#625622','#3B321A'];
    holdfast(k,v,.154);
    const count = (ribbon ? 14 : fan ? 12 : leaf ? 17 : 22) + v;
    for (let i=0;i<count;i++) {
      const a = i*2.4+v, ratio = i/count, height = (leaf?.28:ribbon?1.37:fan?.36:.54)*(.98-.41*ratio+.16*r());
      const p = radial(a,.12*ratio,.016), width = (ribbon?.068:fan?.101:leaf?.122:.075)*(.81+.29*r());
      const phase = r()*TAU;
      const point = (t:number) => radial(a,(.089+.124*ratio)*t+.038*Math.sin(t*6+phase)*t,height*t,p);
      if (fan) k.add(rod(p,point(.52),.009,4,.016),'#42946E');
      k.bladeSurface(fan?'rosette':kind==='bladder'?'bladder':'ribbon',ribbon?6:4,2,(u,t) => {
        const q = point(fan ? .42+.58*t : t), twist = .49*Math.sin(t*8+phase);
        const m = leaf ? width*(1+.21*Math.cos(t*23)) : width;
        return radial(a+Math.PI*.5+twist,m*u, (leaf?.049:.024)*u*Math.sin(6*t+a)+.031*u*u*t,q);
      },ramp(T,.07+r()*.25),ramp(T,.61+r()*.39));
    }
  };
}

const staghorn: Grow = (k,v,_s,r) => {
  k.crease = 87;
  const [body,tip] = [['#FF9236','#FFEFC3'],['#EC6293','#FFDEDF'],['#9664CB','#FFE0FF']][v].map(rgb);
  holdfast(k,v,.124,'#855053');
  const grow = (p:V3,a:number,e:number,length:number,R:number,depth:number) => {
    const q = radial(a,Math.cos(e)*length,Math.sin(e)*length,p);
    const high = depth === 0 ? radial(a,.009,.024,q) : q;
    const low = shade(body,.53+p[1]*1.09);
    k.dress(pipe(depth ? [p,q] : [p,q,high],depth ? [R,R*.69] : [R,R*.81,.001],7),
      (_x,y) => blend(low,tip,depth ? .041 : Math.min(1,Math.max(0,(y-q[1]+.026)*19))));
    if (!depth) return;
    for (const sign of [-1,1]) {
      const s = sign===1 ? 1 : .62+r()*.28;
      const start = radial(a,s*length*Math.cos(e),s*length*Math.sin(e),p);
      grow(start,a+sign*(.56+r()*.72),Math.min(1.38,e+.08+r()*.36),length*(.64+r()*.29),R*.66,depth-1);
    }
  };
  for (let i=0;i<6;i++) grow(radial(i*1.05,.027,.03),i*1.05+r()*.62,i===0?1.24:.53+r()*.33,.183,.034,2);
};

const brain: Grow = (k,v,_s,r) => {
  const tones = [['#FFDE6F','#DA922D','#90441C'],['#F4A293','#D76757','#793245'],['#CAEA76','#97B64E','#466B38']][v] as Tones;
  const heads = v===2 ? [[-.116,0,.18,.31],[.116,.08,.166,.279]] : [[-.037,.03,.254,.33],[.184,-.11,.127,.183]];
  for (const [i,[x,z,R,H]] of heads.entries()) {
    const n = i ? 6 : 10;
    const rings = Array.from({length:n+1},(_,j):[number,number] => {
      const a = j/n*Math.PI*.5;
      return [R*Math.cos(a)**.87,H*Math.sin(a)];
    });
    k.dress(lathe(rings,i?15:26,{wob:.037,seed:71*v+i,phase:r()*.4}),
      (_x,y) => ramp(tones,Math.min(.96,.12+.78*y/H)),{p:[x,0,z]});
  }
};

const seaFan: Grow = (k,v,_s,r) => {
  const [root,body,rim]=[
    ['#843352','#C04461','#FF957E'],['#885126','#D78723','#FFD882'],['#562F75','#8750B4','#F1A5D5']
  ][v].map(rgb);
  holdfast(k,v,.074,'#794735');
  for(let i=0;i<3;i++){
    const a=v*.92+.28+(i?i===1?1.057:-1.413:0);
    const R=i?.168+.036*r():[.386,.341,.412][v],H=i?.29+r()*.173:.614;
    const phase=r()*TAU,lean=(r()-.5)*.287;
    const p=radial(a-.171,i===1?.089:i===2?-.057:0,.027);
    const pos=(s:number,t:number)=>{
      const twist=.214*Math.sin(4*t+phase);
      const w=R*(1+.143*Math.sin(phase+7*t)+.133*s);
      const y=H*t*(1+.096*s*Math.cos(phase)+.053*Math.sin(9*s+.54*v)-.043*s*s);
      const center=radial(a+twist,w*(s+t*lean),y,p);
      return radial(a+1.57,.041*Math.sin(4*s+4*t+phase)*t,0,center);
    };
    k.dress(pipe([p,pos(0,.126),pos(.067,.234),pos(.04,.365)],[.023,.015,.008,.003],5),(_x,y)=>blend(root,body,y/H));
    k.bladeSurface('net',i?5:8,i?6:9,pos,blend(root,body,.487),rim);
    // The central ribs stand proud of the web and split into its
    // smaller branches. Shorter side fans open at a different angle.
    const ribs=i?1:2;
    for(let j=-ribs;j<=ribs;j++){
      const d=j*(i?.55:.339)+.08*(r()-.5);
      const tip=.74+.123*r()-.073*Math.abs(d);
      const side=[pos(0,.073),pos(d*.36,.283),pos(d*.731,.45),pos(d,.604),pos(d*.927,tip)];
      k.dress(pipe(side,[.014,.01,.0067,.0043,.0012],3),
        (_x,y)=>blend(root,body,Math.min(1,y/H*1.716)));
    }
  }
};

const whip: Grow = (k,v,_s,r) => {
  holdfast(k,v,.122,'#594560');
  const c = rgb(['#8A48BE','#9C316A','#6545AC'][v]);
  for (let i=0;i<12;i++) {
    const a = i*2.4, t = Math.sqrt(i/12), d = .076+.176*t, h = .61+r()*.22;
    const pt = (u:number) => radial(a+.36*Math.sin(7*u+a),d*u**.73,h*u,[0,0,0]);
    const points = [0,.17,.32,.48,.65,.79,.91,1].map(pt);
    k.dress(pipe(points,[.026,.019,.016,.014,.012,.011,.009,.002],4),
      (_x,y) => blend(c,rgb('#FFBDD4'),(y/h)**2*.78));
    for (let j=0;j<7;j++) {
      const p = pt(.27+.115*j);
      k.bunch('tentacle',p,.032,rgb('#F9AFDF'),[0,1,0],j,.86);
    }
  }
};

const table: Grow = (k,v,_s,r) => {
  const coral = rgb(['#EC793B','#B559B3','#D65368'][v]), rim = rgb('#FFE6BE');
  k.crease = 84;
  holdfast(k,v,.23);
  for (let i=0;i<4;i++) {
    const a = i*2.4+v, top = i===0, p = radial(a,top ? .037 : .272,.48-i*.082);
    const R = top ? .388 : .219+r()*.069;
    k.dress(pipe([[0,.044,0],radial(a,.121,p[1]*.58),p],[.082,.053,.076],6),
      (_x,y) => shade(coral,.31+.89*y));
    k.dress(lathe([[.046,-.039],[R*.71,-.032],[R,.012],[R*.98,.031],[R*.63,.047],[0,.078]],15,
      {seed:v*11+i,wob:.118,stagger:true}), (x,y,z) => {
        const e = Math.hypot(x-p[0],z-p[2])/R;
        return y < p[1] ? shade(coral,.54) : blend(coral,rim,Math.min(1,Math.max(0,(e-.78)*3)));
      }, {p});
    for (let j=0;j<24;j++) {
      const t = Math.sqrt((j+.4)/24), tip = radial(j*2.4+t,t*R*.91,.087-.04*t,p);
      k.bunch('tentacle',tip,.057,shade(blend(coral,rim,.23),.8+r()*.36),[0,1,0],j%4,.87);
    }
  }
};

const sponge: Grow = (k,v,_s,r) => {
  k.crease = 91;
  const tones = [['#FFAC42','#D46935','#88362B'],['#D483A7','#8D3B6A','#441B49'],['#FE8854','#CA4033','#79253A']][v] as Tones;
  for (let i=0;i<3;i++) {
    const p = radial(i*2.4+v,i===0?.018:.163,0), h = i===0?.575:.185+r()*.191, d = i===0?.179:.096;
    const profile: [number,number][] = [[.74,0],[1.04,.23],[1,.59],[.86,.91],[.96,1],[.68,.99],[.59,.84],[.54,.4],[0,.31]];
    k.dress(lathe(profile.map(([u,y]) => [d*u,y*h]),i?12:23,{seed:v+i,wob:.11,rib:.086}),
      (x,y,z) => {
        const radius = Math.hypot(x-p[0],z-p[2])/d, u = y/h;
        return shade(ramp(tones,Math.max(0,Math.min(1,u))), (radius<.67 && u<.93 ? .21 : 1)*(.84+.25*rib(x-p[0],z-p[2],y)));
      },{p});
  }
};
const rib = (x:number,z:number,y:number) => Math.sin(Math.atan2(x,z)*13+y*38);

const tubes = (sun:boolean): Grow => (k,v,_s,r) => {
  k.crease = 88;
  const base = rgb(sun ? '#BD330F' : '#831431'), high = rgb(sun ? '#FF9930' : '#F4434D');
  const polyp = rgb(sun ? ['#FFE433','#FFAF0F','#FFE078'][v] : ['#94FFC8','#FFE4EA','#DDDBFF'][v]);
  const count = sun ? 14 : 20;
  holdfast(k,v,.228,'#923F3F');
  for (let i=0;i<count;i++) {
    const a = i*2.4+v, t = Math.sqrt(i/count), y = (.286+r()*.052)*(1-.53*t*t);
    const d = t*.234, R = (sun?.061:.031)*(1-.22*t), n = sun ? 7 : 5;
    const end = radial(a,d,y), h: V3 = [end[0],end[1]+R*.35,end[2]];
    k.dress(pipe([radial(a,d*.58,.02),radial(a,d*.79,y*.61),end,h],[R,R*.76,R*1.03,R*.88],n),
      (_x,y1) => blend(base,high,Math.min(1,y1/y)));
    k.add(lathe([[R*.96,0],[0,.005]],n),'#91351D',{p:h});
    k.bunch('tentacle',[h[0],h[1]+R*.44,h[2]],R*1.41,shade(polyp,.74+r()*.45),[0,1,0],i%4,.84);
    k.bunch('tentacle',[h[0],h[1]+R*.73,h[2]],R*.92,polyp,[0,1,0],i%4,.77,.38);
  }
};

const bubble: Grow = (k,v,_s,r) => {
  const T: Tones = [['#E3FFFB','#7CD1B1','#227A61'],['#FFEAE9','#FC9C9E','#A03A5C'],['#FCF3FF','#A193E1','#465292']][v] as Tones;
  holdfast(k,v,.218,'#83677A');
  k.add(lathe([[.166,.02],[.22,.14],[0,.227]],10),T[2]);
  k.crease = 89;
  for (let i=0;i<28;i++) {
    const a = 2.4*i+v, t = i/28, p = radial(a,.236*Math.sqrt(1-t),.08+.18*Math.sqrt(t));
    const R = .049+.023*r(), tip = ramp(T,.58+.38*r());
    k.dress(orb(R,6,3),(_x,y,_z,up) => shade(tip,.83+.27*up+.14*Math.sin(y*41)),
      {p,s:[.87,1.31,.91],r:[.4*Math.sin(a),a,-.42*Math.cos(a)]});
  }
};

export const REEF = {
  sea_whip:whip, table_coral:table, barrel_sponge:sponge, organ_pipe:tubes(false), sun_coral:tubes(true), bubble_coral:bubble,
  kelp, sea_fan:seaFan, staghorn_coral:staghorn, brain_coral:brain,
  bladderwrack:algae('bladder'), ribbon_kelp:algae('ribbon'), sea_lettuce:algae('lettuce'), mermaid_fan:algae('mermaid'),
} satisfies Record<string,Grow>;
