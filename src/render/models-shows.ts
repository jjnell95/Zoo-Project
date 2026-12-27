import { type Curve, at, ARENA, spotsOf, SHOW_SEATS } from '../core/stands.ts';
import { STAIRS } from '../core/marine.ts';
import { fan, rock } from './models-bank.ts';
// Places to sit or stand and watch: the splash stadium, the animal theater, the hut nobody sees you in and the platform you see everything from.
import { Kit } from './kit.ts';
import { lathe, pipe, rod, disc, upper, circle, type V2, type V3 } from './models-util.ts';
import { type Build, C, PLANK, WALNUT, wedges, paste, log, planks, plinth, roof, flagpole, bunting, egg, bush, planter, board } from './models-parts.ts';
import { putBeast } from './models-beasts.ts';

/** Somewhere to put a guest, in the building's own coordinates. */
export interface Spot { x: number; y: number; z: number; heading: number; sit: boolean }
function rows(k: Kit, c: Curve, o: { stone: string; side: string; seats: readonly string[]; back?: readonly string[] }) {
  const riser: V3[][] = [], deck: V3[][] = [], end: V3[][] = [], step: V3[][] = [], seats = new Map<string, V3[][]>(), back = new Map<string, V3[][]>(), put = (m: Map<string, V3[][]>, col: string, q: V3[]) => { const l = m.get(col); if (l) l.push(q); else m.set(col, [q]); }, y0 = 0.03, S = c.seg;
  for (let i = 0; i < c.n; i++) for (let j = 0; j < S; j++) {
    const a = -c.span + (j / S) * 2 * c.span, b = -c.span + ((j + 1) / S) * 2 * c.span, top = y0 + (i + 1) * c.rise, low = y0 + i * c.rise;
    if (c.aisles.includes(j)) { for (const q of [a, b]) end.push([at(c, i, q, low), at(c, i + 1, q, low), at(c, i + 1, q, top), at(c, i, q, top)]); step.push([at(c, i, a, low), at(c, i, b, low), at(c, i + 1, b, low), at(c, i + 1, a, low)]); for (let h = 0; h < 2; h++) { const f = i + h * 0.5, y1 = low + c.rise * (h + 1) / 2; step.push([at(c, f, a, y1 - c.rise / 2), at(c, f, b, y1 - c.rise / 2), at(c, f, b, y1), at(c, f, a, y1)], [at(c, f, a, y1), at(c, f, b, y1), at(c, f + 0.5, b, y1), at(c, f + 0.5, a, y1)]); } }
    else {
      riser.push([at(c, i, a, low), at(c, i, b, low), at(c, i, b, top), at(c, i, a, top)]); deck.push([at(c, i, a, top), at(c, i, b, top), at(c, i + 1, b, top), at(c, i + 1, a, top)]);
      const col = o.seats[c.aisles.filter(q => q < j).length % o.seats.length], e = top + 0.02; put(seats, col, [at(c, i + 0.03, a, e), at(c, i + 0.03, b, e), at(c, i + 0.5, b, e), at(c, i + 0.5, a, e)]); put(seats, col, [at(c, i + 0.03, a, top - 0.012), at(c, i + 0.03, b, top - 0.012), at(c, i + 0.03, b, e), at(c, i + 0.03, a, e)]);
    }
    if (i === c.n - 1) { const w = o.back ?? [o.side], col = w[j % w.length], t = top + 0.17; put(back, col, [at(c, i + 1, b, 0), at(c, i + 1, a, 0), at(c, i + 1, a, t), at(c, i + 1, b, t)]); put(back, C.logDark, [at(c, i + 0.93, a, top), at(c, i + 0.93, b, top), at(c, i + 0.93, b, t), at(c, i + 0.93, a, t)]); put(back, C.logLight, [at(c, i + 0.93, a, t), at(c, i + 0.93, b, t), at(c, i + 1.02, b, t), at(c, i + 1.02, a, t)]); }
  }
  for (const s of [-1, 1]) for (let i = 0; i < c.n; i++) { const a = s * c.span, y = y0 + (i + 1) * c.rise, q: V3[] = [at(c, i, a, 0), at(c, i + 1, a, 0), at(c, i + 1, a, y), at(c, i, a, y)]; end.push(s > 0 ? q.reverse() : q); }
  upper(k, riser, o.stone); upper(k, deck, C.stoneLight); upper(k, step, C.slab); k.sheet(end, o.side); for (const [col, q] of seats) upper(k, q, col); for (const [col, q] of back) upper(k, q, col);
}
const HALL: Curve = { cx: 0, cz: 0.72, rx: 1.0, rz: 0.92, dx: 0.235, dz: 0.31, rise: 0.15, n: 4, span: 1.36, aisles: [7], seg: 15, box: [1.97, 1.47] };
/** Where people sit in the theater and the stadium. */
export const STANDS: { amphitheater: Spot[]; show_stadium: Spot[] } = { amphitheater: spotsOf(HALL), show_stadium: SHOW_SEATS };
/** The stadium's pool, for whoever does the splashing: its middle, half its size, and how high the water stands. */
export const POOL = { x: 0, z: .556, rx: 1.335, rz:.752, y:.358 };

