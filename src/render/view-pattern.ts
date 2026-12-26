import * as THREE from 'three';
import { PIGMENT } from './view-pigment.ts';
import type { SpeciesId } from '../core/types.ts';
import { PATTERNS, PATTERN_COLS, PATTERN_SIDE } from './patterns.ts';

const ids = Object.keys(PATTERNS), rows = Math.ceil(ids.length / PATTERN_COLS);
export const plates = {
  uPlate: { value: new THREE.Texture() },
  uPrinted: { value: 0 },
};
export async function readPatterns(url: string) {
  if (plates.uPrinted.value) return;
  const image = new Image();
  image.src = url;
  await image.decode();
  if (image.width !== PATTERN_COLS * PATTERN_SIDE || image.height !== rows * PATTERN_SIDE) throw new Error('Incorrect pattern sheet size');
  const texture = plates.uPlate.value;
  texture.image = image;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.flipY = false;
  texture.needsUpdate = true;
  plates.uPrinted.value = 1;
}

export type Transfer = [x: number, y: number, dx: number, dy: number, depth: number, mane: boolean, plate: number];
export function transferFor(id: SpeciesId, name: string, at: number[]): Transfer | undefined {
  // Translucent creases let each species' own skin tone show through.
  if(id==='black_rhino'||id==='indian_rhino')id='white_rhino';
  if(id==='asian_elephant')id='elephant';
  if (!(id in PATTERNS) || (id === 'giraffe' && name.includes('Lower'))) return;
  if(id==='lion'&&name==='neck')return;
  if(id==='elephant'&&name.startsWith('trunk'))return project(id,at,false,0);
  if(id==='gray_wolf'&&name.startsWith('tail'))return project(id,at,false,0);
  const parts = id === 'guineafowl' ? /^(torso|wing)/ : /^(torso|neck|frontUpper|hindUpper|frontLower|hindLower)/;
  if (!parts.test(name)) return;
  const depth = name === 'torso' ? ({black_panther:.155,hyena:.126,brown_bear:.154,black_bear:.118,polar_bear:.162,gray_wolf:.096,chital:.187, fishing_cat:.086, giraffe:.34, jaguar:.16, leopard:.155, snow_leopard:.147, clouded_leopard:.095, cheetah:.104, ocelot:.11, serval:.08} as Partial<Record<SpeciesId, number>>)[id] ?? 0 : 0;
  return project(id,at,id==='giraffe'&&name.startsWith('neck'),depth);
}
function project(id:SpeciesId,at:number[],mane:boolean,depth:number):Transfer {
  const i = ids.indexOf(id), [x,y,end,high] = PATTERNS[id as keyof typeof PATTERNS];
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

export const PRINT_VERTEX = 'attribute vec2 aPattern; varying vec2 vPattern;';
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
if (uPrinted > .5 && vPattern.x > .0001) {
  vec4 marks = texture2D(uPlate,vPattern);
  diffuseColor.rgb = mix(diffuseColor.rgb,marks.rgb * printTint,marks.a);
}`;
export function portraitPaint(m: THREE.MeshLambertMaterial,pigment=0): THREE.MeshLambertMaterial {
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms,plates,{uPigment:{value:pigment}});
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + PRINT_VERTEX)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPattern = aPattern;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uPigment;\n' + PRINT_PARS + PIGMENT)
      .replace('#include <color_fragment>', '#include <color_fragment>\nvec3 printTint = vec3(1.);\n'+ PRINT_COLOR + 'diffuseColor.rgb=colorway(diffuseColor.rgb,uPigment);');
  };
  m.customProgramCacheKey = () => 'animal-portrait';
  return m;
}
