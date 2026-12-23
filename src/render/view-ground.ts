// The land: chunked soil and paths, the cut-away edge of the model, its tray and the tabletop. What the ground looks like is worked
// out by one long shader, `PAINT`, which runs only when a square of view-sheet.ts is painted. What is drawn every frame is that paint under the light.
import * as THREE from 'three';
import type { Sim } from '../core/types.ts';
import { TERRAIN_IDS } from '../content/ids.ts';
import { hash2 } from '../core/rng.ts';
import { groundY } from '../core/grid.ts';
import { Kit } from './kit.ts';
import { Shade, patch, GLSL_NOISE, GLSL_SWAY_PARS, noiseAt } from './view-shade.ts';
import { GLSL_SHEET, Sheet } from './view-sheet.ts';
import { shadowOnly } from './view-light.ts';
import { APRON, CHUNK, PATH_RISE, STREET, outerTerrain, outerY, Tris, buildChunk, shoreDistance, commonLevel, levelY, reliefY, ditches, nearWater, waterness, WATER_DROP, WATER_ID, type Relief } from './view-relief.ts';

// Which paper lies on top where two grounds meet.
const LAYER: Record<string, number> = { fresh: 0, salt: 0, mud: 1, reef: 2, sand: 2, redearth: 3, scree: 4, woodland: 5, taiga: 6, savanna: 7, prairie: 8, lawn: 9, jungle: 10, snow: 11 };

/** Reads the tile texture and decides, per pixel, which ground is showing. Shared with the pond surface. */
export const GLSL_TILES = /* glsl */`
uniform sampler2D uTiles; uniform vec2 uSize; uniform float uPad;                // uPad: tiles of outside land stored round the map
struct Cell { int a; int b; float m; float wet; float shore; float mown; };
Cell cellAt(vec2 p) {
  vec2 q = p - 0.5 + uPad, i = floor(q), f = q - i, hi = uSize + uPad * 2.0 - 1.0;
  ivec2 c0 = ivec2(clamp(i, vec2(0.0), hi)), c1 = ivec2(clamp(i + 1.0, vec2(0.0), hi));
  vec4 t0 = texelFetch(uTiles, c0, 0), t1 = texelFetch(uTiles, ivec2(c1.x, c0.y), 0), t2 = texelFetch(uTiles, ivec2(c0.x, c1.y), 0), t3 = texelFetch(uTiles, c1, 0);
  vec4 w = vec4((1.0 - f.x) * (1.0 - f.y), f.x * (1.0 - f.y), (1.0 - f.x) * f.y, f.x * f.y);
  ivec4 id = ivec4(vec4(t0.r, t1.r, t2.r, t3.r) * 255.0 + 0.5);
  ivec4 fl = ivec4(vec4(t0.g, t1.g, t2.g, t3.g) * 255.0 + 0.5);
  vec4 pond = vec4(greaterThanEqual(id, ivec4(12))) * vec4(equal(fl & 2, ivec4(0)));
  vec4 s = vec4(dot(w, vec4(equal(id, ivec4(id.x)))), dot(w, vec4(equal(id, ivec4(id.y)))), dot(w, vec4(equal(id, ivec4(id.z)))), dot(w, vec4(equal(id, ivec4(id.w)))));
  Cell c; c.a = id.x; float best = s.x;
  if (s.y > best) { best = s.y; c.a = id.y; } if (s.z > best) { best = s.z; c.a = id.z; } if (s.w > best) { best = s.w; c.a = id.w; }
  c.b = c.a; float next = 0.0;
  if (id.x != c.a && s.x > next) { next = s.x; c.b = id.x; } if (id.y != c.a && s.y > next) { next = s.y; c.b = id.y; }
  if (id.z != c.a && s.z > next) { next = s.z; c.b = id.z; } if (id.w != c.a && s.w > next) { next = s.w; c.b = id.w; }
  c.mown = dot(w, vec4((fl >> 3) & 7)) / 7.0; c.m = best - next; c.wet = dot(w, pond); c.shore = dot(w, vec4(t0.b, t1.b, t2.b, t3.b)) * 7.96875;
  return c;
}
`;

