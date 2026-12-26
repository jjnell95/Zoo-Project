// Plants below the canopy and on the margin of ponds. The taller
// stalks are solid so the blossoms hold their positions as the view turns.
import { by, type Grow } from './models-trees.ts';
import { crown, ramp, blend, shade, rgb, type Plant } from './models-foliage.ts';
import { blade, lathe, orb, pipe, rod, TAU, type Tones, type V3 } from './models-util.ts';
import type { LeafId } from './view-texture.ts';

const green: Tones = ['#B1D35F','#508E36','#225029'];
const marsh: Tones = ['#B2D973','#509652','#245D44'];
const fern: Tones = ['#97CD4B','#418944','#164228'];
const sage: Tones = ['#D0D9A6','#8AA572','#455D44'];
const wheat: Tones = ['#FFEC97','#BA9238','#6D5522'];
const dried: Tones = ['#EAD198','#B59B63','#7A5E40'];
const copper: Tones = ['#F4BF6B','#B96029','#6F3421'];
const ice: Tones = ['#D4DFD9','#89A49A','#506056'];
const olive = '#6F842F';
const root: V3 = [0,0,0];
const radial = (a: number, d: number, y: number, base: V3 = root): V3 =>
  [base[0]+Math.cos(a)*d, base[1]+y, base[2]+Math.sin(a)*d];
const stem = (k: Plant, p: V3, q: V3, thickness = .006, color = olive) => k.add(rod(p,q,thickness,4,thickness*.73),color);
function bladeRing(k: Plant, r: () => number, n: number, a0: number, h: number, radius: number, w: number, T: Tones, leaf: LeafId, origin = root) {
  for (let i = 0; i < n; i++) {
    const t = i / n, a = i * 2.4 + a0 + r()*.18;
    const d = radius * (.32+t*.69) * (.82 + r()*.31), l = h * (1.1 - .56*t);
    const pos = (u: number) => radial(a,d*u,l*u*(1.6-u*(.53+.71*t)),origin);
    k.frond(leaf,[pos(0),pos(.32),pos(.64),pos(1)],[w*.62,w,w,w*.88],
      ramp(T,.06+.17*r()), { tip:ramp(T,.92-.38*t), n:radial(a,.8,.94) });
  }
}

function rainBed(id: 'ear' | 'caladium' | 'orchid' | 'claw'): Grow {
  return (k,v,s,r) => {
    const orchid = id === 'orchid', tall = id === 'ear', claw = id === 'claw';
    const T = id === 'caladium' ? [green,marsh,sage][v] : fern;
    const n = orchid ? 8 : tall ? 11 : claw ? 12 : 15;
    for (let i = 0; i < n; i++) {
      const a = 2.4*i+v, q = i/n, h = (orchid?.15:tall?.59:claw?.58:.36) * (1-q*.63);
      const d = (.13+r()*.13)*(.7+q*.48), base = radial(a,.053*q,0);
      const p = radial(a,d*.46,h*.61);
      stem(k,base,p,orchid?.005:.008);
      const c = id === 'caladium' && (i+v)%3 === 0 ? rgb(v ? '#BD5362' : '#DFF0BA') : ramp(T,.21+.49*r());
      const width = tall ? .117 : claw ? .065 : orchid ? .047 : .089;
      const twist = r()*.61-.33;
      k.bladeSurface(orchid ? 'ribbon' : claw ? 'banana' : 'rosette',claw ? 2 : 4,2,(u,t) => {
        const side = u * width, ax = a+Math.PI*.5;
        const x = p[0]+Math.cos(a)*(d*.91*t+.024*t*t), z = p[2]+Math.sin(a)*(d*.91*t+.024*t*t);
        const y = p[1]+h*t*(1.17-.42*q-(.61+q*.3)*t);
        return [x+Math.cos(ax)*side,y+side*(twist*(.4+t)+.3*u)-.017*Math.sin(t*6),z+Math.sin(ax)*side];
      },c,shade(c,1.53));
    }
    if (orchid) for (let i = 0; i < 3; i++) {
      const a = v+i*2.4, elbow = radial(a,.055,.246+r()*.08), end = radial(a,.206,elbow[1]-.019);
      k.add(pipe([root,radial(a,.012,.147),elbow,radial(a,.132,elbow[1]+.021),end],
        [.007,.005,.004,.003,.002],4),'#546731');
      for (let j = 0; j < 6; j++) {
        const t = j/5, dir = a+(j%2 ? .38 : -.38);
        const p = radial(dir,.063+.149*t,elbow[1]+.026*Math.sin(t*Math.PI)-.019*t);
        const c = rgb(['#F6DCFF','#FFFEF3','#DD7CAA'][v]);
        k.bunch('petal',p,.049-.016*t,c,radial(a,.7,.93),j,.83);
        k.bunch('petal',p,.015,rgb('#B51255'),[0,1,0],j);
        k.add(orb(.008,4,2),'#FFC948',{p});
      }
    }
    if (claw) for (let i = 0; i < 4; i++) {
      const a = i*2.4+v, p = radial(a,.08,.39+r()*.14);
      stem(k,root,p,.009);
      for (let j = 0; j < 6; j++) {
        const d = a+(j%2)*Math.PI, h = j*.036, tip = radial(d,.104-j*.01,h+.092,p), mid = radial(d,.062-j*.006,h+.046,p);
        const start = radial(d,.005,h,p);
        k.dress(pipe([start,mid,tip],[.011,.022,.001],6),
          (_x,y) => blend(rgb(j>3 ? '#E95316' : '#C42413'),rgb('#FFBD23'), Math.pow(Math.min(1,Math.max(0,(y-start[1])/.092)),3)));
      }
    }
    if (tall && s === 'spring') k.frond('ribbon',[root,[0,.37,0],[.05,.52,.04]],.033,rgb('#FFF0AD'));
  };
}

