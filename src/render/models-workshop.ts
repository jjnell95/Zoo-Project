// A family of kit-built facilities. Every part meets the same eave and wall
// planes. The front gate has a real opening and two flanking ticket offices.
import { BUILDINGS } from '../content/buildings.ts';
import type { BuildingId, Facade } from '../core/types.ts';
import type { BuildingModel } from './asset-registry.ts';
import { REDWOOD,BASALT } from './models-redwood.ts';
import { Kit } from './kit.ts';
import { circle, decal, disc, lathe, orb, pipe, rod, shell, upper, type V2, type V3 } from './models-util.ts';
import { C, PAW, cabin, canopy, door, egg, fieldstone, flagpole, gable, globe, pane, pick, planks, planter, plinth, roof, sideOf } from './models-parts.ts';

// These two families are the main and accent paint masks. Bare models wear
// the greens and brass of the original park gate.
export const TILES = ['#236958', '#1C594B', '#327866', '#17493F'];
export const TRIM = ['#F4CD72', '#D4A242', '#FFE69A'];
const [pine, dark, pale, deep] = TILES, [trim, brass, hi] = TRIM;
const BEAM = '#563929', CREAM = '#FFECCA', BLOOMS = ['#D63550', '#FFB42E', '#FCF9D4'];
const both = [-1, 1];

export function housePlan(id: BuildingId) {
  const { w, d } = BUILDINGS[id], gate = id === 'entrance', kiosk = w === 1;
  const z = gate ? 0 : -.055, wide = w - .28, depth = d - .32, front = z + depth/2;
  const eave = gate ? 1.48 : kiosk ? 1.04 : w === 2 ? 1.16 : 1.22;
  const sign = { w: gate ? 2.24 : kiosk ? .76 : w === 2 ? 1.38 : 1.72, h: gate ? .28 : kiosk ? .162 : .202,
    z: front + .114, y: eave - (gate ? .203 : kiosk ? .111 : .14) };
  return { w, d, gate, kiosk, wide, depth, z, front, eave, sign };
}
type Plan = ReturnType<typeof housePlan>;

function wall(b: Kit, f: Facade, w: number, h: number, d: number, x: number, z: number) {
  const p: V3 = [x,.043,z];
  switch (f.walls) {
    case 'cedar': {
      const base=Math.min(.36,h*.35);
      fieldstone(b,w,base,d,p,{size:.118,tones:BASALT,mortar:'#383734'});
      b.box(w+.027,.04,d+.027,'#AB9374',{p:[x,.043+base,z]});
      planks(b,w-.028,h-base-.019,d-.028,[x,.062+base,z],REDWOOD,{size:.116,back:BEAM});
      for(const i of both)for(const j of both){
        b.box(.064,h-base,.064,BEAM,{p:[x+i*(w/2-.02),.043+base+(h-base)/2,z+j*(d/2-.02)]});
      }
      break;
    }
    case 'logs':
      cabin(b,w-.033,h,d-.033,p,{ r:.053, over:.067 }); break;
    case 'boards':
      planks(b,w,h,d,p,['#F0DDB2','#EAD5AB','#FFF1D4'],{flat:true,size:.084,back:'#AE875D'}); break;
    case 'stone':
      fieldstone(b,w,h,d,p,{size:.146,tones:['#D1C7AE','#EAD0AC','#C1AC92','#CABBAA','#B7A48E']}); break;
    case 'brick': {
      // Running bond, with the half bricks cut flush at the corners.
      b.box(w,h,d,'#DEB894',{p:[x,.043+h/2,z]});
      const tones = ['#B05C42','#A7513B','#C36C48','#B45435'], batches = tones.map((): V3[][] => []);
      for (let s=0; s<4; s++) {
        const at = sideOf(w,d,s,x,z), l = s%2 ? d : w, rows = Math.ceil(h/.084), n = Math.round(l/.18);
        for (let j=0; j<rows; j++) for (let i=0; i<n+j%2; i++) {
          const a = Math.max(0, (i-(j%2)*.5)/n)*l-l/2+.003, c = Math.min(1,(i+1-(j%2)*.5)/n)*l-l/2-.003;
          const y = .043+h*j/rows+.003, t = y+h/rows-.006;
          batches[Math.floor(pick(i,j,s)*4)].push([at(a,y,.006),at(c,y,.006),at(c,t,.006),at(a,t,.006)]);
        }
      }
      batches.forEach((v,i)=>upper(b,v,tones[i])); break;
    }
    case 'bamboo': {
      planks(b,w,h,d,p,['#CCA459','#D9BA6C','#E8CA78','#CFA355'],{size:.045,back:'#774C22'});
      for (const y of [.19,.74]) b.box(w+.036,.029,d+.036,BEAM,{p:[x,y,z]});
      break;
    }
    case 'stucco': b.box(w,h,d,'#F4D7AE',{p:[x,.043+h/2,z]}); break;
  }
  b.box(w+.061,.095,d+.061,'#9B8065',{p:[x,.088,z],top:'#D3B895'});
  for (const sx of both) for (const sz of both) {
    const a = x+sx*w/2, c = z+sz*d/2;
    b.box(.088,h,.088,BEAM,{p:[a,.045+h/2,c]});
    b.box(.113,.12,.113,pine,{p:[a,.174,c]});
    b.box(.122,.023,.122,trim,{p:[a,.232,c]});
  }
}