const PARS = /* glsl */`
${GLSL_TILES}
uniform vec3 uTerA[16]; uniform vec3 uTerB[16]; uniform vec3 uPathC[8]; uniform vec3 uPathE[8];
uniform float uSnow; uniform float uPlain; uniform vec4 uMonthMix; uniform vec2 uLamp; uniform float uGrid; uniform vec3 uField;
varying vec3 vWorld; flat varying ivec2 vKind; varying float vTone; varying float vAux;
const float LAYER[14] = float[14](${TERRAIN_IDS.map(t => LAYER[t].toFixed(1)).join(', ')});
float cut(float v, float fw){ return smoothstep(-fw, fw, v); }
float ln(float d, float w, float fw){ return (1.0 - smoothstep(w - fw, w + fw, abs(d))) * min(1.0, w / fw + 0.25); }
bool isWater(int id){ return id >= 12; }
// How each ground is worked: broad drift between its two tones, grass drawn in strokes, litter of leaves or stones, and worn ground showing through.
const vec4 SKIN[14] = vec4[14](vec4(0.55, 0.5, 0.0, 0.0), vec4(0.42, 1.0, 0.0, 0.34), vec4(0.45, 0.9, 0.0, 0.14), vec4(0.8, 0.0, 0.9, 0.0), vec4(0.7, 0.0, 1.0, 0.0), vec4(0.7, 0.0, 0.9, 0.0), vec4(0.6, 0.0, 0.12, 0.0), vec4(0.7, 0.0, 0.45, 0.35), vec4(0.6, 0.0, 1.1, 0.0), vec4(0.7, 0.0, 0.0, 0.0), vec4(0.7, 0.0, 0.3, 0.6), vec4(0.6, 0.0, 0.9, 0.0), vec4(0.0), vec4(0.0));
/* lo: broad noise, mid: at arm's length, st: drawn out into blades. near: 1 close to, 0 where detail would only shimmer. */
vec3 soil(int id, vec2 p, vec4 lo, vec4 mid, float st, float litter, Cell c, float near, float fw){
  if (isWater(id)) return mix(vec3(0.72, 0.62, 0.44), mix(uTerB[id], vec3(0.10, 0.22, 0.24), 0.35), clamp((c.shore - 0.55) * 0.9, 0.0, 1.0));
  vec4 k = SKIN[id]; vec3 a = uTerA[id], b = uTerB[id];
  float drift = smoothstep(0.26, 0.74, lo.x * 0.62 + lo.y * 0.24 + mid.x * 0.14), grass = k.y;
  vec3 g = mix(a * 1.02, b * 0.98, drift * k.x + 0.12);
  if (id == 0) {                                    // lawn: mown in stripes round the walks, left to grow elsewhere
    float cut = smoothstep(0.2, 0.75, c.mown), side = abs(fract(p.y * 0.5) - 0.5) * 2.0, band = smoothstep(-0.5, 0.5, (side - 0.5) / max(fw * 1.4, 0.012));
    vec3 lawn = mix(a, b, 0.3 + drift * 0.16) * (0.93 + 0.14 * band), wild = mix(g, g * vec3(1.06, 0.98, 0.80), 0.75) * (0.97 + 0.05 * lo.z);
    g = mix(wild, lawn, cut); grass *= 1.0 - cut * 0.8;
  }
  if (id == 4 || id == 5) {                         // moss, ferns and seedlings between the litter, least of it in autumn
    float moss = smoothstep(0.32, 0.66, lo.z * 0.5 + mid.y * 0.5); vec3 fern = id == 4 ? vec3(0.185, 0.245, 0.075) : vec3(0.125, 0.190, 0.080);
    g = mix(g * 1.08, fern * (0.92 + 0.2 * mid.x), (id == 4 ? 0.30 + 0.45 * moss : 0.12 + 0.35 * moss) * (1.0 - uSnow) * (1.0 - 0.45 * uMonthMix.w));
  }
  if (id == 3) g = mix(g * 1.34, vec3(0.115, 0.150, 0.045), 0.22);        // dappled, so that dark coats still show on it
  if (id == 6) g *= 1.0 + 0.045 * near * sin((p.x * 0.8 + p.y * 1.7 + mid.x * 1.5 + lo.y * 3.0) * 11.0);   // wind ripples
  if (id == 9) g *= mix(vec3(1.0), vec3(0.90, 0.945, 0.985), smoothstep(0.5, 0.66, lo.y * 0.5 + mid.y * 0.5));
  g *= 1.0 + near * grass * (0.11 * smoothstep(0.62, 0.8, st) - 0.15 * smoothstep(0.42, 0.24, st));
  g = mix(g, b * 0.80, k.w * 0.5 * smoothstep(0.60, 0.74, lo.w * 0.55 + mid.z * 0.45));
  return g * (1.0 + near * k.z * litter);
}
// Small diamonds of paper: fallen leaves in autumn, flowers in spring.
vec4 flecks(vec2 p, int id, float fw){
  if (fw > 0.07) return vec4(0.0);
  float green = (id == 0 || id == 2) ? 1.0 : 0.0, wood = (id == 4 || id == 0) ? 1.0 : (id == 5 || id == 3) ? 0.4 : 0.0;
  vec2 g = p / 0.21, c = floor(g); float h = hash1(c), k = hash1(c + 41.0);
  float chance = green * uMonthMix.y * 0.13 + green * uMonthMix.z * 0.045 + wood * uMonthMix.w * 0.22;
  h /= pow(nz0(p * 0.26 + 3.0).y, 3.0) * 6.0 + 0.04; if (h > chance) return vec4(0.0);
  vec2 d = (fract(g) - 0.5 - (vec2(hash1(c + 7.0), hash1(c + 13.0)) - 0.5) * 0.5) * 0.21;
  float r = 0.016 + 0.014 * k, a = 1.0 - smoothstep(r - fw * 0.7, r + fw * 0.7, abs(d.x) + abs(d.y) * (0.7 + k * 0.6));
  vec3 leaf = k < 0.35 ? vec3(0.62, 0.20, 0.06) : k < 0.7 ? vec3(0.80, 0.42, 0.08) : vec3(0.72, 0.55, 0.12);
  vec3 bloom = k < 0.5 ? vec3(0.95, 0.94, 0.88) : k < 0.8 ? vec3(0.85, 0.66, 0.10) : vec3(0.80, 0.28, 0.38);
  return vec4(uMonthMix.w > 0.3 ? leaf : bloom, a * 0.9);
}
vec3 paving(int id, vec2 p, float acrossX, float fw, vec3 base){
  float near = 1.0 - smoothstep(0.02, 0.075, fw);
  if (id == 0) {                                    // pea gravel: scattered pale and dark stones
    vec2 g = p / 0.055; vec2 c = floor(g); float h = hash1(c), r = length(fract(g) - 0.5 - (vec2(h, hash1(c + 3.0)) - 0.5) * 0.4);
    float s = (1.0 - smoothstep(0.26, 0.42, r)) * near;
    vec3 col = base * (0.97 + 0.05 * cut(nz(p * 0.7).x - 0.52, fwidth(p.x) * 0.5));
    return mix(col, base * (h < 0.45 ? 0.82 : h < 0.75 ? 1.12 : 0.95), s * 0.75);
  }
  if (id == 1) {                                    // asphalt: patched, with pale expansion joints
    float t = cut(nz(p * 0.55 + 3.0).y - 0.55, 0.02);
    vec3 col = base * (0.98 + 0.05 * t); vec2 j = abs(fract(p * 0.5 + 0.5) - 0.5) * 2.0;
    float h = hash1(floor(p / 0.035));
    col *= 1.0 + (h - 0.5) * 0.14 * near;
    return mix(col, vec3(0.62, 0.60, 0.58), max(ln(j.x, 0.02, fw), ln(j.y, 0.02, fw)) * 0.7);
  }
  if (id == 2) {                                    // herringbone
    const float u = 0.125; vec2 c = floor(p / u), f = p / u - c; float k = mod(c.x - c.y, 4.0); vec2 q, o, size;
    if (k < 1.0) { q = f; o = c; size = vec2(2.0, 1.0); } else if (k < 2.0) { q = f + vec2(1.0, 0.0); o = c - vec2(1.0, 0.0); size = vec2(2.0, 1.0); }
    else if (k > 2.5) { q = f; o = c; size = vec2(1.0, 2.0); } else { q = f + vec2(0.0, 1.0); o = c - vec2(0.0, 1.0); size = vec2(1.0, 2.0); }
    vec2 e = min(q, size - q) * u; float h = hash1(o), gap = 1.0 - smoothstep(0.004, 0.004 + fw, min(e.x, e.y));
    vec3 col = base * (0.86 + 0.26 * h * near + 0.13 * (1.0 - near)); if (size.x > 1.5) col *= 0.94;
    return mix(col, vec3(0.70, 0.52, 0.40), gap * 0.55 * near);
  }
  if (id == 3) {                                    // terrazzo: chips in cream, brass strips on the tile lines
    vec3 col = base; 
    for (int k = 0; k < 2; k++) {
      float s = k == 0 ? 0.115 : 0.07; vec2 g = p / s + float(k) * 5.3, c = floor(g); float h = hash1(c + float(k) * 19.0), a = hash1(c + 5.0) * 6.283;
      vec2 d = fract(g) - 0.5 - (vec2(hash1(c + 11.0), hash1(c + 23.0)) - 0.5) * 0.45; d = mat2(cos(a), sin(a), -sin(a), cos(a)) * d;
      float r = max(abs(d.x) * 1.2 + d.y * 0.4, abs(d.y) + abs(d.x) * 0.35), size = 0.13 + 0.16 * hash1(c + 31.0);
      float m = (1.0 - smoothstep(size - fw / s * 0.6, size + fw / s * 0.6, r)) * step(h, 0.82) * near;
      vec3 chip = h < 0.16 ? vec3(0.76, 0.24, 0.30) : h < 0.34 ? vec3(0.09, 0.36, 0.36) : h < 0.46 ? vec3(0.78, 0.62, 0.12) : h < 0.6 ? vec3(0.17, 0.10, 0.18) : h < 0.72 ? vec3(0.52, 0.42, 0.34) : vec3(0.98);
      col = mix(col, mix(chip, base, 0.25), m);
    }
    vec2 j = abs(fract(p + 0.5) - 0.5);
    return mix(col, vec3(0.62, 0.42, 0.12), max(ln(j.x, 0.011, fw), ln(j.y, 0.011, fw)) * 0.85);
  }
  vec2 b = acrossX > 0.5 ? p.yx : p;                // boardwalk: planks across the way you walk
  const float w = 0.1429; float n = floor(b.x / w), h = hash1(vec2(n, floor(b.y * 0.5 + hash1(vec2(n, 2.0))))), e = min(fract(b.x / w), 1.0 - fract(b.x / w)) * w;
  vec3 col = base * (0.86 + 0.24 * h);
  float grain = nz(vec2(b.x * 14.0, b.y * 1.6)).x; col *= 1.0 + (grain - 0.5) * 0.16 * near;
  vec2 nail = vec2(fract(b.x / w) - 0.5, abs(fract(b.y) - 0.5) - 0.36) * vec2(w, 1.0);
  col = mix(col, vec3(0.16, 0.09, 0.06), (1.0 - smoothstep(0.006, 0.006 + fw, length(nail))) * near * 0.7);
  return mix(col, base * 0.36, ln(e, 0.007, fw) * 0.9);
}
`;

