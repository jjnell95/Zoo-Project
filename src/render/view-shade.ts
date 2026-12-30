import { ATTENUATION } from './view-underwater.ts';
// Shared look of the world view: the season palette, one small noise texture, and the shader pieces every
// surface has in common (cloud shadow, wind, wear, screen-door fading).
import * as THREE from 'three';
import { CONTACT_PARS, PlantMotion } from './view-plant-motion.ts';
import type { GameState } from '../core/types.ts';
import { TERRAIN_IDS, PATH_IDS } from '../content/ids.ts';
import { TERRAIN } from '../content/terrain.ts';
import { PATHS } from '../content/paths.ts';
import { hash2 } from '../core/rng.ts';
import { TICKS_PER_DAY, TICKS_PER_MONTH } from '../core/types.ts';
import { GLSL_HAZE, GLSL_HAZE_PARS, hazeUniforms } from './view-haze.ts';
import { GLSL_AIR, GLSL_MOOD, GLSL_MOOD_KEEP, GLSL_MOOD_PARS, moodUniforms } from './view-mood.ts';

export type Season = 'winter' | 'spring' | 'summer' | 'autumn';
export const SEASONS: Season[] = ['winter', 'spring', 'summer', 'autumn'];

/* ------------------------------------------------------------------ noise, identical on CPU and GPU */
const N = 64;
let noiseData: Uint8Array | null = null;
function noiseBytes(): Uint8Array {
  if (noiseData) return noiseData;
  const d = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) for (let c = 0; c < 4; c++) d[(y * N + x) * 4 + c] = Math.floor(hash2(x, y, 71 + c * 13) * 256);
  return (noiseData = d);
}
/** Bilinear value noise, 0..1. Integer coordinates land on lattice points. Repeats every 64. */
export function noiseAt(x: number, y: number, c: number): number {
  const d = noiseBytes(), fx = Math.floor(x), fy = Math.floor(y), u = x - fx, v = y - fy;
  const at = (i: number, j: number) => d[((((fy + j) % N) + N) % N * N + (((fx + i) % N) + N) % N) * 4 + c] / 255;
  return (at(0, 0) * (1 - u) + at(1, 0) * u) * (1 - v) + (at(0, 1) * (1 - u) + at(1, 1) * u) * v;
}
/** The same noise eased between lattice points, so that a line drawn where it crosses a value bends and never kinks. `nzs` in GLSL. */
export function smoothNoiseAt(x: number, y: number, c: number): number {
  const fx = Math.floor(x), fy = Math.floor(y), u = x - fx, v = y - fy;
  return noiseAt(fx + u * u * (3 - 2 * u), fy + v * v * (3 - 2 * v), c);
}
/** The two swells of the wobble: how often each turns in a tile, how far it reaches from side to side, and where in the noise it reads. A broad one makes bays and
 *  points, the other bends them within a tile. They are gentle enough that the land is never folded over itself. */