/** Walk along the apron and round the water, climb a real aisle,
 * then move across the selected row. Distances are measured once. */
function stairs(spot:Spot){
  const c=ARENA,side=spot.x<0?-1:1;
  const points:V3[]=[[.09*side,.057,1.87],[1.27*side,.057,1.55],[1.34*side,.135,1.414],
    [1.38*side,.236,1.29],[1.42*side,.338,1.16],[1.52*side,.348,.73],
    [1.465*side,.314,.576],[1.425*side,.224,.448],[1.385*side,.127,.319]];
  const row=Math.round((spot.y-.05)/c.rise)-1;
  const step=side===1?c.aisles[1]:c.aisles[0];
  const aisle=c.span*(2*(step+.5)/c.seg-1);
  const theta=Math.atan2(spot.x/(c.rx+(row+.27)*c.dx),(c.cz-spot.z)/(c.rz+(row+.27)*c.dz));
  for(let i=0;i<=6;i++)points.push(at(c,-.5,side*1.20+(aisle-side*1.20)*i/6,.034));
  for(let i=0;i<=2*row+1;i++)points.push(at(c,i/2+.25,aisle,.036+(i+1)*c.rise*.5));
  const across=Math.max(1,Math.ceil(Math.abs(aisle-theta)/.12));
  for(let i=1;i<=across;i++)points.push(at(c,row+.29,aisle+(theta-aisle)*i/across,spot.y));
  let length=0;
  const path=points.slice(1).map(([x,y,z],i)=>{
    const [x0,y0,z0]=points[i],dx=x-x0,dy=y-y0,dz=z-z0;
    const start=length;
    length+=Math.hypot(dx,dy,dz);
    return {x0,y0,z0,dx,dy,dz,start,end:length};
  });
  return {path,length};
}
const aisles=STANDS.show_stadium.map(stairs);
export function seatApproach(slot:number, ticks:number, member:number, leaving:boolean){
  const route=aisles[slot];
  if(!route||ticks>=STAIRS)return;
  const f=Math.max(0,Math.min(1,(ticks-member*1.06)/(STAIRS-6)));
  const at=f*route.length;
  const p=route.path.find(q=>q.end>=at)!;
  const u=(at-p.start)/(p.end-p.start);
  return {x:p.x0+p.dx*u,y:p.y0+p.dy*u,z:p.z0+p.dz*u,heading:Math.atan2(p.dz,p.dx)+(leaving?Math.PI:0)};
}

/** Beach oats, rock purslane and low basalt beds keep the stairs open,
 * including when a neighbouring habitat comes right up to the stage. */