function ferns(id: 'cinnamon' | 'maiden' | 'seed'): Grow {
  return (k,v,s,r) => {
    const seed = id === 'seed', fan = id === 'maiden';
    const T = fan ? fern : by(s,green,fern,seed?green:copper,seed?fern:dried);
    bladeRing(k,r,seed ? 25 : 17,v,seed?.53:fan?.29:.38,.29,seed?.103:.074,T,fan ? 'tuft' : 'fern');
    if (fan) for (let j = 0; j < 9; j++) {
      const a = j*2.4, p = radial(a,.18+r()*.069,.112+r()*.112);
      stem(k,root,p,.004,'#504430');
      k.bunch('fan',p,.122,ramp(T,.38+r()*.5),radial(a,1,1),j,.83);
    }
    if (!fan && !seed) for (let i = 0; i < 5; i++) {
      const p = radial(i*2.4,.056,.32+r()*.09);
      stem(k,root,p);
      k.frond('spire',[p,radial(i*2.4,.032,.113,p)],.023,rgb(s === 'spring' ? '#BEC849' : '#A35524'));
    }
  };
}

const pitcher: Grow = (k,v,_s,r) => {
  bladeRing(k,r,16,v,.16,.21,.069,marsh,'ribbon');
  const red = rgb(['#B93925','#A81E40','#B84621'][v]), lemon = rgb('#EBD240');
  for (let j = 0; j < 7; j++) {
    const a = 2.4*j+v, h = .15 + r()*.16, p = radial(a,.055+j*.021,h);
    const mouth = radial(a,.018,.023,p), rim = v===2 ? '#F8AE2E' : '#FD8F52';
    k.dress(pipe([root,radial(a,.057,h*.27),radial(a,.04+j*.019,h*.77),p],
      [.009,.023,.029,.041],7),(_x,y,z) => blend(rgb('#99B045'),red,Math.min(1,y/h+.16*Math.sin(z*137+y*38))));
    k.add(lathe([[.041,0],[.044,.006],[.031,.008],[.031,0]],7),rim,{p});
    k.add(lathe([[.033,.003],[0,.002]],7),'#691B27',{p});
    k.frond('ribbon',[p,mouth,radial(a,.052,.021,p)],.041,red,{tip:lemon});
  }
};

