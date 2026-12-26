// What the animals get: somewhere to sleep, something to climb, something to chew. Built to the size the animals are drawn.
import { CAVE_TOP } from '../core/ledge.ts';
import { Kit } from './kit.ts';
import { lathe, orb, pipe, rod, bow, hoop, disc, many, upper, decal, facet, needle, rect, circle, seeded, TAU, type Tones, type V2, type V3 } from './models-util.ts';
import { type Build, C, PLANK, WALNUT, THATCH, SHINGLE, ROCK, MOSS, SILT, wedges, paste, log, corners, planks, cabin, fieldstone, roof, egg, pick, whole } from './models-parts.ts';
import { fern } from './models-houses.ts';
import { hotSpring } from './models-springs.ts';

const CAVE = '#1C130D', ROPE = '#DCBF86', BED = '#C7A469';
/** What the keepers hand out has been left in the sun and rolled in the dust: paint gone chalky on timber, plastic faded, rope gone grey. Still plainly a toy, and no louder than the animal beside it. */
const W = { red: '#B5523F', redDark: '#8A3D30', redLight: '#C46A55', yellow: '#D6B157', blue: '#4E81A3', blueDark: '#3B6380', green: '#62905A', cream: '#E9E2D0', orange: '#CC8744', lime: '#96B056', hemp: '#BFA675' } as const;
const stone = (seed: number, seg = 9, wob = 0.13) => lathe([[0.84, 0], [1, 0.3], [0.84, 0.68], [0.5, 0.92], [0, 1]], seg, { wob, seed, stagger: true });
/** Soft bedding, trodden flat. */
const bedding = (k: Kit, x: number, z: number, rx: number, rz: number, y = 0, seed = 5) => { k.add(lathe([[1, 0], [0.7, 0.03], [0, 0.04]], 14, { flat: true, wob: 0.1, seed }), BED, { p: [x, y, z], s: [rx, 1, rz] }); many(k, Array.from({ length: 14 }, (_, i) => { const a = i * 2.4, q = Math.sqrt((i + 0.5) / 14) * 0.9; return needle([x + Math.cos(a) * rx * q, y + 0.03, z + Math.sin(a) * rz * q], [x + Math.cos(a) * rx * q + Math.cos(i * 1.9) * 0.1, y + 0.05, z + Math.sin(a) * rz * q + Math.sin(i * 1.9) * 0.1], 0.01); }), '#E3C88C'); };

/* ------------------------------------------------------------------ shelter */
const woodenShelter: Build = ({ b }) => {
  bedding(b, 0, 0, 0.8, 0.32); for (const [x, z, h] of [[-0.9, 0.38, 1.12], [0, 0.38, 1.12], [0.9, 0.38, 1.12], [-0.9, -0.4, 0.92], [0, -0.4, 0.92], [0.9, -0.4, 0.92]]) log(b, [x, 0, z], [x, h, z], 0.045); planks(b, 1.8, 0.78, 0.05, [0, 0.04, -0.42], PLANK, { flat: true, size: 0.13 }); for (const s of [-1, 1]) planks(b, 0.05, 0.62, 0.62, [s * 0.92, 0.04, -0.08], PLANK, { flat: true, size: 0.13 });
  log(b, [-1.0, 1.1, 0.38], [1.0, 1.1, 0.38], 0.04); log(b, [-1.0, 0.9, -0.42], [1.0, 0.9, -0.42], 0.035);
  // Thatch on a single slope, three courses deep.
  const n = 34, y = (v: number) => 1.24 - v * 0.27; for (let i = 0; i < 3; i++) { const v0 = i / 3, v1 = v0 + 0.42, sets = new Map<string, V3[][]>(), edge: V3[][] = []; for (let j = 0; j < n; j++) { const x0 = -1.01 + (j / n) * 2.02, x1 = -1.01 + ((j + 1) / n) * 2.02, z = (v: number) => 0.5 - Math.min(1.02, v) * 1.0, d0 = pick(j, i) * 0.03, d1 = pick(j + 1, i) * 0.03, lift = (2 - i) * 0.016, a: V3 = [x0, y(v1) + lift - d0, z(v1)], b2: V3 = [x1, y(v1) + lift - d1, z(v1)], c: V3 = [x1, y(v0) + lift, z(v0)], e: V3 = [x0, y(v0) + lift, z(v0)], col = THATCH[Math.floor(pick(j, i, 3) * 3)]; const l = sets.get(col), q: V3[] = [e, c, b2, a]; if (l) l.push(q); else sets.set(col, [q]); edge.push([a, b2, [b2[0], b2[1] - 0.05, b2[2]], [a[0], a[1] - 0.05, a[2]]]); if (!i) edge.push([[x0, y(0) - 0.05, 0.49], [x1, y(0) - 0.05, 0.49], c, e]); } for (const [c, q] of sets) upper(b, q, c); b.sheet(edge, '#9A7230'); }
  b.sheet([[[-1.01, 1.17, 0.49], [1.01, 1.17, 0.49], [1.01, 0.9, -0.5], [-1.01, 0.9, -0.5]]], '#6B4A28'); for (const s of [-1, 1]) b.sheet([[[s * 1.01, 1.17, 0.49], [s * 1.01, 1.27, 0.5], [s * 1.01, 0.99, -0.52], [s * 1.01, 0.91, -0.5]]], '#9A7230');
};
/** Trailing ivy anchored against the ledge. The two folded halves of
 * each leaf catch different amounts of sun as the vine turns. */
function trailingIvy(k: Kit, x:number, length:number, seed:number) {
  const rand = seeded(seed);
  const stem:V3[] = [];
  const n = Math.ceil(length*22);
  fern(k,x,1.075,.435-.24*x*x,.179,5,seed,['#7AAB3F','#467F32']);
  for(let i=0;i<=n;i++) {
    const t = i/n;
    const p:V3 = [x+.027*Math.sin(seed+6*t), 1.102-length*t,
      .443 + .241*(1-Math.exp(-8*t)) - .26*x*x + .018*Math.cos(4*t)];
    stem.push(p);
    if (i===0) continue;
    const s = i%2 === 1 ? 1 : -1, w = (.055+rand()*.032)*(1-.35*t);
    const at = (u:number,v:number,d:number):V3=>[p[0]+u*s*w,p[1]+v*w,p[2]+d*w];
    const mid=at(.63,-.62,.54), tip=at(1.07,-1.49,.79);
    const tone=['#4E852D','#80A842','#5F933A','#A9C34F'];
    const a = Math.floor(rand()*3);
    k.sheet([[p,at(.54,.1,.18),at(.89,-.31,.25),mid],[mid,at(.89,-.31,.25),at(1.26,-.44,.51),tip]],tone[a+1]);
    k.sheet([[p,at(-.13,-.53,.17),at(.16,-.78,.24),mid],[mid,at(.16,-.78,.24),at(.18,-1.17,.52),tip]],tone[a]);
  }
  k.tube(stem,stem.map((_,i)=>.0065-.0035*i/n),'#4C5E26',{seg:4});
}

/** A small fern beside the animal's head in the wildlife camera. Pairs of
 * leaflets get shorter towards the tip of each arched stem. */