function beachGarden(k:Kit,side:number){
  const tones=['#34573f','#537944','#819b4b','#a4b956','#c4c568'];
  const reed=['#305549','#407450','#648847','#94aa5a'];
  const seed=side>0?170:54;
  for(let j=0;j<6;j++){
    const z=.586+j*.152,x=side*(2.158+.059*Math.cos(3.96*j));
    rock(k,x,.03,z,.252,.16+.04*Math.cos(j*7.13),.165,'#65635c',seed+j,'#aaa080');
    const f=.31+.32*Math.cos(seed+j*4.6)**2;
    fan(k,[x,.104,z],f,.216,13,j%3?tones:reed,seed+j,.022);
    fan(k,[x-.118*side,.134,z+.04],.224,.14,7,reed,seed+9*j,.024);
    if(j%2)for(let i=0;i<2;i++){
      const lean=Math.sin(i+j*2.16)*.13,h=.49+.24*Math.cos(seed+i*14+j)**2;
      const a:V3=[x+lean,h,z+lean*.51],b:V3=[x+lean*1.29,h+.118,z+lean*.71];
      k.add(rod([x,.151,z],a,.005,4),'#b3ab61');
      k.add(pipe([a,[(a[0]+b[0])*.5,h+.079,(a[2]+b[2])*.5],b],[.008,.019,.001],5),'#e5c782');
    }
  }
  // Deeper beds soften the exposed corners behind the curved rear wall.
  for(let i=0;i<4;i++){
    const x=side*(1.27+i*.293),z=-1.289+i*.078;
    rock(k,x,.017,z,.236,.268,.164,'#686960',seed+i*3,'#a99875');
    fan(k,[x,.11,z],.56+.29*Math.sin(i*1.77+seed)**2,.176,11,reed,seed+i*5,.04);
    fan(k,[x-side*.058,.094,z+.146],.47,.184,7,tones,seed+2*i,.029);
  }
}