/** Arched transom and glazed sash. The panes use the ordinary window
 * material so they light up automatically at dusk. */
function windows(b: Kit, p: Plan, f: Facade) {
  const {wide:w,depth:d,z,kiosk} = p;
  for (let side=1; side<4; side++) {
    const l = side%2 ? d : w, count = Math.max(1,Math.round(l/.79)), at = sideOf(w,d,side,0,z);
    for (let i=0; i<count; i++) {
      const width = Math.min(.415,l/count*.53);
      pane(b,width,kiosk?.31:.394,{p:at(l*((i+.5)/count-.5),kiosk?.48:.54,.055),r:[0,side*Math.PI/2,0]},
        trim,{bars:width>.34?2:1,box:f.flowers?BLOOMS[i%3]:undefined});
      b.box(width+.111,.046,.102,pine,{p:at(l*((i+.5)/count-.5),kiosk?.681:.786,.049),r:[0,side*Math.PI/2,0]});
    }
  }
}

function counter(b: Kit, x: number, z: number, w: number, gate: boolean) {
  const y = gate?.41:.31, h = gate?.365:.34;
  b.box(w+.046,h+.048,.032,trim,{p:[x,y+h/2,z+.05]});
  b.box(w,h,.025,'#362621',{p:[x,y+h/2,z+.075]});
  b.box(w+.105,.046,.176,BEAM,{p:[x,y,z+.102],top:'#F0C990'});
  b.box(w+.1,.017,.155,brass,{p:[x,y-.032,z+.105]});
  if (gate) {
    for (let i=-1; i<=1; i++) b.box(.012,h,.022,brass,{p:[x+i*.117,y+h/2,z+.11]});
  } else {
    // Tins, bottles and a little chalk menu seen under the canopy.
    b.box(.158,.184,.021,'#E3BD87',{p:[x+.142,y+.174,z+.093]});
    b.box(.136,.162,.014,'#203C32',{p:[x+.142,y+.174,z+.106]});
    for (let i=0;i<4;i++) b.box(i%2?.077:.11,.008,.015,i?CREAM:trim,{p:[x+.142,y+.227-i*.032,z+.112]});
    for (let i=0;i<4;i++) {
      const c = [C.red,C.orange,C.green,C.blue][i], a=x-.192+i*.052;
      b.add(lathe([[.02,0],[.02,.068],[.012,.079],[.012,.109],[0,.11]],6),c,{p:[a,y+.023,z+.11]});
      b.box(.037,.029,.032,CREAM,{p:[a,y+.065,z+.118]});
    }
  }
}