function ledgeFern(b:Kit,x:number,y:number,z:number,len:number,seed:number){
  const r=seeded(seed);
  const leaves:V3[][][]=[[],[],[]], stems:V3[][]=[];
  for(let i=0;i<6;i++){
    const a=TAU*i/6+.29*r()+seed, dx=Math.cos(a),dz=Math.sin(a);
    const reach=len*(.79+.33*r()),lift=len*(.48+.34*r()), arc=.68+.36*r();
    const point=(t:number,side=0,h=0):V3=>{
      const dist=reach*(t*.64+.34*t*t), curl=reach*.097*Math.sin(4*t)*t;
      return [x+dx*dist-dz*(curl+side),y+lift*t*(1.61-arc*t)+h,z+dz*dist+dx*(curl+side)];
    };
    for(let j=0;j<7;j++){
      const t=j/7, u=(j+1)/7,w=.0024-.0013*t;
      stems.push([point(t,-w),point(t,w),point(u,w*.89),point(u,-w*.89)]);
      if(j===0)continue;
      for(const side of [-1,1]){
        const mid=t+.026*side;
        const length=side*reach*(.125+.124*Math.sin(mid*3.41))*(.85+r()*.24);
        const width=.056-.022*t;
        const root=point(mid),tip=point(mid+.112,length,-.009*t+.006*r());
        leaves[Math.floor(r()*1.51+t)].push([
          root,point(mid+.04-width,length*.37,.003),tip,point(mid+.076+width,length*.46,.006),
        ]);
      }
    }
    leaves[2].push([point(.9),point(.98,.013,.002),point(1.118),point(.99,-.011,.003)]);
  }
  b.sheet(stems,'#78884A');
  leaves.forEach((quads,i)=>b.sheet(quads,['#38532A','#5E8039','#88A447'][i]));
}