const PAINT = /* glsl */`
${GLSL_NOISE}${PARS}
void main(){
vec2 gp = vWorld.xz; float fw = max(length(vec2(fwidth(gp.x), fwidth(gp.y))) * 0.6, 1e-4);
ivec2 gt = ivec2(clamp(floor(gp + uPad), vec2(0.0), uSize + uPad * 2.0 - 1.0)); vec4 gd = texelFetch(uTiles, gt, 0); int flags = int(gd.g * 255.0 + 0.5);
float inTank = 0.0; vec3 g;
if (vKind.x == 0) {
  vec2 q = warp(gp); Cell c = cellAt(q); bool tankFloor = (flags & 2) != 0;
  vec4 n1 = nz(gp * 0.17), n2 = nz(gp * 0.92 + 11.0); float close = 1.0 - smoothstep(0.045, 0.11, fw);
  vec2 lean = vec2(gp.x * 0.91 + gp.y * 0.42, gp.y * 0.91 - gp.x * 0.42); float blades = nz(vec2(lean.x * 9.0 + n2.x * 2.0, lean.y * 2.4)).z;
  // Fallen leaves, chips and pebbles: little turned diamonds, some lighter and some darker than what they lie on.
  float litter = 0.0; if (close > 0.0 && uPlain < 0.5) { vec2 lg = gp / 0.19, lc = floor(lg); float h = hash1(lc), t = hash1(lc + 17.0) * 3.14; vec2 d = fract(lg) - 0.5 - (vec2(hash1(lc + 5.0), hash1(lc + 29.0)) - 0.5) * 0.4; d = vec2(d.x * cos(t) - d.y * sin(t), d.x * sin(t) + d.y * cos(t)); float r = abs(d.x) + abs(d.y) * 1.7; litter = (1.0 - smoothstep(0.30, 0.30 + fw * 5.0, r)) * (h < 0.4 ? -0.13 : h < 0.62 ? 0.12 : 0.0); }
  int id = c.a, id2 = c.b;
  if (tankFloor) { id = int(gd.r * 255.0 + 0.5); id = isWater(id) ? 6 : id; id2 = id; }
  // Grass and woods run into one another in tufts. Everything else is cut clean.
  bool soft = !isWater(id) && !isWater(id2) && id <= 5 && id2 <= 5; float ragged = soft ? c.m + (n2.w - 0.42) * 0.5 + (blades - 0.5) * 0.34 : c.m;
  float am = smoothstep(0.0, 1.0, 0.5 + 0.5 * ragged / max(fwidth(c.m) * 1.2, soft ? 0.11 : 0.002));
  // A rim of sand round every pond. It belongs to the dry sheet, on whichever side of the cut a point falls, or the cut shows through it as a dotted line.
  float rim = tankFloor ? 0.0 : 0.75 * cut(c.wet - 0.375, max(fwidth(c.wet), 0.004)); const vec3 SAND = vec3(0.80, 0.68, 0.46);
  g = soil(id, gp, n1, n2, blades, litter, c, close, fw); if (!isWater(id)) g = mix(g, SAND, rim);
  if (id != id2 && am < 0.999) { vec3 low = soil(id2, gp, n1, n2, blades, litter, c, close, fw); if (!isWater(id2)) low = mix(low, SAND, rim); g = mix(low, g, am); }
  // The upper sheet throws a thin shadow on the lower one.
  if (!tankFloor && uPlain < 0.5) {
    Cell u = cellAt(q + uLamp * 0.075); float up = LAYER[u.a] - LAYER[id];
    if (up > 0.5 && !isWater(id) && !(soft && u.a <= 5)) g *= 1.0 - 0.17 * (1.0 - rim) * smoothstep(0.0, 0.06, u.m);
    }
  vec4 fl = flecks(gp, id, fw); if (c.wet < 0.3) g = mix(g, fl.rgb, fl.a);
  if (gd.a > 0.02) { float dv = nz(gp * 1.7 + 31.0).x * 0.45 + nz(gp * 5.3).y * 0.3 + blades * 0.25 - (0.86 - gd.a * 0.27); g = mix(g, g * vec3(0.50, 0.40, 0.32), 0.55 * smoothstep(-0.02, 0.09, dv)); }
  if (vAux > 0.02) g = mix(g, vec3(0.20, 0.17, 0.12), smoothstep(0.0, 1.0, vAux) * 0.6);
  if (uSnow > 0.02 && !tankFloor && !isWater(id)) {
    float th = 0.12 + uSnow * 0.8, s0 = nz(gp * 0.31 + 50.0).w * 0.76 + nz(gp * 1.5 + 5.0).x * 0.24 + c.wet * 0.3 + vAux * 0.1; vec2 sp = gp + uLamp * 0.06;
    float s1 = nz(sp * 0.31 + 50.0).w * 0.76 + nz(sp * 1.5 + 5.0).x * 0.24, lie = cut(th - s0, max(fwidth(s0), 0.004));
    g *= 1.0 - 0.13 * cut(th - s1, 0.02) * (1.0 - lie); g = mix(g, vec3(0.88, 0.92, 0.95) * (0.97 + 0.03 * n2.x), lie);
  }
  g *= vTone; inTank = tankFloor ? 1.0 : 0.0;
} else if (vKind.x == 2) g = paving(vKind.y, gp, vAux, fw, uPathC[vKind.y]) * vTone;
else if (vKind.x == 3) { g = uPathE[vKind.y] * vTone; if (uSnow > 0.05) g = mix(g, vec3(0.88, 0.92, 0.95), cut(uSnow * 0.8 + 0.1 - nz(gp * 1.3).z, 0.03) * step(0.8, vTone)); }
else if (vKind.x == 6) { g = uPathC[1] * vTone * (0.96 + 0.06 * nz(vec2(gp.x * 0.35, gp.y * 3.0)).x + 0.07 * hash1(floor(gp / 0.05)) * (1.0 - smoothstep(0.02, 0.06, fw))); g = mix(g, vec3(0.80, 0.83, 0.86), uSnow * 0.35); }
else if (vKind.x == 7) g = uTerB[vKind.y] * 0.80;
else { vec2 b = vec2(gp.x + gp.y, vWorld.y) / vec2(0.32, 0.16); b.x += mod(floor(b.y), 2.0) * 0.5; vec2 e = min(fract(b), 1.0 - fract(b)) * vec2(0.32, 0.16); g = vec3(0.50, 0.46, 0.40) * vTone * (0.9 + 0.2 * hash1(floor(b))) * (1.0 - 0.3 * ln(min(e.x, e.y), 0.006, fw)); }
bool own = (flags & 1) != 0; if (!own) g = mix(g, mix(vec3(dot(g, vec3(0.3, 0.6, 0.1))), uField, 0.25), 0.2);      // land the zoo does not own is a little faded
if (inTank > 0.5) g = mix(g * vec3(0.62, 0.92, 0.94), vec3(0.10, 0.46, 0.50) * (0.35 + dot(g, vec3(0.3, 0.6, 0.1)) * 1.5), 0.52);
float line = 0.0; if (uGrid > 0.0 && own && vKind.x != 5) { vec2 l = abs(fract(gp + 0.5) - 0.5) / max(fwidth(gp), vec2(1e-4)); line = (1.0 - clamp(min(l.x, l.y) - 0.35, 0.0, 1.0)) * 0.34 * uGrid * (1.0 - smoothstep(0.05, 0.2, fw)); }
if (inTank > 0.5) g = mix(g, vec3(0.024, 0.011, 0.033), line);
gl_FragColor = vec4(g, inTank > 0.5 ? 1.0 : vKind.x == 7 ? 0.5 : line);
}
`;

