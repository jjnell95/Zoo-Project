import { galleryTiles } from '../core/gallery.ts';
import { PROPS } from '../content/props.ts';
// The land: chunked soil and paths, and the cut sides of the little blocks shown in the interface. What the ground looks like is worked
// out by one long shader, `PAINT`, which runs only when a square of view-sheet.ts is painted. What is drawn every frame is that paint under the light.
import * as THREE from 'three';
import type { Culler } from './view-batch.ts';
import type { Sim, TerrainId } from '../core/types.ts';
import { PATH_IDS, TERRAIN_IDS } from '../content/ids.ts';
import { hash2 } from '../core/rng.ts';
import { groundY } from '../core/grid.ts';
import { Shade, patch, GLSL_CAUSTIC, GLSL_NOISE, GLSL_SWAY_PARS, noiseAt } from './view-shade.ts';
import { Canopy, woodland } from './view-canopy.ts';
import { GLSL_DEW } from './view-mood.ts';
import { GLSL_RINGS } from './view-weather.ts';
import { GLSL_SHEET, Sheet } from './view-sheet.ts';
import { GLSL_BANK, GLSL_WILDS } from './view-landscapes.ts';
import { GroundCover, COVER_VERTEX } from './view-groundcover.ts';
import { shadowOnly } from './view-light.ts';
import { flowPaths, lay } from './view-flow.ts';
import { PAVING, PATH_MATH } from './view-paving.ts';
import { SURFACES } from './surface-data.ts';
import { GLSL_SEABED, GLSL_SURFACE, GLSL_TERRAIN, SURFACE_SIDE, details } from './view-surface.ts';
import { SOIL, SOIL_SPAN, soilStack, leafBoard, leafCell, LEAF_GRID } from './view-texture.ts';
import { PASSAGE_BED, TANK_FLOOR, FRESH_TANK, SALT_TANK, APRON, CHUNK, PATH_RISE, RUSH, RUSH_SEED, EELGRASS, RIVER_GRASS, ALGAE, BED_SHADE, ROLL, outerTerrain, outerY, Tris, buildChunk, shoreDistance, commonLevel, levelY, reliefY, ditches, nearWater, waterness, WATER_DROP, WATER_ID, type Relief } from './view-relief.ts';

/** Two sheets of ripples sliding over one another. x: how high the water stands, yz: how it leans, which is what catches the sun, w: fine chop for the sparkle on it. */
export const GLSL_RIPPLES = /* glsl */`
vec4 ripples(vec2 p){
  vec2 r1 = p * 1.25 + vec2(uTime * 0.13, uTime * 0.07), r2 = p * vec2(2.3, 1.9) - vec2(uTime * 0.11, -uTime * 0.09), r3 = p * 5.1 + vec2(-uTime * 0.2, uTime * 0.16); float w1 = nzs(r1).x, w2 = nzs(r2 + 9.0).y, w3 = nzs(r3 + 3.0).z;
  return vec4(w1 * 0.5 + w2 * 0.32 + w3 * 0.18, nzs(r1 + vec2(0.35, 0.0)).x - w1 + (nzs(r2 + vec2(9.3, 9.0)).y - w2) * 0.8, nzs(r1 + vec2(0.0, 0.35)).x - w1 + (nzs(r2 + vec2(9.0, 9.3)).y - w2) * 0.8, w3 * 0.62 + w2 * 0.38);
}
`;
/** Reads the tile texture and decides, per pixel, which ground is showing. Shared with the pond surface. */
export const GLSL_TILES = /* glsl */`
uniform sampler2D uTiles; uniform vec2 uSize; uniform float uPad;                // uPad: tiles of outside land stored round the map
bool isWater(int id) { return ${WATER_ID.flatMap((wet, i) => wet ? ['id == ' + i] : []).join(' || ')}; }
struct Cell { int a; int b; float m; float wet; float shore; float mown; float woods; ivec4 soils; vec4 pools; };
float waterMix(Cell c, int id){ return dot(c.pools,vec4(equal(c.soils,ivec4(id)))); }
Cell cellAt(vec2 p, bool tankFloor) {
  vec2 q = p - 0.5 + uPad, i = floor(q), f = q - i, hi = uSize + uPad * 2.0 - 1.0;
  ivec2 c0 = ivec2(clamp(i, vec2(0.0), hi)), c1 = ivec2(clamp(i + 1.0, vec2(0.0), hi));
  vec4 t0 = texelFetch(uTiles, c0, 0), t1 = texelFetch(uTiles, ivec2(c1.x, c0.y), 0), t2 = texelFetch(uTiles, ivec2(c0.x, c1.y), 0), t3 = texelFetch(uTiles, c1, 0);
  vec4 w = vec4((1.0 - f.x) * (1.0 - f.y), f.x * (1.0 - f.y), (1.0 - f.x) * f.y, f.x * f.y);
  ivec4 id = ivec4(vec4(t0.r, t1.r, t2.r, t3.r) * 255.0 + 0.5);
  ivec4 fl = ivec4(vec4(t0.g, t1.g, t2.g, t3.g) * 255.0 + 0.5);
  // Let substrates meet along soft, irregular banks. Exclude the lawn
  // and paths outside the glass even on the diagonal corners of a tank.
  bvec4 water = bvec4(isWater(id.x), isWater(id.y), isWater(id.z), isWater(id.w));
  if (tankFloor) {
    w *= vec4(notEqual(fl & 2, ivec4(0)));
    w /= max(.0001, dot(w, vec4(1.)));
    id += ivec4(water) * (ivec4(${TERRAIN_IDS.indexOf('sand')}) - id);
  }
  vec4 pond = vec4(water) * vec4(equal(fl & 2, ivec4(0)));
  vec4 s = vec4(dot(w, vec4(equal(id, ivec4(id.x)))), dot(w, vec4(equal(id, ivec4(id.y)))), dot(w, vec4(equal(id, ivec4(id.z)))), dot(w, vec4(equal(id, ivec4(id.w)))));
  Cell c; c.a = id.x; float best = s.x;
  if (s.y > best) { best = s.y; c.a = id.y; } if (s.z > best) { best = s.z; c.a = id.z; } if (s.w > best) { best = s.w; c.a = id.w; }
  c.b = c.a; float next = 0.0;
  if (id.x != c.a && s.x > next) { next = s.x; c.b = id.x; } if (id.y != c.a && s.y > next) { next = s.y; c.b = id.y; }
  if (id.z != c.a && s.z > next) { next = s.z; c.b = id.z; } if (id.w != c.a && s.w > next) { next = s.w; c.b = id.w; }
  c.woods = dot(w, vec4(fl >> 6)) / 3.0;
  c.mown = dot(w, vec4((fl >> 3) & 7)) / 7.0; c.m = best - next; c.wet = dot(w, pond); c.shore = dot(w, vec4(t0.b, t1.b, t2.b, t3.b)) * 7.96875;
  // Keep the four water fractions for the pond pass. Selecting just
  // the dominant tile can split a reflection across a hard diagonal.
  c.soils=id;
  c.pools=w*pond/max(.0001,c.wet);
  return c;
}
`;

/** Soil texture, light and shade, variation and scale. Include every saved terrain code. */
export const surfaces: Record<TerrainId, [keyof typeof SOIL, number, number, number]> = {
  lawn: ['turf', 1.05, 0.7, 1],
  savanna: ['meadow', 0.8, 0.7, 1.15],
  prairie: ['meadow', 1, 0.8, 1.12],
  jungle: ['litter', 1, 0.8, 1],
  woodland: ['litter', 0.85, 0.5, 1.3],
  taiga: ['needles', 1.1, 0.4, 1],
  sand: ['sand', 1, 0.5, 0.8],
  redearth: ['rock', 1, 0.4, 0.75],
  scree: ['rock', 1, 0.4, 0.75],
  snow: ['snow', 0.7, 0.3, 0.8],
  mud: ['mud', 1.1, 0.4, 0.9],
  reef: ['reef', 0.9, 0.5, 0.9],
  fresh: ['turf', 0, 0, 0],
  salt: ['turf', 0, 0, 0],
  meadow: ['turf', 1.1, 0.7, 1.12],
  moss: ['litter', 0.62, 0.95, 1.5],
  clay: ['rock', 0.85, 0.8, 0.63],
  dunes: ['sand', 0.65, 0.55, 1.2],
  shale: ['rock', 1.3, 0.85, 0.57],
  glacier: ['snow', 0.6, 0.78, 0.63],
  peat: ['mud', 0.97, 0.7, 1.25],
  lagoon: ['reef', 0.9, 0.56, 0.78],
  straw: ['meadow', 1.08, 0.75, 0.82],
  fescue: ['meadow', 1, 0.68, 0.86],
  leaves: ['fall', 1, 0.93, 0.89],
  needlebed: ['needles', 0.99, 0.65, 0.84],
  bamboo_mat: ['bamboo', 0.95, 0.75, 0.95],
  saltpan: ['crust', 0.85, 0.74, 0.9],
  black_sand: ['sand', 1.24, 0.68, 0.89],
  limestone: ['crust', 1.15, 0.8, 0.59],
  silt: ['mud', 1, 0.8, 0.74],
  shell_bed: ['shingle', 1, 0.72, 0.88],
  swamp: ['mud', 0, 0, 0],
  hummocks: ['litter', 1.2, 0.87, 1.4],
  marsh: ['meadow', 1, 0.68, 0.93],
  reed_channel: ['mud', 0, 0, 0],
  tundra: ['turf', 1, 0.9, 1.05],
  lichen_rock: ['rock', 1.18, 0.62, 0.8],
  tide_pool: ['shingle', 0, 0, 0],
  tidal_rock: ['shingle', 1.09, 0.76, 0.76],
  blue_ice: ['snow', 0.7, 0.62, 0.64],
  moraine: ['rock', 1.08, 0.68, 0.56],
  meltwater: ['rock', 0, 0, 0],
  pack_ice: ['snow', 0, 0, 0],
  feather_moss:['needles',.73,.68,.83], bilberry_heath:['turf',1.08,.86,.93],
  rain_litter:['litter',1.16,.69,.8], laterite:['mud',.86,.64,.8],
  petal_lawn:['turf',1.23,.81,1.01], ginkgo_leaves:['fall',.95,.89,.94], maple_drift:['fall',1.13,.94,.83],
  blue_flower_field:['meadow',1.32,.89,1.05], fern_bank:['litter',.85,.91,.86],
  raked_gravel:['sand',1.31,.63,1.11], mossy_stone:['rock',.94,.77,.93], jade_stream:['shingle',0,0,0],
  steppe:['meadow',1.05,.91,.92], lenga_floor:['fall',.9,.82,.85],
  oak_litter:['fall',1.11,.93,.77], bluebell_wood:['litter',.74,.83,1.057],
  redwood_duff:['needles',1.18,.91,.78], sorrel_bed:['litter',.66,.76,.995],
  flood_meadow:['meadow',1.18,.76,.91],peat_bank:['mud',1.12,.83,.91],
  alder_litter:['litter',1.21,.82,.86],oxbow:['mud',0,0,0],
  coastal_turf:['turf',1.32,.78,.957],oyster_sand:['shingle',.93,.49,1.17],
  basalt_shore:['rock',1.16,.76,.81],eelgrass_bay:['shingle',0,0,0],
  fresh_ford:['shingle',0,0,0], fresh_pool:['mud',0,0,0],
  salt_shelf:['sand',0,0,0], salt_pool:['sand',0,0,0],
  pasture:['turf',1.21,.68,.88], tall_grass:['meadow',1.15,.87,1.04],
  wallow:['mud',.94,.72,.84], game_trail:['mud',.77,.52,1.02],
  granite:['rock',1.18,.7,.781], alpine_meadow:['meadow',.914,.853,.907],
  wind_sand:['sand',.65,.57,.96], desert_pavement:['shingle',1.07,.73,.924],
};
const skins = TERRAIN_IDS.map(id => {
  const [texture, strength, drift, scale] = surfaces[id];
  return 'vec4(' + [SOIL[texture], strength, drift, scale].map(x => x.toFixed(3)).join(',') + ')';
}).join(',');