const rockCave: Build = ({ b }) => {
  // Big boulders leaning on one another round a dark hole.
  const set: [number, number, number, number, number, number][] = [[-0.74, 0.18, 0.3, 0.82, 0.42, 1], [0.74, 0.16, 0.31, 0.88, 0.44, 2], [-0.62, -0.46, 0.4, 1.02, 0.46, 3], [0.6, -0.48, 0.42, 1.08, 0.44, 4], [0, -0.62, 0.5, 1.12, 0.38, 5], [0.88, 0.62, 0.14, 0.32, 0.17, 6], [-0.86, 0.66, 0.16, 0.28, 0.15, 7], [-0.66, 0.86, 0.09, 0.14, 0.08, 8]];
  for (const [x, z, rx, h, rz, s] of set) facet(b, stone(s, 10, 0.12), ROCK[s % 3], { p: [x, 0, z], s: [rx, h, rz], r: [0, s * 1.3, 0] }, 0.16, 0.5, 0.0);
  // A level table of stone above the dark chamber. The projecting
  // seams soften the edge, leaving the middle clear for a resting cat.
  facet(b,lathe([[.83,0],[1,.37],[.94,.68],[.971,.83],[.813,1],[0,1]],14,
    {wob:.084,seed:9}),ROCK[1],{p:[0,.804,.014],s:[.953,.258,.712]},.16,.43,0);
  facet(b,lathe([[.777,.927],[.949,1.013],[1,1.091],[.975,1.134],[.923,1.18],
    [.852,1.21],[.762,CAVE_TOP],[0,CAVE_TOP]],19,{wob:.052,seed:31,flat:true}),ROCK[2],
    {p:[0,0,-.038],s:[.979,1,.738]},.077,.48,-.19);
  // A rough broken rim of scree at the back.
  for(const [x,z,q,h,n] of [[-.504,-.65,.313,.308,12],[.09,-.69,.454,.275,15],[.51,-.601,.46,.283,7]]){
    facet(b,stone(n,10,.105),ROCK[n%3],{p:[x,.947,z],s:[q,h,q*.642],r:[0,.026,0]},.176,.5,0);
  }
  // Recess the bedding under the overhang. Receding rock faces darken
  // into the chamber and the daylight at the mouth picks out the straw.
  b.box(1.04,.88,.43,CAVE, {p:[0,.44,-.347]});
  b.box(1.08,.024,.79,'#5F422C',{p:[0,.009,.24]});
  for (const sign of [-1,1]) {
    for (let i=0; i<3; i++) {
      const z = .369 - .21*i;
      facet(b, stone(31+i,8,.19), ROCK[sign>0?2:1],
        { p: [sign*(.493+.05*i),0,z], s:[.19,.55+.12*i,.292] },.19,.47,0);
    }
    facet(b,stone(43+sign,9,.11),ROCK[1],
      {p:[.466*sign,.493,.198], s:[.242,.406,.314], r:[.17,.15,.35*sign]},.16,.46,0);
    for(let i=0;i<4;i++) {
      const u=.19-.14*i, v=u-.15, edge=(x:number,y:number,z:number):V3=>[sign*x,y,z];
      b.sheet([[edge(.367,.012,u),edge(.367,.012,v),edge(.36,.6,v),edge(.36,.6,u)],
        [edge(.36,.6,u),edge(.36,.6,v),edge(.18,.852,v),edge(.18,.852,u)]],
        ['#685141','#493528','#34231A','#251911'][i]);
    }
  }
  bedding(b,0,.4,.407,.458,.02,2);
  for(const [x,y,z,s] of [[-.61,0,.625,.22],[.495,0,.621,.25],[.67,0,.459,.21],[-.5,0,.73,.176],[-.66,0,.35,.28]]) {
    fern(b,x,y,z,s,6,x*100);
  }
  trailingIvy(b,-.59,.53,9); trailingIvy(b,-.452,.307,11); trailingIvy(b,.39,.44,13);
  trailingIvy(b,.48,.238,17); trailingIvy(b,.102,.153,41);
  // Moss collects in pockets beyond the warm, bare slab.
  for(const [x,y,z,s] of [[-.432,1.219,-.518,.239],[.452,1.182,-.546,.25],[-.731,.798,.12,.165],[.711,.862,.14,.155]]){
    // Several thin overlapping cushions break the outline of the patch.
    for (let j=0;j<4;j++) {
      const a = j*2.4, r = s*(.72-.086*j);
      facet(b,lathe([[1,0],[.72,.061],[0,.1]],9,{flat:true,wob:.23,seed:100*s+j}),MOSS,
        {p:[x+j*s*.234*Math.cos(a),y-.004*j,z+j*s*.187*Math.sin(a)],s:[r,.22,r*.67]},.17,.96,.32);
    }
  }
  ledgeFern(b,-.459,1.222,-.524,.175,2);
  ledgeFern(b,.612,1.165,-.504,.189,4);
  fern(b,.921,0,.36,.241,7,6);fern(b,-.952,0,.34,.222,7,8);
};
const heatedHouse: Build = ({ b, g }) => {
  fieldstone(b, 1.78, 0.2, 1.5, [0, 0, -0.14], { size: 0.1, cap: 0.03 }); cabin(b, 1.6, 0.82, 1.32, [0, 0.18, -0.14], { r: 0.06, over: 0.06 }); for (const s of [-1, 1]) log(b, [s * 0.52, 0.02, 0.58], [s * 0.52, 1.02, 0.58], 0.055);
  // A wide door, a rubber curtain, and a warm glow behind it.
  b.box(0.92, 0.9, 0.06, '#4A2C16', { p: [0, 0.46, 0.55] }); decal(g, rect(0.86, 0.84), '#FFAE4A', { p: [0, 0.44, 0.585] }); decal(b, rect(0.86, 0.2), '#D9752A', { p: [0, 0.12, 0.587] }); for (let i = 0; i < 7; i++) if (i !== 3) b.box(0.11, 0.66, 0.016, i % 2 ? '#C9702E' : '#B45F24', { p: [-0.366 + i * 0.122, 0.55, 0.61 + Math.abs(i - 3) * 0.004], r: [0.03 * (i - 3), 0, 0.03 * (i - 3)] }); log(b, [-0.66, 1.0, 0.62], [0.66, 1.0, 0.62], 0.058, C.logLight); b.sheet([[[-0.44, 0.04, 0.62], [0.44, 0.04, 0.62], [0.5, 0.004, 0.97], [-0.5, 0.004, 0.97]]], C.stone);
  roof(b, { w: 1.98, d: 1.74, y: 0.98, h: 0.5, z: -0.12, round: 60, n: 56, courses: 4, tones: SHINGLE.brown, edge: '#4E331C', jag: 0.01, lip: 0.03, top: 0.62, ridge: 0.3 });
  // Skylight, and a sun over the door so nobody forgets which house is the warm one.
  b.box(0.92, 0.07, 0.66, C.cream, { p: [0, 1.31, -0.12] }); decal(g, rect(0.8, 0.54), '#FFD98A', { p: [0, 1.348, -0.12], r: [-Math.PI / 2, 0, 0] }); for (let i = 1; i < 4; i++) b.box(0.02, 0.014, 0.56, C.cream, { p: [-0.4 + i * 0.2, 1.352, -0.12] }); for (const f of [1, -1]) { const s = new Kit(); s.add(lathe([[0, 0], [0.17, 0], [0.17, 0.05], [0, 0.05]], 20), C.yellow, { r: [Math.PI / 2, 0, 0] }); many(s, Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * TAU; return pipe([[Math.cos(a) * 0.19, Math.sin(a) * 0.19, 0.025], [Math.cos(a) * 0.29, Math.sin(a) * 0.29, 0.025]], [0.032, 0.004], 5); }), C.orange); for (const e of [-1, 1]) egg(s, [e * 0.055, 0.035, 0.052], [0.016, 0.024, 0.008], C.ink, [0, 0, 0], 6, 4); s.add(pipe([[-0.075, -0.03, 0.054], [0, -0.075, 0.054], [0.075, -0.03, 0.054]], [0.008, 0.012, 0.008], 5), C.ink); paste(b, s, { p: [0, 1.42, f > 0 ? 0.5 : -0.62], r: [0, f > 0 ? 0 : Math.PI, 0] }); } for (const x of [-0.1, 0.1]) { b.add(rod([x, 1.02, 0.5], [x, 1.3, 0.5], 0.02, 5), C.log); b.add(rod([x, 1.1, -0.64], [x, 1.3, -0.64], 0.02, 5), C.log); }
  b.add(lathe([[0.09, 0], [0.09, 0.46], [0.12, 0.47], [0.12, 0.52], [0.06, 0.6], [0, 0.6]], 12), C.steelDark, { p: [0.66, 1.05, -0.5] });
};
const treePlatform: Build = ({ b }) => {
  // One stout trunk through the middle, a deck in the fork and a straw hat on top.
  b.add(pipe([[0.0, 0, 0], [0.03, 0.4, 0.01], [-0.02, 0.86, 0], [0.02, 1.3, 0], [0, 1.62, 0]], [0.13, 0.095, 0.085, 0.06, 0.04], 10, 0.1), '#7A5533'); many(b, Array.from({ length: 5 }, (_, i) => { const a = i * TAU / 5 + 0.3; return pipe([[Math.cos(a) * 0.06, 0.12, Math.sin(a) * 0.06], [Math.cos(a) * 0.16, 0.03, Math.sin(a) * 0.16], [Math.cos(a) * 0.25, 0, Math.sin(a) * 0.25]], [0.05, 0.04, 0.01], 5); }), '#6B4829'); many(b, [0, 1, 2, 3].map(i => { const a = i * TAU / 4 + 0.78; return rod([0, 0.5, 0], [Math.cos(a) * 0.36, 0.84, Math.sin(a) * 0.36], 0.026, 6); }), C.log);
  for (let i = 0; i < 7; i++) b.box(0.122, 0.035, 0.86, PLANK[(i * 2) % 3], { p: [-0.375 + i * 0.125, 0.87, 0] }); corners(b, 0.76, 0.76, 0.87, 1.38, 0.026); for (const [a, c] of [[[-0.38, 0.38], [-0.38, -0.38]], [[-0.38, -0.38], [0.38, -0.38]], [[0.38, -0.38], [0.38, 0.38]]] as [V2, V2][]) log(b, [a[0], 1.03, a[1]], [c[0], 1.03, c[1]], 0.018, C.logLight, 6);
  const nest: ReturnType<typeof rod>[] = []; for (let i = 0; i < 22; i++) { const a = i * 2.4, c = Math.cos(a), s = Math.sin(a), q = 0.2 + (i % 3) * 0.02; nest.push(needle([0.12 + c * q - s * 0.13, 0.91 + (i % 4) * 0.022, 0.1 + s * q + c * 0.13], [0.12 + c * q + s * 0.13, 0.93 + (i % 4) * 0.022, 0.1 + s * q - c * 0.13], 0.016)); } many(b, nest, '#8E6A3C'); b.add(lathe([[0.22, 0], [0.25, 0.07], [0.17, 0.06], [0, 0.03]], 14, { wob: 0.05, seed: 3 }), '#A98450', { p: [0.12, 0.89, 0.1] }); b.add(disc(0.17, 0.01, 12), BED, { p: [0.12, 0.93, 0.1] });
  roof(b, { w: 1.02, d: 1.02, y: 1.32, h: 0.42, round: 4, n: 34, courses: 4, jag: 0.035, lip: 0.035 });
  // Rope ladder.
  for (const s of [-1, 1]) b.add(bow([-0.3 + s * 0.09, 0.88, 0.43], [-0.3 + s * 0.1, 0.02, 0.48], 0.012, 0.012, [0, 0, 0.02], 4), ROPE); for (let i = 0; i < 6; i++) b.add(rod([-0.42, 0.12 + i * 0.135, 0.475 - i * 0.006], [-0.18, 0.12 + i * 0.135, 0.475 - i * 0.006], 0.014, 5), C.logLight);
};
const elephantHouse: Build = (q) => {
  const { b } = q;
  const W = 3.62, D = 2.36, z0 = -0.12, H = 1.86, SAND = ['#EFD3A0', '#E6C68E', '#F5DEB3']; fieldstone(b, W + 0.14, 0.34, D + 0.14, [0, 0, z0], { size: 0.17, cap: 0.05 }); b.box(W, H - 0.3, D, SAND[1], { p: [0, 0.3 + (H - 0.3) / 2, z0] });
  // Buff walls between stone piers, a tiled frieze, and round-topped windows high up.
  for (let s = 0; s < 4; s++) { const L = s % 2 ? D : W, a = s * Math.PI / 2, hz = (s % 2 ? W : D) / 2, n = s % 2 ? 3 : 5, g = new Kit(); decal(g, rect(L, 0.18, 0, H - 0.12), C.teal, { p: [0, 0, 0.006] }); for (let i = 0; i < Math.round(L / 0.2); i++) { const x = -L / 2 + (i + 0.5) * (L / Math.round(L / 0.2)); decal(g, [[0, 0.065], [-0.06, 0], [0, -0.065], [0.06, 0]].map(([u, v]): V2 => [u + x, v + H - 0.12]), i % 2 ? C.yellow : C.cream, { p: [0, 0, 0.009] }); } for (let i = 0; i <= n; i++) { const x = -L / 2 + (i / n) * L; if (s === 0 && i > 1 && i < n - 1) continue; g.box(0.17, H - 0.28, 0.1, SAND[2], { p: [x, 0.3 + (H - 0.28) / 2, 0.03] }); g.box(0.23, 0.07, 0.15, C.stoneLight, { p: [x, H - 0.24, 0.04] }); } for (let i = 0; i < n; i++) { if (s === 0 && i > 0 && i < n - 1) continue; const x = -L / 2 + ((i + 0.5) / n) * L, arch = (w: number, h: number): V2[] => [[-w, 0], [w, 0], ...Array.from({ length: 9 }, (_, j): V2 => [Math.cos((j / 8) * Math.PI) * w, h + Math.sin((j / 8) * Math.PI) * w])]; decal(g, arch(0.2, 0.42).map(([u, v]): V2 => [u + x, v + 0.76]), C.stoneLight, { p: [0, 0, 0.008] }); decal(g, arch(0.15, 0.42).map(([u, v]): V2 => [u + x, v + 0.8]), '#4F8FA8', { p: [0, 0, 0.012] }); decal(g, rect(0.018, 0.56, x, 1.08), C.cream, { p: [0, 0, 0.015] }); decal(g, rect(0.3, 0.018, x, 1.1), C.cream, { p: [0, 0, 0.015] }); } paste(b, g, { p: [Math.sin(a) * hz, 0, z0 + Math.cos(a) * hz], r: [0, a, 0] }); }
  // The way in: an arch the tallest giraffe can use, with an elephant over it.
  const pz = 1.18, aw = 0.62, ah = 1.36, face: V2[] = [[-1.02, 0], [-aw, 0], ...Array.from({ length: 13 }, (_, i): V2 => { const a = Math.PI * (1 - i / 12); return [Math.cos(a) * aw, ah + Math.sin(a) * aw]; }), [aw, 0], [1.02, 0], [1.02, 2.2], [0.72, 2.2], [0.72, 2.36], [0.4, 2.36], [0.4, 2.5], [-0.4, 2.5], [-0.4, 2.36], [-0.72, 2.36], [-0.72, 2.2], [-1.02, 2.2]]; b.slab(face, 0.34, SAND[2], { p: [0, 0, pz] }); b.sheet([[[-aw - 0.05, 0.01, z0 + D / 2 + 0.08], [aw + 0.05, 0.01, z0 + D / 2 + 0.08], [aw + 0.05, ah + aw + 0.05, z0 + D / 2 + 0.08], [-aw - 0.05, ah + aw + 0.05, z0 + D / 2 + 0.08]]], '#2A1A10'); b.sheet([[[-aw, 0.02, z0 + D / 2 + 0.085], [aw, 0.02, z0 + D / 2 + 0.085], [aw * 0.7, 0.4, z0 + D / 2 + 0.085], [-aw * 0.7, 0.4, z0 + D / 2 + 0.085]]], '#5B3B22'); for (const [x, y, w] of [[0, 2.53, 0.92], [-0.57, 2.39, 0.4], [0.57, 2.39, 0.4], [-0.88, 2.23, 0.36], [0.88, 2.23, 0.36]]) b.box(w, 0.06, 0.42, C.stoneLight, { p: [x, y - 0.01, pz] }); fieldstone(b, 0.44, 0.34, 0.42, [-0.84, 0, pz], { size: 0.13, cap: 0.05 }); fieldstone(b, 0.44, 0.34, 0.42, [0.84, 0, pz], { size: 0.13, cap: 0.05 });
  const vs: V3[][][] = [[], []]; for (let i = 0; i < 13; i++) { const p = (r: number, k: number): V3 => { const a = Math.PI * (1 - k / 13); return [Math.cos(a) * r, ah + Math.sin(a) * r, pz + 0.18]; }; vs[i % 2].push([p(aw, i), p(aw, i + 1), p(aw + 0.14, i + 1), p(aw + 0.14, i)].reverse() as V3[]); } upper(b, vs[0], C.teal); upper(b, vs[1], C.yellow);
  { const e = new Kit(), G = '#8F959C', L = '#A7ADB3'; egg(e, [0, 0, 0.02], [0.23, 0.26, 0.17], G, [0, 0, 0], 14, 9); egg(e, [0, 0.14, 0.0], [0.19, 0.16, 0.15], L, [0, 0, 0], 12, 7); for (const s of [-1, 1]) { egg(e, [s * 0.36, 0.0, -0.03], [0.25, 0.29, 0.045], G, [0, s * 0.35, s * -0.12], 14, 8); egg(e, [s * 0.35, -0.01, 0.005], [0.19, 0.22, 0.04], '#D9A9A2', [0, s * 0.35, s * -0.12], 12, 7); egg(e, [s * 0.115, 0.06, 0.16], 0.026, C.ink, [0, 0, 0], 7, 5); e.add(pipe([[s * 0.1, -0.12, 0.14], [s * 0.15, -0.25, 0.24], [s * 0.15, -0.3, 0.36], [s * 0.12, -0.27, 0.45]], [0.034, 0.032, 0.022, 0.004], 8), '#FFF6E0'); } e.add(pipe([[0, -0.02, 0.14], [0, -0.16, 0.25], [0, -0.34, 0.28], [0, -0.48, 0.3], [0.02, -0.52, 0.4], [0.04, -0.42, 0.46]], [0.1, 0.082, 0.064, 0.05, 0.044, 0.036], 11), L); whole(q, () => paste(b, e, { p: [0, 2.24, pz + 0.15], s: [1.55, 1.55, 0.85] })); }
  // Tiled roof, and a gilt dome at each end.
  roof(b, { w: 3.98, d: 2.7, y: H, h: 0.62, z: z0, round: 60, n: 72, courses: 5, tones: ['#3E9C86', '#348A76', '#4BAE97'], edge: '#1D5A4B', jag: 0.008, lip: 0.03, top: 0.8, ridge: 1.9 }); b.box(2.1, 0.06, 0.5, SAND[2], { p: [0, H + 0.5, z0] }); for (const s of [-1, 1]) { const x = s * 0.84; b.add(lathe([[0.27, 0], [0.27, 0.14], [0.31, 0.16], [0.31, 0.19]], 16), SAND[2], { p: [x, H + 0.48, z0] }); b.add(lathe([[0.27, 0], [0.31, 0.08], [0.28, 0.2], [0.15, 0.3], [0.05, 0.37], [0.02, 0.44], [0, 0.45]], 18), C.gold, { p: [x, H + 0.66, z0], s: [1, 0.8, 1] }); }
  bedding(b, 0, 1.42, 0.56, 0.07, 0, 5);
};

