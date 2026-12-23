// Shared look of the world view: the season palette, one small noise texture, and the shader pieces every
// surface has in common (cloud shadow, wind, wear, screen-door fading).
import * as THREE from 'three';
import type { GameState } from '../core/types.ts';
import { TERRAIN_IDS, PATH_IDS } from '../content/ids.ts';
import { TERRAIN } from '../content/terrain.ts';
import { PATHS } from '../content/paths.ts';
import { hash2 } from '../core/rng.ts';
import { TICKS_PER_MONTH } from '../core/types.ts';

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
/** The scissor wobble applied to every terrain boundary. Same numbers as `warp` in GLSL. */
export function warp(x: number, y: number): [number, number] {
  return [
    x + (noiseAt(x * 0.93, y * 0.93, 0) - 0.5) * 0.42 + (noiseAt(x * 2.7 + 17, y * 2.7 + 17, 2) - 0.5) * 0.15,
    y + (noiseAt(x * 0.93, y * 0.93, 1) - 0.5) * 0.42 + (noiseAt(x * 2.7 + 17, y * 2.7 + 17, 3) - 0.5) * 0.15,
  ];
}
export const GLSL_NOISE = /* glsl */`
uniform sampler2D uNoise;
vec4 nz0(vec2 p){ return textureLod(uNoise, (p + 0.5) / 64.0, 0.0); }
vec4 nz(vec2 p){ return texture2D(uNoise, (p + 0.5) / 64.0); }
vec2 warp(vec2 p){ return p + (nz0(p * 0.93).xy - 0.5) * 0.42 + (nz0(p * 2.7 + 17.0).zw - 0.5) * 0.15; }
float hash1(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
`;

/* ------------------------------------------------------------------ seasons */
/** Months as a float, 0 = first of January, 12 = the next one. */
export const monthFloat = (s: GameState) => (((s.startMonth + s.tick / TICKS_PER_MONTH) % 12) + 12) % 12;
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
const SNOW: Record<GameState['climate'], [peak: number, half: number]> = { temperate: [0.4, 1.35], continental: [0.72, 1.9], coastal: [0.14, 0.9], arid: [0, 1], tropical: [0, 1] };
/** 0..1 how much of open ground lies under snow. Deepest in mid January. */
export function snowCover(m: number, climate: GameState['climate']): number {
  const [peak, half] = SNOW[climate], d = Math.abs((((m - 0.5 + 6) % 12) + 12) % 12 - 6);
  return peak * (1 - smooth(half * 0.55, half * 1.15, d));
}

type Turn = Partial<Record<Season, [color: string, amount: number]>>;
// How far each ground drifts from its catalogue colour. Summer is the reference.
const TURN: Partial<Record<string, Turn>> = {
  lawn: { spring: ['#9FCB5A', 0.55], autumn: ['#C0A94F', 0.5], winter: ['#A9AE86', 0.62] },
  savanna: { spring: ['#C9C062', 0.5], autumn: ['#D6A653', 0.45], winter: ['#CDBB84', 0.5] },
  prairie: { spring: ['#A6C058', 0.6], autumn: ['#CE9A4C', 0.55], winter: ['#BBAE7C', 0.6] },
  jungle: { spring: ['#568A46', 0.4], autumn: ['#5F7641', 0.35], winter: ['#5F7557', 0.4] },
  woodland: { spring: ['#8F9150', 0.45], autumn: ['#BC7A3C', 0.55], winter: ['#8C8064', 0.5] },
  taiga: { spring: ['#77895A', 0.4], autumn: ['#86794C', 0.4], winter: ['#7B8676', 0.45] },
  mud: { spring: ['#7D6A48', 0.4], winter: ['#83786A', 0.45] },
  redearth: { spring: ['#C1804F', 0.3], winter: ['#BD8462', 0.3] },
  sand: { winter: ['#DDD0AE', 0.35] },
  scree: { spring: ['#A3A78F', 0.3], winter: ['#ABADB0', 0.35] },
  fresh: { spring: ['#5CB6B0', 0.4], autumn: ['#5BA1A0', 0.4], winter: ['#7FB4BC', 0.5] },
  salt: { winter: ['#4C8FA3', 0.4] },
};
/** The plain field of colour the model stands on. */
const FIELD: Record<Season, string> = { winter: '#C9D6DE', spring: '#CFE2D2', summer: '#BFE3EA', autumn: '#EBD7B2' };
const MAX_T = 16, MAX_P = 8;
const lin = (h: string) => new THREE.Color(h);