const WARP: [turns: number, reach: number, from: number, channel: number][] = [[0.43, 0.54, 0, 0], [1.37, 0.24, 5, 2]];
/** The ragged edge of water: a ripple in where the bank falls, a few to the tile. It cannot fold, and leaves dry land dry and open water open. */
const FRAY: [turns: number, reach: number, from: number] = [3.7, 0.18, 17];
/** The furthest a straight bank is drawn from where the tiles put it. Under half a tile, so the middle of a tile of water beside it is always drawn wet. */
export const SHORE_REACH = WARP.reduce((t, o) => t + o[1] / 2, FRAY[1] / 2);
/** The wobble applied to every terrain boundary and shoreline. Same numbers as `warp` in GLSL, which is written from the same table. */
export function warp(x: number, y: number): [number, number] {
  let dx = 0, dy = 0;
  for (let k = 0; k < WARP.length; k++) {
    const [f, reach, from, c] = WARP[k]; let a = smoothNoiseAt(x * f + from, y * f + from, c), b = smoothNoiseAt(x * f + from, y * f + from, c + 1);
    if (!k) { a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b); }          // the broad swell spends more of its time far out
    dx += (a - 0.5) * reach; dy += (b - 0.5) * reach;
  }
  return [x + dx, y + dy];
}
/** How wet a place is drawn, from how wet the tiles make it (0 dry, 0.5 the bank, 1 open water). `fray` in GLSL. */
export function fray(wet: number, x: number, y: number): number {
  return wet <= 0 || wet >= 1 ? wet : wet + (smoothNoiseAt(x * FRAY[0] + FRAY[2], y * FRAY[0] + FRAY[2], 0) - 0.5) * FRAY[1] * 4 * wet * (1 - wet);
}
const glsl = (v: number) => (Number.isInteger(v) ? v.toFixed(1) : String(v));
export const GLSL_NOISE = /* glsl */`
uniform sampler2D uNoise;
vec4 nz0(vec2 p){ return textureLod(uNoise, (p + 0.5) / 64.0, 0.0); }
vec4 nz(vec2 p){ return texture2D(uNoise, (p + 0.5) / 64.0); }
vec4 nzs(vec2 p){ vec2 i = floor(p), f = p - i; return textureLod(uNoise, (i + f * f * (3.0 - 2.0 * f) + 0.5) / 64.0, 0.0); }
vec2 warp(vec2 p){ vec2 a = nzs(p * ${glsl(WARP[0][0])} + ${glsl(WARP[0][2])}).${'xyzw'.slice(WARP[0][3], WARP[0][3] + 2)}; return p + (a * a * (3.0 - 2.0 * a) - 0.5) * ${glsl(WARP[0][1])}${WARP.slice(1).map(o => ` + (nzs(p * ${glsl(o[0])} + ${glsl(o[2])}).${'xyzw'.slice(o[3], o[3] + 2)} - 0.5) * ${glsl(o[1])}`).join('')}; }
float fray(float wet, vec2 p){ return wet <= 0.0 || wet >= 1.0 ? wet : wet + (nzs(p * ${glsl(FRAY[0])} + ${glsl(FRAY[2])}).x - 0.5) * ${glsl(FRAY[1] * 4)} * wet * (1.0 - wet); }
float hash1(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
`;

/* ------------------------------------------------------------------ seasons */
/** Months as a float, 0 = first of January, 12 = the next one. */
export const monthFloat = (s: GameState, crowd = false) => {
  // In a busy park update seasonal terrain and foliage together every
  // two game days. The simulation and weather still use the actual tick.
  const tick = crowd ? s.tick - s.tick % (2 * TICKS_PER_DAY) : s.tick;
  return (((s.startMonth + tick / TICKS_PER_MONTH) % 12) + 12) % 12;
};
const smooth = (a: number, b: number, v: number) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Weight of each season, summing to 1, cross-fading over a month and a bit around each turn of the year. */
export function seasonWeights(m: number): Record<Season, number> {
  const w = (start: number) => { const d = (((m - start) % 12) + 12) % 12, e = 0.6; const x = d > 6.5 ? d - 12 : d; return smooth(-e, e, x) * (1 - smooth(3 - e, 3 + e, x)); };
  const r = { winter: w(11), spring: w(2), summer: w(5), autumn: w(8) }, t = r.winter + r.spring + r.summer + r.autumn;
  return { winter: r.winter / t, spring: r.spring / t, summer: r.summer / t, autumn: r.autumn / t };
}
/** The season a single plant shows. `lag` is a private delay in months, so a grove turns one tree at a time. */
export function plantSeason(m: number, climate: GameState['climate'], lag: number): Season {
  if (climate === 'tropical') return 'summer';
  const v = (((m + lag) % 12) + 12) % 12, s: Season = v >= 11 || v < 2 ? 'winter' : v < 5 ? 'spring' : v < 8 ? 'summer' : 'autumn';
  return climate === 'arid' && s === 'winter' ? 'autumn' : s;
}
const SWING: Record<GameState['climate'], number> = { temperate: 1, continental: 1.1, coastal: 0.7, arid: 0.35, tropical: 0.12 };
const SNOW: Record<GameState['climate'], [peak: number, half: number]> = { temperate: [0.72, 1.35], continental: [1, 1.9], coastal: [0.24, 0.9], arid: [0, 1], tropical: [0, 1] };
/** 0..1 how much of open ground lies under snow. Deepest in mid January. */
export function snowCover(m: number, climate: GameState['climate']): number {
  const [peak, half] = SNOW[climate], d = Math.abs((((m - 0.5 + 6) % 12) + 12) % 12 - 6);
  return peak * (1 - smooth(half * 0.55, half * 1.15, d));
}