export const stadium: Build = ({ b, t }) => {
  plinth(b,4.98,2.98,.026,'#9a7451','#75563f');
  // The same salt-bleached timber continues from the landing to the stairs.
  for(let j=0;j<20;j++)b.box(4.976,.009,.145,['#bb9269','#ba936c','#c29d79','#c69e75','#c39a6c'][j%5],
    {p:[0,.028,(j-9.5)*.149]});
  rows(b, ARENA, {stone:'#e2ccaa', side:'#174b56', seats:['#19737d','#4a9fa2','#19737d'], back:[C.blueDark,'#1c6173','#44818b']});
  // Broad oval with a tiled lip, a submerged blue bowl and a separate
  // moving skin of water. Leave the air above the ring completely clear.
  const p=POOL, pos:V3=[p.x,0,p.z], scale:V3=[p.rx,1,p.rz];
  b.add(lathe([[1.032,.026],[1.032,.364],[.983,.366],[.983,.03]],56),'#146575',{p:pos,s:scale});
  b.add(lathe([[1.047,.334],[1.047,.376],[1.033,.387],[.984,.387],[.975,.369],[.975,.321]],56),'#f9ead3',{p:pos,s:scale});
  const tiles=new Kit();
  wedges(tiles,lathe([[1.034,.208],[1.034,.315]],56),28,['#4aadb2','#6bb9be','#288ca4','#2c8598']);
  paste(b,tiles,{p:pos,s:scale});
  for(let j=0;j<4;j++)b.add(lathe([[.983-j*.205,.042+j*.002],[0,.042+j*.002]],56),
    ['#239ba8','#207f9a','#176d89','#1a607e'][j],{p:pos,s:scale});
  t.add(lathe([[.982,p.y],[0,p.y]],56),'#58b9d1',{p:pos,s:scale});

  // Wooden platforms at the narrow ends of the pool. The steps, handrails
  // and beachgrass are kept below the waterline from the front rows.
  for(const side of [-1,1]){
    const x=side*1.42;
    for(let i=0;i<6;i++) {
      const z=.692+i*.132;
      const edge=p.rx*1.055*Math.sqrt(Math.max(0,1-((z-p.z-.073)/(.85))**2));
      const w=Math.min(1.16,1.86-edge);
      b.box(w,.052,.124,PLANK[i%3],{p:[side*(1.86-w*.5),.32,z]});
    }
    for(const dz of [.73,1.31]){
      b.add(rod([side*1.793,.035,dz],[side*1.793,.61,dz],.034,7),C.log);
      b.add(rod([side*1.793,.596,dz],[side*1.793,.632,dz],.039,7),C.gold);
      b.box(.142,.301,.073,C.logDark,{p:[x,.169,dz]});
    }
    b.add(rod([side*1.793,.578,.73],[side*1.793,.578,1.31],.021,7),C.logLight);
    for(let j=0;j<3;j++)b.box(.59,.104,.125,PLANK[j],{p:[side*1.25,.094+j*.095,1.416-j*.128]});
    for(let i=0;i<3;i++)b.box(.162,.099*(i+1),.126,PLANK[i],{p:[side*(1.385+i*.04),.028+.0495*(i+1),.319+i*.129]});
    beachGarden(b,side);
  }
  // A striped shade over the top rows, on masts with pennants.
  const S = 20, span = 1.22, rib = (u: number, q: number): V3 => { const a = -span + u * 2 * span, r = q ? 5.0 : 3.55, m = at(ARENA, r, a, 0); return [m[0], q ? 1.42 : 1.66, m[2]]; }, shade: [V3[][], V3[][]] = [[], []]; for (let i = 0; i < S; i++) shade[i % 2].push([rib(i / S, 0), rib((i + 1) / S, 0), rib((i + 1) / S, 1), rib(i / S, 1)], [rib(i / S, 1), rib((i + 1) / S, 1), ((): V3 => { const m = rib((i + 0.5) / S, 1); return [m[0], m[1] - 0.09, m[2]]; })()], [rib(i / S, 0), rib((i + 1) / S, 0), ((): V3 => { const m = rib((i + 0.5) / S, 0); return [m[0], m[1] - 0.07, m[2]]; })()]);
  b.sheet(shade[0], '#247c86'); b.sheet(shade[1], '#fff0ca');
  for(let i=0;i<=6;i++){
    const a=-span+(i/6)*2*span,m=at(ARENA,4.98,a,0),f=at(ARENA,3.55,a,0);
    b.add(rod([m[0],0,m[2]],[m[0],1.43,m[2]],.026,6),C.logLight);
    b.add(rod([m[0],1.42,m[2]],[f[0],1.66,f[2]],.014,5),C.cream);
    flagpole(b,m[0],m[2],1.4,1.95,[[C.yellow],[C.blue],['#ffaf77'],[C.red]][i%4],.26,0,true,.011);
  }
  // A blue dolphin over the back row tells the whole zoo what this is.
  const m = at(ARENA, 4.5, 0, 0); for (const x of [-0.24, 0.24]) b.add(rod([x, 1.5, m[2]], [x * 0.6, 1.9, m[2]], 0.03, 6), C.cream); for (const [x, r] of [[-0.42, 0.14], [-0.14, 0.18], [0.16, 0.17], [0.42, 0.13]]) egg(b, [x, 1.6, m[2]], [r, r * 0.7, 0.12], C.white, [0, 0, 0], 9, 5); putBeast(b, 'dolphin', { p: [0.05, 1.7, m[2]], r: [0, 0, 0.32], s: 1.3 }, { paint: (h, up) => (up > 0.25 ? '#4FA9DE' : up > -0.35 ? '#2F88C9' : '#EAF6FB') });
};