// How much each ground grows over a barer one where they meet: turf and tall grass send tongues out over sand, mud and rock, leaf litter drifts a little, bare ground not at all.
const LUSH: Partial<Record<TerrainId, number>> = { pasture: .9, tall_grass: 1, lawn: 1, meadow: 1, prairie: 1, savanna: 0.9, fescue: 0.9, marsh: 0.9, jungle: 0.8, moss: 0.8, tundra: 0.7, hummocks: 0.7, straw: 0.6, woodland: 0.5, taiga: 0.5, leaves: 0.4, needlebed: 0.4, bamboo_mat: 0.3,
  flood_meadow:1.13,peat_bank:.31,alder_litter:.48,coastal_turf:.76,basalt_shore:.067,
  petal_lawn:1,ginkgo_leaves:.34,maple_drift:.35,blue_flower_field:1.13,fern_bank:.94,mossy_stone:.12,raked_gravel:0,
  steppe:.66,lenga_floor:.48,
  redwood_duff:.43,sorrel_bed:1.19,granite:.054,alpine_meadow:.95,
  feather_moss:.7, bilberry_heath:.8, rain_litter:.56, laterite:.06, oak_litter:.4, bluebell_wood:.91 };
const lush = TERRAIN_IDS.map(id => (LUSH[id] ?? 0).toFixed(1)).join(',');