type Turn = Partial<Record<Season, [color: string, amount: number]>>;
// How far each ground drifts from its catalogue colour. Summer is the reference.
const TURN: Partial<Record<string, Turn>> = {
  lawn: { spring: ['#A2DC55', 0.5], autumn: ['#BCC24E', 0.42], winter: ['#A9BF78', 0.45] },
  meadow: { spring: ['#B0E069', 0.35], autumn: ['#C19641', 0.28], winter: ['#A0B085', 0.47] },
  savanna: { spring: ['#DDCB5E', 0.45], autumn: ['#EBAE4C', 0.4], winter: ['#E3CB88', 0.4] },
  prairie: { spring: ['#B4D65A', 0.55], autumn: ['#DDA94A', 0.5], winter: ['#CFC184', 0.5] },
  jungle: { spring: ['#6DBB4C', 0.35], autumn: ['#7C9A48', 0.3], winter: ['#7A9A66', 0.3] },
  woodland: { spring: ['#A9A358', 0.4], autumn: ['#DB8A40', 0.5], winter: ['#A08F6E', 0.4] },
  taiga: { spring: ['#97A866', 0.35], autumn: ['#A9925A', 0.35], winter: ['#9AA08A', 0.35] },
  mud: { spring: ['#8E7448', 0.35], winter: ['#8E7F70', 0.35] },
  redearth: { spring: ['#D29058', 0.25], winter: ['#CD9474', 0.25] },
  sand: { winter: ['#EFE2BE', 0.3] },
  scree: { spring: ['#BAC0A8', 0.25], winter: ['#C2C6CC', 0.3] },
  fresh: { spring: ['#5CCFC6', 0.3], autumn: ['#5FBBC0', 0.3], winter: ['#8CC9DA', 0.4] },
  salt: { winter: ['#55A6C8', 0.3] },
  swamp: { spring: ['#70BF79', .26], autumn: ['#945A29', .31], winter: ['#598385', .44] },
  hummocks: { spring: ['#8BBD51', .47], autumn: ['#955626', .52], winter: ['#A08954', .49] },
  marsh: { spring: ['#95BE56', .5], autumn: ['#D88E37', .53], winter: ['#C27749', .45] },
  reed_channel: { autumn: ['#B28C52', .3], winter: ['#8AA8B9', .4] },
  redwood_duff:{spring:['#978449',.19],autumn:['#AD5834',.24],winter:['#8A7462',.39]},
  sorrel_bed:{spring:['#70AA42',.45],autumn:['#AE923E',.182],winter:['#819062',.328]},
  pasture:{spring:['#85AE41',.43],autumn:['#BE8B36',.32],winter:['#DFE8DE',.59]},
  tall_grass:{spring:['#90A543',.52],autumn:['#C57F33',.49],winter:['#D9CAB0',.61]},
  alpine_meadow:{spring:['#89AC4D',.39],autumn:['#BE833D',.51],winter:['#E7ECF0',.772]},
  feather_moss:{spring:['#8DA55C',.52],autumn:['#99874F',.3],winter:['#8F9980',.43]},
  bilberry_heath:{spring:['#93A64B',.46],autumn:['#A75136',.5],winter:['#ADA087',.47]},
  steppe:{spring:['#A4B36A',.46],autumn:['#D69B47',.41],winter:['#ECE5D8',.63]},
  lenga_floor:{spring:['#7DA050',.43],autumn:['#B43F1B',.55],winter:['#9C9080',.45]},
  oak_litter:{spring:['#909452',.46],autumn:['#B26024',.43],winter:['#887364',.42]},
  bluebell_wood:{spring:['#73A258',.3],autumn:['#CA8C40',.59],winter:['#958560',.58]},
  tundra: { spring: ['#83B262', .58], autumn: ['#BB402A', .61], winter: ['#CEBDAB', .48] },
};
/** The haze that the land fades into, far beyond the fence. */
const FIELD: Record<Season, string> = { winter: '#DDEAF3', spring: '#C4E4B4', summer: '#B5DCAE', autumn: '#DDD9A8' };
const MAX_T = TERRAIN_IDS.length, MAX_P = PATH_IDS.length;
/** Numbers that make up the look of the land on a day: two colours per ground, the field, snow, the season mix. */
const LOOK = MAX_T * 6 + 8;
/** Dots along each side of the picture of the sky. */
const SKY = 64;
const lin = (h: string) => new THREE.Color(h);