type Bush = 'hydrangea' | 'wild_rose' | 'hibiscus' | 'sagebrush' | 'cloudberry' | 'lingonberry';
function shrub(id: Bush): Grow {
  return (k,v,s,r) => {
    const sagebrush = id==='sagebrush', rose = id==='wild_rose', pom = id==='hydrangea', cloud = id==='cloudberry';
    const berry = cloud || id==='lingonberry', height = berry?.137:sagebrush?.32:rose?.34:.44;
    const tones = sagebrush ? sage : by(s,marsh,green,berry ? copper : mossy,sage);
    const clusters: number[][] = [];
    const branches = 6 + v;
    for (let i = 0; i < branches; i++) {
      const a = i*2.4+r()*.57, t = i/branches, h = height*(.91-.39*t), d = t*.216;
      const base = radial(a,d*.46,0), end = radial(a,d,h);
      k.add(pipe([base,radial(a,d*.7,h*.48),end],[.017,.012,.003],4),'#695039');
      clusters.push([...end,.132+r()*.038,height*.32]);
      if (s === 'winter' && !berry && !sagebrush && id !== 'hibiscus') for (let n = 0; n < 6; n++) {
        const q = radial(n*1.06,.117,h+r()*.124);
        stem(k,end,q,.006,'#654734');
      }
    }
    if (s === 'winter' && !berry && !sagebrush && id!=='hibiscus') return;
    crown(k,tones,clusters,718+v,4,{leaf:sagebrush?'silver':rose||berry?'small':'broad',size:berry?.092:.121,dense:.69,flat:berry?.66:.92});
    if (sagebrush || s === 'winter' && id!=='hibiscus') return;
    if (pom) {
      // Loose domes of florets. A sunward cap above a deeper skirt keeps the
      // heads round when viewed level with the foliage or from a path.
      const hue = rgb(['#9A8DCE','#739BD5','#D67F9B'][v]);
      const early = s==='spring', late = s==='autumn';
      for (let i = 0; i < 12; i++) {
        const a = 2.4*i+v+.42*r(), d = Math.sqrt((i+.1)/13);
        const t = (early?.65:.91)*(.057+.037*r()), n = radial(a,.31+d,.86);
        const p = radial(a,d*.28,height*(1.24-.49*d*d)+.035*(r()-.37));
        const c = late ? blend(rgb('#A19664'),rgb('#CB8A79'),r()) :
          blend(hue,rgb(early?'#D9E7B1':'#E6E2D3'),(early?.42:.03)+r()*.37);
        k.bunch('bloom',p,t,shade(c,.84),n,i%8,.9,a);
        for (let j=0; j<4; j++) {
          const q = a+j*1.57;
          k.bunch('bloom',radial(q,t*.56,t*(.12+r()*.29),p),t*(.41+r()*.21),
            shade(c,.8+r()*.38),radial(q,.85,.47),j,.93,q);
        }
        k.bunch('umbels',radial(a,t*.1,t*.56,p),t*.62,blend(c,rgb('#FFF9E4'),.26),n,i%4,.69);
      }
      return;
    }
    for (let i = 0; i < (berry?17:14); i++) {
      const a = 2.4*i, t = Math.sqrt((i+.2)/(berry?18:15)), p = radial(a,t*.289,height*(1.24-.49*t*t));
      const n = radial(a,.78,1);
      if (berry && s!=='spring' || rose && s==='autumn') {
        k.bunch('umbels',p,cloud?.041:.032,rgb(cloud?'#F79415':'#C61F28'),n,i%4,.92);
      } else {
        const petal = berry ? '#FFF7EC' : rose ? ['#D93676','#F67497','#F7B3CB'][v] : ['#FE5032','#FF9055','#D71B35'][v];
        k.bunch('petal',p,berry?.039:.071,shade(rgb(petal),.91+r()*.31),n,i%4);
        if (!berry) {
          k.add(orb(.013,5,2),'#FFD246',{p});
          if (!rose) k.add(rod(p,radial(a,.031,.036,p),.005,4,.007),'#FFCB32');
        }
      }
    }
  };
}
const mossy: Tones = ['#C6CB62','#708039','#32492D'];

const ocotillo: Grow = (k,v,s,r) => {
  for (let i = 0; i < 15; i++) {
    const a = i*2.4+v, t = i/15, h = .56+r()*.26, d = .039+t*.23;
    const pos = (t: number) => radial(a,d*(.2*t+.77*t*t),h*t);
    k.add(pipe([root,pos(.39),pos(.77),pos(1)],[.016,.012,.008,.003],4),'#6C6B41');
    if (s!=='winter') for (let j = 0; j < 3; j++) {
      const t = .19+j*.24;
      k.frond('bladder',[pos(t),pos(t+.27)],.041,ramp(mossy,.39),{tip:ramp(mossy,.72)});
    }
    if (s==='spring'||s==='summer') k.frond('spire',[pos(.93),pos(1.11)],.033,rgb('#CA2316'),{tip:rgb('#FF6E23')});
  }
};

const yucca: Grow = (k,v,s,r) => {
  const p: V3 = [0,.16,0];
  k.add(lathe([[.064,0],[.049,.14],[.071,.19],[0,.22]],7,{rib:.2}),'#856A44');
  for (let i = 0; i < 61; i++) {
    const t = i/61, a = i*2.4+v, l = .22+r()*.111;
    k.sheet(blade(p,a,l,.041,1.46-t*1.73,.09+t*.38,3,u=>1-u*.92),i>52?'#AF8546':i%2?'#82A154':'#477947');
  }
  if (s!=='winter') for (let i = 0; i < 3; i++) {
    const q = radial(i*2.4,.058,.429+r()*.046);
    stem(k,p,q,.009);
    k.frond('spire',[q,radial(i*2.4,.026,.18,q)],.058,rgb(s==='autumn'?'#C77E2B':'#FFF4CB'));
  }
};