/* ------------------------------------------------------------------ animal theater */
export const theater: Build = ({ b }) => {
  plinth(b, 3.98, 2.98); rows(b, HALL, { stone: C.stone, side: C.logDark, seats: [WALNUT[2]], back: [PLANK[0], PLANK[1], PLANK[2]] });
  // A round stage under a thatched roof, open on every side.
  b.add(lathe([[0.62, 0], [0.62, 0.13], [0.58, 0.15], [0, 0.15]], 24), C.logDark, { p: [0, 0.03, 0.78] }); const deck = new Kit(); for (let i = 0; i < 9; i++) { const x = -0.5 + i * 0.125, h = Math.sqrt(0.335 - x * x); deck.box(0.12, 0.014, h * 2, PLANK[i % 3], { p: [x, 0, 0] }); } paste(b, deck, { p: [0, 0.185, 0.78] });
  for (const s of [-1, 1]) for (const z of [0.42, 1.14]) log(b, [s * 0.46, 0.18, z], [s * 0.46, 1.32, z], 0.036); roof(b, { w: 1.38, d: 1.26, y: 1.24, h: 0.46, z: 0.78, round: 3, n: 38, courses: 4, jag: 0.035, lip: 0.035 }); bunting(b, [-0.46, 1.22, 1.17], [0.46, 1.22, 1.17], 7, [C.red, C.yellow, C.green], 0.06, 0.09);
  // The star of the show has a perch, and a macaw that never leaves it.
  b.add(rod([0.2, 0.19, 0.7], [0.2, 0.66, 0.7], 0.018, 6), C.log); b.add(rod([0.04, 0.66, 0.7], [0.36, 0.66, 0.7], 0.018, 6), C.log); b.add(lathe([[0.1, 0], [0.09, 0.03], [0, 0.03]], 12), C.logDark, { p: [0.2, 0.19, 0.7] }); parrot(b, 0.2, 0.67, 0.7, 0.3, C.red, C.blue, 2.6); planks(b, 0.2, 0.3, 0.16, [-0.2, 0.19, 0.84], WALNUT, { size: 0.07 }); b.box(0.26, 0.02, 0.2, C.logLight, { p: [-0.2, 0.5, 0.84], r: [0.2, 0, 0] });
  parrot(b, 0, 1.68, 0.78, 0.62, C.red, C.blue, 2.4);
  for (const s of [-1, 1]) { flagpole(b, s * 1.82, 1.3, 0.03, 1.42, s < 0 ? [C.green, C.yellow] : [C.red, C.yellow], 0.34); planter(b, s * 1.35, 1.32, 0.5, 0.18, [C.yellow, C.red, C.white]); bush(b, s * 1.85, 0.03, 0.95, 0.13, undefined, s + 4); }
};
/** A macaw, one unit from tail tip to crown when `s` is 1, standing on its feet. */
export function parrot(k: Kit, x: number, y: number, z: number, s: number, body: string = C.red, wing: string = C.blue, turn = 0, up = false) {
  const g = new Kit(), small = s < 0.45, e = (k2: Kit, p: V3, r: V3 | number, c: string, t: V3 = [0, 0, 0], a = 10, q = 6) => egg(k2, p, r, c, t, small ? 6 : a, small ? 4 : q); g.add(pipe([[-0.34, -0.34, 0], [-0.16, 0.02, 0], [-0.03, 0.2, 0], [0.04, 0.38, 0], [0.05, 0.5, 0]], [0.012, 0.07, 0.125, 0.11, 0.07], small ? 7 : 10), body); e(g, [0.07, 0.54, 0], [0.105, 0.1, 0.09], body); for (const f of [-1, 1]) { e(g, [0.105, 0.545, f * 0.066], [0.045, 0.045, 0.025], C.white); e(g, [0.112, 0.555, f * 0.087], 0.014, C.ink, [0, 0, 0], 6, 4); }
  g.add(pipe([[0.145, 0.57, 0], [0.2, 0.555, 0], [0.215, 0.5, 0], [0.195, 0.465, 0]], [0.05, 0.04, 0.025, 0.004], 7), '#3A322C'); g.add(rod([-0.2, -0.05, 0.02], [-0.42, -0.48, 0.02], 0.03, 5, 0.006), wing); g.add(rod([-0.2, -0.05, -0.02], [-0.4, -0.44, -0.02], 0.03, 5, 0.006), C.yellow);
  if (up) for (const f of [-1, 1]) g.sheet([[[0.06, 0.36, f * 0.09], [-0.1, 0.3, f * 0.09], [-0.24, 0.42, f * 0.42], [-0.02, 0.5, f * 0.46]]], body).sheet([[[-0.02, 0.5, f * 0.46], [-0.24, 0.42, f * 0.42], [-0.26, 0.56, f * 0.8], [-0.12, 0.6, f * 0.78]]], wing); else for (const f of [-1, 1]) { e(g, [-0.06, 0.24, f * 0.105], [0.09, 0.19, 0.035], wing, [0, 0, -0.45]); e(g, [-0.015, 0.33, f * 0.115], [0.065, 0.075, 0.032], C.yellow, [0, 0, -0.45]); }
  for (const f of [-1, 1]) g.add(rod([0, 0.1, f * 0.045], [0.02, 0, f * 0.045], 0.016, 5), '#6B6259'); paste(k, g, { p: [x, y, z], r: [0, turn, 0], s });
}