export class Shade {
  /** The part of `u` that the light of the zoo sets (view-mood.ts). */
  readonly mood = moodUniforms();
  readonly brush = new PlantMotion();
  readonly u = {
    ...this.brush.u,
    uBelow:{value:new THREE.Vector4(0,0,0,-1)},
    uTime: { value: 0 }, uWind: { value: 1 }, uNoise: { value: null as THREE.Texture | null },
    uSky: { value: null as THREE.DataTexture | null }, uSkyAt: { value: new THREE.Vector4(0, 0, 0.5, 0.5) }, uMonthMix: { value: new THREE.Vector4() },        // winter spring summer autumn
    uLamp: { value: new THREE.Vector2(-1, 0) },                                // horizontal direction toward the key light
    uTerA: { value: Array.from({ length: MAX_T }, () => new THREE.Color()) }, uTerB: { value: Array.from({ length: MAX_T }, () => new THREE.Color()) },
    uPathC: { value: Array.from({ length: MAX_P }, () => new THREE.Color()) }, uPathE: { value: Array.from({ length: MAX_P }, () => new THREE.Color()) },
    uSnow: { value: 0 }, uWet: { value: 0 }, uPlain: { value: 0 }, uWear: { value: 0 },                                  // uWear 1 = barrier condition overlay
    ...hazeUniforms(),                                                         // air behind the subject of the wildlife camera (view-haze.ts)
    ...this.mood,
  };
  readonly field = new THREE.Color();
  /** How deep the shade of a cloud is. */
  clouds = 0.16; private readonly sky = new Uint8Array(SKY * SKY).fill(255); private skyClock = Infinity; private skyFrom = [0, 0, 0, 0];
  /** Goes up whenever the land has changed colour by enough to see. */
  stamp = 0; private readonly shown = new Float32Array(LOOK * 2);
  private last = -1; private lastClimate = '';
  private readonly baseA = TERRAIN_IDS.map(t => lin(TERRAIN[t].color)); private readonly baseB = TERRAIN_IDS.map(t => lin(TERRAIN[t].colorB));
  private readonly turns = TERRAIN_IDS.map(t => SEASONS.map(s => { const x = TURN[t]?.[s]; return x ? { c: lin(x[0]), k: x[1] } : null; }));
  private readonly fields = SEASONS.map(s => lin(FIELD[s]));