/* ------------------------------------------------------------------ toys and treats */
const beachBall = (k: Kit, x: number, y: number, z: number, r: number, turn: V3, colors: readonly string[]) => { const g = new Kit(), o = orb(1, 24, 12); o.translate(0, -1, 0); wedges(g, o, 6, colors); for (const s of [-1, 1]) g.add(lathe([[0.26, 0], [0.16, 0.035], [0, 0.045]], 12), W.cream, { p: [0, s * 0.965, 0], r: s > 0 ? [0, 0, 0] : [Math.PI, 0, 0] }); paste(k, g, { p: [x, y, z], r: turn, s: r }); };
const bigBall: Build = ({ b }) => { beachBall(b, 0, 0.25, 0, 0.25, [0.45, 0.3, 0.5], [W.red, W.cream, W.yellow, W.cream, W.blue, W.cream]); };
const saltLick: Build = ({ b }) => {
  // A hewn stump, with buttresses below and a sliver of exposed end grain.
  const r = seeded(309);
  b.add(lathe([[.184, 0], [.158, .056], [.149, .155], [.146, .173], [.129, .18], [0, .18]],
    17, { wob: .036, seed: 41 }), WALNUT[1], { top: C.logEnd });
  for (let i = 0; i < 7; i++) {
    const a = TAU*i/7, c = Math.cos(a), s = Math.sin(a), toe = .198 + r()*.068;
    b.add(pipe([[.115*c, .14, .115*s], [.151*c, .05, .151*s], [toe*c, 0, toe*s]],
      [.026, .044, .009], 6), WALNUT[i % 3]);
  }
  b.add(hoop(.12, .12, .002, 18, 4), '#BD8950', { p: [0, .181, 0], r: [Math.PI/2, 0, 0] });
  // Weathering rounds over a square block. A shallow worn hollow catches
  // the light on the lip. Keep the centre recess round as the sides flare.
  const block = lathe([[.086, .174], [.099, .189], [.098, .292], [.088, .354], [.071, .38],
    [.043, .375], [.035, .363], [.021, .358], [0, .358]], 16, { wob: .046, seed: 17 });
  const pos = block.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i), radius = Math.hypot(x, z);
    if (radius < .05) continue;
    const q = radius / (x**6 + z**6)**(1/6);
    pos.setX(i, x*q*1.08);
    pos.setZ(i, z*q);
    pos.setY(i, pos.getY(i) - Math.max(0, pos.getY(i) - .3)*z*1.45);
  }
  facet(b, block, ['#FFE7D0', '#F1B69B', '#D98D74'], { r: [0, .4, 0] }, .13, .55, -.075);
  for (let i = 0; i < 14; i++) {
    const a = 2.4*i, d = .183 + r()*.118, size = .008 + r()*.015;
    b.add(lathe([[size, 0], [size*.73, size*.7], [0, size]], 5, { wob: .2, seed: i }),
      i%3 ? '#F3D4BD' : '#CFA086', { p: [Math.cos(a)*d, 0, Math.sin(a)*d] });
  }
};

