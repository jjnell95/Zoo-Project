// Fine growth at animal scale. Keep one sliding patch of real curved
// blades around the subject, independent of zoo size. These are details of
// a terrain tile and never count as plants, cover or obstacles.
import * as THREE from 'three';
import type { TerrainId } from '../core/types.ts';
import { TERRAIN_IDS } from '../content/ids.ts';
import { hash2 } from '../core/rng.ts';
import { ditches, ditchDepth, nearWater, reliefY, waterness, Tris, MODE, type Relief } from './view-relief.ts';

// Frequency, maximum blade height in tiles, breadth, and flowers.
type Grass = [frequency: number, height: number, width: number, flower?: number];
const stands: Partial<Record<TerrainId, Grass>> = {
  lawn: [0.72, 0.039, 0.0038, 0.018],
  meadow: [0.94, 0.098, 0.0058, 0.245],
  savanna: [0.74, 0.091, 0.0048, 0.009],
  straw: [0.61, 0.133, 0.0043],
  prairie: [0.82, 0.115, 0.0055, 0.046],
  fescue: [0.97, 0.14, 0.005],
  jungle: [0.61, 0.094, 0.009, 0.011],
  moss: [0.69, 0.051, 0.0061],
  bamboo_mat: [0.34, 0.088, 0.0072],
  woodland: [0.38, 0.072, 0.0068, 0.016],
  leaves: [0.13, 0.058, 0.0061],
  taiga: [0.28, 0.06, 0.006],
  needlebed: [0.17, 0.046, 0.0044],
  redearth: [0.13, 0.063, 0.0037],
  mud: [0.17, 0.082, 0.0049],
  peat: [0.34, 0.105, 0.0059, 0.015],
  silt: [0.11, 0.098, 0.0035],
};
const settings = TERRAIN_IDS.map((t) => stands[t]);
const TAU = Math.PI * 2;
const GRASS = 8,
  GREEN = 16,
  STRAW = 24,
  WHITE = 32,
  YELLOW = 40,
  MAUVE = 48,
  RED = 56;

/** Fan the blades away from the root. Three triangles put a bend at the
 * waist and let the tip follow the wind further than the base. */
function blade(
  out: Tris,
  id: number,
  x: number,
  y: number,
  z: number,
  h: number,
  w: number,
  a: number,
  lean: number,
  tone: number,
  tag: number,
) {
  const dx = Math.cos(a),
    dz = Math.sin(a);
  const sx = dz * w,
    sz = -dx * w;
  const mx = x + dx * h * lean * 0.26,
    my = y + h * 0.59,
    mz = z + dz * h * lean * 0.26;
  const tx = x + dx * h * lean,
    ty = y + h * (1 - lean * 0.21),
    tz = z + dz * h * lean;
  const root = Math.floor(tone * 0.34),
    tip = Math.min(255, Math.floor(tone * 1.58));
  const r = tag,
    m = tag + 1,
    t = tag + 2;
  out.tri(x - sx, y, z - sz, x + sx, y, z + sz, mx + sx * 0.6, my, mz + sz * 0.6, MODE.blade, id, root, root, tone, r, r, m);
  out.tri(x - sx, y, z - sz, mx + sx * 0.6, my, mz + sz * 0.6, mx - sx * 0.6, my, mz - sz * 0.6, MODE.blade, id, root, tone, tone, r, m, m);
  out.tri(mx - sx * 0.6, my, mz - sz * 0.6, mx + sx * 0.6, my, mz + sz * 0.6, tx, ty, tz, MODE.blade, id, tone, tone, tip, m, m, t);
}