const protea: Grow = (k,v,s,r) => {
  bladeRing(k,r,25,v,.344,.32,.074,sage,'ribbon');
  for (let j = 0; j < 5; j++) {
    const a = v+j*2.4, p = radial(a,j*.052,.21+r()*.17);
    stem(k,root,p,.012,'#77533C');
    for (let i = 0; i < 12; i++) {
      const h = i * 2.4, d = .076+.018*(i%2);
      k.frond('ribbon',[p,radial(h,.062,.027,p),radial(h,d,.089+.056*(i%2),p)],.031,
        rgb('#971D3E'),{tip:rgb(s==='summer' ? '#FFAFBD' : '#FA7898')});
    }
    k.bunch('tentacle',[p[0],p[1]+.089,p[2]],.073,rgb('#FFF3C8'),[0,1,0],v);
  }
};

// Composite flowers have an outer ring of rays and a raised disc.
// Make each head face slightly differently across the drift.
function meadow(id: 'snowdrop' | 'edelweiss' | 'sunflower' | 'coneflower'): Grow {
  return (k,v,s,r) => {
    const small = id==='snowdrop' || id==='edelweiss', snow = id==='snowdrop', sun = id==='sunflower';
    const h = small ? .168 : sun ? .595 : .36, n = small ? 9 : 3+v;
    const wilt = s==='winter' && !snow;
    const petals = rgb(snow || id==='edelweiss' ? '#FFFCF0' : sun ? '#FFCA18' : '#DA629F');
    const color = wilt ? dried : snow ? marsh : id==='edelweiss' ? ice : green;
    bladeRing(k,r,small?21:14,v,h*.61,small?.165:.23,small?.036:.067,color,small?'ribbon':'grass');
    for (let i = 0; i < n; i++) {
      const a = i*2.4+v*.73, d = .196*Math.sqrt(i/n), y = h*(.68+r()*.31);
      const p = radial(a,d,y), b = radial(a,d*.7,0);
      stem(k,b,p,small?.003:.007,wilt?'#9A6936':olive);
      if (!small) for (let j = 0; j < 4; j++) {
        const dir = a+j*2.4, ax = .25+j*.14, q = radial(a,d*(.7+.3*ax),y*ax);
        k.frond(sun?'rosette':'ribbon',[q,radial(dir,.061,.043,q),radial(dir,.129,.01,q)],
          sun?.046:.028,ramp(color,.19),{tip:ramp(color,.65)});
      }
      if (snow) {
        const t = radial(a,.032,-.031,p);
        k.add(pipe([p,radial(a,.018,.014,p),t],[.004,.003,.003],3),olive);
        k.add(lathe([[.011,-.039],[.017,-.02],[.012,-.004],[0,0]],7,{rib:.17}),
          s==='autumn' ? '#ADD0A2' : '#FFFFF5',{p:t,r:[0,a,.35]});
        k.add(orb(.008,5,2),'#67993E',{p:t});
      } else {
        const norm = radial(a,.72,1), radius = small ? .041 : sun ? .109 : .081;
        if (small && !wilt) k.bunch('petal',p,radius,petals,norm,v,.79,a*.14);
        if (!small && !wilt) {
          const yellow = sun ? '#EA8509' : '#98256C';
          for (let j=0; j<14; j++) {
            const angle = a + j*TAU/14, len = radius*(.87+r()*.21);
            const height = (sun ? .016 : -.036) + r()*.012;
            k.bladeSurface('ribbon',1,1,(u,t) => {
              const rad = radial(angle,len*(.26+.74*t),.005+t*height,p);
              return radial(angle + 1.571, u*len*.231,.007*u*Math.sin(angle*5),rad);
            },rgb(yellow),shade(petals,1.29));
          }
        }
        const center = wilt?'#72492C':small?'#E4C568':sun?'#633014':'#B84313';
        k.dress(lathe([[.22,-.066],[.424,0],[.40,.15],[.28,.30],[0,.35]],7,{wob:.062,seed:i}), (x,y,z) =>
          shade(rgb(center),1+.23*Math.cos(z*189+x*96)+.29*Math.sin(y*89+x*87)),
          {p:[p[0],p[1]+.003,p[2]],s:[radius,radius*(small?.71:sun?.61:1.17),radius]});
        k.bunch('umbels',[p[0],p[1]+radius*(sun?.13:.25),p[2]],radius*.44,shade(rgb(center),1.25),[0,1,0],v,.71);
      }
    }
  };
}
function meadowGrass(id: 'feather' | 'sedge' | 'oats' | 'rice'): Grow {
  return (k,v,s,r) => {
    const sedge = id==='sedge', rice = id==='rice', oats = id==='oats';
    const T = by(s,marsh,sedge ? ice : mossy, rice || oats ? wheat : sage,dried);
    const h = sedge ? .37 : oats || rice ? .636 : .44;
    for (let i = 0; i < 16; i++) {
      const a = i*2.4+v, d = .18 * Math.sqrt(i/16), p = radial(a,d,0);
      const y = h*(.43+r()*.39);
      const q = radial(a,.061+r()*.072,y,p);
      k.frond('grass',[p,radial(a,.024,y*.63,p),q],.096,ramp(T,.05+.22*r()),{tip:ramp(T,.52+.44*r())});
      if (sedge || i >= 10) continue;
      const tall = radial(a,d*1.3,h*(.62+.24*r())), head = radial(a,d*1.55,tall[1]+h*.17);
      stem(k,p,tall,.0035,'#A5964F');
      if (rice || oats) k.frond('spire',[tall,head],.017,ramp(wheat,.42),{tip:ramp(wheat,.89)});
      else k.frond('plume',[p,head],.065,ramp(T,.2),{tip:rgb('#FFE9BF')});
    }
  };
}