const scratchingPost: Build = ({ b }) => {
  b.add(lathe([[0.27, 0], [0.26, 0.05], [0, 0.055]], 16), WALNUT[0], { top: PLANK[2] }); b.add(pipe([[0, 0.03, 0], [0.01, 0.5, 0], [0, 0.88, 0]], [0.085, 0.08, 0.078], 12), C.log); for (let i = 0; i < 13; i++) b.add(lathe([[0.084, -0.018], [0.1, 0], [0.084, 0.018]], 12), i % 2 ? ROPE : '#CBAA6C', { p: [0.008, 0.16 + i * 0.038, 0] }); b.add(disc(0.078, 0.012, 12), C.logEnd, { p: [0, 0.875, 0] });
  // A shelf to lie on, a dangling thing to bat at, and proof of use.
  planks(b, 0.42, 0.045, 0.3, [0.06, 0.86, 0], [W.red, '#A94A39'], { size: 0.08, back: W.redDark }); b.box(0.42, 0.014, 0.3, W.redLight, { p: [0.06, 0.912, 0] }); b.add(rod([0.25, 0.86, 0.1], [0.25, 0.66, 0.1], 0.006, 4), W.hemp); beachBall(b, 0.25, 0.6, 0.1, 0.06, [0.3, 0, 0.4], [W.yellow, W.blue, W.yellow, W.blue, W.yellow, W.blue]);
  many(b, Array.from({ length: 8 }, (_, i) => { const a = 0.5 + (i % 4) * 0.2 + (i > 3 ? 2.5 : 0), c = Math.cos(a), s = Math.sin(a); return needle([c * 0.1, 0.82, s * 0.1], [c * 0.098, 0.68, s * 0.098], 0.01); }), '#F3E0B8');
};
const floatRing: Build = ({ b }) => {
  const g = new Kit(); for (let i = 0; i < 8; i++) { const a0 = (i / 8) * TAU, pts: V3[] = Array.from({ length: 5 }, (_, j) => { const a = a0 + (j / 4) * (TAU / 8); return [Math.cos(a) * 0.27, 0, Math.sin(a) * 0.27]; }); g.add(pipe(pts, pts.map(() => 0.095), 12), i % 2 ? W.cream : W.red); } paste(b, g, { p: [0, 0.09, 0], s: [1, 0.9, 1] }); beachBall(b, 0.03, 0.25, -0.02, 0.185, [0.5, 0.2, 0.35], [W.yellow, W.blue, W.yellow, W.blue, W.yellow, W.blue]); many(b, Array.from({ length: 4 }, (_, i) => { const a = i * TAU / 4 + 0.4, c = Math.cos(a), s = Math.sin(a); return pipe([[c * 0.37 - s * 0.1, 0.09, s * 0.37 + c * 0.1], [c * 0.42, 0.06, s * 0.42], [c * 0.37 + s * 0.1, 0.09, s * 0.37 - c * 0.1]], [0.011, 0.011, 0.011], 4); }), W.hemp);
};
const burrow: Build = ({ b }) => {
  // A grassy mound with a round front door.
  const G: Tones = ['#86C152', '#64A444', '#468436']; facet(b, lathe([[1, 0], [0.97, 0.2], [0.82, 0.58], [0.5, 0.88], [0, 1]], 18, { wob: 0.05, seed: 4 }), G, { p: [0, 0, -0.06], s: [0.46, 0.46, 0.4] }, 0.22, 0.6, 0.1); facet(b, lathe([[1, 0], [0.85, 0.6], [0, 1]], 14, { wob: 0.08, seed: 6 }), ['#B98A55', '#9A6E40', '#7A5430'], { p: [0, 0, 0.12], s: [0.36, 0.13, 0.32] }, 0.2); b.add(lathe([[1, 0], [0.7, 0.012], [0, 0.016]], 14, { flat: true, wob: 0.12, seed: 3 }), '#B98A55', { p: [0.02, 0, 0.3], s: [0.34, 1, 0.17] });
  const ring = new Kit(); for (let i = 0; i < 9; i++) { const a = Math.PI * (i / 8); facet(ring, stone(i + 3, 7), ROCK[i % 3], { p: [Math.cos(a) * 0.205, Math.sin(a) * 0.225 - 0.03, 0], s: [0.062, 0.085, 0.075], r: [0, 0, a - Math.PI / 2] }, 0.12); } decal(ring, [[-0.19, -0.03], [0.19, -0.03], ...Array.from({ length: 9 }, (_, i): V2 => [Math.cos((i / 8) * Math.PI) * 0.19, Math.sin((i / 8) * Math.PI) * 0.205])], CAVE, { p: [0, 0, 0.035] }); paste(b, ring, { p: [0.02, 0.03, 0.3], r: [-0.14, 0, 0] });
  for (let i = 0; i < 8; i++) { const a = i * 2.4 + 0.6, q = 0.09 + (i % 4) * 0.055, x = Math.cos(a) * q, z = Math.sin(a) * q * 0.86 - 0.06, y = 0.46 * Math.sqrt(Math.max(0, 1 - (q / 0.47) ** 2.2)); egg(b, [x, y, z], [0.022, 0.012, 0.022], i % 3 ? C.white : C.yellow, [0, 0, 0], 6, 3); egg(b, [x, y + 0.01, z], 0.009, C.gold, [0, 0, 0], 5, 3); } many(b, Array.from({ length: 16 }, (_, i) => { const a = i * 2.4, q = 0.42 + (i % 3) * 0.02, x = Math.cos(a) * q, z = Math.sin(a) * q * 0.86 - 0.06; return needle([x, 0, z], [x * 1.08, 0.1, z * 1.08], 0.014); }).filter((_, i) => i !== 5), '#7CB84B'); fern(b, 0.3, 0.2, -0.18, 0.14, 6, 3);
};
const treatBarrel: Build = ({ b }) => {
  for (const s of [-1, 1]) { b.add(rod([s * 0.32, 0, 0.17], [s * 0.29, 0.44, 0], 0.03, 7), C.log); b.add(rod([s * 0.32, 0, -0.17], [s * 0.29, 0.44, 0], 0.03, 7), C.log); egg(b, [s * 0.32, 0.38, 0], 0.035, C.logEnd, [0, 0, 0], 8, 5); } b.add(rod([-0.33, 0.38, 0], [0.33, 0.38, 0], 0.018, 6), C.steelDark);
  const d = new Kit(); d.add(lathe([[0, -0.23], [0.17, -0.23], [0.2, -0.1], [0.205, 0], [0.2, 0.1], [0.17, 0.23], [0, 0.23]], 20), W.blue); for (const y of [-0.19, 0.17]) d.add(lathe([[0.186, y], [0.196, y + 0.012], [0.186, y + 0.026]], 20), W.hemp); for (let i = 0; i < 6; i++) for (const y of [-0.07, 0.07]) { const a = (i / 6) * TAU + (y > 0 ? 0.52 : 0); decal(d, circle(0.042, 0, 0, 10), C.dark, { p: [Math.cos(a) * 0.206, y, Math.sin(a) * 0.206], r: [0, Math.PI / 2 - a, 0] }); } paste(b, d, { p: [0, 0.38, 0], r: [0.3, 0, Math.PI / 2] });
  [[-0.14, 0.27, W.orange], [0.05, 0.31, W.lime], [0.18, 0.22, W.red], [-0.03, 0.2, W.yellow], [-0.22, 0.16, W.red], [0.11, 0.16, W.orange]].forEach(([x, z, c]) => b.add(orb(0.036, 8, 5), c as string, { p: [x as number, 0, z as number] }));
};
const tireSwing: Build = ({ b }) => {
  for (const s of [-1, 1]) { for (const f of [-1, 1]) log(b, [s * 0.42, 0, f * 0.33], [s * 0.36, 1.24, f * 0.02], 0.038); log(b, [s * 0.395, 0.52, -0.21], [s * 0.395, 0.52, 0.21], 0.022, C.logLight); } log(b, [-0.46, 1.2, 0], [0.46, 1.2, 0], 0.046, C.logLight);
  const t = new Kit(); t.add(hoop(0.2, 0.2, 0.072, 26, 10), C.rubber); t.add(hoop(0.2, 0.2, 0.076, 26, 4), '#4A4442', { s: [1, 1, 0.55] }); t.add(hoop(0.15, 0.15, 0.028, 20, 5), '#5B5553'); paste(b, t, { p: [0, 0.52, 0], r: [0.08, 0.35, 0.06] }); for (const s of [-1, 1]) b.add(bow([s * 0.07, 1.18, 0], [s * 0.06, 0.74, 0.01], 0.013, 0.013, [0, 0, 0], 5), ROPE); b.add(lathe([[1, 0], [0.7, 0.006], [0, 0.008]], 12, { flat: true, wob: 0.12, seed: 9 }), '#B98A55', { s: [0.3, 1, 0.22] });
};
const iceBlock: Build = ({ b }) => {
  b.add(lathe([[1, 0], [0.8, 0.008], [0, 0.012]], 18, { flat: true, wob: 0.12, seed: 4 }), '#BFE6F2', { s: [0.43, 1, 0.38] }); const e = new Kit(), W = 0.52, H = 0.52, D = 0.44; e.box(W, H, D, '#A9DDF0', { top: '#E6F8FE' });
  // Dinner, seen through each side of the ice.
  const fish: V2[] = [[-0.5, 0], [-0.3, 0.17], [0, 0.2], [0.24, 0.07], [0.48, 0.2], [0.42, 0], [0.48, -0.2], [0.24, -0.07], [0, -0.2], [-0.3, -0.17]]; for (let q = 0; q < 4; q++) { const g = new Kit(), w = q % 2 ? D : W, z = 0.004, col = q % 2 ? '#5C9FD6' : '#FF9C5A'; decal(g, [[-w * 0.42, -H * 0.42], [-w * 0.12, -H * 0.42], [w * 0.34, H * 0.42], [w * 0.04, H * 0.42]], '#C4EBF8', { p: [0, 0, z] }); decal(g, fish.map(([x, y]): V2 => [x * 0.32, y * 0.32]), col, { p: [0, 0.07, z * 2], r: [0, 0, 0.25] }); decal(g, circle(0.012, 0, 0, 6), C.ink, { p: [-0.095, 0.06, z * 2.5] }); decal(g, circle(0.05, 0, 0, 12), q % 2 ? '#FFD75A' : '#EE5B5B', { p: [-0.1, -0.13, z * 2] }); decal(g, circle(0.036, 0, 0, 10), '#7FCB63', { p: [0.09, -0.15, z * 2] }); decal(g, rect(0.02, 0.09, -w * 0.4, H * 0.32), C.white, { p: [0, 0, z * 3] }); const a = q * Math.PI / 2, h = (q % 2 ? W : D) / 2; paste(e, g, { p: [Math.sin(a) * h, 0, Math.cos(a) * h], r: [0, a, 0] }); }
  decal(e, [[-0.18, -0.14], [-0.06, -0.16], [0.14, 0.13], [0.02, 0.15]], C.white, { p: [0, H / 2 + 0.004, 0], r: [-Math.PI / 2, 0, 0] }); const c: V2[] = [[-W / 2, -D / 2], [W / 2, -D / 2], [W / 2, D / 2], [-W / 2, D / 2]]; c.forEach(([x, z], i) => { const [x2, z2] = c[(i + 1) % 4]; e.add(rod([x, H / 2, z], [x2, H / 2, z2], 0.016, 5), C.white); e.add(rod([x, -H / 2, z], [x, H / 2, z], 0.013, 5), '#EAF9FE'); }); paste(b, e, { p: [0, 0.29, 0], r: [0.03, 0.42, 0.04] }); for (const [x, z, r] of [[0.33, 0.2, 0.05], [-0.34, 0.12, 0.04], [0.1, 0.33, 0.035]]) b.box(r, r, r, '#CDEFFA', { p: [x, r / 2, z], r: [0, x * 9, 0] });
};
const heatLamp: Build = ({ b, g }) => {
  facet(b, stone(21, 12, 0.08), ['#F0B77E', '#D9935A', '#A86A3C'], { p: [0.04, 0, 0.05], s: [0.43, 0.2, 0.38] }, 0.1); for (const [x, z, s, q] of [[-0.36, -0.22, 0.12, 22], [0.4, -0.22, 0.09, 23], [-0.38, 0.28, 0.08, 24]]) facet(b, stone(q, 8, 0.1), ROCK[q % 3], { p: [x, 0, z], s: [s, s * 1.1, s] }, 0.12);
  b.add(pipe([[-0.34, 0.05, -0.26], [-0.36, 0.62, -0.26], [-0.3, 0.86, -0.22], [-0.14, 0.95, -0.1], [0.02, 0.9, 0.03]], [0.026, 0.024, 0.022, 0.02, 0.018], 7), C.steelDark); b.add(lathe([[0.17, -0.12], [0.1, 0.0], [0.045, 0.05], [0, 0.06]], 16), W.red, { p: [0.04, 0.88, 0.05], r: [0.12, 0, 0.12] }); b.add(lathe([[0, -0.04], [0.16, -0.118]], 16), '#FFE9B0', { p: [0.04, 0.88, 0.05], r: [0.12, 0, 0.12] }); g.add(orb(0.062, 10, 6), '#FF9E3D', { p: [0.035, 0.71, 0.045] });
};
/** Soft churned edge and a shallow dip between two ridges. The gaps
 * on the long sides keep the approach open for animals to walk in. */