/* ------------------------------------------------------------------ looking out */
export const viewingHut: Build = ({ b }) => {
  const D = 0.36, W = 0.9; for (const [y, h] of [[0.02, 0.4], [0.62, 0.24]]) { planks(b, 2 * W, h, 2 * D, [0, y, 0], WALNUT, { flat: true, size: 0.1 }); } b.box(2 * W - 0.08, 0.24, 2 * D - 0.08, '#20160E', { p: [0, 0.52, 0] }); for (const x of [-W, -0.3, 0.3, W]) for (const z of [-D, D]) log(b, [x, 0, z], [x, 0.9, z], 0.036, C.log); for (const z of [-D - 0.03, D + 0.03]) b.box(2 * W + 0.1, 0.025, 0.1, C.logLight, { p: [0, 0.42, z] });
  b.box(0.4, 0.72, 0.06, '#20160E', { p: [0.6, 0.38, D] }); for (const x of [0.4, 0.8]) log(b, [x, 0, D + 0.03], [x, 0.78, D + 0.03], 0.03); log(b, [0.34, 0.78, D + 0.03], [0.86, 0.78, D + 0.03], 0.03);
  roof(b, { w: 2.0, d: 1.0, y: 0.86, h: 0.36, ridge: 1.25, round: 7, n: 48, courses: 4, tones: ['#8FAE58', '#7D9C4B', '#A6B867', '#C2AE5C'], edge: '#5E7434', jag: 0.045, lip: 0.035 }); board(b, 0.24, 0.17, C.cream, [{ pts: [[-0.42, 0], [-0.2, 0.26], [0.2, 0.26], [0.42, 0], [0.2, -0.26], [-0.2, -0.26]], color: C.white }, { pts: circle(0.22, 0, 0, 10), color: C.green }, { pts: circle(0.1, 0, 0, 8), color: C.ink }], { p: [0.6, 0.93, 0.44] }, 0.02, 1, C.log);
  bush(b, -0.86, 0, 0.4, 0.13, undefined, 2); bush(b, 0.05, 0, 0.42, 0.1, undefined, 5); bush(b, 0.88, 0, -0.38, 0.13, undefined, 7); bush(b, -0.45, 0, -0.42, 0.11, undefined, 9);
};
/** Deck height, shared with the crowd renderer. */
export const DECK_Y = 0.9;
export const platform: Build = ({ b }) => {
  const Y = DECK_Y; for (const x of [-0.82, 0.82]) for (const z of [-0.85, 0.42]) log(b, [x, 0, z], [x, x > 0 || z < 0 ? Y + 0.36 : Y + 0.36, z], 0.05); log(b, [0, 0, -0.85], [0, Y + 0.36, -0.85], 0.045);
  const X = (a: V3, c: V3) => b.add(rod(a, c, 0.024, 6), WALNUT[0]); X([-0.82, 0.06, -0.87], [0, Y - 0.1, -0.87]); X([0, 0.06, -0.87], [-0.82, Y - 0.1, -0.87]); X([0.82, 0.06, -0.87], [0, Y - 0.1, -0.87]); X([0, 0.06, -0.87], [0.82, Y - 0.1, -0.87]); for (const s of [-1, 1]) { X([s * 0.84, 0.06, -0.85], [s * 0.84, Y - 0.1, 0.42]); X([s * 0.84, 0.06, 0.42], [s * 0.84, Y - 0.1, -0.85]); }
  for (const z of [-0.85, 0.42]) log(b, [-0.97, Y - 0.08, z], [0.97, Y - 0.08, z], 0.04); for (let i = 0; i < 14; i++) b.box(0.135, 0.035, 1.5, PLANK[(i * 2) % 3], { p: [-0.9 + i * 0.1385, Y - 0.02, -0.21] });
  // Log rail, open at the stair head.
  const rail = (a: V2, c: V2, n: number) => { for (const y of [0.16, 0.34]) log(b, [a[0], Y + y, a[1]], [c[0], Y + y, c[1]], y > 0.2 ? 0.028 : 0.018, y > 0.2 ? C.logLight : C.log); for (let i = 0; i <= n; i++) { const u = i / n; b.add(rod([a[0] + (c[0] - a[0]) * u, Y, a[1] + (c[1] - a[1]) * u], [a[0] + (c[0] - a[0]) * u, Y + 0.36, a[1] + (c[1] - a[1]) * u], 0.02, 5), C.log); } }; rail([-0.94, -0.93], [0.94, -0.93], 5); rail([-0.94, -0.93], [-0.94, 0.5], 4); rail([0.94, -0.93], [0.94, 0.5], 4); rail([-0.32, 0.5], [0.94, 0.5], 3);
  const N = 9; for (let i = 0; i < N; i++) { const u = (i + 1) / (N + 0.3); b.box(0.15, 0.03, 0.32, PLANK[i % 3], { p: [0.84 - u * 1.5, Y * u - 0.01, 0.74] }); } for (const z of [0.575, 0.905]) { b.add(rod([0.92, 0.02, z], [-0.62, Y - 0.02, z], 0.026, 6), C.logDark); b.add(rod([0.86, 0.36, z], [-0.62, Y + 0.33, z], 0.018, 6), C.logLight); b.add(rod([0.86, 0, z], [0.86, 0.38, z], 0.02, 5), C.log); b.add(rod([-0.62, Y - 0.05, z], [-0.62, Y + 0.35, z], 0.02, 5), C.log); } b.box(0.4, 0.04, 0.5, PLANK[1], { p: [-0.76, Y - 0.02, 0.7] }); log(b, [-0.92, 0, 0.9], [-0.92, Y + 0.35, 0.9], 0.036); log(b, [-0.92, Y + 0.34, 0.9], [-0.92, Y + 0.34, 0.5], 0.022, C.logLight); log(b, [-0.92, Y + 0.34, 0.9], [-0.62, Y + 0.34, 0.9], 0.022, C.logLight);
  // Half the deck gets a straw hat, the other half a flag, and somebody has found the telescope.
  for (const [x, z] of [[0.1, -0.85], [0.82, -0.85], [0.82, -0.12], [0.1, -0.12]]) log(b, [x, Y, z], [x, 1.68, z], 0.03); roof(b, { w: 1.16, d: 1.16, y: 1.6, h: 0.46, x: 0.42, z: -0.46, round: 4, n: 34, courses: 4, jag: 0.035, lip: 0.035 }); flagpole(b, -0.82, -0.85, Y + 0.3, 2.1, [C.red, C.yellow], 0.36);
  b.add(rod([-0.5, Y, -0.72], [-0.5, Y + 0.36, -0.72], 0.024, 6), C.steelDark); b.add(lathe([[0.035, -0.1], [0.04, 0.02], [0.055, 0.03], [0.055, 0.12], [0, 0.12]], 10), C.red, { p: [-0.5, Y + 0.41, -0.72], r: [-1.4, 0, 0] });
};