const PARS = /* glsl */`
${GLSL_TILES}${GLSL_WILDS}${GLSL_BANK}
uniform vec3 uTerA[${TERRAIN_IDS.length}]; uniform vec3 uTerB[${TERRAIN_IDS.length}]; uniform vec3 uPathC[${PATH_IDS.length}]; uniform vec3 uPathE[${PATH_IDS.length}];
uniform float uSnow; uniform float uPlain; uniform vec4 uMonthMix; uniform vec2 uLamp; uniform float uGrid; uniform vec3 uField;
varying vec3 vWorld; varying vec3 vLie; flat varying ivec2 vKind; varying float vTone; varying float vAux;
${PATH_MATH}
/** Noise eased between its points, and still blurred with distance: for edges drawn where it crosses a value, which must neither kink nor glitter. */
vec4 nzm(vec2 p){ vec2 i = floor(p), f = p - i; return textureGrad(uNoise, (i + f * f * (3.0 - 2.0 * f) + 0.5) / 64.0, dFdx(p) / 64.0, dFdy(p) / 64.0); }
uniform highp sampler2DArray uSoil;
uniform float uGroundPixels;
${GLSL_SURFACE}
${GLSL_TERRAIN}
${GLSL_SEABED}
// How each ground is painted: which picture of the stack, how strong its light and shade, how far its two colors drift apart over the land, and how fine it is.
const vec4 SKIN[${TERRAIN_IDS.length}] = vec4[${TERRAIN_IDS.length}](${skins});
const float LUSH[${TERRAIN_IDS.length}] = float[${TERRAIN_IDS.length}](${lush});
/** One look at the stack, and in patches another one, turned and larger, so that no picture is seen to repeat. */
vec4 soilAt(float layer, vec2 q, float other){ vec4 s = texture(uSoil, vec3(q, layer)); return other < 0.01 ? s : mix(s, texture(uSoil, vec3(mat2(0.8, 0.6, -0.6, 0.8) * q * 0.77 + 7.3, layer)), other); }
/* lo: broad noise, mid: at arm's length. high: how far it stands up, for the edge where it meets another. */
vec3 soil(int id, vec2 p, vec4 lo, vec4 mid, Cell c, out float high, float fw){
  if (isWater(id)) {
    high = 0.0;
    vec4 s = soilAt(4.0, p / 2.5, 0.0);
    bool shelf = id == ${TERRAIN_IDS.indexOf('salt_shelf')};
    if (shelf || id == ${TERRAIN_IDS.indexOf('fresh_ford')}) {
      // Pebbles are locked to the actual bottom, below the moving caustics.
      vec3 gravel = plates(p*9.7+2.5*s.xy);
      vec3 sand = mix(bank(id,.97,s.r),bank(id,.06,s.g),.46+.17*s.b);
      float rim = smoothstep(.01,.17+fw*2.,gravel.y);
      vec3 stone = mix(vec3(.114,.084,.057),vec3(.394,.392,.338),gravel.z)*(.61+.72*rim);
      vec3 bottom = mix(sand,stone,(shelf?.18:.62)*smoothstep(.284,.636,s.g));
      if (uNatural>.5) {
        const int grains=${SURFACES.coral_gravel[0]};
        bottom *= 1.+.18*reliefOf(texture(uSurface,vec3(p*.917,float(grains))).rgb,grains);
      }
      return bottom;
    }
    vec3 bed = mix(bank(id,.49,.5), uTerB[id]*.75 + vec3(.02,.05,.04),smoothstep(.4,1.9,c.shore));
    if(id==${TERRAIN_IDS.indexOf('salt')}||id==${TERRAIN_IDS.indexOf('salt_pool')}||
        id==${TERRAIN_IDS.indexOf('tide_pool')}||id==${TERRAIN_IDS.indexOf('pack_ice')}){
      // A streak of shell grit follows each ripple. The hollows keep
      // the cold water colour when the wildlife camera sees the bottom.
      float surge=27.*p.x+16.*p.y+13.*lo.x+7.*mid.y+s.z*1.63;
      float rib=sin(surge)-.47*sin(2.*surge+.74);
      float drift=smoothstep(.2,.75,.43*mid.z+.29*s.g+.28*lo.y);
      vec3 sand=mix(vec3(.169,.207,.182),vec3(.457,.397,.297),drift);
      float grain=s.b-0.5;
      if(uNatural>.5){
        const int grit=${SURFACES.coral_gravel[0]};
        grain=reliefOf(texture(uSurface,vec3(p*.913,float(grit))).rgb,grit);
      }
      vec3 floor=mix(bed,sand,.44+.29*drift);
      return floor*(.784+.439*s.r+.357*grain+.141*rib*(1.-smoothstep(.018,.095,fw)));
    }
    return bed * (.55 + .9 * s.r);
  }
  vec4 k = SKIN[id]; vec4 s = soilAt(k.x, p / ${SOIL_SPAN.toFixed(1)} * k.w, smoothstep(0.44, 0.56, mid.y * 0.45 + lo.z * 0.55)); vec4 mat = MAT[id]; vec3 tint = vec3(1.); float lift = -1.;
  if (uNatural > 0.) {
    // Two orientations break up tiling. Coarse color changes survive
    // zooming out, while a close view resolves individual blades and grit.
    vec2 uv = p / mat.y + (mid.rb - 0.5) * 0.05;
    float blend = smoothstep(0.4, 0.64, lo.w * 0.6 + mid.y * 0.4);
    vec3 sampleA = texture(uSurface, vec3(uv, mat.x)).rgb;
    vec3 sampleB = texture(uSurface, vec3(mat2(-0.48, 0.89, -0.89, -0.48) * uv * 0.79 + 0.345, mat.x)).rgb;
    vec3 grain = mix(sampleA, sampleB, blend);
    float variation = reliefOf(grain, int(mat.x)) * (1.0 + 0.85 * blend * (1.0 - blend));
    float highLight = max(0.13, 1.0 + variation * mat.z); lift = clamp(0.5 + variation * 0.3, 0., 1.);          // tufts, stones and litter as they stand in the picture
    // Fade in another scale when a surface texel spans several pixels.
    // Keep the extra grain out of the height field: zooming must not move
    // the edges of a sand bank. Both passes use the same world coordinates.
    float detail = smoothstep(1.02, 2.62, uGroundPixels * mat.y / ${SURFACE_SIDE.toFixed(1)});
    if (detail > 0.) {
      vec2 fineUV = mat2(.8,-.6,.6,.8) * uv * 4.85 + lo.zy * .19;
      vec3 fine = texture(uSurface,vec3(fineUV,mat.x)).rgb;
      float fibre = reliefOf(fine,int(mat.x));
      highLight *= 1. + detail * clamp(fibre * mat.z * .52,-.36,.46);
    }
    s.r = mix(0.5 + (highLight - 1.0) * 0.5 / k.y, s.r, mat.w);
    s.g = mix(0.5 + variation * 0.125, s.g, mat.w);
    s.b = mix(0.5 + variation * 0.17, s.b, mat.w);
    float lum = dot(grain, vec3(0.25, 0.6, 0.15));
    tint = mix(vec3(1.0), clamp(grain / max(0.045,lum), 0.55, 1.65), 0.63);
    if (id == 3 || id == 4) s.a *= 0.35;
  }
  high = lift < 0. ? s.b : lift;
  float drift = smoothstep(0.24, 0.76, lo.x * 0.68 + lo.y * 0.32); vec3 a = uTerA[id], b = uTerB[id], g = mix(a, b, clamp(s.g * 0.8 + (drift - 0.45) * k.z, 0.0, 1.0)) * max(0.12, 1.0 + (s.r * 2.0 - 1.0) * k.y);
  if (id == 0) { float kept = smoothstep(0.1, 0.8, c.mown); g = mix(g, g * vec3(1.32, 1.08, 0.72), (1.0 - 0.75 * kept) * 0.7 * smoothstep(0.55, 0.78, lo.w * 0.7 + mid.x * 0.3)); g *= 0.95 + 0.12 * smoothstep(0.35, 0.65, mid.z * 0.4 + lo.y * 0.6); }
  // Savanna is not a hayfield: green comes up through the dry grass in patches, and here and there the red ground shows.
  else if (id == 1) { g = mix(g, vec3(0.36, 0.46, 0.10) * (0.35 + 1.1 * s.r), 0.62 * smoothstep(0.46, 0.68, lo.z * 0.55 + mid.y * 0.45)); g = mix(g, vec3(0.52, 0.27, 0.11) * (0.55 + 0.8 * s.r), s.a * 0.7 * smoothstep(0.4, 0.7, lo.w * 0.6 + mid.w * 0.4)); }
  else if (id <= 2) g = mix(g, vec3(0.36, 0.22, 0.10) * (0.6 + 0.8 * s.r), s.a * 0.6 * smoothstep(0.35, 0.7, lo.w * 0.6 + mid.w * 0.4));
  else if (id == 3) { g = mix(g, vec3(0.24, 0.13, 0.05) * (0.4 + 1.2 * s.r), smoothstep(0.45, 0.6, s.a) * 0.8); g = mix(g, vec3(0.20, 0.42, 0.06) * (0.45 + 1.1 * s.r), 0.55 * smoothstep(0.48, 0.72, lo.z * 0.5 + mid.y * 0.5)); }
  else if (id == 4) { g = mix(g, vec3(0.62, 0.20, 0.05) * (0.4 + 1.2 * s.r), smoothstep(0.2, 0.3, s.a) * (1.0 - smoothstep(0.4, 0.5, s.a)) * 0.8); g = mix(g, vec3(0.16, 0.30, 0.05) * (0.5 + s.r), 0.5 * smoothstep(0.56, 0.76, lo.z * 0.5 + mid.y * 0.5)); }
  else if (id == 5) g = mix(g, vec3(0.16, 0.33, 0.07) * (0.45 + 1.25 * s.r), min(1.0, s.a) * 0.92);
  else if (id == 6) g = mix(g, vec3(0.95, 0.90, 0.80), s.a * 0.55);
  else if (id == 10) { g = mix(g, vec3(0.13, 0.095, 0.07) * (0.6 + 0.8 * s.r), s.a * 0.85); g += vec3(0.16, 0.19, 0.22) * s.a * smoothstep(0.52, 0.6, s.r); }
  else if (id == 9) g += s.a * 0.15;
  else if (id == 11) g = mix(g, mix(vec3(0.75, 0.16, 0.30), vec3(0.45, 0.20, 0.62), step(0.5, mid.x)), s.a * 0.8);
  else if (id == 15) g = mix(g, vec3(0.2, 0.46, 0.075), 0.45 * smoothstep(0.45, 0.77, lo.z * 0.6 + mid.y * 0.4));
  else if (id == 17) g *= 1.0 + 0.055 * sin(p.x * 19.0 + mid.y * 6.0 + p.y * 4.0);
  else if (id == 19) g += (0.25 * s.a + 0.24 * smoothstep(0.82, 0.98, mid.x)) * vec3(0.6, 0.9, 1.0);
  else if (id == 21) g = mix(g, mix(vec3(0.96, 0.39, 0.1), vec3(0.68, 0.18, 0.62), step(0.47, mid.z)), s.a * 0.85);
  else if (id == 22) g = mix(g, vec3(0.37,0.17,0.08), s.a * 0.53);
  else if (id == 23) g *= 0.88 + 0.32 * smoothstep(0.38,0.78,lo.z);
  else if (id == 24) g = mix(g, vec3(0.95,0.31,0.035) * (0.42+s.r), s.a * 0.65);
  else if (id == 25) g = mix(g, vec3(0.11,0.23,0.045), s.a * 0.82);
  else if (id == 26) g = mix(g, vec3(0.67,0.49,0.11), s.a * 0.6);
  else if (id == 27) g += vec3(0.09,0.11,0.125) * smoothstep(0.49,0.62,s.r);
  else if (id == 28) g += vec3(0.24,0.22,0.21) * s.a;
  else if (id == 29) g = mix(g,vec3(0.16,0.22,0.072), smoothstep(0.51,0.83,lo.y) * (1.0-s.b) * 0.45);
  else if (id == 30) g = mix(g, vec3(0.095,0.155,0.17) + s.r * 0.24, s.a * 0.74);
  else if (id == 31) g = mix(g, vec3(1.0,0.89,0.73) * (s.r + 0.43), s.a * 0.83);
  if (uNatural > 0.) {
    // Keep the soil readable beneath animals, especially on sunlit grass.
    vec3 nature = g * tint;
    float lum = dot(nature,vec3(0.23,0.68,0.09));
    vec3 surface = mix(nature, vec3(lum), 0.11);
    if (id == 0 || id == ${TERRAIN_IDS.indexOf('meadow')} || id == ${TERRAIN_IDS.indexOf('marsh')}) {
      // Sunny tips dry in broad swathes and the hollows stay a deeper
      // blue-green. Retain the fine texture and the seasonal base colors.
      float dry = smoothstep(.29,.74,lo.g*.58+mid.r*.23+s.b*.19);
      surface *= mix(vec3(.54,.69,.95),vec3(.98,.91,.76),dry);
      surface = mix(surface, lum*vec3(.48,.79,.34),.13);
    }
    if (id == 1 || id == 2 || id == 23) {
      float tuft = smoothstep(0.32,0.78,mid.g * 0.64 + lo.y * 0.36);
      surface *= mix(vec3(.68, .71, .48), vec3(.96, .87, .82), tuft);
      surface = mix(surface, lum * vec3(.61,.67,.25), smoothstep(.63,.82,mid.x) * .65);
    }
    if (id == 3 || id == 4 || id == 5) {
      surface *= vec3(.76,.72,.66);
      surface = mix(surface, lum * vec3(.43,.66,.2), smoothstep(.32,.72,mid.z*.52+lo.x*.48)*.85);
      // Green hummocks and fallen leaves alternate in open woods. Keep
      // more of the litter where roots are actually shading the ground.
      if (id==4 || id==5) {
        float green = smoothstep(.19,.72,lo.a*.53+mid.y*.27+s.b*.2);
        vec3 moss = mix(vec3(.37,.62,.24),vec3(.68,.89,.34),lo.r);
        surface = mix(surface, lum*moss, green*(.89-.41*c.woods));
      }
    }
    // On exposed ground the low-frequency colour and a finer grain should
    // survive the same mip transitions. Reuse the two existing noise samples.
    if (id == 7 || id == 16 || id == 22) {
      float seams = smoothstep(.39,.68,lo.r*.47 + mid.b*.31 + s.r*.22);
      surface *= mix(vec3(.66,.69,.76),vec3(1.04,1.26,1.31),seams);
      surface = mix(surface,lum*vec3(1.21,.88,.51),.23);
    } else if (id == 1 || id == 2) {
      float drift = smoothstep(.33,.68,lo.b*.43 + lo.g*.24 + mid.r*.33);
      surface *= mix(vec3(.68,.77,.76),vec3(1.11,1.08,.87),drift);
    } else if (id == 3 || id == 4 || id == 15) {
      float leaf = smoothstep(.23,.72,mid.z*.62 + lo.b*.38);
      surface *= mix(vec3(.65,.83,.99),vec3(1.11,1.05,.74),leaf);
    }
    g = surface;
  }
  if (id >= ${TERRAIN_IDS.indexOf('swamp')}) g = wildSoil(g,id,p,lo,mid,s,uMonthMix,fw);
  return g;
}
/** A bank too steep for grass: beds of stone, the color of whatever lies on top. */
vec3 crag(int id, vec3 w, vec3 n, vec4 lo){
  // The beds are read along the face. Where a face turns from one side of a hill to the next, the two readings are blended, so no seam runs up the corner.
  float up = w.y * 1.55 + lo.x * 0.5, turn = smoothstep(-0.3, 0.3, (abs(n.x) - abs(n.z)) / max(abs(n.x) + abs(n.z), 1e-3)); vec4 s = mix(soilAt(5.0, vec2(w.x, up) * 0.55, 0.0), soilAt(5.0, vec2(w.z, up) * 0.55, 0.0), turn);
  float bed = 0.5 + 0.5 * sin(w.y * 15.0 + s.g * 3.0 + lo.y * 5.0);
  if (id == ${TERRAIN_IDS.indexOf('blue_ice')} || id == ${TERRAIN_IDS.indexOf('glacier')}) {
    vec3 cliff = mix(vec3(.047,.24,.43),vec3(.44,.83,.94),smoothstep(.25,.63,s.r*.58+lo.w*.42));
    return cliff * (.72+.26*bed+.23*s.g);
  }
  if (uNatural>.5) {
    // Read the same fractured rock as the dens and exposed boulders.
    // Project along all three axes so the grain never stretches on a
    // steep cut. The longer bands tilt into the face of the hill.
    const int layer=${SURFACES.rock_boulder_cracked[0]};
    const int stain=${SURFACES.lichen_rock[0]};
    vec3 at=w*vec3(.82,1.04,.82);
    at.y+=.17*lo.y+.044*w.x-.037*w.z;
    vec3 weights=n*n;
    weights*=weights;
    weights/=dot(weights,vec3(1.));
    vec3 stone=texture(uSurface,vec3(at.zy,float(layer))).rgb*weights.x
              +texture(uSurface,vec3(at.xz,float(layer))).rgb*weights.y
              +texture(uSurface,vec3(at.xy,float(layer))).rgb*weights.z;
    vec3 stainMap=texture(uSurface,vec3((w.xz+w.y*vec2(.43,.71))*.37,float(stain))).rgb;
    float grain=reliefOf(stone,layer), mottled=reliefOf(stainMap,stain);
    float dip=at.y*10.2+lo.r*4.5+.52*mottled;
    float seam=smoothstep(.67,1.,sin(dip+.64*sin(1.61*dip)+.78*s.r));
    bool desert=id==${TERRAIN_IDS.indexOf('desert_pavement')}||id==${TERRAIN_IDS.indexOf('wind_sand')};
    bool dry=desert||id==6||id==7||id==11||id==17||id==16||id==1;
    bool batholith=id==${TERRAIN_IDS.indexOf('granite')};
    bool cool=batholith||id==8||id==9||id==5||id==18||id==19;
    vec3 base=dry?vec3(.44,.248,.126):cool?vec3(.236,.236,.24):vec3(.284,.228,.169);
    if(id==${TERRAIN_IDS.indexOf('tidal_rock')} || id==${TERRAIN_IDS.indexOf('moraine')} ||
       id==${TERRAIN_IDS.indexOf('lichen_rock')})base=mix(base,uTerB[id],.51);
    if(batholith||w.y>3.6){
      // Linked fractures continue across tile boundaries and turn
      // down the flanks. On mesas, sediment beds replace the granite.
      if(dry){
        float layerLine=w.y*5.42+lo.y*.947+.35*sin(w.x*1.59+w.z*.792);
        float iron=.63+.37*smoothstep(-.934,.569,sin(layerLine)+.39*sin(layerLine*1.823));
        base=mix(vec3(.31,.125,.061),vec3(.632,.374,.175),lo.r)*iron;
        base+=vec3(.152,.117,.079)*smoothstep(.872,1.,sin(layerLine*2.72));
      }else{
        vec2 slope=w.xz*.531+w.y*vec2(-.27,.468)+.069*mottled;
        vec3 joint=plates(slope+.126*lo.gb);
        float faceLight=(joint.z-.47)*.45;
        float crack=1.-smoothstep(.008,.071,joint.y);
        float lip=(1.-smoothstep(.018,.086,abs(joint.y-.085)))*smoothstep(.32,.751,lo.r);
        base=mix(base,vec3(.31,.299,.292),batholith?.71:.29);
        base*=1.+faceLight-.341*crack+.142*lip;
      }
    }
    float moss=smoothstep(.31,1.52,mottled+lo.x-.48)*(.18+.78*LUSH[id]*n.y);
    base*=mix(vec3(1.),vec3(.46,.79,.33),moss);
    float grainShade=clamp(1.+.29*grain+.12*mottled+.35*(s.r-.5),.24,1.94);
    return base*grainShade*(.94+.13*bed-.24*seam);
  }
  if (id == ${TERRAIN_IDS.indexOf('tidal_rock')} || id == ${TERRAIN_IDS.indexOf('moraine')} || id == ${TERRAIN_IDS.indexOf('lichen_rock')}) return uTerB[id]*(.47+1.47*s.r)*(.77+.48*bed);
  vec3 c = id == 8 || id == 9 || id == 5 ? vec3(0.44, 0.44, 0.44) : id == 6 || id == 7 || id == 11 ? vec3(0.66, 0.36, 0.17) : vec3(0.42, 0.29, 0.17); return c * (0.45 + 1.1 * s.r) * (0.86 + 0.24 * bed);
}
// Little things lying about by the season: fallen leaves in autumn, daisies and buttercups in spring.
vec4 flecks(vec2 p, int id, float fw){
  if (fw > 0.07) return vec4(0.0);
  bool pink = id == ${TERRAIN_IDS.indexOf('petal_lawn')};
  bool blue = id == ${TERRAIN_IDS.indexOf('blue_flower_field')};
  bool gold = id == ${TERRAIN_IDS.indexOf('ginkgo_leaves')};
  bool scarlet = id == ${TERRAIN_IDS.indexOf('maple_drift')};
  if (pink || blue || gold || scarlet) {
    // The shapes turn with the wind and have room to move inside
    // their cell. Leave the same drifts visible at both camera heights.
    float density=pink?10.2:blue?9.:6.73;
    vec3 drift=nz0(.917*p).xyz;
    vec2 at=mat2(.8,-.6,.6,.8)*p*density+(drift.yz-.5)*.527, cell=floor(at);
    float rotation=hash1(cell+7.), variant=hash1(cell+41.);
    if (hash1(cell)>.197+.815*drift.x) return vec4(0.);
    vec2 d=fract(at)-.5-(vec2(rotation,variant)-.5)*(pink?.672:.413);
    float sn=sin(6.28*rotation), co=cos(6.28*rotation);
    d=mat2(co,-sn,sn,co)*d;
    float radius=length(d), ang=atan(d.x,d.y+.00001), edge;
    vec3 col;
    if (pink) {
      edge=length(vec2(d.x,d.y*.706))-.129-.035*variant+.049*smoothstep(.89,.996,cos(ang));
      col=mix(vec3(1.,.36,.55),vec3(1.,.925,.92),variant);
    } else if (blue) {
      edge=radius-.191-.046*cos(ang*5.)-.092*variant;
      col=mix(vec3(.978,.974,1.),mix(vec3(.106,.249,.873),vec3(.283,.667,1.),variant),smoothstep(.051,.118,radius));
    } else if (gold) {
      vec2 tip=d+vec2(0.,.139);
      float fan=length(tip)-.374+.091*(1.-smoothstep(0.,.054,abs(d.x)));
      edge=max(fan,abs(tip.x)*.427-tip.y);
      edge=min(edge,max(abs(d.x)-.013,abs(d.y+.17)-.126));
      col=mix(vec3(.952,.421,.02),vec3(1.,.915,.196),variant)*(.94+.052*cos(ang*13.));
    } else {
      edge=radius-.209-.081*cos(ang*7.)-.033*cos(ang*14.);
      edge=min(edge,max(abs(d.x)-.013,abs(d.y+.207)-.132));
      col=mix(vec3(.603,.018,.037),vec3(.998,.249,.038),variant);
    }
    float aa=fw*density*.626;
    return vec4(col,(1.-smoothstep(-aa,aa,edge))*(1.-smoothstep(.025,.069,fw))*(blue?.83:.96));
  }
  float green = (id == 0 || id == 2) ? 1.0 : 0.0, wood = (id == 4 || id == 0) ? 1.0 : (id == 5 || id == 3) ? 0.4 : 0.0;
  vec2 g = p / 0.17, c = floor(g); float h = hash1(c), k = hash1(c + 41.0);
  float chance = green * uMonthMix.y * 0.055 + green * uMonthMix.z * 0.02 + wood * uMonthMix.w * 0.24;
  if (id == 14) chance = 0.32;
  if (id == ${TERRAIN_IDS.indexOf('steppe')}) chance = .17*uMonthMix.y+.19*uMonthMix.z;
  if (id == ${TERRAIN_IDS.indexOf('lenga_floor')}) chance = .12+.22*uMonthMix.w;
  if (id == ${TERRAIN_IDS.indexOf('alpine_meadow')}) chance = .41*uMonthMix.y + .56*uMonthMix.z;
  if (id == ${TERRAIN_IDS.indexOf('sorrel_bed')}) chance = .26*uMonthMix.y;
  if (id == ${TERRAIN_IDS.indexOf('bluebell_wood')}) chance = .6*uMonthMix.y + .19*uMonthMix.z;
  if (id == ${TERRAIN_IDS.indexOf('oak_litter')}) chance = .1+.21*uMonthMix.w;
  if (id == ${TERRAIN_IDS.indexOf('tundra')}) chance = .21;
  if (id == ${TERRAIN_IDS.indexOf('marsh')}) chance = .064;
  // At camera range, the curved stems and petals replace the ground paint.
  float flatFlowers = smoothstep(.007,.017,fw);
  h /= pow(nz0(p * 0.26 + 3.0).y, 3.0) * 6.0 + 0.04; if (h > chance) return vec4(0.0);
  vec2 d = (fract(g) - 0.5 - (vec2(hash1(c + 7.0), hash1(c + 13.0)) - 0.5) * 0.5) * 0.17; bool leafy = uMonthMix.w > 0.3 && id != 14;
  float r = 0.019 + 0.012 * k, t = atan(d.y, d.x) + k * 6.0, edge = leafy ? length(d * vec2(1.0, 1.0 + k)) : length(d) * (1.0 + 0.16 * cos(t * 5.0)), a = 1.0 - smoothstep(r - fw * 0.7, r + fw * 0.7, edge);
  vec3 leaf = k < 0.35 ? vec3(0.72, 0.18, 0.04) : k < 0.7 ? vec3(0.90, 0.42, 0.05) : vec3(0.86, 0.62, 0.08);
  vec3 bloom = k < 0.55 ? vec3(1.0, 1.0, 0.96) : k < 0.8 ? vec3(1.0, 0.75, 0.05) : vec3(0.92, 0.35, 0.55); if (!leafy && k < 0.55) bloom = mix(vec3(0.95, 0.65, 0.05), bloom, smoothstep(r * 0.3, r * 0.42, length(d)));
  if(id==${TERRAIN_IDS.indexOf('bluebell_wood')}) bloom=mix(vec3(.104,.109,.593),vec3(.493,.369,.944),k);
  if(id==${TERRAIN_IDS.indexOf('sorrel_bed')}) bloom=mix(vec3(.76,.46,.66),vec3(.95,.97,.83),k);
  if(id==${TERRAIN_IDS.indexOf('alpine_meadow')}) bloom=k<.389?vec3(.264,.23,.874):k<.78?vec3(.95,.95,.83):vec3(.88,.317,.045);
  if(id==${TERRAIN_IDS.indexOf('steppe')}) bloom=k<.82?vec3(.98,.802,.369):vec3(.523,.381,.838);
  if(id==${TERRAIN_IDS.indexOf('oak_litter')}||id==${TERRAIN_IDS.indexOf('lenga_floor')}) leafy=true;
  return vec4(leafy ? leaf : bloom, a * (leafy ? .76 : flatFlowers*.86));
}
${PAVING}
`;