const mudBath: Build = ({ b }) => {
  const r = seeded(241), steps = 43;
  const lip = (a:number) => .91 + .069*Math.sin(3*a+.3) + .06*Math.cos(5*a-.2) + .045*Math.sin(8*a+.4);
  const at = (a:number, radius:number, y:number): V3 => [Math.cos(a)*radius, y, Math.sin(a)*radius*.925];
  const rings = Array.from({length:steps}, (_,i) => {
    const a = i*TAU/steps, rim = lip(a) + .065*(r()-.5);
    const rise = .04 + .055*Math.pow(Math.cos(a-.45),2) + .024*r();
    return [
      at(a,.51+.08*r(),.024+.006*r()),
      at(a,rim*.77+.052*r(),.031+.012*r()),
      at(a,rim*.88+.056*r(),rise),
      at(a,rim,.65*rise),
      at(a,rim+.036+.057*r(),-.019),
    ];
  });
  const bands: V3[][][] = [[],[],[]];
  for (const [i, here] of rings.entries()) {
    const next = rings[(i+1)%steps];
    bands[2].push([[.06,.026,-.12],next[0],here[0]]);
    for (let j = 0; j < 4; j++) {
      const shade = j===0 ? 2 : j===1 ? 1 : r()<.62 ? 0 : 1;
      bands[shade].push([here[j],next[j],next[j+1],here[j+1]]);
    }
  }
  bands.forEach((q,i) => upper(b,q,SILT[i]));
  // Small piles of pebbles, partly embedded in the silt.
  for (const a of [.55,2.97,3.88,5.56]) {
    for (let i = 0; i < 5; i++) {
      const t = a + .44*(r()-.5), radius = lip(t) + (r()-.54)*.21;
      const size = i ? .027 + .035*r() : .085 + r()*.045;
      facet(b,stone(i+17,6,.22),ROCK[i%3],{
        p:at(t,radius,.018),s:[size*1.15,size*.86,size*.88],r:[0,r()*TAU,0],
      },.06);
    }
  }
  for (const a of [.34,2.64,3.57,4.13,5.66]) {
    const [x,,z] = at(a,lip(a)+.026,0);
    for (let j = 0; j < 13; j++) {
      const t = 2.4*j + r()*.42, dx = Math.cos(t), dz = Math.sin(t);
      const h = .088+.088*r(), reach = h*(.3+.49*r());
      const stalk: V3 = [x+dx*.043,.023,z+dz*.043];
      b.sheet([[
        [stalk[0]-dz*.013,stalk[1],stalk[2]+dx*.013],
        [stalk[0]+dx*reach,h,stalk[2]+dz*reach],
        [stalk[0]+dz*.013,stalk[1],stalk[2]-dx*.013],
      ]],MOSS[j%3]);
    }
  }
};
const climbingBars: Build = ({ b }) => {
  // Four painted towers of pipe, joined overhead, with decks, a net and a rope to swing on.
  const at: [number, number, number, string][] = [[-0.74, -0.7, 1.7, W.red], [0.74, -0.7, 1.45, W.blue], [0.74, 0.7, 1.15, W.yellow], [-0.74, 0.7, 1.35, W.green]]; for (const [x, z, h, c] of at) { b.add(rod([x, 0, z], [x, h - 0.28, z], 0.042, 9), C.log); b.add(rod([x, h - 0.28, z], [x, h, z], 0.042, 9), c); egg(b, [x, h, z], 0.06, W.cream, [0, 0, 0], 9, 6); b.add(lathe([[0.09, 0], [0.07, 0.03], [0, 0.035]], 10), C.slabDark, { p: [x, 0, z] }); }
  const bar = (i: number, y: number, j: number, y2: number, c: string, r = 0.024) => b.add(rod([at[i][0], y, at[i][1]], [at[j][0], y2, at[j][1]], r, 7), c); bar(0, 1.32, 1, 1.32, W.yellow); bar(0, 1.12, 1, 1.12, W.yellow); bar(1, 1.0, 2, 1.0, W.red); bar(0, 1.2, 3, 1.2, W.blue); bar(3, 1.0, 2, 1.0, W.red); for (let i = 1; i < 7; i++) b.add(rod([-0.74 + i * 0.211, 1.12, -0.7], [-0.74 + i * 0.211, 1.32, -0.7], 0.016, 6), W.yellow); for (let i = 1; i < 6; i++) b.add(rod([0.74, 0.16 * i + 0.02, -0.7], [0.74, 0.16 * i + 0.02, -0.42], 0.016, 6), W.blue); b.add(rod([0.74, 0, -0.42], [0.74, 1.0, -0.42], 0.024, 7), W.blue);
  const deck = (x: number, y: number, z: number, r: number) => { b.add(lathe([[r, -0.05], [r, 0], [0, 0]], 12), WALNUT[0], { p: [x, y, z], top: PLANK[2] }); for (let i = -1; i < 2; i++) b.box(0.008, 0.004, r * 1.7, C.logDark, { p: [x + i * r * 0.5, y + 0.002, z] }); }; deck(-0.6, 1.0, -0.56, 0.3); deck(0.56, 0.72, -0.5, 0.28); deck(0.54, 0.46, 0.5, 0.3); deck(-0.56, 0.74, 0.52, 0.28); log(b, [0.02, 0, 0.02], [0.02, 1.62, 0.02], 0.055); deck(0.02, 1.28, 0.02, 0.24);
  const net: ReturnType<typeof rod>[] = []; for (let i = 0; i <= 5; i++) { const u = i / 5, a: V3 = [-0.74, 0.16 + u * 0.86, -0.62], c: V3 = [-0.74, 0.12 + u * 0.72, 0.62]; net.push(rod(a, c, 0.011, 4)); const z = -0.62 + u * 1.24; net.push(rod([-0.74, 0.16 - u * 0.04, z], [-0.74, 1.02 - u * 0.18, z], 0.011, 4)); } many(b, net, W.hemp);
  many(b, [bow([0.02, 1.5, 0.02], [0.74, 1.3, -0.7], 0.015, 0.015, [0, -0.14, 0], 5), bow([0.02, 1.5, 0.02], [-0.74, 1.24, 0.7], 0.015, 0.015, [0, -0.14, 0], 5), bow([0.02, 1.4, 0.02], [0.74, 1.05, 0.7], 0.015, 0.015, [0, -0.12, 0], 5)], W.hemp); for (const [x, c] of [[-0.24, W.red], [0.22, W.blue]] as const) { b.add(rod([x, 1.0, 0.7], [x, 0.74, 0.7], 0.009, 4), W.hemp); b.add(hoop(0.085, 0.085, 0.022, 16, 7), c, { p: [x, 0.655, 0.7] }); }
};
const waterJet: Build = ({ b, t }) => {
  b.add(lathe([[0.36, 0], [0.34, 0.08], [0, 0.09]], 18), C.stone); for (let i = 0; i < 6; i++) { const a = i * 1.05; facet(b, stone(i + 2, 7), ROCK[i % 3], { p: [Math.cos(a) * 0.33, 0, Math.sin(a) * 0.33], s: [0.09, 0.1, 0.08] }, 0.1); } b.box(0.14, 0.18, 0.22, W.blueDark, { p: [0, 0.16, -0.02] }); const n = new Kit(); n.add(lathe([[0.18, -0.2], [0.21, -0.14], [0.19, 0.12], [0.225, 0.22], [0.18, 0.23], [0.15, 0.1], [0.15, -0.18]], 20), W.yellow); n.add(lathe([[0.202, -0.06], [0.206, -0.04], [0.202, 0.04]], 20), W.red, { s: 1.03 }); for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU, c = Math.cos(a), s = Math.sin(a); n.sheet([[[0, 0.02, 0], [c * 0.145 - s * 0.05, 0.05, s * 0.145 + c * 0.05], [c * 0.145 + s * 0.05, -0.01, s * 0.145 - c * 0.05]]], W.cream); } egg(n, [0, 0.03, 0], 0.042, W.red, [0, 0, 0], 8, 5); paste(b, n, { p: [0, 0.33, 0.03], r: [Math.PI / 2, 0, 0] });
  many(b, Array.from({ length: 9 }, (_, i) => { const a = i * 2.4, q = 0.03 + (i / 9) * 0.1, e = orb(0.018 + (i % 3) * 0.008, 7, 4); e.translate(Math.cos(a) * q * 1.4, 0.32 + Math.sin(a) * q * 1.4, 0.29 + (i % 4) * 0.045); return e; }), '#E4F7FC'); void t;
};
/** The buttressed clay shell holds the food tubes above the loose foraging
 * apron. Openings occur at different heights for beaks, snouts and fingers. */