  constructor() {
    const t = new THREE.DataTexture(noiseBytes(), N, N, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
    this.u.uNoise.value = t;
    const y = this.u.uSky.value = new THREE.DataTexture(this.sky, SKY, SKY, THREE.RedFormat); y.magFilter = y.minFilter = THREE.LinearFilter; y.needsUpdate = true;
    const edge: Record<string, string> = { gravel: '#B79A74', asphalt: '#D3CFC6', brick: '#9C5640', terrazzo: '#C9A24A', boardwalk: '#86603F', concrete: '#B8B1A3', cobblestone: '#857C6E', flagstones: '#57545B', terracotta: '#AD5937', seaglass: '#205F74', endgrain: '#6A4A2D', fossil_walk: '#A17243', paw_stones: '#A3633D', sunburst: '#186564', limestone:'#967B5F', hardwood:'#643C2A' };
    PATH_IDS.forEach((p, i) => { this.u.uPathC.value[i].copy(lin(PATHS[p].color)); this.u.uPathE.value[i].copy(lin(edge[p])); });
  }

  /** The sky reaches from tile (x,y) over w by h tiles. */
  under(x: number, y: number, w: number, h: number): void { this.skyFrom = [x, y, w, h]; this.skyClock = Infinity; const kx = 1 / w, ky = 1 / h; this.u.uSkyAt.value.set(kx * (SKY - 1) / SKY, ky * (SKY - 1) / SKY, -x * kx * (SKY - 1) / SKY + 0.5 / SKY, -y * ky * (SKY - 1) / SKY + 0.5 / SKY); }
  /** Let the clouds move on. They take four seconds to cross a tile, so a new picture every so often is plenty. */
  drift(dt: number): void {
    if ((this.skyClock += dt) < 0.1) return; this.skyClock = 0; const [x0, y0, w, h] = this.skyFrom, t = this.u.uTime.value, d = this.sky, k = 0.045, ox = t * 0.011, oy = t * 0.006;
    for (let j = 0; j < SKY; j++) for (let i = 0; i < SKY; i++) { const x = (x0 + (i / (SKY - 1)) * w) * k + ox, y = (y0 + (j / (SKY - 1)) * h) * k + oy, n = noiseAt(x, y, 0) * 0.62 + noiseAt(x * 2.3 + 9, y * 2.3 + 9, 1) * 0.38; d[j * SKY + i] = 255 * (1 - this.clouds * 2 * smooth(0.5, 0.66, n)) + 0.5; }
    this.u.uSky.value!.needsUpdate = true;
  }
  /** Recolour the land for the date. Cheap, and skipped until the date has moved a visible amount. */
  season(s: GameState, m = monthFloat(s)): void {
    if (Math.abs(m - this.last) < 0.01 && s.climate === this.lastClimate) return;
    this.last = m; this.lastClimate = s.climate;
    const w = seasonWeights(m), ws = [w.winter, w.spring, w.summer, w.autumn], k = SWING[s.climate];
    TERRAIN_IDS.forEach((_, i) => {
      const a = this.u.uTerA.value[i].copy(this.baseA[i]), b = this.u.uTerB.value[i].copy(this.baseB[i]), ratio = 0.9;
      for (let q = 0; q < 4; q++) { const t = this.turns[i][q]; if (!t || !ws[q]) continue; const f = Math.min(1, t.k * ws[q] * k); a.lerp(t.c, f); b.r += (t.c.r * ratio - b.r) * f; b.g += (t.c.g * ratio - b.g) * f; b.b += (t.c.b * ratio - b.b) * f; }
    });
    this.u.uSnow.value = snowCover(m, s.climate);
    this.u.uMonthMix.value.set(ws[0] * k, ws[1] * k, 1 - Math.min(1, (ws[0] + ws[1] + ws[3]) * k), ws[3] * k);
    this.field.setRGB(0, 0, 0); for (let q = 0; q < 4; q++) { this.field.r += this.fields[q].r * ws[q]; this.field.g += this.fields[q].g * ws[q]; this.field.b += this.fields[q].b * ws[q]; }
    if (k < 0.6) this.field.lerp(this.fields[s.climate === 'arid' ? 3 : 2], 1 - k);
    let n = 0, far = 0; const was = this.shown, see = (v: number) => { const r = Math.sqrt(Math.max(0, v)); far = Math.max(far, Math.abs(r - was[n])); was[n + LOOK] = r; n++; };
    for (const l of [this.u.uTerA.value, this.u.uTerB.value]) for (const c of l) { see(c.r); see(c.g); see(c.b); } see(this.field.r); see(this.field.g); see(this.field.b); see(this.u.uSnow.value ** 2); this.u.uMonthMix.value.toArray().forEach(v => see((v * 0.4) ** 2));
    if (far > 0.0035) { this.stamp++; was.copyWithin(0, LOOK, LOOK + n); }
  }
  dispose(): void { this.u.uNoise.value?.dispose(); this.u.uSky.value?.dispose(); }
}

/* ------------------------------------------------------------------ material patching */
/** Drifting cloud shade: a multiplier on the key light only, read from one small picture of the sky that `Shade.drift` keeps. */
export const GLSL_CLOUD = /* glsl */`
uniform float uTime; uniform sampler2D uSky; uniform vec4 uSkyAt;
`;
/** Project the same pattern of refracted light on the tank floor and the animals above it. */
export const GLSL_CAUSTIC = /* glsl */`
float caustic(vec2 p){
  // Bright filaments where two wave fronts meet. Fade before they alias.
  vec3 w = nz0(p * 1.2 + vec2(uTime * .08,uTime * .04)).xyz - .5;
  vec3 q = nz0(3.1*p + w.xy*.68 - vec2(.09,-.08)*uTime).xyz + w.yzx*.35;
  float d = min(q.x,min(q.y,q.z));
  float f = min(max(q.x,q.y),min(max(q.x,q.z),max(q.y,q.z))) - d;
  float flash = 1. - smoothstep(.0,.056, f);
  return (.33 + .52 * flash + .48*w.z + .20*w.y) * (1. - smoothstep(.025,.095,fwidth(p.x)));
}
`;
/** The soft edge of a lamp shadow: four filtered looks at the corners of a square that is turned a little, so that along the map's own axes they fall
 *  at four even steps. The edge comes out as smooth as from a dozen looks, with no grain and nothing to work out per pixel. */
const SOFT = /* glsl */`
#define getShadow slowShadow
#include <shadowmap_pars_fragment>
#undef getShadow
#if defined(USE_SHADOWMAP) && defined(SHADOWMAP_TYPE_PCF)
float getShadow(sampler2DShadow map, vec2 size, float strength, float bias, float radius, vec4 at){
  if (radius < 0.0) return 1.0;                  // the lamp throws none just now
  vec2 r = vec2(0.6, 0.2) * radius / size.x, off = abs(at.xy - 0.5); float z = at.z + bias;
  #ifdef ONE_LOOK
    return max(off.x, off.y) > 0.5 ? 1.0 : texture(map, vec3(at.xy, z));          // among leaves nobody sees how soft an edge is
  #endif
  if (radius < 2.0) return max(off.x, off.y) > 0.5 ? 1.0 : texture(map, vec3(at.xy, z));          // nor from far off
  return max(off.x, off.y) > 0.5 ? 1.0 : (texture(map, vec3(at.xy + r, z)) + texture(map, vec3(at.x - r.y, at.y + r.x, z)) + texture(map, vec3(at.xy - r, z)) + texture(map, vec3(at.x + r.y, at.y - r.x, z))) * 0.25;
}
#endif
`;
const WORLD_V = /* glsl */`
  vec4 vw = vec4(transformed, 1.0);
  #ifdef USE_BATCHING
    vw = batchingMatrix * vw;
  #endif
  #ifdef USE_INSTANCING
    vw = instanceMatrix * vw;
  #endif
  vWorld = (modelMatrix * vw).xyz;
`;
export interface PatchOpts {
  uniforms?: Record<string, THREE.IUniform>;
  vertexPars?: string; vertexBegin?: string;          // vertexBegin runs after begin_vertex and may move `transformed`
  fragmentPars?: string; color?: string; light?: string; // color runs after color_fragment (diffuseColor), light after the lights (reflectedLight, uses `key`)
  vertexNormal?: string;                              // runs on objectNormal before transformation to view space
  normal?: string;                                    // may replace `normal`
  key: string;
  byWater?: boolean;                                // geometry worth reflecting in open water
  finish?: string;                                  // additions already in scene light, before display mapping
  indoors?: boolean;                                  // no drifting cloud shade: for blocks shown in the interface
}
/** Extend a Lambert material with the shared pieces. `vWorld` is the world position in both stages. */
export function patch<M extends THREE.Material>(mat: M, shade: Shade, o: PatchOpts): M {
  if (o.byWater) mat.userData.byWater = true;
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, shade.u, o.uniforms ?? {});
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vWorld;\n${o.vertexPars ?? ''}`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\n${o.vertexNormal ?? ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${o.vertexBegin ?? ''}`).replace('#include <project_vertex>', `#include <project_vertex>\n${WORLD_V}`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vWorld;\n${GLSL_NOISE}${GLSL_CLOUD}${GLSL_HAZE_PARS}${GLSL_MOOD_PARS}uniform vec4 uBelow; uniform float uWet;\n${o.fragmentPars ?? ''}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${o.color ?? ''}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${o.normal ?? ''}`)
      .replace('#include <aomap_fragment>', `#include <aomap_fragment>\n${o.indoors ? '' : 'reflectedLight.directDiffuse *= texture2D(uSky, vWorld.xz * uSkyAt.xy + uSkyAt.zw).r;'}\n${GLSL_MOOD_KEEP}\n${o.light ?? ''}\n${GLSL_MOOD}`)
      .replace('#include <shadowmap_pars_fragment>', SOFT).replace('#include <opaque_fragment>', `#include <opaque_fragment>\n${GLSL_HAZE}${GLSL_AIR}\n${ATTENUATION}\n${o.finish ?? ''}`);
  };
  mat.customProgramCacheKey = () => 'mm-' + o.key;
  return mat;
}
/** Wind for plants. `aSway` is 0 at the root and up to 1 at the tip. A breath of wind every so often crosses the zoo from the west: crowns lean with it one after
 *  another, and tremble while it lasts. Plants stand turned every way, so the lean is worked out in the world and brought back into the plant's own space. */