function frontage(b: Kit, p: Plan, f: Facade, id: BuildingId) {
  const {w,wide,front:z,depth,eave,gate,kiosk} = p;
  if (gate) {
    for (const s of both) {
      const x = s*1.03;
      wall(b,f,.69,eave-.05,depth,x,0);
      for (const side of both) {
        if (side > 0) counter(b,x,z,.48,true);
        else pane(b,.43,.39,{p:[x,.637,-z-.06],r:[0,Math.PI,0]},trim,{bars:2});
      }
      // Bracket springs from each pier and leaves the path through the middle open.
      for (const t of both) {
        const a = s*.648, c = t*(z+.011);
        b.add(rod([a,.69,c],[s*.27,1.124,c],.042,6),BEAM);
        b.add(rod([a,.73,c],[s*.27,1.164,c],.022,5),trim);
      }
      if (f.flowers) planter(b,x,z+.083,.55,.124,BLOOMS,{h:.113});
    }
    b.box(2.74,.33,depth,BEAM,{p:[0,eave-.205,0]});
    b.box(2.72,.04,depth+.032,brass,{p:[0,eave-.367,0]});
  } else {
    wall(b,f,wide,eave-.05,depth,0,p.z);
    windows(b,p,f);
    if (kiosk) {
      counter(b,0,z,.52,false);
      if(f.flowers) planter(b,0,z+.089,.447,.137,BLOOMS,{h:.118});
    } else {
      const twin = BUILDINGS[id].role === 'restroom', at = w === 2 ? .266 : 0;
      const entries = twin ? [-wide*.238,wide*.238] : [at];
      for (const x of entries) {
        door(b,.368,.66,{p:[x,.058,z+.067]},dark,trim,{window:true,arch:f.shade==='bare'});
        b.box(.48,.054,.182,'#CDBBA5',{p:[x,.055,z+.103],top:'#FFF2DD'});
      }
      if (!twin) for (const x of (w === 2 ? [-.422] : [-.789,.789])) {
        pane(b,.436,.392,{p:[x,.494,z+.057]},trim,{bars:2,shutters:pine});
        if (f.flowers) planter(b,x,z+.096,.53,.14,BLOOMS,{h:.145});
      }
      if (f.flowers && twin) planter(b,0,z+.092,.29,.137,BLOOMS,{h:.16});
    }
  }
  const {w:sw,h,y,z:sz} = p.sign;
  for (const s of gate ? both : [1]) {
    b.box(sw+.085,h+.065,.084,BEAM,{p:[0,y,s*(sz-.051)]});
    b.box(sw+.046,h+.037,.026,trim,{p:[0,y,s*(sz-.022)]});
    b.box(sw+.006,h+.004,.018,pine,{p:[0,y,s*(sz-.012)]});
  }
}

function verandah(b: Kit, glow: Kit, p: Plan, f: Facade) {
  const {wide:w,front:z,eave,gate,kiosk} = p;
  const high = eave - (gate?.391:kiosk?.217:.272), low = high-.087, end = z+.265;
  const width = w+.078;
  if (f.shade === 'stripes' || f.shade === 'scallop') {
    canopy(b,width,.242,low,high,Math.round(width*4)*2+1,[pine,f.shade==='stripes'?CREAM:pale],{p:[0,0,z+.023]},.044);
    if (f.shade === 'scallop') b.box(width,.02,.017,trim,{p:[0,low-.009,end+.006]});
  } else if (f.shade !== 'bare') {
    const vine = f.shade === 'vine';
    for (const s of both) {
      const x = s*(width/2-.05);
      b.box(.056,low,.056,BEAM,{p:[x,low/2,end-.042]});
      b.box(.076,.123,.076,brass,{p:[x,.133,end-.042]});
      b.add(rod([x,low-.168,end-.042],[x-s*.14,low,end-.042],.021,5),BEAM);
    }
    b.box(width,.048,.058,vine?BEAM:trim,{p:[0,low,end-.042]});
    if (!vine) {
      b.box(width,.035,.273,pine,{p:[0,low+.067,z+.14],r:[.314,0,0]});
      b.box(width+.02,.02,.048,brass,{p:[0,low+.022,end]});
    } else {
      const n=Math.ceil(width/.133);
      for (let i=0;i<=n;i++) {
        const x=width*(i/n-.5);
        b.box(.026,.034,.274,'#925D34',{p:[x,low+.045,z+.144]});
        for (let j=0; j<2; j++) egg(b,[x+.027*j,low+.072-j*.052,z+.14+j*.097],[.092,.066,.109],['#608B35','#80AA40','#427437'][(i+j)%3],[0,0,0],5,3);
        if (i%3 !== 1) egg(b,[x,low-.007,end],[.029,.069,.027],i%2?'#B589DA':'#DFB9EF',[0,0,.25],5,3);
      }
    }
  }
  if (f.lights) {
    const drop = f.shade === 'bare' ? .023 : .127;
    for (const s of both) {
      const x=s*(w*.5-.026), y=high-drop, a=f.shade==='bare'?z+.128:end+.016;
      b.add(rod([x,y+.08,a],[x,y+.08,a-.128],.013,5),BEAM);
      b.add(rod([x,y+.08,a],[x,y-.011,a],.009,5),BEAM);
      b.add(lathe([[.069,0],[.027,.045],[0,.045]],6),pine,{p:[x,y-.024,a]});
      globe(glow,x,y-.065,a,.051,'#FFE3A2');
      b.add(disc(.045,.016,6),brass,{p:[x,y-.121,a]});
    }
  }
}