const termiteMound: Build = ({b}) => {
  const rand=seeded(359);
  b.add(lathe([[.458,0],[.41,.038],[.28,.069],[0,.077]],19,{wob:.05,seed:71}), '#B07C48');
  const clay=['#B65C32','#C66E3A','#C07642','#D88F51','#A65532'];
  const tower=(x:number,z:number,height:number,r:number,tone:number)=>{
    const g=lathe([[1.25,0],[1,.18],[.75,.338],[.69,.47],[.51,.61],[.51,.712],[.34,.796],[.28,.954],[.19,.989],[0,1]],
      10,{stagger:true,wob:.13,seed:Math.floor(200*height)});
    const p=g.attributes.position;
    for(let i=0;i<p.count;i++) {
      const y=p.getY(i);
      p.setX(i,p.getX(i)+Math.sin(y*6+x)*.12);
      p.setZ(i,p.getZ(i)+Math.cos(y*8)*.14);
    }
    g.computeVertexNormals();
    b.add(g,clay[tone],{p:[x,.01,z],s:[r,height,r],top:'#D98B51'});
  };
  tower(-.04,-.046,.765,.286,1);
  tower(.111,.065,.488,.184,2);
  tower(-.176,.085,.391,.155,4);
  for(let i=0;i<10;i++){
    const a=TAU*i/10,dx=Math.cos(a),dz=Math.sin(a),r=.232+rand()*.053,h=.182+rand()*.32;
    b.add(pipe([[dx*r*1.43,.021,dz*r*1.38],[dx*r,.117,dz*r],[dx*.156,h*.663,dz*.154],[dx*.066,h,dz*.066]],
      [.054,.079,.064,.031],7),clay[i%5]);
    if(i%2===0){
      const p:V3=[dx*(r+.079),.119,dz*(r+.079)];
      egg(b,p,[.041,.057,.035],'#8A4825',[0,-a,0],8,4);
      egg(b,[p[0]+dx*.016,.121,p[2]+dz*.016],[.038,.042,.025],CAVE,[0,-a,0],7,4);
    }
  }
  for(let i=0;i<24;i++){
    const a=i*2.399,r=.347+rand()*.106;
    b.add(stone(i+2,5,.21),i%3?clay[i%5]:'#8E623B',{p:[r*Math.cos(a),.012,r*Math.sin(a)],s:[.015+rand()*.041,.025+rand()*.069,.032]});
  }
  for(const [x,z] of [[.27,-.309],[-.279,.268],[-.39,-.113]])
    fern(b,x,.012,z,.103,5,Math.floor(x*750),['#BAAE53','#7E8A39']);
};

