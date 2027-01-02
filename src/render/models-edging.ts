// What runs along the sides of a path: half a tile of each, laid along x with the path on the +z side. Pieces meet end to end
// round every bend, so whatever sticks out at one end has room at the other.
import type { BufferGeometry } from 'three';
import type { EdgingId } from '../core/types.ts';
import type { Season } from './view-shade.ts';
import { seeded, upper, type V3 } from './models-util.ts';
import { Plant, ramp, shade } from './models-foliage.ts';
import type { Kit } from './kit.ts';

/** Length of a piece, and how far its middle lies outside the kerb. Rope stands on the paving itself. */
export const PIECE = 0.5, ASIDE: Record<EdgingId, number> = { stone: 0.005, timber: 0.02, flowers: 0.09, hedge: 0.08, rope: -0.04, flags: -0.032, lanterns: -0.04, lacquer:-.041 };
/** How much longer than its place a piece is laid. Thick ones would gape on the outside of a bend. */
export const LAP: Record<EdgingId, number> = { stone: 1.01, timber: 1.01, flowers: 1.05, hedge: 1.09, rope: 1, flags: 1, lanterns: 1, lacquer:1.01 };
/** Pieces that grow are leafy, bend in the wind and turn with the seasons. */
export const GROWS: ReadonlySet<EdgingId> = new Set(['flowers', 'hedge']);
/** Kinds of the same thing, so that a long run does not repeat itself. The second kind of rope is the post alone, for where a run begins. */
export const KINDS: Record<EdgingId, number> = { stone: 2, timber: 2, flowers: 3, hedge: 2, rope: 2, flags: 2, lanterns: 2, lacquer:2 };

const GREENS: Record<Season, [string, string, string]> = { spring: ['#A5D862', '#6DB445', '#3F8534'], summer: ['#8FCB55', '#5CA43C', '#357A2E'], autumn: ['#A3BF55', '#76963F', '#4E6B2E'], winter: ['#7DA65E', '#527F48', '#34593A'] };
const FLOWERS: [string, string, string][] = [['#F2433F', '#FFC928', '#FFFFFF'], ['#F78FB6', '#FFFFFF', '#8A4FCB'], ['#FFD43A', '#FF8A3D', '#FFF3C4']];

// Two additional draw variants for an untrimmed boardwalk over water.
// They share the rope spacing and add no paid border to the player's map.
export const PIER_RAIL=2,PIER_END=3;
function pier(k:Kit,end:boolean){
  const x=(end?1:-1)*PIECE/2,teal='#17515a',gold='#e3a554';
  k.box(.061,.58,.06,'#654535',{p:[x,.011,0],top:'#956943'});
  k.box(.075,.07,.074,teal,{p:[x,.026,0],top:gold});
  k.box(.072,.063,.072,teal,{p:[x,.266,0],top:gold});
  k.box(.078,.017,.078,gold,{p:[x,.303,0]});
  if(end)return;
  k.box(PIECE+.003,.048,.081,'#694932',{p:[0,.003,0],top:'#C49057'});
  k.box(PIECE+.003,.028,.053,'#895233',{p:[0,.277,0],top:'#E2AF72'});
  for(const y of [.114,.187]){
    k.tube([[-.25,y,0],[0,y-.021,0],[.25,y,0]],[.008,.008,.008],'#E6CF96',{seg:4});
  }
  k.box(.195,.035,.027,teal,{p:[0,.247,.012]});
  k.box(.153,.021,.013,'#ffdf8f',{p:[0,.246,.03]});
}
/** A dressed block with its top edges taken off. */
function block(k: Kit, x: number, l: number, h: number, d: number, side: string, top: string): void {
  const a = l / 2, b = d / 2, c = 0.014, y = h - c, low = (i: number, j: number, q: number, v: number): V3 => [x + i * (a - q), v, j * (b - q)], round: [number, number][] = [[-1, 1], [1, 1], [1, -1], [-1, -1]];
  const faces: V3[][] = [], bevel: V3[][] = []; round.forEach(([i, j], n) => { const [p, q] = round[(n + 1) % 4]; faces.push([low(i, j, 0, -0.02), low(p, q, 0, -0.02), low(p, q, 0, y), low(i, j, 0, y)]); bevel.push([low(i, j, 0, y), low(p, q, 0, y), low(p, q, c, h), low(i, j, c, h)]); });
  upper(k, faces, side); upper(k, bevel, top); upper(k, [round.map(([i, j]) => low(i, j, c, h))], top);
}