const KIND = /* glsl */`
attribute vec4 aMat;
#define KIND ivec2(aMat.xy + 0.5)
#define TONE (aMat.z / 128.0)
`;
const PAINT_V = /* glsl */`
${KIND} varying vec3 vWorld; flat varying ivec2 vKind; varying float vTone; varying float vAux;
void main(){ vKind = KIND; vTone = TONE; vAux = aMat.w / 255.0; vWorld = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }
`;
// Tufts and stones stand up from the ground and the wind moves them, so their colour comes with them. Everything else reads the sheet.
const VERT_PARS = /* glsl */`
${GLSL_SWAY_PARS.replace('attribute float aSway;', '')}${KIND}
uniform sampler2D uTiles; uniform vec2 uSize; uniform float uPad; uniform vec3 uTerA[16]; uniform vec3 uTerB[16]; uniform float uSnow; uniform vec3 uField; uniform sampler2D uOver; uniform float uOverOn; varying vec4 vOwn;
`;
const VERT = /* glsl */`
vOwn = vec4(0.0);
if (KIND.x == 1 || KIND.x == 4) {
  bool blade = KIND.x == 1; vec3 c = (blade ? mix(uTerA[KIND.y], uTerB[KIND.y], 0.5) : uTerB[KIND.y]) * TONE; vec2 p = position.xz;
  if (blade) { float ph = p.x * 1.7 + p.y * 2.3, bend = aMat.w / 255.0 * uWind; transformed.x += bend * sin(uTime * 1.7 + ph) * 0.02; transformed.z += bend * cos(uTime * 1.3 + ph) * 0.013; c = mix(c, vec3(0.86, 0.9, 0.93), uSnow * 0.45); }
  bool mine = (int(texelFetch(uTiles, ivec2(clamp(floor(p + uPad), vec2(0.0), uSize + uPad * 2.0 - 1.0)), 0).g * 255.0 + 0.5) & 1) != 0; if (!mine) c = mix(c, mix(vec3(dot(c, vec3(0.3, 0.6, 0.1))), uField, 0.25), 0.2);
  if (uOverOn > 0.0 && mine) { c = mix(c, vec3(dot(c, vec3(0.3, 0.6, 0.1)) * 0.75 + 0.16), 0.6 * uOverOn); vec4 o = textureLod(uOver, p / uSize, 0.0); c = mix(c, o.rgb, o.a * uOverOn); }
  vOwn = vec4(c, 1.0); if (blade) vNormal = normalMatrix * vec3(0.0, 1.0, 0.0);
}
`;
const LIGHT_PARS = /* glsl */`
${GLSL_SHEET} varying vec4 vOwn; uniform sampler2D uTiles; uniform vec2 uSize; uniform float uPad; uniform sampler2D uOver; uniform float uOverOn;
#ifdef TANKS
float caustic(vec2 p){
  float a = nz0(p * 1.5 + vec2(uTime * 0.16, uTime * 0.05)).x, b = nz0(p * 1.5 + vec2(7.0 - uTime * 0.12, uTime * 0.09)).y;
  return 1.0 - smoothstep(0.02, 0.16, abs(a - b));
}
#endif
`;
const LIT = /* glsl */`
vec4 paint = vOwn.a > 0.5 ? vec4(vOwn.rgb, 0.0) : sheetAt();
#ifdef SEA
  { vec2 p = vWorld.xz; paint.rgb = mix(paint.rgb, vec3(0.94, 0.98, 0.97), step(abs(paint.a - 0.5), 0.02) * 0.30 * smoothstep(0.69, 0.71, nz0(vec2(p.x * 0.8 + p.y * 0.8 + uTime * 0.11, (p.x - p.y) * 2.1)).z * 0.6 + nz0(vec2(p.x + p.y, (p.x - p.y) * 2.6) * 1.7).y * 0.4)); }
#endif
// An overlay moves by the second, so it is laid over the paint and never kept in it. Lines of the grid go on top: the sheet says how dark in its alpha.
if (uOverOn > 0.0 && vOwn.a < 0.5 && (int(texelFetch(uTiles, ivec2(clamp(floor(vWorld.xz + uPad), vec2(0.0), uSize + uPad * 2.0 - 1.0)), 0).g * 255.0 + 0.5) & 1) != 0) {
  vec4 o = texture2D(uOver, vWorld.xz / uSize); paint.rgb = mix(mix(paint.rgb, vec3(dot(paint.rgb, vec3(0.3, 0.6, 0.1)) * 0.75 + 0.16), 0.6 * uOverOn), o.rgb, o.a * uOverOn);
}
if (paint.a < 0.36) paint.rgb = mix(paint.rgb, vec3(0.024, 0.011, 0.033), paint.a);
diffuseColor.rgb = paint.rgb;
`;

