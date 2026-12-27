import * as THREE from 'three';
import { PIGMENT } from './view-pigment.ts';
import type { SpeciesId } from '../core/types.ts';
import { PATTERNS, PATTERN_COLS, PATTERN_SIDE, PATTERN_SMALL } from './patterns.ts';

const ids = Object.keys(PATTERNS), rows = Math.ceil(ids.length / PATTERN_COLS);
export const fullPatternSize = Math.max(PATTERN_COLS, rows) * PATTERN_SIDE;
type Sheet = 'small' | 'full';

async function decode(url: string) {
  const image = new Image();
  image.src = url;
  await image.decode();
  return image;
}

/** Both the studio and the park use the same uniforms. Replace the texture
 * on a size change (WebGL storage is immutable) and release the old one.
 * A request for Low while the large sheet decodes must win that race. */
export class PatternTexture {
  readonly uniforms = { uPlate: { value: new THREE.Texture() }, uPrinted: { value: 0 } };
  private current?: Sheet;
  private wanted?: Sheet;
  private pending = new Map<Sheet, Promise<void>>();
  private urls?: Record<Sheet, string>;

  constructor(private read = decode) {}
  get detailed() { return this.current === 'full'; }

  async start(small: string, full: string, detailed: boolean) {
    this.urls = { small, full };
    await this.select(detailed);
    if (!this.current) await this.select(!detailed);
  }

  select(detailed: boolean): Promise<void> {
    const size = detailed ? 'full' : 'small';
    this.wanted = size;
    if (!this.urls || size === this.current) return Promise.resolve();
    const loading = this.pending.get(size);
    if (loading) return loading;
    const side = detailed ? PATTERN_SIDE : PATTERN_SMALL;
    const task = this.read(this.urls[size]).then(image => {
      if (image.width !== PATTERN_COLS * side || image.height !== rows * side) throw Error('Incorrect pattern sheet size');
      if (this.wanted !== size) return;
      const texture = new THREE.Texture(image);
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.flipY = false;
      texture.needsUpdate = true;
      const { uPlate, uPrinted } = this.uniforms;
      const old = uPlate.value;
      uPlate.value = texture;
      uPrinted.value = 1;
      this.current = size;
      old.dispose();
    }).catch(e => console.warn('Could not load the ' + size + ' coat sheet.', e))
      .finally(() => this.pending.delete(size));
    this.pending.set(size, task);
    return task;
  }
}

export const patternTexture = new PatternTexture();
export const plates = patternTexture.uniforms;

export type Transfer = [x: number, y: number, dx: number, dy: number, depth: number, mane: boolean, plate: number];
// Translucent creases let each species' own skin tone show through.
function sheetFor(id: SpeciesId) {
  if(id==='amur_leopard')return 'leopard';
  if (id === 'black_rhino' || id === 'indian_rhino'||id==='javan_rhino'||id==='sumatran_rhino') return 'white_rhino';
  if (id === 'asian_elephant') return 'elephant';
  return id;
}
export const patterned = (id?: SpeciesId) => !!id && Object.hasOwn(PATTERNS, sheetFor(id));

export function transferFor(id: SpeciesId, name: string, at: number[]): Transfer | undefined {
  const northern=id==='amur_leopard';
  id = sheetFor(id);
  if (!(id in PATTERNS) || (id === 'giraffe' && name.includes('Lower'))) return;
  if(id==='lion'&&name==='neck')return;
  if(id==='elephant'&&name.startsWith('trunk'))return project(id,at,false,0);
  if(id==='gray_wolf'&&name.startsWith('tail'))return project(id,at,false,0);
  const parts = id === 'guineafowl' ? /^(torso|wing)/ : /^(torso|neck|frontUpper|hindUpper|frontLower|hindLower)/;
  if (!parts.test(name)) return;
  const depth = name === 'torso' ? ({black_panther:.155,hyena:.126,brown_bear:.154,black_bear:.118,polar_bear:.162,gray_wolf:.096,chital:.187,fallow_deer:.162,scottish_wildcat:.061,sand_cat:.049, fishing_cat:.086, giraffe:.34, jaguar:.16, leopard:.155, snow_leopard:.147, clouded_leopard:.095, cheetah:.104, ocelot:.11, serval:.08} as Partial<Record<SpeciesId, number>>)[id] ?? 0 : 0;
  if(northern)return project(id,at,false,depth,[-.728,0,.966,1.07]);
  return project(id,at,id==='giraffe'&&name.startsWith('neck'),depth);
}
function project(id:SpeciesId,at:number[],mane:boolean,depth:number,extent?:number[]):Transfer {
  const i = ids.indexOf(id), [x,y,end,high] = extent??PATTERNS[id as keyof typeof PATTERNS];
  const dx = 1 / (end-x) / PATTERN_COLS, dy = 1 / (high-y) / rows;
  return [(i % PATTERN_COLS) / PATTERN_COLS + (at[0]-x)*dx, Math.floor(i/PATTERN_COLS) / rows + (at[1]-y)*dy, dx, dy, depth, mane, i];
}

/** Packed UVs for a rigid limb. Never use coordinates after articulation,
 * which would move stripes if a leg crossed the outline of a shoulder. */