const PAINT = /* glsl */`
${GLSL_NOISE}${PARS}
void main(){
vec2 gp = vWorld.xz; float fw = max(length(vec2(fwidth(gp.x), fwidth(gp.y))) * 0.6, 1e-4);
ivec2 gt = ivec2(clamp(floor(gp + uPad), vec2(0.0), uSize + uPad * 2.0 - 1.0)); vec4 gd = texelFetch(uTiles, gt, 0); int flags = int(gd.g * 255.0 + 0.5);
float inTank = 0.0; vec3 g;
if (vKind.x == 0) {
  bool tankFloor = (vKind.y & ${TANK_FLOOR}) != 0; Cell c = cellAt(warp(gp), tankFloor); c.wet = fray(c.wet, gp);
  vec4 n1 = nz(gp * 0.17), n2 = nz(gp * 0.92 + 11.0); int id = c.a, id2 = c.b;
  // Two grounds meet where the taller stands over the lower: tufts lean out over sand, stones lie half sunk in grass.
  vec3 face = normalize(vLie); float h1, h2, rise = length(face.xz) / max(face.y, 0.05) / ${(ROLL * 2).toFixed(2)}, steep = 1.0 - 1.0 / sqrt(1.0 + rise * rise);
  g = soil(id, gp, n1, n2, c, h1, fw); h2 = h1;
  // The lines of a border and of a bank are bent by the same three readings of eased noise: long bends, short ones, and nibbles the size of a stone or a tuft.
  bool shore = !tankFloor && c.wet > .02 && c.wet < .82; vec4 bend = vec4(.5), fine = vec4(.5), nib = vec4(.5);
  if (shore || (id != id2 && !tankFloor)) { bend = nzm(gp*.92+11.); fine = nzm(gp*3.3+7.); nib = nzm(gp*9.7+3.); }
  if (id != id2) {
    vec3 other = soil(id2, gp, n1, n2, c, h2, fw);
    if (tankFloor) {
      float bank = c.m + (h1-h2)*.2 + (n2.w-.5)*(id < id2 ? .52 : -.52);
      g = mix(other, g, smoothstep(-.44,.44,bank));
    } else if (isWater(id) != isWater(id2)) { float under = smoothstep(.47, .55, c.wet); g = isWater(id) ? mix(other, g, under) : mix(g, other, under); }
    else {
      // Keep the tile centre legible for the brush. Across the boundary use
      // one signed field, so the two materials agree when their order swaps.
      // The edge is a line, not a haze. It wanders in long and short bends and is nibbled at the scale of a stone or a tuft, whatever
      // stands taller in the two pictures leans over it, and where turf meets bare ground the turf sends tongues out. Two kinds of
      // grass still run into one another softly.
      float both = min(LUSH[id],LUSH[id2]);
      float rough = (bend.w-.5)*.36 + (n1.w-.5)*.2 + (fine.x-.5)*.22 + (nib.x-.5)*.1;
      float creep = (LUSH[id]-LUSH[id2])*(.06 + .16*smoothstep(.3,.75,fine.z*.6+bend.y*.4));
      float cut = c.m + clamp((h1-h2)*.16,-.06,.06) + (id < id2 ? rough : -rough) + creep;
      // Newly planted beds and windblown sand interleave over more
      // ground. The full strength of each soil still shows at its centre.
      bool bed = max(id,id2) >= ${TERRAIN_IDS.indexOf('feather_moss')};
      float blend = bed
        ? mix(smoothstep(-.88,.88,cut),smoothstep(-.16,.16,cut),.24-.16*both)
        : mix(smoothstep(-.62,.62,cut),smoothstep(-.1,.1,cut),.74-.55*both);
      g = mix(other,g,blend) * (1. - .2*blend*(1.-blend));
    }
  }
  // Leaf litter and moss advance under the actual canopy. Painting it
  // into the cached soil keeps it off the paths and out of the draw loop.
  float grove=c.woods*LUSH[id]*(1.-c.wet);
  if(uNatural>.5 && !tankFloor && grove>.01){
    const int layer=${SURFACES.forest_leaves_03[0]};
    vec3 fallen=texture(uSurface,vec3(gp*.49+(n2.xy-.5)*.048,float(layer))).rgb;
    float d=reliefOf(fallen,layer);
    float deep=smoothstep(.16,.9,grove+.55*(n2.w-.5)+.23*(n1.x-.5)+.045*d);
    float moss=smoothstep(.31,.69,n1.x*.38+n2.z*.42+fallen.g*.2+.07);
    vec3 floorColor=mix(vec3(.161,.082,.033),vec3(.061,.124,.036),moss);
    floorColor*=clamp(1.+d*.38,.3,2.);
    g=mix(g*mix(vec3(1.),vec3(.53,.7,.87),grove),floorColor,.66*deep);
  }
  // A bank is not a ring. Here the land's own cover runs down to a dark wet lip, there a bar of silt lies open, and how wide
  // either is wanders along the shore. Next to the water the silt is soaked, in a line that follows the water's edge.
  if (shore) {
    vec4 grit = soilAt(4.,gp/1.43,0.), along = nz(gp*.43+23.);
    int pool = isWater(id) ? id : id2, land = isWater(id) ? id2 : id;
    // Meltwater and pack ice keep their white rim all the way round, and beside snow or ice the bank is frost, not sand.
    bool icy = pool == ${TERRAIN_IDS.indexOf('meltwater')} || pool == ${TERRAIN_IDS.indexOf('pack_ice')};
    float cold = land == ${TERRAIN_IDS.indexOf('snow')} || land == ${TERRAIN_IDS.indexOf('glacier')} || land == ${TERRAIN_IDS.indexOf('blue_ice')} ? .7 : 0.;
    float bar = smoothstep(.34,.64,along.x*.62+n2.y*.38); if (icy) bar = .7+.3*bar;
    float ragged = (bend.x-.5)*.13 + (fine.y-.5)*.13 + (nib.y-.5)*.07 + (grit.r-.5)*.07 + ((isWater(id) ? h2 : h1)-.5)*.04;
    float from = mix(.4,.1,bar) - ragged;
    float beach = smoothstep(from,from+.085,c.wet);
    float damp = smoothstep(from-.17,from+.03,c.wet)*(1.-smoothstep(.60,.82,c.wet))*(1.-.8*bar);
    float soaked = smoothstep(.405,.455,c.wet+(grit.g-.5)*.08+(along.w-.5)*.05);
    vec3 silt = mix(bank(pool,0.,grit.r),bank(pool,1.,grit.r),soaked*.86+.14*smoothstep(.2,.45,c.wet));
    // Silt is ground from what lies round the pool: greyer on scree, redder on red earth. Under turf it stays the colour of sand.
    if (!icy && !isWater(land)) { vec3 kin = uTerB[land]; silt = mix(silt,kin*(dot(silt,vec3(.3,.6,.1))/max(dot(kin,vec3(.3,.6,.1)),.06)),.38*(1.-LUSH[land])); }
    if (!icy) silt = mix(silt,vec3(.74,.82,.89)*(.62+.5*grit.r),max(uSnow*.62,cold)*(1.-.55*soaked));
    // Carry grains of sand and washed gravel across the water line.
    // Bake this only in the bank strip, using the existing surface sheet.
    if (uNatural>.5 && !icy) {
      const int gravel = ${SURFACES.coral_gravel[0]}, sand = ${SURFACES.sand_02[0]};
      float specks = reliefOf(texture(uSurface,vec3(gp*.89,float(gravel))).rgb,gravel);
      float grains = reliefOf(texture(uSurface,vec3(gp*2.06,float(sand))).rgb,sand);
      float shingle=smoothstep(.32,.68,along.x*.54+fine.w*.46);
      silt *= 1. + clamp(mix(.118*grains,.209*specks,shingle),-.48,.47);
      // Waterlogged soil darkens at freshwater margins. Damp moss
      // follows pockets of turf, fading out on ice, sand and open mud.
      if (pool==${TERRAIN_IDS.indexOf('fresh_ford')} || pool==${TERRAIN_IDS.indexOf('fresh_pool')} ||
          pool==${TERRAIN_IDS.indexOf('jade_stream')} || pool==${TERRAIN_IDS.indexOf('oxbow')} || pool==${TERRAIN_IDS.indexOf('fresh')} || pool==${TERRAIN_IDS.indexOf('reed_channel')} || pool==${TERRAIN_IDS.indexOf('swamp')}) {
        float turf = isWater(land) ? 0. : LUSH[land];
        float coverNoise = .51*along.y+.23*bend.z+.13*nib.z+.13*n1.x+.054*specks;
        float live = turf*smoothstep(.35,.64,coverNoise+.13*c.woods)*(1.-smoothstep(.26,.58,c.wet));
        vec3 moss = vec3(.104,.148,.042)*(.63+.51*grit.r+.11*grains);
        silt *= mix(vec3(1.),vec3(.58,.66,.68),clamp(.24+soaked*.55+.42*c.woods,0.,1.)*(1.-cold));
        silt = mix(silt,moss,live*.85*(1.-uSnow));
      }
      float tide=c.wet+.032*(fine.x-.5)+.015*(nib.y-.5)+.01*specks;
      float lip=smoothstep(.403,.49,tide)*(1.-smoothstep(.49,.55,tide));
      silt *= mix(vec3(1.),vec3(.68,.74,.77),lip);
    }
    g = mix(g*mix(vec3(1.),vec3(.64,.69,.63),damp),silt,beach*(1.-smoothstep(.58,.82,c.wet)));
  }
  // Where the slope is too much for the cover, the rock shows. The slope is known corner by corner of the fans, so its edge is broken up by the
  // lie of the cover itself before it is drawn: a hem cut straight from the slope follows the triangles as a row of teeth.
  if (steep > 0.05 && !isWater(id) && c.wet < .24) {
    vec3 rock = crag(id, vWorld, face, n1); float chip = nz(gp * 2.6).y, rag = n2.z * 0.5 + n1.w * 0.28 + chip * 0.22;
    float hold = steep + (n1.z - 0.5) * 0.09 + (n2.y - 0.5) * 0.1 + (chip - 0.5) * 0.07 + (0.5 - h1) * 0.06;
    float bare = max(smoothstep(0.1, 0.2, hold), smoothstep(0.0, 0.05, rag - 0.74 + steep * 2.3) * smoothstep(0.045, 0.08, steep)) * (1. - smoothstep(.12, .24, c.wet));
    if(id==${TERRAIN_IDS.indexOf('snow')})bare*=smoothstep(.118,.341,hold+.138*(n2.y-.5));
    g = mix(g * (1.0 - 1.1 * min(steep, 0.2)), rock, bare);
  }
  vec4 fl = flecks(gp, id, fw); if (c.wet < 0.2 && steep < 0.2) g = mix(g, fl.rgb, fl.a);
  if (gd.a > 0.02) { float dv = nz(gp * 1.7 + 31.0).x * 0.45 + nz(gp * 5.3).y * 0.3 + n2.z * 0.25 - (0.86 - gd.a * 0.27); g = mix(g, g * vec3(0.50, 0.40, 0.32), 0.55 * smoothstep(-0.02, 0.09, dv)); }
  if (vAux > 0.02) g = mix(g, vec3(0.20, 0.17, 0.12), smoothstep(0.0, 1.0, vAux) * 0.6);
  if (uSnow > 0.02 && !tankFloor && !isWater(id)) {
    vec4 s = soilAt(7.0, gp / 2.8, 0.0); float th = 0.08 + uSnow * 0.74, s0 = ((flags & 4) != 0 && id != 9 ? 0.26 : 0.0) +      // keepers clear a good part of every exhibit
       nz(gp * 0.31 + 50.0).w * 0.62 + nz(gp * 1.5 + 5.0).x * 0.22 + (1.0 - s.b) * 0.12 + c.wet * 0.12 + smoothstep(.3, .46, c.wet) * 0.5 + vAux * 0.1 + steep * 0.9, lie = smoothstep(-0.02, 0.10, th - s0);
    g = mix(g, mix(vec3(0.97, 0.985, 1.0), vec3(0.80, 0.89, 0.98), clamp(s.g * 1.1 - 0.1, 0.0, 1.0)) * (0.72 + 0.56 * s.r), lie);
  }
  g *= vTone; inTank = tankFloor ? 1.0 : 0.0;
} else if (vKind.x == 2) g = paving(vKind.y, gp, vAux, fw, uPathC[vKind.y]) * vTone;
else if (vKind.x == 3) { g = uPathE[vKind.y] * vTone; if (uSnow > 0.05) g = mix(g, vec3(0.88, 0.92, 0.95), cut(uSnow * 0.8 + 0.1 - nz(gp * 1.3).z, 0.03) * step(0.8, vTone)); }
else if (vKind.x == 6) { g = uPathC[1] * vTone * (0.96 + 0.06 * nz(vec2(gp.x * 0.35, gp.y * 3.0)).x + 0.07 * hash1(floor(gp / 0.05)) * (1.0 - smoothstep(0.02, 0.06, fw))); g = mix(g, vec3(0.80, 0.83, 0.86), uSnow * 0.35); }
else if (vKind.x == 7) g = uTerB[vKind.y] * 0.94 + vec3(0.004, 0.010, 0.012);
else { vec2 b = vec2(gp.x + gp.y, vWorld.y) / vec2(0.32, 0.16); b.x += mod(floor(b.y), 2.0) * 0.5; vec2 e = min(fract(b), 1.0 - fract(b)) * vec2(0.32, 0.16); g = vec3(0.50, 0.46, 0.40) * vTone * (0.9 + 0.2 * hash1(floor(b))) * (1.0 - 0.3 * ln(min(e.x, e.y), 0.006, fw)); }
bool own = (flags & 1) != 0; if (!own) g = mix(g, mix(vec3(dot(g, vec3(0.3, 0.6, 0.1))), uField, 0.2), 0.12);      // land the zoo does not own is a little faded
{ vec2 off = max(max(-gp, gp - uSize), 0.0); g = mix(g, uField, 0.94 * smoothstep(10.0, 40.0, length(off))); }      // far off, everything goes into the haze
if (inTank > .5) {
  g=seabed(g,gp,nzm(gp*6.27).rgb);
}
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
${KIND} varying vec3 vWorld; varying vec3 vLie; flat varying ivec2 vKind; varying float vTone; varying float vAux;
void main(){ vLie = normal; vKind = KIND; vTone = TONE; vAux = aMat.w / 255.0; vWorld = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }
`;
// Tufts and stones stand up from the ground and the wind moves them, so their colour comes with them. Everything else reads the sheet.
const sprayCell = (id: 'plume' | 'grass') => 'vec3(' + leafCell(id).join(',') + ')';
const VERT_PARS = /* glsl */`
${GLSL_SWAY_PARS.replace('attribute float aSway;', '')}${KIND}
uniform vec3 uCover; uniform vec4 uMonthMix;
uniform sampler2D uTiles; uniform vec2 uSize; uniform float uPad; uniform vec3 uTerA[${TERRAIN_IDS.length}]; uniform vec3 uTerB[${TERRAIN_IDS.length}]; uniform float uSnow; uniform vec3 uField; uniform sampler2D uOver; uniform float uOverOn; varying vec4 vOwn; varying vec2 vSpray; varying float vPaved;
`;
// Rain runs off between boards. Every other paving holds it where it lies level.
const VERT = /* glsl */`
vOwn = vec4(0.0); vSpray = vec2(0.); vPaved = KIND.x == 2 && KIND.y != ${PATH_IDS.indexOf('boardwalk')} && KIND.y != ${PATH_IDS.indexOf('hardwood')} ? normal.y : 0.;
if (KIND.x == 1 || KIND.x == 4) {
  bool blade = KIND.x == 1; vec3 c = (blade ? mix(uTerA[KIND.y], uTerB[KIND.y], 0.5) : uTerB[KIND.y]) * TONE; vec2 p = position.xz;
  if (blade) {
    int tag = int(aMat.w + .5);
    if (tag < 8) {
      vec3 cell = tag<4 ? ${sprayCell('grass')} : ${sprayCell('plume')};
      vec2 corner = vec2(float(tag & 1),float((tag >> 1) & 1));
      vSpray = cell.xy + cell.z * corner;
      c *= mix(vec3(.6,.74,.38),vec3(.91,1.,.72),corner.y);
      if (KIND.y==3 || KIND.y==4) c = mix(c,vec3(.081,.203,.042)*TONE,.77);
      if (KIND.y==1 || KIND.y==7) c = mix(c,vec3(.53,.374,.123)*TONE,.46);
      if(corner.y>0. && uTouchCount>0)transformed+=vec3(.115,.088,.115)*brushPast(position);
      if (tag >= 4) c *= mix(vec3(1.), vec3(1.36,1.25,1.01), corner.y);
      float ph = p.x * 1.7 + p.y * 2.3, bend = corner.y * uWind; transformed.x += bend * sin(uTime * 1.7 + ph) * 0.02; transformed.z += bend * cos(uTime * 1.3 + ph) * 0.013; c = mix(c, vec3(0.86, 0.9, 0.93), uSnow * 0.45);
    } else if (tag >= ${BED_SHADE}) {
      vSpray = vec2(-3.,float(tag & 7)*.5);
    } else if (tag >= ${RUSH}) {
      float t = float(tag & 3) * (tag >= ${EELGRASS} ? .33333 : .5);
      float sway = sin(p.x*2.9+p.y*1.2+uTime*1.82)*t*t*uWind;
      transformed.xz += vec2(.024,.013)*sway;
      if(t>0. && uTouchCount>0)transformed+=t*vec3(.147,.098,.147)*brushPast(position);
      c = mix(vec3(.072,.145,.031),vec3(.232,.353,.058),t)*TONE;
      if (tag >= ${EELGRASS}) {
        c = (tag >= ${ALGAE} ? vec3(.374,.064,.103) : tag >= ${RIVER_GRASS} ? vec3(.16,.368,.067) : vec3(.104,.31,.12))*TONE;
        c *= mix(vec3(.53,.69,.68),vec3(1.33,1.16,.88),t);
        transformed.xz += t*t*vec2(.023,.008)*sin(p.y*1.19+uTime*.96-t*.83)*(.73+.27*uWind);
        vSpray = vec2(-2.,t);
      } else {
        float meadow = .5+.5*sin(dot(p,vec2(.93,1.73))+sin(p.x*3.7));
        c *= mix(vec3(.68,.91,1.36),vec3(1.16,1.09,.97),meadow);
        if (tag >= ${RUSH_SEED}) c = vec3(.53,.335,.124)*TONE;
        c = mix(c,vec3(.81,.84,.85),uSnow*.57);
        vSpray = vec2(-1.,t);
      }
    } else {
      ${COVER_VERTEX}
    }
  } else {
    // Pebbles share the hue of the soil, with a pale edge on ice and
    // muted warm and cool greys on sand and tidal stone.
    c = mix(c, vec3(dot(c,vec3(.28,.61,.11))),.43);
    vSpray=vec2(0.,-1.);
    if (KIND.y == 11 || KIND.y == 31) c = mix(c,vec3(.51,.55,.44)*TONE,.44);
  }
  bool mine = (int(texelFetch(uTiles, ivec2(clamp(floor(p + uPad), vec2(0.0), uSize + uPad * 2.0 - 1.0)), 0).g * 255.0 + 0.5) & 1) != 0; if (!mine) c = mix(c, mix(vec3(dot(c, vec3(0.3, 0.6, 0.1))), uField, 0.25), 0.2);
  if (uOverOn > 0.0 && mine) { c = mix(c, vec3(dot(c, vec3(0.3, 0.6, 0.1)) * 0.75 + 0.16), 0.6 * uOverOn); vec4 o = textureLod(uOver, p / uSize, 0.0); c = mix(c, o.rgb, o.a * uOverOn); }
  vOwn = vec4(c, 1.0); if (blade) vNormal = normalMatrix * vec3(0.0, 1.0, 0.0);
}
`;
const LIGHT_PARS = /* glsl */`
#ifdef SEA
${GLSL_RIPPLES}
#endif
${GLSL_RINGS}
varying float vPaved; uniform float uRain, uSnow;
uniform sampler2D uCanopy; uniform vec4 uCanopyAt; uniform float uPlain;
uniform vec3 uCover;
${GLSL_SHEET} varying vec2 vSpray; uniform sampler2D uSprays; varying vec4 vOwn; uniform sampler2D uTiles; uniform vec2 uSize; uniform float uPad; uniform sampler2D uOver; uniform float uOverOn;
#ifdef TANKS
${GLSL_CAUSTIC}
#endif
`;
/** Lamps shine back from wet paving, and more from what stands on it. */
const GLSL_GLEAM = /* glsl */`
if (soaked > 0. && uMood > 0. && vPaved > .99) totalEmissiveRadiance += uPool * glowHere.r*glowHere.r*soaked * (.45*diffuseColor.rgb + .3*pool);
`;
const LIT = /* glsl */`
vec4 paint = vOwn.a > 0.5 ? vec4(vOwn.rgb, 0.0) : sheetAt();
if (vSpray.y < -.5 && vSpray.x==0.) {
  // Fine speckling on the pebbles, anchored to the stone.
  vec2 at=vWorld.xz+vWorld.y*vec2(.8,.36);
  float mineral=nz(at*9.).x*.31+nz(at*58.).y*.39;
  paint.rgb*=.65+mineral;
} else if (vSpray.x > 0.) {
  vec4 tuft = texture2D(uSprays,vSpray);
  if (tuft.a < .45) discard;
  float height = fract(vSpray.y * ${LEAF_GRID}.0);
  paint.rgb *= tuft.rgb * 1.51;
  // Let the bottom few centimetres disappear into the surrounding turf.
  paint.rgb = mix(sheetAt().rgb * .65, paint.rgb, smoothstep(.0,.32,height));
} else if (vSpray.x < -2.5) {
  paint = sheetAt();
  paint.rgb *= 1. - .64*vSpray.y*vSpray.y;
} else if (vSpray.x < -.5) {
  paint.rgb = mix(sheetAt().rgb * .56, paint.rgb, .36 + .64*vSpray.y);
  if (vSpray.x < -1.5) { paint.a = 1.; paint.rgb *= .53 + .47*vSpray.y; }
}
#ifdef SEA
  if (abs(paint.a - 0.5) < 0.02) { vec4 w = ripples(vWorld.xz); float near = 1.0 - smoothstep(8.0, 30.0, length(max(max(-vWorld.xz, vWorld.xz - uSize), 0.0))); vec3 sea = paint.rgb * (1.0 + (w.x - 0.5) * 0.55) + vec3(0.10, 0.17, 0.20) * clamp(dot(w.yz, vec2(-0.8, 0.6)) * 2.2, -0.35, 1.0); paint.rgb = mix(paint.rgb, mix(sea, vec3(1.0, 0.99, 0.95), smoothstep(0.71, 0.89, w.w) * smoothstep(0.02, 0.10, dot(w.yz, vec2(-0.8, 0.6))) * 0.45), near); }
#endif
#ifdef TANKS
// Resolve grains smaller than a texel of the cached terrain sheet only
// in the close camera. Keep the moving light independent of the grains.
if(paint.a>.86 && vOwn.a<.5 && uCover.z>.01){
  vec3 fleck=nz(vWorld.xz*39.2).rgb;
  float salt=smoothstep(.643,.86,fleck.g);
  float coal=smoothstep(.645,.865,fleck.b);
  paint.rgb*=1.+uCover.z*(.36*(fleck.r-.5)-coal*.413);
  paint.rgb+=vec3(.069,.064,.049)*salt*uCover.z;
}
#endif
// Rain soaks the land, but not the bed of a tank nor the open sea. On level paving it gathers in shallow puddles that hold the sky.
float soaked = 0., pool = 0.;
if (uWet > .01 && paint.a < .4) {
  soaked = uWet * (1. - .6*uSnow);
  paint.rgb = max(vec3(0.), mix(vec3(dot(paint.rgb, vec3(.3,.6,.1))), paint.rgb, 1. + .2*soaked)) * (1. - .28*soaked);
  if (vPaved > .99 && vOwn.a < .5) {
    vec4 dip = nzs(vWorld.xz*mat2(1.21,.63,-.55,1.38) + 5.3);
    float brim = dip.x*.68 + dip.z*.32, edge = mix(.94,.61,soaked);
    pool = smoothstep(edge, edge + .025, brim);
    paint.rgb *= 1. - .16*soaked*smoothstep(edge - .1, edge, brim);
    if (pool > .01) {
      vec3 above = vec3(.45,.55,.62) * (1. - .8*uLamps);      // a pale sky, in whatever light the park stands, and a dark one once the lamps are lit
      if (uPlain < .5 && uRain > .02) {
        float fw = max(fwidth(vWorld.x) + fwidth(vWorld.z), 1e-4) * .6;
        if (fw < .042) above += 1.6*rings(vWorld.xz, fw, uRain).z;
      }
      paint.rgb = mix(paint.rgb, above, pool*(.32 + .3*smoothstep(edge, edge + .22, brim)));
      pool *= dip.y*dip.y;                 // a lamp glints on some of the water, not on all of it
    }
  }
}
// Light passes through the leaves. Retain the blue of the sky in the
// shadow. The real shadow map, when present, already handles direct sun.
vec2 soft = texture2D(uCanopy,vWorld.xz*uCanopyAt.xy+uCanopyAt.zw).rg;
paint.rgb *= (1.0 - soft.x * vec3(.32,.30,.245));
if(uPlain>.5){
  float shadow = soft.y * (1. - .79 * uDusk) * (1. - .4 * uWet);
  paint.rgb *= 1. - shadow * vec3(.62,.54,.385);
}
// An overlay moves by the second, so it is laid over the paint and never kept in it. Lines of the grid go on top: the sheet says how dark in its alpha.
if (uOverOn > 0.0 && vOwn.a < 0.5 && (int(texelFetch(uTiles, ivec2(clamp(floor(vWorld.xz + uPad), vec2(0.0), uSize + uPad * 2.0 - 1.0)), 0).g * 255.0 + 0.5) & 1) != 0) {
  vec4 o = texture2D(uOver, vWorld.xz / uSize); paint.rgb = mix(mix(paint.rgb, vec3(dot(paint.rgb, vec3(0.3, 0.6, 0.1)) * 0.75 + 0.16), 0.6 * uOverOn), o.rgb, o.a * uOverOn);
}
if (paint.a < 0.36) paint.rgb = mix(paint.rgb, vec3(0.024, 0.011, 0.033), paint.a);
diffuseColor.rgb = paint.rgb;
`;