function bloom(out: Tris, id: number, x: number, y: number, z: number, h: number, turn: number, color: number) {
  const tag = color < 0.41 ? WHITE : color < 0.65 ? YELLOW : color < 0.86 ? MAUVE : RED;
  const r = Math.max(0.012, h * 0.185),
    dx = r * 0.44,
    top = y + h;
  // Petal and stem tips use the same wind weight.
  out.tri(x - 0.003, y, z, x + 0.003, y, z + 0.002, x + dx, top, z, MODE.blade, id, 46, 46, 128, GREEN, GREEN, GREEN + 2);
  out.tri(x, y, z - 0.003, x, y, z + 0.003, x + dx, top, z, MODE.blade, id, 46, 46, 128, GREEN, GREEN, GREEN + 2);
  x += dx;
  const petals = tag === RED ? 4 : 7;
  for (let j = 0; j < petals; j++) {
    const a = turn + (j * TAU) / petals,
      ca = Math.cos(a),
      sa = Math.sin(a);
    const w = r * (tag === RED ? 0.65 : 0.32),
      tx = x + r * ca,
      tz = z + r * sa;
    const ty = top + r * (tag === RED ? 0.55 : 0.26) + 0.27 * r * sa;
    out.tri(x, top, z, tx - w * sa, ty, tz + w * ca, tx + w * sa, ty, tz - w * ca, MODE.blade, id, 77, 135, 154, tag + 2);
    out.tri(
      tx - w * sa,
      ty,
      tz + w * ca,
      tx + r * 0.27 * ca,
      ty + r * 0.12,
      tz + r * 0.27 * sa,
      tx + w * sa,
      ty,
      tz - w * ca,
      MODE.blade,
      id,
      135,
      176,
      154,
      tag + 2,
    );
  }
  const c = r * 0.36,
    b = top + c * 0.57;
  out.tri(x - c, b, z - c, x + c, b, z - c, x, b + c * 0.6, z + c, MODE.blade, id, 143, 175, 147, YELLOW + 2);
  out.tri(x - c, b, z + c, x + c, b, z + c, x, b + c * 0.6, z - c, MODE.blade, id, 138, 133, 167, YELLOW + 2);
}

/** All variation is keyed to world tiles, so a patch boundary can move
 * without changing any overlapping blade or disturbing the simulation. */
export function groundCoverTile(r: Relief, x: number, z: number, out: Tris) {
  const w = r.world,
    tile = z * w.w + x,
    id = w.terrain[tile],
    stand = settings[id];
  if (!stand || r.built[tile] || r.tank[tile] || w.path[tile]) return;
  const [frequency, height, width, flowers] = stand;
  const d = ditches(r, x, z),
    wet = nearWater(r, x, z);
  const dry = id === savanna || id === straw || id === earth;
  const woods = id === woodland || id === jungle || id === moss;
  const count = id === meadow ? 8 : 7;
  for (let i = 0; i < count * count; i++) {
    const u = x * count + (i % count),
      v = z * count + Math.floor(i / count);
    const patch = hash2(u >> 2, v >> 2, 101);
    if (hash2(u, v, 100) > frequency * (0.39 + patch * 1.04)) continue;
    const px = (u + 0.14 + hash2(u, v, 102) * 0.72) / count,
      pz = (v + 0.14 + hash2(u, v, 103) * 0.72) / count;
    if ((wet && waterness(r, px, pz) > 0.31) || (d.length && ditchDepth(d, px, pz) > 0.018)) continue;
    const py = reliefY(r, px, pz, d, wet) - 0.005;
    const a = hash2(u, v, 104) * TAU,
      h = height * (0.46 + hash2(u, v, 105) * 0.58) * (0.65 + patch * 0.48);
    const col = dry ? (hash2(u >> 1, v >> 1, 106) > 0.18 ? STRAW : GREEN) : woods ? GREEN : GRASS;
    const tone = 81 + Math.floor(hash2(u, v, 107) * 53);
    const blades = 3 + Math.floor(hash2(u, v, 108) * 4);
    for (let k = 0; k < blades; k++) {
      const length = h * (0.52 + 0.61 * hash2(u, v, 110 + k));
      const lean = 0.12 + hash2(u, v, 120 + k) * 0.95;
      const spread = k * 2.4 + a;
      blade(
        out,
        id,
        px + Math.cos(spread) * 0.009,
        py,
        pz + Math.sin(spread) * 0.009,
        length,
        width * (0.56 + 0.65 * hash2(u, v, 130 + k)),
        spread,
        lean,
        tone + 4 * k,
        col,
      );
    }
    if (flowers && hash2(u, v, 140) < flowers)
      bloom(out, id, px, py, pz, height * (0.79 + 0.74 * hash2(u, v, 141)), a, hash2(u >> 1, v >> 1, 142));
  }
}
const [savanna, straw, earth, woodland, jungle, moss, meadow] = (
  ['savanna', 'straw', 'redearth', 'woodland', 'jungle', 'moss', 'meadow'] as const
).map((id) => TERRAIN_IDS.indexOf(id));