export function projectPattern(transfer: Transfer | undefined, points: Float32Array, colors: Uint8Array | Float32Array): Uint16Array {
  const uv = new Uint16Array(points.length / 3 * 2);
  if (transfer) {
    const [x, y, dx, dy, depth, mane, plate] = transfer;
    // Protect neighbouring paintings even at the soles and across the spine.
    const col = plate % PATTERN_COLS, row = Math.floor(plate / PATTERN_COLS), pad = 2 / PATTERN_SIDE;
    const x0 = (col + pad) / PATTERN_COLS, x1 = (col + 1 - pad) / PATTERN_COLS;
    const y0 = (row + pad) / rows, y1 = (row + 1 - pad) / rows;
    const dark = colors instanceof Uint8Array ? 127 : .248;
    const mantle=ids[plate]==='cheetah';
    for (let i = 0, j = 0; i < points.length; i += 3) {
      // Keep the solid mane. Rounded backs need extra distance across
      // the top so spots continue over the spine without turning into bars.
      // Silver guard hairs on a cheetah cub lie over the spotted coat.
      if ((mane && colors[i+1] < dark) || (mantle && colors[i+2]>colors[i])) { j += 2; continue; }
      const lift = depth ? Math.max(0, depth - Math.abs(points[i+2])) * Math.min(1, Math.max(0, points[i+1]/depth*1.5)) : 0;
      uv[j++] = Math.round(65535 * Math.max(x0,Math.min(x1,x + points[i] * dx)));
      uv[j++] = Math.round(65535 * Math.max(y0,Math.min(y1,y + (points[i+1] + lift) * dy)));
    }
  }
  return uv;
}

export const PRINT_VERTEX = /* glsl */`
attribute vec2 aPattern;
varying vec2 vPattern;
vec2 strandUV(float encoded) {
  int code = int(encoded*65535.+.5);
  return vec2(-1.-float(code>>11)/31.,float(code&255)/255.+float((code>>8)&7)*2.);
}`;
/** Vary the stripe and rosette layout per resident. Work in the resting
 * pose and use the same smooth field for every joint. No movement, batch
 * index, name or camera angle enters the calculation. */
export const INDIVIDUAL = /* glsl */`
vec2 individual(vec2 uv, float seed) {
  if (uv.x <= .0001) return uv;
  const vec2 grid = vec2(${PATTERN_COLS}.0,${rows}.0);
  const float pad = 2.0 / ${PATTERN_SIDE}.0;
  vec2 tile = floor(uv * grid);
  vec2 p = uv * grid - tile;
  vec2 room = min(p, 1. - p);
  vec2 weight = smoothstep(vec2(.015),vec2(.135),room);
  // Broad variation in spacing and lean, then small bends inside it.
  vec2 offset = .021 * sin(p.yx * vec2(9.1,11.7) + p * vec2(8.9,5.4) + seed * vec2(53.1,37.8))
              + .009 * sin(p * vec2(20.7,16.3) - p.yx * vec2(17.2,18.9) + seed * vec2(81.3,19.4));
  return (tile + clamp(p + offset * weight, pad, 1. - pad)) / grid;
}
`;

export const PRINT_PARS = 'uniform sampler2D uPlate; uniform float uPrinted; varying vec2 vPattern;';
export const PRINT_COLOR = /* glsl */`
if (vPattern.x < -.5) {
  // Vary the length and sheen of strands across the lock. Fade this
  // detail before individual hairs become smaller than a pixel.
  float t = -1.-vPattern.x, s = vPattern.y;
  float pixel = fwidth(s), fine = 1.-smoothstep(.023,.105,pixel);
  if (fine > .001) {
    float x = s+.031*sin(t*4.6+s*2.);
    float edge = abs(fract(s*.5)*4.-1.);
    float lock = .5 + .32*sin(24.3*x) + .18*sin(41.8*x+.81);
    float fibre = sin(94.6*x+lock*4.7) * (1.-smoothstep(.015,.045,pixel));
    if (t > 1. - fine*(.24*lock + .07*fibre + .16*edge*edge)) discard;
    diffuseColor.rgb *= 1. + fine * (.16*(lock-.5)+.058*fibre-.048*edge);
  }
} else if (uPrinted > .5 && vPattern.x > .0001) {
  vec4 marks = texture2D(uPlate,vPattern);
  diffuseColor.rgb = mix(diffuseColor.rgb,marks.rgb * printTint,marks.a);
}`;
export function portraitPaint(m: THREE.MeshLambertMaterial,pigment=0): THREE.MeshLambertMaterial {
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms,plates,{uPigment:{value:pigment}});
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + PRINT_VERTEX)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPattern = aPattern.x == 1. ? strandUV(aPattern.y) : aPattern;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uPigment;\n' + PRINT_PARS + PIGMENT)
      .replace('#include <color_fragment>', '#include <color_fragment>\nvec3 printTint = vec3(1.);\n'+ PRINT_COLOR + 'diffuseColor.rgb=colorway(diffuseColor.rgb,uPigment);');
  };
  m.customProgramCacheKey = () => 'animal-portrait';
  return m;
}