/** How many shades of dirty an exhibit's ground can be painted. A little more dirt than yesterday then seldom changes anything. */
export const DIRT_STEPS = 15;
// What a block of ground is made of under the turf, top to bottom.
const BEDS = ['#9A6A40', '#8A5B36', '#7A4F2F', '#6B4429', '#5C3A23'];
/** Everything solid is drawn before the ground, so that no light is worked out for land that is hidden. */
export const UNDER = { ground: 1 } as const;

export class Ground {
  readonly cover: GroundCover;
  readonly canopy: Canopy;
  readonly u = { uCover: { value: new THREE.Vector3() }, uTiles: { value: null as THREE.DataTexture | null }, uSize: { value: new THREE.Vector2(1, 1) }, uPad: { value: 0 }, uOver: { value: null as THREE.DataTexture | null }, uOverOn: { value: 0 }, uRain: { value: 0 }, uGrid: { value: 0 }, uField: { value: new THREE.Color() } };
  /** What is drawn: the sheet under the light. `paint` works out what goes on the sheet. */
  readonly material: THREE.MeshLambertMaterial; private readonly paint: THREE.ShaderMaterial; private readonly depth = shadowOnly('solid'); readonly sheet = new Sheet();
  readonly over: Uint8Array;
  readonly baseY: number;
  relief: Relief;
  /** Goes up when land on the rim of the map changes, and what lies outside has to follow. */
  border = 0; private readonly apron: number;
  private readonly group = new THREE.Group();
  private readonly chunks: (THREE.Mesh | null)[] = [];
  private readonly resident = new Set<number>();
  private readonly nearby = new Set<number>();
  private lastSight = -1;
  private readonly dirty = new Set<number>();
  private readonly tiles: Uint8Array; private readonly before: Uint8Array;
  private canopyVersion=-1;
  private woods?:Uint8Array;
  private readonly tris = new Tris();
  private readonly cw: number; private readonly ch: number;
  private rim: THREE.Mesh | null = null; private rimDirty = true;
  private readonly plain: THREE.MeshLambertMaterial;