export class Shade {
  readonly u = {
    uTime: { value: 0 }, uWind: { value: 1 }, uNoise: { value: null as THREE.Texture | null },
    uClouds: { value: 0.16 }, uMonthMix: { value: new THREE.Vector4() },        // winter spring summer autumn
    uLamp: { value: new THREE.Vector2(-1, 0) },                                // horizontal direction toward the key light
    uTerA: { value: Array.from({ length: MAX_T }, () => new THREE.Color()) }, uTerB: { value: Array.from({ length: MAX_T }, () => new THREE.Color()) },
    uPathC: { value: Array.from({ length: MAX_P }, () => new THREE.Color()) }, uPathE: { value: Array.from({ length: MAX_P }, () => new THREE.Color()) },
    uSnow: { value: 0 }, uPlain: { value: 0 }, uWear: { value: 0 },                                  // uWear 1 = barrier condition overlay
  };
  readonly field = new THREE.Color();
  private last = -1; private lastClimate = '';
  private readonly baseA = TERRAIN_IDS.map(t => lin(TERRAIN[t].color)); private readonly baseB = TERRAIN_IDS.map(t => lin(TERRAIN[t].colorB));
  private readonly turns = TERRAIN_IDS.map(t => SEASONS.map(s => { const x = TURN[t]?.[s]; return x ? { c: lin(x[0]), k: x[1] } : null; }));
  private readonly fields = SEASONS.map(s => lin(FIELD[s]));

  constructor() {
    const t = new THREE.DataTexture(noiseBytes(), N, N, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
    this.u.uNoise.value = t;
    const edge: Record<string, string> = { gravel: '#B79A74', asphalt: '#D3CFC6', brick: '#9C5640', terrazzo: '#C9A24A', boardwalk: '#86603F' };
    PATH_IDS.forEach((p, i) => { this.u.uPathC.value[i].copy(lin(PATHS[p].color)); this.u.uPathE.value[i].copy(lin(edge[p])); });
  }

  /** Recolour the land for the date. Cheap, and skipped until the date has moved a visible amount. */
  season(s: GameState): void {
    const m = monthFloat(s);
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
  }
  dispose(): void { this.u.uNoise.value?.dispose(); }
}

/* ------------------------------------------------------------------ material patching */
/** Drifting cloud shade: a multiplier on the key light only. */
export const GLSL_CLOUD = /* glsl */`
uniform float uTime; uniform float uClouds;
float cloudShade(vec2 p){
  vec2 q = p * 0.045 + vec2(uTime * 0.011, uTime * 0.006);
  float n = nz0(q).x * 0.62 + nz0(q * 2.3 + 9.0).y * 0.38;
  return 1.0 - uClouds * 2.0 * smoothstep(0.5, 0.66, n);
}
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
  normal?: string;                                    // may replace `normal`
  key: string;
  indoors?: boolean;                                  // no drifting cloud shade: the table and tray are in the room, not in the zoo
}
/** Extend a Lambert material with the shared pieces. `vWorld` is the world position in both stages. */
export function patch<M extends THREE.Material>(mat: M, shade: Shade, o: PatchOpts): M {
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, shade.u, o.uniforms ?? {});
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vWorld;\n${o.vertexPars ?? ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${o.vertexBegin ?? ''}`).replace('#include <project_vertex>', `#include <project_vertex>\n${WORLD_V}`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vWorld;\n${GLSL_NOISE}${GLSL_CLOUD}${o.fragmentPars ?? ''}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${o.color ?? ''}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${o.normal ?? ''}`)
      .replace('#include <aomap_fragment>', `#include <aomap_fragment>\n${o.indoors ? '' : 'reflectedLight.directDiffuse *= cloudShade(vWorld.xz);'}\n${o.light ?? ''}`);
  };
  mat.customProgramCacheKey = () => 'mm-' + o.key;
  return mat;
}
/** Wind for plants. `aSway` is 0 at the root and up to 1 at the tip. Needs the instance's place in the world, so it runs on `transformed` in model space. */
export const GLSL_SWAY_PARS = /* glsl */`
uniform float uTime; uniform float uWind; attribute float aSway;
`;
export const GLSL_SWAY = /* glsl */`
{
  #ifdef USE_INSTANCING
    vec3 sp = instanceMatrix[3].xyz;
  #else
    vec3 sp = vec3(0.0);
  #endif
  float ph = sp.x * 1.7 + sp.z * 2.3, gust = 0.65 + 0.35 * sin(uTime * 0.37 + sp.x * 0.13 + sp.z * 0.09);
  transformed.x += aSway * uWind * gust * (sin(uTime * 1.35 + ph) * 0.035 + sin(uTime * 3.1 + ph * 1.9 + transformed.y * 3.0) * 0.008);
  transformed.z += aSway * uWind * gust * (cos(uTime * 1.07 + ph) * 0.024);
}
`;
/** Per-instance tint (rgb) and state: integer part = condition 0..10, fraction = opacity 0..0.99. */
export const packState = (condition: number, opacity: number) => Math.round(Math.min(100, Math.max(0, condition)) / 10) + Math.min(0.99, Math.max(0, opacity));