/** One piece, standing on y = 0. */
export function edgingModel(id: EdgingId, kind: number, season: Season): BufferGeometry {
  const k = new Plant(), r = seeded(kind * 31 + id.length * 7 + 3), T = GREENS[season];
  if(id==='rope'&&kind>=PIER_RAIL){
    pier(k,kind===PIER_END);
  } else if (id==='lacquer'){
    // A low handrail, with a glowing square inset under each cap.
    const x=kind?-PIECE/2:PIECE/2,red='#CA3823',gold='#F3B142',wood='#4C2929';
    k.box(.079,.154,.079,red,{p:[x,.077,0]});
    k.box(.093,.039,.093,wood,{p:[x,.017,0]});
    k.box(.073,.101,.073,red,{p:[x,.182,0]});
    k.box(.093,.019,.093,gold,{p:[x,.229,0]});
    k.box(.066,.046,.066,'#FFE48E',{p:[x,.263,0]});
    k.cyl(.017,.067,.029,wood,{p:[x,.286,0],top:gold,seg:6});
    if(!kind){
      k.box(.5,.032,.033,red,{p:[0,.079,0]});
      k.box(.5,.043,.059,red,{p:[0,.177,0],top:'#ED6544'});
      k.box(.5,.014,.043,wood,{p:[0,.205,0]});
      k.box(.028,.093,.029,red,{p:[0,.119,0]});
    }
  } else if (id === 'stone') {
    const at = kind ? [0.15, 0.19, 0.16] : [0.18, 0.15, 0.17], sides = ['#B7AF9F', '#A79F90', '#C2BAAA'], tops = ['#DDD6C6', '#CFC7B6', '#E6E0D2']; let x = -PIECE / 2;
    at.forEach((l, i) => { const q = (i + kind) % 3; block(k, x + l / 2, l - 0.012, 0.088 + (i % 2) * 0.008, 0.1, sides[q], tops[q]); x += l; });
  } else if (id === 'timber') {
    const bark = kind ? '#8A5C38' : '#94643E', cut = '#D9AC74', R = 0.044;
    k.tube([[-PIECE / 2 + 0.006, R * 0.92, 0], [PIECE / 2 - 0.006, R * 0.92, 0]], [R, R * 0.96], bark, { seg: 8 });
    for (const x of [-1, 1]) k.cyl(R * 0.7, R * 0.7, 0.004, cut, { seg: 8, p: [x * (PIECE / 2 - 0.005), R * 0.92, 0], r: [0, 0, -x * Math.PI / 2] });
    k.cyl(0.017, 0.02, 0.115, '#6E4628', { seg: 6, p: [kind ? 0.09 : -0.08, -0.01, -R - 0.006], top: cut });
  } else if (id === 'lanterns') {
    // A bronze curb runs between lanterns. Only the first piece of a tile carries one.
    block(k, 0, PIECE, .047, .075, '#27544F', '#CAA05C');
    if (kind === 0) {
      const band = (y:number, r:number, bottom:number, h:number, c:string) =>
        k.cyl(r, bottom, h, c, { seg:6, p:[0,y,0] });
      band(0,.042,.058,.136,'#254D49');
      band(.128,.061,.05,.024,'#DA9C47');
      band(.152,.056,.05,.094,'#FFDF86');
      band(.246,.03,.078,.044,'#2A5F58');
      band(.289,.012,.023,.021,'#F9BD53');
    }
  } else if (id === 'flags') {
    const x=(kind ? 1 : -1)*PIECE/2;
    k.cyl(.014,.023,.271,'#734A30',{seg:6,p:[x,0,0]});
    k.cyl(.016,.026,.033,'#FFBF36',{seg:6,p:[x,.27,0]});
    if (!kind) {
      const y=(x:number)=>.212+.041*(x/.25)**2;
      const pts:V3[] = [-.25,-.125,0,.125,.25].map(p=>[p,y(p),0]);
      k.tube(pts,pts.map(()=>.008),'#734A30',{seg:4});
      ['#DC4738','#FFC034','#0F9296','#FC713E'].forEach((c,i)=>{
        const a=(i-1.5)*.111, b=a-.051, d=a+.051;
        const flag:V3[]=[[b,y(b),0],[a,y(a)-.108,.022],[d,y(d),0]];
        upper(k, [flag,[...flag].reverse()], c);
      });
    }
  } else if (id === 'rope') {
    const x = (kind ? 1 : -1) * PIECE / 2, h = 0.235; k.cyl(0.021, 0.024, h, '#8D5F3A', { seg: 7, p: [x, -0.005, 0] }); k.cyl(0.012, 0.025, 0.018, '#C79762', { seg: 7, p: [x, h - 0.006, 0] });
    const pts: V3[] = [], n = 6; if (!kind) { for (let i = 0; i <= n; i++) { const t = i / n; pts.push([x + t * PIECE, h * 0.8 - 0.075 * 4 * t * (1 - t), 0]); } k.tube(pts, pts.map(() => 0.0105), '#E3CC9A', { seg: 5 }); }
    k.cyl(0.027, 0.027, 0.026, '#D2B77F', { seg: 7, p: [x, h * 0.8 - 0.014, 0] });
  } else if (id === 'hedge') {
    const a = PIECE / 2, b = 0.07, h = 0.205, q = 0.055; upper(k, [[[-a, 0, b], [a, 0, b], [a, h * 0.85, b], [-a, h * 0.85, b]], [[a, 0, -b], [-a, 0, -b], [-a, h * 0.85, -b], [a, h * 0.85, -b]]], T[2]);
    upper(k, [[[-a, h * 0.85, b], [a, h * 0.85, b], [a, h, q], [-a, h, q]], [[a, h * 0.85, -b], [-a, h * 0.85, -b], [-a, h, -q], [a, h, -q]], [[-a, h, q], [a, h, q], [a, h, -q], [-a, h, -q]]], T[1]);
    const tones: [string, string, string] = [T[0], T[1], T[2]];
    for (let i = 0; i < 7; i++) { const x = ((i + 0.5 + (r() - 0.5) * 0.4) / 7 - 0.5) * PIECE; k.bunch('small', [x, h, (i % 2 ? 1 : -1) * 0.028], 0.058, ramp(tones, 0.66 + (r() - 0.5) * 0.3), [0, 1, 0], Math.floor(r() * 8)); for (const s of [1, -1]) for (const y of [0.3, 0.78]) k.bunch('small', [x + 0.03, h * y, s * (b - 0.004)], 0.056, ramp(tones, 0.2 + y * 0.42 + (r() - 0.5) * 0.24), [0, 0.35, s], Math.floor(r() * 8)); }
    if (season === 'spring') for (let i = 0; i < 4; i++) star(k, [((i * 0.618 + 0.2) % 1 - 0.5) * PIECE * 0.9, h + 0.012, ((i * 0.38 + 0.3) % 1 - 0.5) * 0.1], 0.015, '#FFFFFF');
  } else {
    const tones: [string, string, string] = [T[0], T[1], T[2]]; for (let i = 0; i < 12; i++) { const x = ((i + 0.5) / 12 - 0.5) * PIECE, z = (i % 3 - 1) * 0.055; k.bunch('broad', [x, 0.06 + r() * 0.025, z], 0.075, shade(ramp(tones, 0.3 + r() * 0.5), 1), [(r() - 0.5) * 0.5, 1, z * 9], Math.floor(r() * 8)); }
    const set = season === 'winter' ? ['#FFFFFF', '#7BA35B', '#FFFFFF'] : FLOWERS[kind], many = season === 'winter' ? 3 : 11;
    for (let i = 0; i < many; i++) { const x = ((i + 0.5) / many - 0.5) * PIECE, z = ((i * 0.618) % 1 - 0.5) * 0.14, h = 0.13 + r() * 0.03 - Math.abs(z) * 0.4; star(k, [x, h, z], 0.036 + r() * 0.01, set[(i * 2 + (i % 4 ? 0 : 1)) % 3]); }
  }
  return id === 'hedge' ? k.grown(0.235, 0.34) : id === 'flowers' ? k.grown(season === 'winter' ? 0.13 : 0.165, 0.34) : k.build();
}
/** A flower seen from above: five petals round an eye, in seven triangles. */
function star(k: Plant, [x, y, z]: V3, r: number, color: string): void {
  const at = (t: number, q: number, up: number): V3 => [x + Math.cos(-t) * q, y + up, z + Math.sin(-t) * q], petals: V3[][] = [];
  for (let i = 0; i < 5; i++) { const t = (i / 5) * Math.PI * 2 + x * 40; petals.push([[x, y - 0.003, z], at(t - 0.5, r, 0), at(t, r * 1.12, 0.003), at(t + 0.5, r, 0)]); }
  upper(k, petals, color); const eye = color === '#FFC928' || color === '#FFD43A' ? '#B8551E' : '#FFC72E'; upper(k, [Array.from({ length: 4 }, (_, i) => at((i / 4) * Math.PI * 2, r * 0.34, 0.006))], eye);
}