/** One draw call only when close enough to see a blade. The geometry
 * buffer grows as needed and follows the nearest whole tile. Outside the
 * inner ring the shader shortens blades before they leave the patch. */
export class GroundCover {
  readonly focus = new THREE.Vector3();
  private readonly data = new Tris();
  private readonly mesh: THREE.Mesh;
  private x = NaN;
  private z = NaN;
  constructor(group: THREE.Object3D, material: THREE.Material) {
    const m = (this.mesh = new THREE.Mesh(new THREE.BufferGeometry(), material));
    m.visible = false;
    m.receiveShadow = true;
    m.frustumCulled = false;
    group.add(m);
  }
  invalidate() {
    this.x = NaN;
  }
  update(relief: Relief, x: number, z: number, pixels: number) {
    const m = this.mesh;
    const scale = Math.max(0, Math.min(1, (pixels - 123) / 84));
    this.focus.set(x, z, scale);
    if (!scale) {
      m.visible = false;
      return;
    }
    const u = Math.round(x),
      v = Math.round(z);
    if (u !== this.x || v !== this.z) {
      this.x = u;
      this.z = v;
      const w = relief.world,
        t = this.data;
      t.n = 0;
      for (let j = Math.max(0, v - 4); j < Math.min(w.h, v + 4); j++)
        for (let i = Math.max(0, u - 4); i < Math.min(w.w, u + 4); i++) groundCoverTile(relief, i, j, t);
      if (t.n && m.geometry.attributes.position?.array !== t.pos) {
        m.geometry.dispose();
        const g = (m.geometry = new THREE.BufferGeometry());
        g.setAttribute('position', new THREE.BufferAttribute(t.pos, 3).setUsage(THREE.DynamicDrawUsage));
        g.setAttribute('normal', new THREE.BufferAttribute(t.nor, 4, true).setUsage(THREE.DynamicDrawUsage));
        g.setAttribute('aMat', new THREE.BufferAttribute(t.mat, 4).setUsage(THREE.DynamicDrawUsage));
      }
      if (t.n)
        for (const a of Object.values(m.geometry.attributes) as THREE.BufferAttribute[]) {
          a.clearUpdateRanges();
          a.addUpdateRange(0, t.n * a.itemSize);
          a.needsUpdate = true;
        }
      m.geometry.setDrawRange(0, t.n);
    }
    m.visible = this.data.n > 0;
  }
  dispose() {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
  }
}

// Tags in aMat.w share eight values per material, the last three bits
// specifying how far along the stem each corner lies.
export const COVER_VERTEX = /* glsl */ `
  int materialId = tag & 248;
  float t = float(tag & 7) * .5;
  float show = (1. - smoothstep(2.42,3.43,length(p - uCover.xy))) * uCover.z;
  float sway = (sin(uTime*1.6 + p.x*1.7 + p.y*2.3) + sin(uTime*2.46 + p.x*4.6) * .39) * uWind;
  transformed.xz += t*t * vec2(.012,.005) * sway;
  transformed.y -= (1.-show) * .24;
  if (materialId == ${GREEN}) c = vec3(.101,.205,.044)*TONE;
  if (materialId == ${STRAW}) c *= vec3(1.08,.95,.74);
  if (materialId == ${GRASS}) c *= vec3(.75,.86,.58);
  if (materialId >= ${WHITE}) {
    vec3 tint = materialId == ${WHITE} ? vec3(.96,.88,.63) :
      materialId == ${YELLOW} ? vec3(1.,.54,.026) :
      materialId == ${MAUVE} ? vec3(.51,.20,.79) : vec3(.97,.05,.016);
    c = tint * TONE;
  } else {
    c *= mix(vec3(.76,.88,.63),vec3(1.11,1.,.74),t);
    vSpray = vec2(-1.,t);
  }
  c = mix(c,vec3(.8,.86,.92),uSnow*.63);
`;