  /** `sample` cuts a small block for a picture, with sides to it. A zoo has none: the land runs on (view-outskirts.ts). */
  constructor(private scene: THREE.Object3D, private shade: Shade, sim: Sim, private readonly sample = false) {
    const w = sim.state.world, n = w.w * w.h, A = this.apron = sample ? 0 : APRON;
    this.relief = { world: w, exhibitAt: sim.d.exhibitAt, tank: new Uint8Array(n), built: sim.d.buildingAt };
    this.cw = Math.ceil(w.w / CHUNK); this.ch = Math.ceil(w.h / CHUNK);
    this.tiles = new Uint8Array((w.w + A * 2) * (w.h + A * 2) * 4); this.before = new Uint8Array(this.tiles.length); this.over = new Uint8Array(n * 4);
    const tex = (d: Uint8Array, f: THREE.MagnificationTextureFilter, pad = 0) => { const t = new THREE.DataTexture(d as Uint8Array<ArrayBuffer>, w.w + pad * 2, w.h + pad * 2, THREE.RGBAFormat); t.magFilter = f; t.minFilter = f; t.needsUpdate = true; return t; };
    this.u.uTiles.value = tex(this.tiles, THREE.NearestFilter, A); this.u.uPad.value = A; this.u.uOver.value = tex(this.over, THREE.LinearFilter); this.u.uSize.value.set(w.w, w.h);
    this.u.uField.value = shade.field;
    this.canopy = new Canopy(w,sample);
    this.material = patch(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), shade, {
      key: 'ground', uniforms: { ...this.u, ...this.sheet.u, uCanopy:{value:this.canopy.texture}, uCanopyAt:{value:this.canopy.uv}, uSprays:{ value: leafBoard() } }, vertexPars: VERT_PARS, vertexBegin: VERT, fragmentPars: LIGHT_PARS, color: LIT,
      // Only flip the two-sided sprays. A smoothed ridge can point away
      // from the camera even while its front triangles are visible.
      normal: 'if (vOwn.a > 0.5 && normal.z < 0.) normal = -normal;',
      light: 'if (uOverOn > 0.0 && paint.a < 0.6) asDrawn = 0.8 * uOverOn;\n#ifdef TANKS\nif (paint.a > 0.75) { float net = caustic(vWorld.xz); reflectedLight.directDiffuse *= vec3(.39,.52,.68) + .84 * net; lampGain.y = .5 + .9 * net; }\n#endif' + GLSL_DEW + GLSL_GLEAM,
    });
    this.cover = new GroundCover(this.group,this.material);
    this.u.uCover.value = this.cover.focus;
    this.paint = new THREE.ShaderMaterial({ uniforms: { ...shade.u, ...this.u, ...details, uGroundPixels: this.sheet.pixelsPerTile, uSoil: { value: soilStack() } }, vertexShader: PAINT_V, fragmentShader: PAINT, side: THREE.DoubleSide, blending: THREE.NoBlending });
    this.plain = patch(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), shade, { key: 'plain', indoors: true });
    this.baseY = levelY(Math.min(commonLevel(w), minLevel(w.heights) + 1)) - 0.62;
    for (let i = 0; i < this.cw * this.ch; i++) { this.chunks.push(null); this.dirty.add(i); }
    this.scene.add(this.group);
    this.readTiles(sim); this.reline();
  }

  /** Have a piece of land painted on the sheet: the first `count` corners of its shape. */
  lay(m: THREE.Mesh, count: () => number): void { m.renderOrder = UNDER.ground; this.sheet.add(m, this.paint, count); }
  /** Light on tank floors and glints on open sea cost something on every pixel, so they are only compiled in once a zoo has them. */
  private know(what: 'TANKS' | 'SEA'): void { const m = this.material, d = m.defines ??= {}; if (what in d) return; d[what] = ''; m.needsUpdate = true; }
  /** Get the picture of the ground up to date for this camera. Before every frame. */
  show(gl: THREE.WebGLRenderer, c: THREE.OrthographicCamera|THREE.PerspectiveCamera, w: number, h: number, dt = 1, moving = false): void {
    const u = this.u, s = this.seen; if (s.grid !== u.uGrid.value || s.plain !== this.shade.u.uPlain.value) { s.grid = u.uGrid.value; s.plain = this.shade.u.uPlain.value; this.sheet.redo(); }
    const soft = this.shade.stamp + this.turns; if (s.soft !== soft) { s.soft = soft; this.sheet.freshen(); }
    this.sheet.under.copy(this.shade.u.uTerA.value[this.edge]).lerp(this.shade.u.uTerB.value[this.edge], 0.4); this.sheet.paint(gl, c, w, h, dt, moving);
  }
  private readonly seen = { grid: 0, plain: 0, soft: -1 };
  /** Where the sole of a boot comes to rest: on the slab, on the soil, at the bottom of a ditch, or wading to the hip. */
  footing(x: number, y: number): number {
    const r = this.relief, w = r.world, level = groundY(w, x, y);
    const [u, v] = r.flow?.fences?.grid(x, y) ?? [x, y];
    const i = Math.min(w.w - 1, Math.max(0, Math.floor(u))), j = Math.min(w.h - 1, Math.max(0, Math.floor(v))), t = j * w.w + i;
    if (r.flow?.near[t] ? r.flow.covers(x, y) : w.path[t]) return level + PATH_RISE;
    if (r.tank[t] || w.path[t]) return level;
    const d = ditches(r, i, j);
    return Math.max(reliefY(r, u, v, d, nearWater(r, i, j)) + level - groundY(w, u, v), d.length ? -9 : level - WATER_DROP - 0.17);
  }
  /** One bit per planted quarter, plus two describing its silhouette.
   * No save data, deferred jobs or meshes for individual blades. */
  private planting(sim:Sim){
    const {props,exhibits}=sim.d.versions;
    if(this.bedVersion===props && this.tankVersion===exhibits)return;
    this.bedVersion=props;
    this.tankVersion=exhibits;
    const r=this.relief,w=r.world,beds=new Uint8Array(w.w*w.h);
    for(const p of sim.state.props){
      const x=Math.floor(p.x),y=Math.floor(p.y),tile=y*w.w+x;
      const def=PROPS[p.def];
      if(!r.tank[tile] || (def.kind!=='aquatic'&&def.kind!=='rock'))continue;
      if(def.size===2)beds[tile]|=15;
      else beds[tile]|=1<<((p.x-x>=.5?1:0)+(p.y-y>=.5?2:0));
      if(def.height>=.62)beds[tile]|=32;
      if(def.biomes.includes('reef')||p.def==='gracilaria')beds[tile]|=16;
    }
    // Keep both the low reef mesh and the individual blades out of a
    // sealed passage. Its floor is still a tank for swimmers and water.
    for(const e of sim.state.exhibits)if(e.gallery){
      for(const t of galleryTiles(w.w,e.gallery))beds[t]=PASSAGE_BED;
    }
    if(r.beds){
      const changes:number[]=[];
      for(let i=0;i<beds.length;i++)if(r.beds[i]!==beds[i])changes.push(i);
      if(changes.length)this.touch(changes,0);
    }
    r.beds=beds;
  }
  private bedVersion=-1;
  private tankVersion=-1;
  /** A planting stroke changes the forest floor, even on level land.
   * Keep shore distances, mowing and the land outside the park intact. */
  updateWoodland(sim: Sim) {
    if (sim.d.versions.props === this.canopyVersion) return;
    this.planting(sim);
    const w = sim.state.world, a = this.apron, row = w.w + a * 2;
    const woods = woodland(w, sim.state.props);
    this.canopyVersion = sim.d.versions.props;
    const changed = new Set<number>();
    for (let i = 0; i < woods.length; i++) {
      if (woods[i] === this.woods?.[i]) continue;
      const x = i % w.w, y = i / w.w | 0, k = ((y + a) * row + x + a) * 4 + 1;
      this.tiles[k] = this.before[k] = (this.tiles[k] & 63) | (woods[i] << 6);
      changed.add((y >> 3) * 4096 + (x >> 3));
    }
    this.woods = woods;
    if (changed.size) {
      this.touchBlocks(w, changed, true);
      this.u.uTiles.value!.needsUpdate = true;
    }
  }

  /** Copy everything the shader needs to know about each tile. Small enough to do whole. */
  readTiles(sim: Sim): void {
    const w = sim.state.world, n = w.w * w.h, r = this.relief, t = this.tiles, dirt = new Map<number, number>(), tanks = new Set<number>();
    r.world = w; r.exhibitAt = sim.d.exhibitAt; r.built = sim.d.buildingAt; r.tank.fill(0);
    for (const e of sim.state.exhibits) { dirt.set(e.id, e.dirt); if (e.tank) { tanks.add(e.id); for (const i of e.tiles) r.tank[i] = e.salinity === 'salt' ? SALT_TANK : FRESH_TANK; } }
    this.planting(sim);
    if(!this.woods||this.canopyVersion!==sim.d.versions.props){
      this.woods=woodland(w,sim.state.props);
      this.canopyVersion=sim.d.versions.props;
    }
    const shore = shoreDistance(r), kept = this.kept(w, r.built, r.exhibitAt);
    const A = this.apron, row = w.w + A * 2; if (A) { const id = outerTerrain(w); this.sea = false; for (let y = -A; y < w.h + A; y++) for (let x = -A; x < w.w + A; x++) if (x < 0 || y < 0 || x >= w.w || y >= w.h) { const k = ((y + A) * row + x + A) * 4; t[k] = id(x, y); t[k + 1] = y >= w.h ? 5 << 3 : 0; t[k + 2] = WATER_ID[t[k]] ? 255 : 0; t[k + 3] = 0; if (WATER_ID[t[k]]) this.sea = true; } }
    for (let i = 0; i < n; i++) {
      const ex = r.exhibitAt[i], k = (((i / w.w | 0) + A) * row + (i % w.w) + A) * 4; t[k] = w.terrain[i]; t[k + 1] = (w.owned[i] ? 1 : 0) | (r.tank[i] ? 2 : 0) | (ex ? 4 : 0) | (kept[i] << 3) | (this.woods[i] << 6);
      t[k + 2] = shore[i]; t[k + 3] = ex && !r.tank[i] ? Math.round(Math.min(100, dirt.get(ex) ?? 0) * DIRT_STEPS / 100) * (255 / DIRT_STEPS) : 0;
    }
    const rim = new Int32Array(TERRAIN_IDS.length); for (let i = 0; i < n; i++) { const x = i % w.w, y = (i / w.w) | 0; if (!x || !y || x === w.w - 1 || y === w.h - 1) rim[w.terrain[i]]++; } this.edge = rim.indexOf(Math.max(...rim));
    if (tanks.size) this.know('TANKS'); if (this.sea) this.know('SEA');
    // A change of dirt or tree cover can be painted locally. Include
    // the neighboring texels sampled on either side of a block edge.
    const b = this.before, soiled = new Set<number>(), planted = new Set<number>(); let dirtier = false, other = !this.read; this.read = true;
    for (let k = 0; k < t.length && !other; k += 4) {
      if (t[k] !== b[k] || ((t[k + 1] ^ b[k + 1]) & 63) || t[k + 2] !== b[k + 2]) other = true;
      else if (t[k + 1] !== b[k + 1] || t[k + 3] !== b[k + 3]) { const i = k >> 2, x = i % row - A, y = (i / row | 0) - A; dirtier = true; (t[k + 1] !== b[k + 1] ? planted : soiled).add((y >> 3) * 4096 + (x >> 3)); }
    }
    if (other) this.turns++;
    else { this.touchBlocks(w, soiled); this.touchBlocks(w, planted, true); }
    if (other || dirtier) { b.set(t); this.u.uTiles.value!.needsUpdate = true; }
  }

  /** Dirt can wait its turn. Trees are planted and cleared by hand, and are looked for `now`. */
  private touchBlocks(w: Sim['state']['world'], blocks: Set<number>, now = false) {
    for (const k of blocks) {
      const x = (k % 4096) * 8, y = (k / 4096 | 0) * 8;
      const x0=Math.max(0,x-1), y0=Math.max(0,y-1), x1=Math.min(w.w,x+9), y1=Math.min(w.h,y+9); let lo = 99, hi = 0;
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const h = w.heights[y * (w.w + 1) + x]; if (h < lo) lo = h; if (h > hi) hi = h; }
      this.sheet.touch(x0, levelY(lo) - 1, y0, x1, levelY(hi) + 0.2, y1, now);
    }
  }
  /** 0..7 how well the grass is kept: short and even for a few tiles round paths and buildings, let go beyond, and never cut inside an exhibit. */
  private kept(w: Sim['state']['world'], built: Int32Array, yard: Int32Array): Uint8Array {
    const W = w.w, H = w.h, d = new Float32Array(W * H).fill(99), out = new Uint8Array(W * H), at = (x: number, y: number) => (x < 0 || y < 0 || x >= W || y >= H ? 99 : d[y * W + x]);
    for (let i = 0; i < d.length; i++) if (!yard[i] && (w.path[i] || built[i])) d[i] = 0;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x; d[i] = Math.min(d[i], at(x - 1, y) + 1, at(x, y - 1) + 1, at(x - 1, y - 1) + 1.4, at(x + 1, y - 1) + 1.4); }
    for (let y = H - 1; y >= 0; y--) for (let x = W - 1; x >= 0; x--) { const i = y * W + x; d[i] = Math.min(d[i], at(x + 1, y) + 1, at(x, y + 1) + 1, at(x + 1, y + 1) + 1.4, at(x - 1, y + 1) + 1.4); out[i] = yard[i] ? 0 : Math.round(7 * Math.min(1, Math.max(0, (6.5 - d[i]) / 2.5))); }
    return out;
  }
  /** Work out afresh how the paths are drawn, after one of them, a fence or a building has come or gone. Returns the tiles where something lies differently now, and all of them the first time. */
  reline(): number[] | null {
    const r = this.relief, { w, h } = r.world, was = r.flow, plan = [r.world.path, r.world.barrier, r.world.heights, r.built];
    // Most edits only change the soil, and leave every line where it is.
    if (was && this.ruled.every((q, k) => q.length === plan[k].length && q.every((v, i) => v === plan[k][i]))) { lay(r.world, was); return []; }
    this.ruled = plan.map(q => q.slice()); const now = r.flow = lay(r.world, flowPaths(r)); if (!was) return null;
    // The tufts beside a line make way for it, so the tiles round about go with it.
    const near = new Set<number>(); for (const t of now.since(was)) { const x = t % w, y = (t / w) | 0; for (let j = Math.max(0, y - 1); j <= Math.min(h - 1, y + 1); j++) for (let i = Math.max(0, x - 1); i <= Math.min(w - 1, x + 1); i++) near.add(j * w + i); }
    const moved = [...near]; if (moved.length) this.touch(moved, 0); return moved;
  }
  /** Everything the lines were last drawn from. */
  private ruled: (Uint8Array | Int32Array)[] = [];
  /** Mark chunks that touch these tiles, neighbours included. */
  touch(tiles: number[] | null, reach = 2): void {
    this.cover.invalidate();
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
  /** Big parks may have miles of open water. Build the detailed bank
   * triangles near the camera, keeping enough margin for the next pan,
   * reflected shore, canopy shadows and a high mountain on the horizon. */
  private survey(cull: Pick<Culler, 'sees' | 'version'>) {
    this.nearby.clear();
    for (let i = 0; i < this.chunks.length; i++) {
      const x = (i % this.cw + .5) * CHUNK, z = (Math.floor(i / this.cw) + .5) * CHUNK;
      if (!cull.sees(x, 3, z, CHUNK + 2)) continue;
      this.nearby.add(i);
      this.resident.delete(i);
      this.resident.add(i);
      if (!this.chunks[i]) this.dirty.add(i);
    }
    // Keep a return trip cheap. Only retire chunks outside the current
    // padded picture, even at maximum zoom-out or on a tall screen.
    for (const i of this.resident) {
      if (this.resident.size <= 64 || this.nearby.has(i)) break;
      this.resident.delete(i);
      const mesh = this.chunks[i];
      if (!mesh) continue;
      this.sheet.remove(mesh);
      this.group.remove(mesh);
      mesh.geometry.dispose();
      this.chunks[i] = null;
    }
    this.lastSight = cull.version;
  }
  /** Rebuild what changed. Returns true when anything did. */
  update(cull?: Pick<Culler, 'sees' | 'version'>): boolean {
    const stream = this.chunks.length > 64 && !this.sample && cull;
    if (stream && stream.version !== this.lastSight) this.survey(stream);
    let changed = false;
    for (const i of stream ? this.nearby : this.dirty) {
      if (!this.dirty.delete(i)) continue;
      this.rebuild(i);
      changed = true;
    }
    if (changed) this.sheet.redo();
    if (this.rimDirty) {
      this.rimDirty = false;
      if (this.sample) this.buildRim();
      changed = true;
    }
    return changed;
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
  private edge = 0; private sea = false; private read = false;
  /** Rises for edits that affect the whole cached picture. */
  private turns = 0;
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
    const levels = [mid + 1.7, mid + 0.55, mid - 0.32, mid - 0.78, base], colors = BEDS.map(c => new THREE.Color(c)), water = new THREE.Color(), lip = new THREE.Color();
    const quad = (a: number[], b: number[], c: number[], d: number[], k: THREE.Color, s: number) => { pos.push(...a, ...b, ...c, ...a, ...c, ...d); for (let i = 0; i < 6; i++) col.push(k.r * s, k.g * s, k.b * s); };
    // Both sides of a corner read the same place in the noise, so the strata meet.
    const wave = (e: { px: number; py: number }, f: number, row: number, c: number) => noiseAt((e.px * 1.31 + e.py) * f, row, c);
    // Walk the border counter-clockwise from above so faces point outward.
    const O = this.apron, W = w.w + O, H = w.h + O, sides: [number, number, number, number, number, number, number][] = [[-O, -O, 0, 1, -1, 0, H + O], [-O, H, 1, 0, 0, 1, W + O], [W, H, 0, -1, 1, 0, H + O], [W, -O, -1, 0, 0, -1, W + O]], outer = outerTerrain(w);
    for (const [sx, sy, dx, dy, nx, ny, len] of sides) for (let k = 0; k < len; k++) {
      const tx = sx + dx * (k + 0.5) - nx * 0.5, ty = sy + dy * (k + 0.5) - ny * 0.5, X = Math.min(w.w - 1, Math.max(0, Math.floor(tx))), Y = Math.min(w.h - 1, Math.max(0, Math.floor(ty))), tile = Y * w.w + X, d = O ? [] : ditches(this.relief, X, Y), wet = !O && nearWater(this.relief, X, Y), id = O ? outer(Math.floor(tx), Math.floor(ty)) : w.terrain[tile];
      const steps = O ? 1 : 4;
      for (let q = 0; q < steps; q++) {
        const ends = [q / steps, (q + 1) / steps].map(f => { const px = sx + dx * (k + f), py = sy + dy * (k + f); return { px, py, y: O ? outerY(w, px, py) : reliefY(this.relief, px, py, d, wet), end: k + f === 0 ? -1 : k + f === len ? 1 : 0 }; });
        const [A, B] = ends;
        // Corners are mitred: the last board on a side runs on by as much as it stands proud.
        const at = (e: typeof A, y: number, out: number) => [e.px + (nx + dx * e.end) * out, y, e.py + (ny + dy * e.end) * out];
        const pond = !O && WATER_ID[id] && !this.relief.tank[tile];
        lip.copy(pond ? this.shade.u.uTerB.value[6] : this.shade.u.uTerB.value[id]);
        const lipA = A.y - 0.07, lipB = B.y - 0.07, tone = 0.86 + hash2(k * 4 + q, sx + sy * 3 + nx, 4) * 0.08;
        quad(at(A, A.y, 0), at(A, lipA, 0.012), at(B, lipB, 0.012), at(B, B.y, 0), lip, 0.92);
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
    this.canopy.dispose(); this.cover.dispose(); this.rim?.geometry.dispose();
    this.sheet.dispose(); this.material.dispose(); this.paint.dispose(); this.depth.dispose(); this.plain.dispose(); this.u.uTiles.value!.dispose(); this.u.uOver.value!.dispose();
  }
}

const minLevel = (h: Uint8Array) => { let m = 8; for (const v of h) if (v < m) m = v; return m; };