/** Vault with curved ribs, glazed clerestories and standing seams. */
function vault(b: Kit,w: number,d: number,y: number,h: number,z: number) {
  const at=(u: number,v: number): V3 => [w*(u-.5),y+h*Math.sin(Math.PI*v),z-d/2*Math.cos(Math.PI*v)];
  const count=Math.max(3,Math.round(w/.25));
  shell(b,at,count,14,.038,(i,j)=>j===0||j===13?deep:TILES[(i+j%2)%3],BEAM,trim);
  const arc = (u: number) => Array.from({length:15},(_,i)=>at(u,i/14));
  for (let i=0;i<=count;i++) b.add(pipe(arc(i/count),Array(15).fill(i&&i<count?.011:.024),5),i&&i<count?dark:trim);
  const glass:V2[] = arc(0).map(q=>[(q[2]-z)*.965,(q[1]-y)*.95]);
  b.slab(glass,w-.1,BEAM,{p:[0,y,z],r:[0,Math.PI/2,0]});
  for(const side of both){
    const x=side*(w/2-.044);
    const base:V3=[x,y,z];
    for(let i=0;i<8;i++){
      const a=Math.PI*i/8, c=Math.PI*(i+1)/8;
      const p=(t:number):V3=>[x,y+.86*h*Math.sin(t),z-.42*d*Math.cos(t)];
      b.sheet([[base,p(a),p(c)]],C.window);
      b.add(rod(base,p(a),.012,4),brass);
    }
  }
}

function roofline(b: Kit,p: Plan,f: Facade): number {
  const {z,eave:y,gate} = p;
  const w=p.w-.065, d=p.d-.06, h=gate?.486:p.kiosk?.313:p.w===2?.371:.437;
  const inset = f.roof === 'thatch' ? .21 : .058;
  b.box(w-inset-.022,.059,d-inset,deep,{p:[0,y-.028,z]});
  b.box(w-inset,.02,d-inset+.014,brass,{p:[0,y-.012,z]});
  switch(f.roof) {
    case 'hip':
      roof(b,{w,d,y,h,ridge:Math.abs(w-d)+.08,round:55,tones:TILES,edge:deep,lip:.016,jag:.009,n:28,courses:p.kiosk?4:6});
      break;
    case 'thatch': {
      roof(b,{w,d,y,h:h*1.09,ridge:Math.abs(w-d),tones:TILES,edge:dark,round:14,n:48,courses:5,jag:.041,lip:.035,curve:1.28});
      // Thin strands of reed along the eaves catch light between the courses.
      const reeds: V3[][]=[];
      for(let s=0;s<4;s++) {
        const at=sideOf(w,d,s,0,z), l=(s%2?d:w)*.79;
        for(let x=-l/2; x<l/2; x+=.039) {
          const tip = y-.017-.068*pick(s,x);
          reeds.push([at(x,tip,.016),at(x+.026,tip+.01,.018),at(x+.008,y+.045,-.037),at(x-.012,y+.045,-.037)]);
        }
      }
      b.sheet(reeds,dark);
      return y+h*1.09;
    }
    case 'terrace':
      b.box(w-.086,.105,d-.09,trim,{p:[0,y+.062,z],top:BEAM});
      b.box(w,.044,d,pine,{p:[0,y+.127,z],top:pale});
      b.box(w-.164,.009,d-.164,'#C9AB85',{p:[0,y+.15,z]});
      for (const s of both) for (const t of both) {
        const x=s*(w/2-.082),a=z+t*(d/2-.081);
        b.box(.116,.128,.116,CREAM,{p:[x,y+.2,a]});
        b.box(.14,.035,.14,pine,{p:[x,y+.266,a]});
        b.add(orb(.043,6,3),brass,{p:[x,y+.318,a]});
      }
      return y+.148;
    case 'pagoda': {
      // The ends of each projecting hip spring upwards in a shallow curve.
      for (let j=0;j<2;j++) {
        const W=w*(j?.64:1), D=d*(j?.66:1), top=y+h*j*.51;
        roof(b,{w:W,d:D,y:top,h:h*.64,ridge:Math.abs(W-D),tones:TILES,edge:trim,round:50,courses:4,n:28,curve:1.82,lip:.016,jag:.003});
        for (const a of both) for (const t of both) {
          const points:V3[] = [[a*W*.3,top+.074,z+t*D*.28],[a*W*.48,top+.024,z+t*D*.47],[a*(W*.5+.07),top+.136,z+t*(D*.5+.053)]];
          b.add(pipe(points,[.021,.038,.008],5),brass);
          b.add(orb(.021,6,3),hi,{p:points[2]});
        }
        if(!j) b.box(W*.456,h*.39,D*.435,BEAM,{p:[0,top+.334*h,z]});
      }
      return y+1.15*h;
    }
    case 'vault':
      vault(b,w,d,y,h*.857,z);
      return y+h*.857;
    case 'gable':
      gable(b,{w,d,y,h,z,tones:TILES,board:trim,edge:deep,fill:['#FAE9C2','#F0DBA9'],courses:p.kiosk?4:6});
      for (const side of both) b.add(rod([side*(w/2-.035),y+.021,z],[side*(w/2-.035),y+h,z],.031,5),BEAM);
      b.box(w+.019,.05,.071,deep,{p:[0,y+h+.03,z]});
      break;
  }
  return y+h;
}