function wetland(id: 'pickerel' | 'hyacinth' | 'poppy'): Grow {
  return (k,v,s,r) => {
    const poppy = id==='poppy', tall = id==='pickerel', T = s==='winter'?dried:marsh;
    const n = 12 + v, h = tall?.18:poppy?.026:.076;
    for (let i = 0; i < n; i++) {
      const a = i*2.4+v, p = radial(a,.16*Math.sqrt(i/n),.004 + (i%3)*.006);
      const c = ramp(T,.2+.41*r());
      k.bladeSurface('rosette',3,2,(x,t) => {
        const m = radial(a,t*.165,.021+h*t*(1.35-.62*t)+.012*x*x,p);
        return radial(a+Math.PI/2,x*(tall?.051:.088),0,m);
      }, c,shade(c,1.29));
    }
    for (let i = 0; i < 4; i++) {
      const a = i*2.4+v, p = radial(a,.051*i,.009), high = poppy?.082:tall?.234:.134;
      const top = radial(a,.026,high*(.83+r()*.23),p);
      stem(k,p,top,.007);
      if (poppy) {
        k.bunch('petal',top,.064,rgb('#FFDE38'),[0,1,0],i,.81);
        k.bunch('umbels',top,.02,rgb('#772D1D'),[0,1,0]);
      } else {
        const tip = radial(a,.028,tall?.135:.081,top);
        k.frond('spire',[top,tip],tall?.038:.061,rgb(tall?'#5E4CC8':'#9469CE'),{tip:rgb('#DBBBFF')});
        if (!tall) for (let j = 0; j < 4; j++) k.bunch('petal',radial(a+j*1.57,.022,.026+j*.014,top),.034,
          rgb('#CBA2FC'),[0,1,0],j);
      }
    }
  };
}

export const UNDERSTORY = {
  rain_orchid:rainBed('orchid'), heliconia:rainBed('claw'), caladium:rainBed('caladium'), elephant_ear:rainBed('ear'),
  cinnamon_fern:ferns('cinnamon'), maidenhair:ferns('maiden'), seed_fern:ferns('seed'), pitcher,
  hibiscus:shrub('hibiscus'), hydrangea:shrub('hydrangea'), wild_rose:shrub('wild_rose'), sagebrush:shrub('sagebrush'),
  ocotillo, yucca, protea, cloudberry:shrub('cloudberry'), lingonberry:shrub('lingonberry'),
  snowdrop:meadow('snowdrop'), edelweiss:meadow('edelweiss'), sunflower:meadow('sunflower'), coneflower:meadow('coneflower'),
  feather_grass:meadowGrass('feather'), sedge:meadowGrass('sedge'), sea_oats:meadowGrass('oats'), wild_rice:meadowGrass('rice'),
  water_hyacinth:wetland('hyacinth'), pickerelweed:wetland('pickerel'), water_poppy:wetland('poppy'),
} satisfies Record<string,Grow>;
