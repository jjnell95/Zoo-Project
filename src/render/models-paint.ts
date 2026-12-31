// Which parts of a building take the paint. The builders draw in the colors of `C`, and here is said, building by building, which of those colors are
// the main one and which the accent. The faces that wear them carry a mark, the shader swaps the color, and every copy of a shape still goes in one call.
// What `whole` keeps (the hot dog on the roof, ZOO over the gate) is never touched, nor are walls, stone and timber.
import * as THREE from 'three';
import { C, PLANK, SHINGLE, WALNUT, LOGS, deeper } from './models-parts.ts';
import { ROOF, LINEN } from './models-redwood.ts';
import { TILES, TRIM } from './models-workshop.ts';
import { ENAMEL, FRAME, RIM } from './models-signs.ts';
import { PAINTS, PAINT_IDS, stainable, type Painted, type Stained } from '../content/paints.ts';
import type { BarrierId, BuildingId, PaintId } from '../core/types.ts';
import { paintMark, roleOf, setPaint, toneOf } from './surface-tag.ts';

/** Shades of one color, the plainest first: the others keep their distance from it, lighter or darker, whatever they are painted. */
type Family = string | readonly string[];
interface Areas { main?: readonly Family[]; accent?: readonly Family[]; /** Faces with their middle here stay as they are: a sauce bottle is no awning. */ not?: (x: number, y: number, z: number, role: number) => boolean; /** Main faces with their middle here take the accent: frames and doors in the color of the roof. */ trim?: (x: number, y: number, z: number) => boolean }
const S = SHINGLE, REDS = [C.red, '#D9402F', '#CB3627', '#E44E3C', deeper('#D9402F', 0.74), C.redDark], BLUES = [C.blue, '#2F86CC', '#2878BB', '#3B94DA', deeper('#2F86CC', 0.74)];
const board = (c: string) => [c, deeper(c, 0.74)];
/** The counters of models-fair.ts and models-promenade.ts are all of a pattern. */
const counter = (c: string): Areas => ({ main: [board(c)], accent: [C.gold], not: (_x, y) => y > 0.42 && y < 0.6 }), kiosk = (c: string): Areas => ({ main: [c], accent: ['#235842'], not: (_x, y) => y > 0.54 && y < 0.63 });
const jade = '#16847D', forest = '#235842';