function crown(b: Kit,p: Plan,f: Facade,y: number) {
  const {z,kiosk}=p;
  switch (f.top) {
    case 'bare': break;
    case 'chimney': {
      const x=p.w*.217, c=z-.128, h=y+.294-p.eave;
      b.box(.176,h,.176,'#AC5740',{p:[x,p.eave+h/2,c]});
      for (let i=0; i<5; i++) b.box(.18,.009,.18,'#D6A473',{p:[x,y+.224-i*.068,c]});
      b.box(.213,.069,.211,'#DED4BB',{p:[x,y+.265,c],top:'#A48769'});
      b.box(.131,.007,.128,'#492E24',{p:[x,y+.302,c]});
      break;
    }
    case 'flags':
      flagpole(b,0,z,p.eave-.012,y+.4,[trim,pine,trim],kiosk?.237:.33,.23);
      if (!kiosk) for(const side of both) flagpole(b,side*p.w*.284,z,p.eave-.012,y+.21,[pine,trim],.222,.21);
      break;
    case 'cupola': {
      const q=kiosk?.189:.299, h=kiosk?.184:.237;
      b.box(q,h+.115,q,BEAM,{p:[0,y+.038,z]});
      for(let i=0;i<4;i++) {
        const at=sideOf(q,q,i,0,z);
        pane(b,q*.487,h*.51,{p:at(0,y+.057,.009),r:[0,i*Math.PI/2,0]},trim);
      }
      b.box(q*1.22,.028,q*1.22,brass,{p:[0,y+.054+h*.5,z]});
      roof(b,{w:q*1.32,d:q*1.32,y:y+.06+h/2,h:q*.61,round:52,tones:TILES,edge:dark,courses:2,n:16,jag:.004,lip:.01});
      b.add(orb(.028,7,3),hi,{p:[0,y+.077+h/2+q*.61,z]});
      break;
    }
    case 'clock': case 'paw': {
      const r = kiosk?.119:p.gate?.23:.178, cy=y+r*.764, front=z+r*.263;
      b.box(1.03*r,r*1.64,r*.44,BEAM,{p:[0,y-.018,z]});
      b.add(disc(r*1.15,r*.48,18),brass,{p:[0,cy,z-r*.24],r:[Math.PI/2,0,0]});
      if (f.top==='clock') {
        decal(b,circle(r,0,0,20),CREAM,{p:[0,cy,front]});
        for(let i=0;i<12;i++){
          const a=i*Math.PI/6;
          b.box(r*.065,r*(i%3?.115:.226),.012,BEAM,{p:[r*.822*Math.sin(a),cy+r*.822*Math.cos(a),front+.005],r:[0,0,-a]});
        }
        for (const [a,l] of [[.92,.71],[-1.04,.52]]) b.add(rod([0,cy,front+.015],[r*l*Math.sin(a),cy+r*l*Math.cos(a),front+.015],.012),BEAM);
        b.add(orb(.018,5,3),brass,{p:[0,cy,front+.028]});
      } else {
        decal(b,circle(r,0,0,18),deep,{p:[0,cy,front]});
        for(const a of PAW(CREAM)) decal(b,a.pts,a.color,{p:[0,cy,front+.009],s:r*1.965});
      }
      break;
    }
  }
}

export function workshopModel(id: BuildingId,f: Facade): BuildingModel {
  const p=housePlan(id), b=new Kit(), glow=new Kit();
  if(!p.gate) plinth(b,p.w-.028,p.d-.028,.045);
  frontage(b,p,f,id);
  verandah(b,glow,p,f);
  const ridge=roofline(b,p,f);
  crown(b,p,f,ridge);
  return { body:b.build(),glow:glow.empty ? undefined : glow.build() };
}