/** Crossbars around a single post keep the feeding points accessible on
 * all four sides, including a shorter ring for calves. */
const browseRack: Build = ({b}) => {
  const rand=seeded(702);
  log(b,[0,.003,0],[0,1.55,0],.077,WALNUT[1],10);
  for(let i=0;i<4;i++) {
    const a=i*TAU/4,dx=Math.cos(a),dz=Math.sin(a);
    log(b,[dx*.185,.008,dz*.185],[dx*.04,.335,dz*.04],.032,WALNUT[2]);
    for(let j=0;j<2;j++){
      const h=(j?1.412:.785)-.048*(i%2);
      const pt=(r:number,y:number,t=0):V3=>[dx*r-dz*t,h+y,dz*r+dx*t];
      log(b,pt(.04,0),pt(.336,0),.035,C.logLight);
      log(b,pt(.047,-.189),pt(.206,0),.021,WALNUT[1]);
      b.add(pipe([pt(.265,.032,-.047),pt(.286,-.165),pt(.265,.032,.047)],[.011,.013,.011],6),ROPE);
      for(let k=0;k<10;k++){
        const f=rand()-.5,dy=rand()*.13+.162;
        const root=pt(.28,-.092),tip=pt(.313+rand()*.079,-dy,f*.27);
        b.add(needle(root,tip,.008),'#786632');
        egg(b,tip,[.062,.104,.034],['#53782D','#6C9434','#85A641','#BCD45C'][k%4],[f,-a,-.15+rand()*.77],5,3);
      }
      for(let n=0;n<3;n++)b.add(hoop(.071,.071,.009,11,4),'#CCAB72',{p:[0,h-.044-.016*n,0],r:[Math.PI/2,0,0]});
    }
  }
};

const scentLog: Build = ({b}) => {
  const rand=seeded(217);
  b.add(lathe([[.384,0],[.359,.025],[0,.029]],14,{wob:.15,seed:33}), '#866342',{s:[1.14,1,.72]});
  // Hollow bark, broken limb and a deep shaded opening at either end.
  const wood=lathe([[.144,-.409],[.164,-.336],[.154,-.02],[.159,.327],[.132,.399],
    [.092,.387],[.095,.254],[.087,-.38],[.144,-.409]],14,{wob:.062,seed:251});
  b.add(wood,WALNUT[1],{p:[0,.164,0],r:[0,.072,-1.532]});
  for(const side of [-1,1]){
    b.add(hoop(.117,.117,.016,14,5),'#CD955A',{p:[side*.399,.164+side*.016,-side*.03],r:[0,1.49,0]});
    egg(b,[side*.347,.163+side*.016,-side*.026],[.035,.102,.102],CAVE);
  }
  for(let i=0;i<9;i++){
    const a=i*TAU/9,y=.154*Math.cos(a),z=.154*Math.sin(a);
    b.add(pipe([[-.389,.149+y,z+.029],[-.116,.163+y,z],[.138,.164+y,z-.015],[.371,.177+y,z-.026]],[.008,.016,.018,.005],5),i%2?WALNUT[0]:'#633F29');
  }
  log(b,[-.158,.222,.05],[-.227,.418,.147],.061);
  log(b,[.18,.201,-.04],[.301,.325,-.149],.04);
  for(let i=0;i<7;i++){
    const x=rand()*.347-.102;
    b.add(pipe([[x,.221,.143],[x-.033,.277,.109],[x-.038,.32,.028]],[.002,.007,.002],4),'#D5A364');
  }
  for(const [x,z] of [[.24,.233],[-.28,-.236],[.092,-.26]]) fern(b,x,.008,z,.172,6,81,['#749D42','#9BB64B']);
};

/** A low spool on a steel foot, with a padded bumper, a bright rope
 * and a small striped pennant visible above the grass. */
const reel:Build=({b})=>{
  b.add(lathe([[.334,-.023],[.357,.042],[.321,.079],[.173,.102],[0,.102]],14),C.steelDark);
  b.add(hoop(.324,.324,.051,16,6),C.rubber,{p:[0,.082,0],r:[Math.PI/2,0,0]});
  b.add(lathe([[.299,.092],[.306,.141],[.274,.177],[.184,.196],[.184,.329],[.262,.338],
    [.283,.38],[.242,.414],[.072,.421],[.06,.458],[0,.458]],16),W.red);
  for(let i=0;i<5;i++)b.add(hoop(.194+.014*Math.sin(i*2),.201,.022,18,5),
    i%3?C.gold:C.straw,{p:[0,.202+i*.029,0],r:[1.571,.04*Math.sin(i*4),0]});
  for(let i=0;i<6;i++){
    const u=Math.cos(i*TAU/6),v=Math.sin(i*TAU/6);
    b.add(disc(.021,.02,6),C.steel,{p:[.184*u,.417,.184*v]});
    b.add(rod([.099*u,.429,.099*v],[.166*u,.425,.166*v],.018,5),C.cream);
  }
  egg(b,[0,.451,0],[.079,.051,.079],C.rubber);
  b.add(rod([-.249,0,-.236],[-.249,.636,-.236],.022,7),C.steelDark);
  egg(b,[-.249,.637,-.236],.033,C.yellow);
  for(let i=0;i<3;i++){
    const v=i*.061;
    b.add(rod([-.248+v,.549+.02*Math.sin(i),-.238],[-.184+v,.564+.021*Math.sin(i+1),-.242+.018*i],
      .059-i*.014,4,.058-i*.016),i===1?C.cream:C.gold,{s:[1,1,.92]});
  }
  for(const u of [-1,1])fern(b,.26*u,.016,.234,.101,6,505+u,['#BBAA4A','#8E8B33']);
};

export const TOYS = { lure_reel:reel, termite_feeder:termiteMound, browse_rack:browseRack, scent_log:scentLog, lean_to: woodenShelter, rock_den: rockCave, heated_house: heatedHouse, nest_platform: treePlatform, great_barn: elephantHouse, toy_ball: bigBall, salt_lick: saltLick, scent_post: scratchingPost, float_toy: floatRing, hide_box: burrow, puzzle_feeder: treatBarrel, tire_swing: tireSwing, ice_block: iceBlock, basking_lamp: heatLamp, mud_wallow: mudBath, climbing_frame: climbingBars, current_jet: waterJet, hot_spring: hotSpring } satisfies Record<string, Build>;