export const AREAS: Record<Painted, Areas> = {
  whale_watch:{main:['#185474'],accent:['#38B6BA']},
  predator_hide:{main:['#385E38'],accent:['#CC6732']},
  manta_gliders:{main:['#185474'],accent:[C.gold]},
  coconut_cafe:{main:['#137C71'],accent:['#EE6647']},
  balloon_safari: { main: ['#22547A', '#C03242'], accent: [C.gold] },
  wildlife_studio: { main:['#287C88'], accent:['#E7A54D'] },
  ranger_club: { main:['#386344'], accent:['#D4813E'] },
  cedar_terrace:{main:[ROOF],accent:[LINEN]},
  cedar_hide:{main:[ROOF],accent:[LINEN]},
  bench:{main:[C.greenDark]},
  lamp:{main:[C.greenDark]},
  drinking_fountain:{main:[C.stoneLight],accent:[C.gold]},
  viewing_blind:{main:[['#8FAE58','#7D9C4B','#A6B867','#C2AE5C','#5E7434']],accent:[C.cream]},
  valley_market:{main:['#B45037'],accent:['#E7AC4D']},
  spring_washrooms:{main:['#287375'],accent:['#ECC078']},
  orchid_court:{main:['#724835'],accent:['#AF67A0']},
  cloud_glasshouse:{main:['#296257'],accent:['#E4AF53']},
  tide_lab:{main:['#35798C'],accent:['#E98A58']},
  steppe_kitchen: { main:['#AF4938'], accent:['#397D7B'] },
  panda_buns: { main: ['#11776C'], accent: ['#C03242'] },
  track_lab: { main: ['#11776C'], accent: ['#E9A73E'] },
  orchard_cart: { main:['#D66D38'], accent:['#FFE2A4'] },
  trail_lodge: { main:[['#46604B','#384F40','#526E57']], accent:['#E2C286'] },
  forest_table: { main:[['#995644','#8C483B','#AC6452']], accent:['#E2C286'] },
  coral_nursery: { main:['#296A70'], accent:['#A2D4C9'] },
  fossil_gallery: { main:['#476365'], accent:['#C78947'] },
  refill_station: { main:['#296A70'], accent:['#A2D4C9'] },
  mist_arch: { main:['#296A70'], accent:['#A2D4C9'] },
  entrance: { main: [[C.green, '#57B34E'], REDS, BLUES], accent: [C.yellow], not: (x, y) => Math.abs(x) < 1.05 && y < 0.3 },
  snack_kiosk: { main: [REDS], accent: [C.yellow], not: (_x, y) => y > 0.385 && y < 0.55 },
  soda_fountain: { main: ['#3C97DB'] },
  popcorn_cart: { main: [[C.red, C.redDark]], accent: [C.yellow] },
  ice_cream_cart: { main: [['#F77FAE', '#F2A9C0', '#FFD3E1']], accent: [['#BFE8F5', '#D6F1FA', '#AFE0F0']] },
  cafeteria: { main: [S.red, C.red, '#7D2A1E', C.gold, C.green], not: (x, y, z) => Math.abs(x + 0.68) < 0.27 && y < 0.32 && Math.abs(z - 0.24) < 0.1, trim: (_x, y, z) => y < 0.9 && z < 0.3 },
  restroom: { main: [S.green] },
  picnic_table: { main: [[C.red, C.redDark]], accent: [C.yellow], not: (_x, y) => y < 0.6 },
  gift_shop: { main: [S.purple, '#4B2F73', C.purple], accent: [C.yellow], not: (x, y, z, role) => z > 0.5 && x > 0.6 || (role > 1 && y > 1.3) },
  balloon_cart: { main: [BLUES], accent: [C.yellow], not: (_x, y) => y > 0.4 },
  show_stadium: { main: [[C.blue, C.blueDark]], accent: [C.red, C.yellow] },
  carousel: { main: [C.red], accent: [C.blue, C.yellow] },
  education_pavilion: { main: [S.blue, '#1F4F78', C.blue], accent: [C.yellow] },
  info_booth: { main: [S.blue, '#1F4F78'], accent: [C.yellow], not: (_x, y) => y < 0.8 },
  overlook_deck: { main: [C.red], accent: [C.yellow] },
  bin: { main: [[C.green, C.greenDark]] },
  flag_pole: { main: [C.green], accent: [C.yellow], not: (_x, y) => y < 0.2 },
  ferris_wheel: { main: [C.red, C.teal, C.blue], accent: [C.yellow, C.orange, C.gold] },
  turtle_twirl: { main: [C.red, C.teal, C.blue], accent: [C.yellow, C.orange, C.gold] },
  playground: { main: [S.red], accent: [S.blue, C.yellow, C.orange] },
  splash_pad: { main: [C.red, C.blue], accent: [C.yellow, C.gold] },
  reef_tunnel: { main: [C.blueDark], accent: [C.gold], not: (_x, y) => y < 0.15 || y > 1.9 },
  fossil_pit: { main: [C.green, C.red], accent: [C.lime, C.orange], not: (_x, y) => y < 0.8 },
  butterfly_dome: { main: [C.pink, jade], accent: [C.gold], not: (_x, y) => y > 0.35 && y < 0.62 },
  touch_pool: { main: [C.teal, C.blue], not: (_x, y) => y > 0.325 && y < 0.4 },
  rainforest_cafe: { main: [[jade, '#16837C', '#0D7365'], [C.red, '#DF5031', '#CF412A']], not: (_x, y, z) => y < 0.6 || z < 0.25 },   // the drawn one, and the one from Blender
  pizza_stand: counter(C.red), pretzel_cart: counter(C.orange), lemonade: counter(C.lime), coffee: counter('#93432A'), photo_booth: counter(C.blue), face_paint: counter(C.purple), cotton_candy: counter(C.pink),
  gazebo: { main: [S.red], accent: ['#FFF1C4'] },
  family_room: { main: [S.blue], accent: [jade] },
  trail_sign: { main: [C.blue, C.green], accent: [C.red] },
  wildlife_express: { main: [C.red, C.blue, C.teal, C.green, S.red], accent: [C.yellow, C.orange, C.purple, C.gold] },
  petting_farm: { main: [[C.red, '#E85036', C.redDark]], accent: [C.yellow], not: (_x, y, z) => z > 1 && y < 0.9 },
  fossil_store: { main: [C.orange, S.green], accent: ['#266144'], not: (_x, y, z) => y < 0.4 && z > 0.6 },
  lighthouse: { main: [C.red], accent: [C.blueDark] },
  tree_house: { main: [C.orange], accent: [C.yellow, C.sky] },
  taco_truck: { main: [C.teal, C.red], accent: [C.yellow, '#1F5262'], not: (_x, y, z) => y > 0.62 && y < 0.76 && z > 0.38 },
  noodle_house: { main: [['#297973', '#397E79', forest]], accent: ['#EF5C23', C.redDark], not: (_x, y, z) => y < 0.35 && z > 0.8 },
  smoothie: kiosk('#DC3870'), fish_chips: kiosk(C.blue), safari_hats: kiosk(C.log), umbrella_cart: kiosk('#8E46B6'), sponsor: { main: [forest], trim: (_x, y, z) => z < -0.3 && y > 0.5 && y < 0.96 },
  picnic_pavilion: { main: [C.teal] },
  washrooms: { main: [[C.teal, '#3AA992', forest]] },
  swan_lake: { main: [C.red, C.teal, C.blue, C.purple], accent: [C.orange], not: (_x, y) => y > 0.6 },
  nursery: { main: [S.red], accent: [C.teal, C.redDark] },
  pan_mine: { main: [S.red] },
  encounter: { main: [forest], accent: [C.straw] },
  high_walk: { main: [C.orange], accent: [forest] },
  keeper_station: { main: [S.green], accent: [C.green] },
  vet_hospital: { main: [['#2BA8A2', '#22978F', '#39B7B0', '#12645F'], C.teal] },
  research_lab: { main: [C.blueDark] },
  compost: { main: [S.brown, '#4E331C'] },
  filtration_plant: { main: [S.blue, '#1F4F78', C.blue], accent: [C.sky], not: (_x, _y, z) => z > 0.24 },
  exhibit_sign: { main: [S.green], accent: [[FRAME, '#B98A54']] },
  welcome_arch: { main: [ENAMEL], accent: [RIM] },
};
const WOOD = [...LOGS, C.log, ...PLANK, ...WALNUT];
/** What a fence is painted on, from post to post. The gate keeps its own timber so that the way in still stands out. */
const STAINS: Record<Stained, readonly Family[]> = {
  panorama: [['#1B4851','#32636A']], porthole: [['#163844','#1E4F57','#2C676A']],
  reinforced_glass: [['#294A43','#416358']],
  chain_link: [C.greenDark], split_rail: [[LOGS[0], LOGS[1], C.logEnd]], stockade: [[...PLANK], [...WALNUT, C.logLight]], steel_mesh: [['#2F2E33', '#4A494F']], electric: ['#F1EFE8'],
  concrete_wall: [['#8CC653', '#5FA63F', '#3E8A35']], heavy_timber: [WOOD], glass_wall: [[C.logLight, C.log]], tank_glass: [[C.blue, C.blueDark], ['#235369', '#163C4C'], ['#4A8992', '#6899A0', '#729599']], rampart: [['#6D7A82', '#59656D', C.steelDark, '#8A959C']],
};
const DOOR = 0.36;