export const GLSL_SWAY_PARS = /* glsl */`
uniform float uTime; uniform float uWind; attribute float aSway;
${CONTACT_PARS}
`;
export const GLSL_SWAY = /* glsl */`
if (aSway > 0. && (uWind > 0.0 || uTouchCount > 0)) {
  #ifdef USE_INSTANCING
    mat3 sm = mat3(instanceMatrix); vec3 sp = instanceMatrix[3].xyz;
  #else
    mat3 sm = mat3(1.0); vec3 sp = vec3(0.0);
  #endif
  float ph = sp.x * 1.7 + sp.z * 2.3, gust = smoothstep(0.05, 0.85, sin(uTime * 0.8 - sp.x * 0.34 - sp.z * 0.13) * 0.6 + sin(uTime * 0.31 - sp.x * 0.11 + 1.3) * 0.4);
  vec3 lean = vec3(gust * 0.062 + sin(uTime * 1.35 + ph) * (0.018 + 0.022 * gust) + sin(uTime * 5.3 + ph * 1.9 + transformed.y * 5.0) * 0.012 * gust, 0.0, gust * 0.022 + cos(uTime * 1.07 + ph) * (0.014 + 0.016 * gust));
  float scale2=max(.001,dot(sm[0],sm[0]));
  transformed += aSway * uWind * vec3(dot(sm[0], lean), 0.0, dot(sm[2], lean)) / scale2;
  if(uTouchCount>0){
    vec3 part=brushPast(sp+sm*position);
    transformed+=min(aSway,1.4)*vec3(dot(sm[0],part)*.24,dot(sm[1],part)*.113,dot(sm[2],part)*.24)/scale2;
  }
}
`;
/** Per-instance tint (rgb) and state: integer part = condition 0..10, fraction = opacity 0..0.99. */
export const packState = (condition: number, opacity: number) => Math.round(Math.min(100, Math.max(0, condition)) / 10) + Math.min(0.99, Math.max(0, opacity));