// Boards the model is built up from, top to bottom.
const BOARDS = ['#E0C295', '#CB9767', '#AE7A56', '#93664B', '#7D6154'];
const MARGIN = 0.62;
/** Everything solid is drawn before the ground, and the ground before the table, so that no light is worked out for land that is hidden. */
export const UNDER = { ground: 1, table: 2 } as const;

export class Ground {
  readonly u = { uTiles: { value: null as THREE.DataTexture | null }, uSize: { value: new THREE.Vector2(1, 1) }, uPad: { value: 0 }, uOver: { value: null as THREE.DataTexture | null }, uOverOn: { value: 0 }, uGrid: { value: 0 }, uField: { value: new THREE.Color() } };
  /** What is drawn: the sheet under the light. `paint` works out what goes on the sheet. */
  readonly material: THREE.MeshLambertMaterial; private readonly paint: THREE.ShaderMaterial; private readonly depth = shadowOnly('solid'); readonly sheet = new Sheet();
  readonly over: Uint8Array;
  readonly baseY: number;
  relief: Relief;
  /** Goes up when land on the rim of the map changes, and what lies outside has to follow. */
  border = 0; private readonly apron: number;
  private readonly group = new THREE.Group();
  private readonly chunks: (THREE.Mesh | null)[] = [];
  private readonly dirty = new Set<number>();
  private readonly tiles: Uint8Array;
  private readonly tris = new Tris();
  private readonly cw: number; private readonly ch: number;
  private rim: THREE.Mesh | null = null; private rimDirty = true;
  private readonly tray: THREE.Mesh; private readonly table: THREE.Mesh;
  private readonly plain: THREE.MeshLambertMaterial; private readonly tableMat: THREE.MeshLambertMaterial;