/* ------------------------------------------------------------------ marks */
const hexOf = new THREE.Color(), light = (hex: string) => { const c = hexOf.set(hex); return c.r * 0.3 + c.g * 0.59 + c.b * 0.11; };
const srgb = (v: number) => Math.round(255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055));
/** A color as it is written, 0xRRGGBB. Faces of one color come in runs, so the last answer is mostly the next. */
const written = (() => { let R = -1, G = -1, B = -1, last = 0; return (r: number, g: number, b: number) => { if (r !== R || g !== G || b !== B) { R = r; G = g; B = b; last = (srgb(r) << 16) | (srgb(g) << 8) | srgb(b); } return last; }; })();
function table(a: Pick<Areas, 'main' | 'accent'>): Map<number, number> {
  const m = new Map<number, number>();
  for (const [role, list] of [[1, a.main], [2, a.accent]] as const) for (const f of list ?? []) {
    const tones = typeof f === 'string' ? [f] : f, plain = light(tones[0]);
    for (const t of tones) { const k = parseInt(t.slice(1), 16); if (!m.has(k)) m.set(k, paintMark(role, Math.min(1.6, Math.max(0.45, light(t) / plain)))); }
  }
  return m;
}
/** One number for every face, or null where nothing takes paint. Reads the colors and leaves them alone. */
function marks(g: THREE.BufferGeometry, by: Map<number, number>, spared: (i: number, x: number, y: number, z: number, role: number) => boolean, trim?: Areas['trim']): Uint16Array | null {
  const p = g.attributes.position, c = g.attributes.color; if (!p || !c || !by.size) return null; const out = new Uint16Array(p.count / 3); let any = false;
  for (let i = 0; i < p.count; i += 3) {
    const v = by.get(written(c.getX(i), c.getY(i), c.getZ(i))); if (!v) continue;
    const mid = (k: 0 | 1 | 2) => (p.getComponent(i, k) + p.getComponent(i + 1, k) + p.getComponent(i + 2, k)) / 3, x = mid(0), y = mid(1), z = mid(2), role = roleOf(-v);
    if (spared(i, x, y, z, role)) continue;
    out[i / 3] = role === 1 && trim?.(x, y, z) ? v + paintMark(2, 0) - paintMark(1, 0) : v; any = true;
  }
  return any ? out : null;
}
const workshopPaint = table({ main: [TILES], accent: [TRIM] });
export const workshopMarks = (g: THREE.BufferGeometry) => marks(g, workshopPaint, () => false);
export function buildingMarks(id: BuildingId, g: THREE.BufferGeometry): Uint16Array | null {
  const a = (AREAS as Partial<Record<BuildingId, Areas>>)[id]; if (!a) return null; const keep = (g.userData.marks ?? []) as [number, number][];
  return marks(g, table(a), (i, x, y, z, role) => keep.some(([from, n]) => i >= from && i < from + n) || !!a.not?.(x, y, z, role), a.trim);
}
export function fenceMarks(id: BarrierId, gate: boolean, g: THREE.BufferGeometry): Uint16Array | null {
  return stainable(id) ? marks(g, table({ main: STAINS[id] }), (_i, x) => gate && Math.abs(x) < DOOR) : null;
}
/** Write the marks into the tags of a shape. */
export function tag(g: THREE.BufferGeometry, m: Uint16Array | null): void {
  if (!m) return; for (let t = 0; t < m.length; t++) if (m[t]) setPaint(g.attributes.aGlow, t * 3, m[t]);
}

/* ------------------------------------------------------------------ putting it on */
const linear = PAINT_IDS.map(id => new THREE.Color(PAINTS[id].hex));
/** A copy's tint, with the paints packed in: brightness, main, accent. From 2 up is a paint, 1 is the color it was built in. Without paint it is the plain gray it always was. */
export function wear(bright: number, main: PaintId | null | undefined, accent?: PaintId | null): [number, number, number] {
  return main || accent ? [bright, main ? 2 + PAINT_IDS.indexOf(main) : 1, accent ? 2 + PAINT_IDS.indexOf(accent) : 1] : [bright, bright, bright];
}
export const paintUniforms = { uPaint: { value: linear } };
export const PAINT_PARS = `uniform vec3 uPaint[${linear.length}];`;
/** After vInst is read and the tag is taken apart (surface-tag.ts), and before anything is lit. */
export const PAINT = /* glsl */`
{
  if (max(vInst.g, vInst.b) > 1.5) {
    if (paintRole > 0) {
      float can = paintRole == 1 ? vInst.g : vInst.b;
      if (can > 1.5) vColor.rgb = min(vec3(1.0), uPaint[int(can - 1.5)] * paintTone);
      else vColor.rgb = color;
    } else vColor.rgb = color;
    #ifdef USE_BATCHING
      vColor.rgb *= vInst.r;
    #endif
    vInst.gb = vInst.rr;
  }
}
`;
/** The same on paper: the colors of a shape as this coat leaves them, for portraits and ghosts. */
export function paintedColors(g: THREE.BufferGeometry, main: PaintId | null, accent: PaintId | null): THREE.BufferAttribute {
  const c = g.attributes.color, a = g.attributes.aGlow, out = Float32Array.from(c.array as Float32Array), on = [main, accent].map(p => (p ? linear[PAINT_IDS.indexOf(p)] : null));
  for (let i = 0; i < c.count; i++) { const v = a.getX(i), role = roleOf(v), p = role ? on[role - 1] : null; if (!p) continue; const k = toneOf(v); out[i * 3] = Math.min(1, p.r * k); out[i * 3 + 1] = Math.min(1, p.g * k); out[i * 3 + 2] = Math.min(1, p.b * k); }
  return new THREE.BufferAttribute(out, 3);
}