  /** `sample` cuts a small block for a picture: thin boards, no tray, no table. */
  constructor(private scene: THREE.Object3D, private shade: Shade, sim: Sim, sample = false) {
    const w = sim.state.world, n = w.w * w.h, A = this.apron = sample ? 0 : APRON;
    this.relief = { world: w, exhibitAt: sim.d.exhibitAt, tank: new Uint8Array(n), built: sim.d.buildingAt };
    this.cw = Math.ceil(w.w / CHUNK); this.ch = Math.ceil(w.h / CHUNK);
    this.tiles = new Uint8Array((w.w + A * 2) * (w.h + A * 2) * 4); this.over = new Uint8Array(n * 4);
    const tex = (d: Uint8Array, f: THREE.MagnificationTextureFilter, pad = 0) => { const t = new THREE.DataTexture(d as Uint8Array<ArrayBuffer>, w.w + pad * 2, w.h + pad * 2, THREE.RGBAFormat); t.magFilter = f; t.minFilter = f; t.needsUpdate = true; return t; };
    this.u.uTiles.value = tex(this.tiles, THREE.NearestFilter, A); this.u.uPad.value = A; this.u.uOver.value = tex(this.over, THREE.LinearFilter); this.u.uSize.value.set(w.w, w.h);
    this.u.uField.value = shade.field;
    this.material = patch(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), shade, {
      key: 'ground', uniforms: { ...this.u, ...this.sheet.u }, vertexPars: VERT_PARS, vertexBegin: VERT, fragmentPars: LIGHT_PARS, color: LIT,
      normal: 'if (normal.z < 0.0) normal = -normal;',             // a face that is seen faces the eye, blades of grass from behind included
      light: '#ifdef TANKS\nif (paint.a > 0.75) reflectedLight.directDiffuse *= 0.86 + 0.75 * caustic(vWorld.xz);\n#endif',
    });
    this.paint = new THREE.ShaderMaterial({ uniforms: { ...shade.u, ...this.u }, vertexShader: PAINT_V, fragmentShader: PAINT, side: THREE.DoubleSide, blending: THREE.NoBlending });
    this.plain = patch(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), shade, { key: 'plain', indoors: true });
    this.baseY = levelY(Math.min(commonLevel(w), minLevel(w.heights) + 1)) - (sample ? 0.62 : 1.55);
    for (let i = 0; i < this.cw * this.ch; i++) { this.chunks.push(null); this.dirty.add(i); }
    this.scene.add(this.group);
    this.tray = new THREE.Mesh(trayGeometry(w.w + A * 2, w.h + A * 2), this.plain); this.tray.position.set(w.w / 2, this.baseY, w.h / 2); this.tray.castShadow = this.tray.receiveShadow = true; this.tray.customDepthMaterial = this.depth; this.tray.renderOrder = UNDER.ground;
    this.tableMat = patch(new THREE.MeshLambertMaterial({ color: '#ffffff' }), shade, {
      key: 'table', indoors: true, uniforms: { uField: this.u.uField, uHalf: { value: new THREE.Vector2(w.w / 2 + A + MARGIN, w.h / 2 + A + MARGIN) }, uMid: { value: new THREE.Vector2(w.w / 2, w.h / 2) } },
      fragmentPars: 'uniform vec3 uField; uniform vec2 uHalf; uniform vec2 uMid; float boxD(vec2 p){ vec2 d = abs(p) - uHalf; return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0); }',
      color: 'vec2 tp = vWorld.xz - uMid; float td = boxD(tp); diffuseColor.rgb = uField * (1.0 - 0.3 * exp(-max(td, 0.0) * 1.1) - 0.13 * exp(-max(td, 0.0) * 0.16)) * (1.0 + 0.05 * exp(-max(td - 4.0, 0.0) * 0.02));',
    });
    this.table = new THREE.Mesh(new THREE.PlaneGeometry(900, 900).rotateX(-Math.PI / 2), this.tableMat); this.table.position.set(w.w / 2, this.baseY - 0.62, w.h / 2); this.table.receiveShadow = true; this.table.renderOrder = UNDER.table;
    if (!sample) this.group.add(this.tray, this.table);
    this.readTiles(sim);
  }

  /** Have a piece of land painted on the sheet: the first `count` corners of its shape. */
  lay(m: THREE.Mesh, count: () => number): void { m.renderOrder = UNDER.ground; this.sheet.add(m, this.paint, count); }
  /** Light on tank floors and glints on open sea cost something on every pixel, so they are only compiled in once a zoo has them. */
  private know(what: 'TANKS' | 'SEA'): void { const m = this.material, d = m.defines ??= {}; if (what in d) return; d[what] = ''; m.needsUpdate = true; }
  /** Get the picture of the ground up to date for this camera. Before every frame. */
  show(gl: THREE.WebGLRenderer, c: THREE.OrthographicCamera, w: number, h: number, dt = 1): void {
    const u = this.u, s = this.seen; if (s.grid !== u.uGrid.value || s.plain !== this.shade.u.uPlain.value) { s.grid = u.uGrid.value; s.plain = this.shade.u.uPlain.value; this.sheet.redo(); }
    const soft = this.shade.stamp + u.uTiles.value!.version; if (s.soft !== soft) { s.soft = soft; this.sheet.freshen(); }
    this.sheet.under.copy(this.shade.u.uTerA.value[this.edge]).lerp(this.shade.u.uTerB.value[this.edge], 0.4); this.sheet.paint(gl, c, w, h, dt);
  }
  private readonly seen = { grid: 0, plain: 0, soft: -1 };
  /** Where the sole of a boot comes to rest: on the slab, on the soil, at the bottom of a ditch, or wading to the hip. */
  footing(x: number, y: number): number {
    const r = this.relief, w = r.world, tx = Math.min(w.w - 1, Math.max(0, Math.floor(x))), ty = Math.min(w.h - 1, Math.max(0, Math.floor(y))), t = ty * w.w + tx, level = groundY(w, x, y); if (w.path[t]) return level + PATH_RISE; if (r.tank[t]) return level;
    const d = ditches(r, tx, ty); return Math.max(reliefY(r, x, y, d, nearWater(r, tx, ty)), d.length ? -9 : level - WATER_DROP - 0.17);
  }
  /** Copy everything the shader needs to know about each tile. Small enough to do whole. */
  readTiles(sim: Sim): void {
    const w = sim.state.world, n = w.w * w.h, r = this.relief, t = this.tiles, dirt = new Map<number, number>(), tanks = new Set<number>();
    r.world = w; r.exhibitAt = sim.d.exhibitAt; r.built = sim.d.buildingAt; r.tank.fill(0);
    for (const e of sim.state.exhibits) { dirt.set(e.id, e.dirt); if (e.tank) { tanks.add(e.id); for (const i of e.tiles) r.tank[i] = 1; } }
    const shore = shoreDistance(r), kept = this.kept(w, r.built, r.exhibitAt);
    const A = this.apron, row = w.w + A * 2; if (A) { const id = outerTerrain(w); this.sea = false; for (let y = -A; y < w.h + A; y++) for (let x = -A; x < w.w + A; x++) if (x < 0 || y < 0 || x >= w.w || y >= w.h) { const k = ((y + A) * row + x + A) * 4; t[k] = id(x, y); t[k + 1] = y >= w.h ? 5 << 3 : 0; t[k + 2] = WATER_ID[t[k]] ? 255 : 0; t[k + 3] = 0; if (WATER_ID[t[k]]) this.sea = true; } }
    for (let i = 0; i < n; i++) {
      const ex = r.exhibitAt[i], k = (((i / w.w | 0) + A) * row + (i % w.w) + A) * 4; t[k] = w.terrain[i]; t[k + 1] = (w.owned[i] ? 1 : 0) | (r.tank[i] ? 2 : 0) | (ex ? 4 : 0) | (kept[i] << 3);
      t[k + 2] = shore[i]; t[k + 3] = ex && !r.tank[i] ? Math.min(255, (dirt.get(ex) ?? 0) * 2.55) : 0;
    }
    const rim = new Int32Array(TERRAIN_IDS.length); for (let i = 0; i < n; i++) { const x = i % w.w, y = (i / w.w) | 0; if (!x || !y || x === w.w - 1 || y === w.h - 1) rim[w.terrain[i]]++; } this.edge = rim.indexOf(Math.max(...rim));
    if (tanks.size) this.know('TANKS'); if (this.sea) this.know('SEA');
    let sum = 0; for (let i = 0; i < t.length; i++) sum = (Math.imul(sum, 31) + t[i]) | 0; if (sum !== this.tileSum) { this.tileSum = sum; this.u.uTiles.value!.needsUpdate = true; }
  }
  /** 0..7 how well the grass is kept: mown for a few tiles round walks and buildings, let go beyond, and never cut inside a yard. */
  private kept(w: Sim['state']['world'], built: Int32Array, yard: Int32Array): Uint8Array {
    const W = w.w, H = w.h, d = new Float32Array(W * H).fill(99), out = new Uint8Array(W * H), at = (x: number, y: number) => (x < 0 || y < 0 || x >= W || y >= H ? 99 : d[y * W + x]);
    for (let i = 0; i < d.length; i++) if (!yard[i] && (w.path[i] || built[i])) d[i] = 0;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x; d[i] = Math.min(d[i], at(x - 1, y) + 1, at(x, y - 1) + 1, at(x - 1, y - 1) + 1.4, at(x + 1, y - 1) + 1.4); }
    for (let y = H - 1; y >= 0; y--) for (let x = W - 1; x >= 0; x--) { const i = y * W + x; d[i] = Math.min(d[i], at(x + 1, y) + 1, at(x, y + 1) + 1, at(x + 1, y + 1) + 1.4, at(x - 1, y + 1) + 1.4); out[i] = yard[i] ? 0 : Math.round(7 * Math.min(1, Math.max(0, (6.5 - d[i]) / 2.5))); }
    return out;
  }
  /** Mark chunks that touch these tiles, neighbours included. */
  touch(tiles: number[] | null, reach = 2): void {
    const w = this.relief.world;
    if (!tiles) { for (let i = 0; i < this.chunks.length; i++) this.dirty.add(i); this.rimDirty = true; this.border++; return; }
    for (const i of tiles) {
      const x = i % w.w, y = (i / w.w) | 0;
      for (let cy = Math.max(0, y - reach) / CHUNK | 0; cy <= (Math.min(w.h - 1, y + reach) / CHUNK | 0); cy++) for (let cx = Math.max(0, x - reach) / CHUNK | 0; cx <= (Math.min(w.w - 1, x + reach) / CHUNK | 0); cx++) this.dirty.add(cy * this.cw + cx);
      if (reach && (x < 2 || y < 2 || x > w.w - 3 || y > w.h - 3)) { this.rimDirty = true; this.border++; }
    }
  }
  /** The turf lip along the cut edge is painted, so it has to follow the season. */
  repaint(): void { this.rimDirty = true; }
  /** Rebuild what changed. Returns true when anything did. */
  update(): boolean {
    if (!this.dirty.size && !this.rimDirty) return false;
    if (this.dirty.size) this.sheet.redo();
    for (const i of this.dirty) this.rebuild(i);
    this.dirty.clear();
    if (this.rimDirty) { this.rimDirty = false; this.buildRim(); }
    return true;
  }
  private rebuild(i: number): void {
    const t = buildChunk(this.relief, i % this.cw, (i / this.cw) | 0, this.tris), g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(t.pos.slice(0, t.n * 3), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(t.nor.slice(0, t.n * 4), 4, true));
    g.setAttribute('aMat', new THREE.BufferAttribute(t.mat.slice(0, t.n * 4), 4));
    const cx = (i % this.cw + 0.5) * CHUNK, cy = (((i / this.cw) | 0) + 0.5) * CHUNK; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(cx, 2, cy), CHUNK * 0.72 + 2);
    let m = this.chunks[i];
    if (m) { m.geometry.dispose(); m.geometry = g; } else { m = this.chunks[i] = new THREE.Mesh(g, this.material); m.receiveShadow = true; m.customDepthMaterial = this.depth; this.group.add(m); this.lay(m, () => this.ranges[i][1]); }
    m.castShadow = this.uneven(i);
    // Tufts are left out from further off, and only the soil can throw a shadow worth having.
    const { soil, hard, n } = t, range: [number, number, number] = [soil, hard, n]; this.ranges[i] = range; m.onBeforeShadow = () => m.geometry.setDrawRange(0, range[0]); m.onAfterShadow = () => m.geometry.setDrawRange(0, range[this.level ? 1 : 2]); m.geometry.setDrawRange(0, range[this.level ? 1 : 2]);
  }
  /** The commonest ground along the rim of the map, `sea` whether open water lies beyond it. */
  private edge = 0; private sea = false; private tileSum = NaN;
  private level = 0; private readonly ranges: [number, number, number][] = [];
  /** Draw as much of the ground as the distance deserves. */
  detail(plain: boolean): void { const level = plain ? 1 : 0; if (level === this.level) return; this.level = level; this.chunks.forEach((m, i) => m?.geometry.setDrawRange(0, this.ranges[i][level ? 1 : 2])); }
  /** Only ground with a step in it can throw a shadow, so flat chunks stay out of the shadow pass. */
  private uneven(i: number): boolean {
    const w = this.relief.world, cx = (i % this.cw) * CHUNK, cy = ((i / this.cw) | 0) * CHUNK, a = w.heights[cy * (w.w + 1) + cx];
    for (let y = cy; y <= Math.min(w.h, cy + CHUNK); y++) for (let x = cx; x <= Math.min(w.w, cx + CHUNK); x++) if (w.heights[y * (w.w + 1) + x] !== a) return true;
    return false;
  }

  /** The cut edge: coloured boards under a lip of turf, each a little prouder than the one above. */
  private buildRim(): void {
    const w = this.relief.world, pos: number[] = [], col: number[] = [], mid = levelY(commonLevel(w)), base = this.baseY;
    const levels = [mid + 1.7, mid + 0.55, mid - 0.32, mid - 0.78, base], colors = BOARDS.map(c => new THREE.Color(c)), water = new THREE.Color(), lip = new THREE.Color();
    const quad = (a: number[], b: number[], c: number[], d: number[], k: THREE.Color, s: number) => { pos.push(...a, ...b, ...c, ...a, ...c, ...d); for (let i = 0; i < 6; i++) col.push(k.r * s, k.g * s, k.b * s); };
    // Both sides of a corner read the same place in the noise, so the strata meet.
    const wave = (e: { px: number; py: number }, f: number, row: number, c: number) => noiseAt((e.px * 1.31 + e.py) * f, row, c);
    // Walk the border counter-clockwise from above so faces point outward.
    const O = this.apron, W = w.w + O, H = w.h + O, sides: [number, number, number, number, number, number, number][] = [[-O, -O, 0, 1, -1, 0, H + O], [-O, H, 1, 0, 0, 1, W + O], [W, H, 0, -1, 1, 0, H + O], [W, -O, -1, 0, 0, -1, W + O]], street = O ? new THREE.Color('#8C8782') : lip, outer = outerTerrain(w);
    for (const [sx, sy, dx, dy, nx, ny, len] of sides) for (let k = 0; k < len; k++) {
      const tx = sx + dx * (k + 0.5) - nx * 0.5, ty = sy + dy * (k + 0.5) - ny * 0.5, X = Math.min(w.w - 1, Math.max(0, Math.floor(tx))), Y = Math.min(w.h - 1, Math.max(0, Math.floor(ty))), tile = Y * w.w + X, d = O ? [] : ditches(this.relief, X, Y), wet = !O && nearWater(this.relief, X, Y), id = O ? outer(Math.floor(tx), Math.floor(ty)) : w.terrain[tile];
      const steps = O ? 1 : 4, road = O && nx && ty > w.h + STREET.walk && ty < w.h + STREET.far;
      for (let q = 0; q < steps; q++) {
        const ends = [q / steps, (q + 1) / steps].map(f => { const px = sx + dx * (k + f), py = sy + dy * (k + f); return { px, py, y: O ? outerY(w, px, py) : reliefY(this.relief, px, py, d, wet), end: k + f === 0 ? -1 : k + f === len ? 1 : 0 }; });
        const [A, B] = ends;
        // Corners are mitred: the last board on a side runs on by as much as it stands proud.
        const at = (e: typeof A, y: number, out: number) => [e.px + (nx + dx * e.end) * out, y, e.py + (ny + dy * e.end) * out];
        const pond = !O && WATER_ID[id] && !this.relief.tank[tile];
        lip.copy(pond ? this.shade.u.uTerB.value[6] : this.shade.u.uTerB.value[id]);
        const lipA = A.y - 0.07, lipB = B.y - 0.07, tone = 0.86 + hash2(k * 4 + q, sx + sy * 3 + nx, 4) * 0.08;
        quad(at(A, A.y, 0), at(A, lipA, 0.012), at(B, lipB, 0.012), at(B, B.y, 0), road ? street : lip, 0.92);
        let pa = lipA, pb = lipB, prev = 0.012;
        for (let b = 0; b < levels.length; b++) {
          const wob = (e: typeof A) => b === levels.length - 1 ? base : levels[b] + (wave(e, 0.8, b * 9.7, 0) - 0.5) * 0.3 + (wave(e, 2.9, b * 5.1, 1) - 0.5) * 0.09;
          const la = Math.min(pa, wob(A)), lb = Math.min(pb, wob(B));
          if (pa - la < 1e-3 && pb - lb < 1e-3) continue;
          const out = 0.02 + b * 0.035;
          quad(at(A, pa, prev), at(A, pa, out), at(B, pb, out), at(B, pb, prev), colors[b], 1.06);
          quad(at(A, pa, out), at(A, la, out), at(B, lb, out), at(B, pb, out), colors[b], tone + 0.08);
          pa = la; pb = lb; prev = out;
        }
        if (pond) {
          const surface = (e: typeof A) => Math.max(e.y, groundY(w, e.px, e.py) - WATER_DROP);
          const ya = surface(A), yb = surface(B);
          if ((ya > A.y + 0.01 || yb > B.y + 0.01) && waterness(this.relief, A.px, A.py) + waterness(this.relief, B.px, B.py) > 1) { water.copy(this.shade.u.uTerB.value[id]); quad(at(A, ya, 0.014), at(A, A.y, 0.014), at(B, B.y, 0.014), at(B, yb, 0.014), water, 0.95); }
        }
      }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); g.computeBoundingSphere();
    if (this.rim) { this.rim.geometry.dispose(); this.rim.geometry = g; } else { this.rim = new THREE.Mesh(g, this.plain); this.rim.receiveShadow = true; this.rim.renderOrder = UNDER.ground; this.group.add(this.rim); }
  }

  dispose(): void {
    this.scene.remove(this.group);
    for (const m of this.chunks) m?.geometry.dispose();
    this.rim?.geometry.dispose(); this.tray.geometry.dispose(); this.table.geometry.dispose();
    this.sheet.dispose(); this.material.dispose(); this.paint.dispose(); this.depth.dispose(); this.plain.dispose(); this.tableMat.dispose(); this.u.uTiles.value!.dispose(); this.u.uOver.value!.dispose();
  }
}

const minLevel = (h: Uint8Array) => { let m = 8; for (const v of h) if (v < m) m = v; return m; };

/** A teak tray on short tapered feet, the way an architect's model is shown. */
function trayGeometry(w: number, h: number): THREE.BufferGeometry {
  const k = new Kit(), W = w + MARGIN * 2, H = h + MARGIN * 2;
  k.box(W, 0.34, H, '#8E5F3F', { p: [0, -0.11, 0], top: '#A8764F' });
  k.box(W + 0.1, 0.05, H + 0.1, '#D9B36A', { p: [0, -0.2, 0] });
  for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) k.cyl(0.42, 0.26, 0.36, '#4A3228', { p: [x * (W / 2 - 1.1), -0.63, z * (H / 2 - 1.1)], seg: 8 });
  return k.build();
}
