import { depthAt, tankDepth } from '../core/tank-depth.ts';
import { browseDeck } from './models-browse.ts';
import { eaten, heap, helping, neglected, ruinOf } from './models-worn.ts';
import { morsel } from './models-rations.ts';
import { rationFor, RATIONS } from '../content/rations.ts';
import { larder } from '../sim/staff-jobs.ts';
import { lies, type Dropping } from '../sim/waste.ts';
import { plantedForm } from '../core/plant-forms.ts';
// Everything that stands on the ground and does not walk: plants, rocks, barriers, buildings, furniture, feed and litter.
import * as THREE from 'three';
import { pondBase } from '../core/roots.ts';
import {isLedgeStone} from '../core/ledge.ts';
import { workshopModel } from './models-workshop.ts';
import { facadeKey } from '../content/architecture.ts';
import type { Animal, Exhibit, Facade } from '../core/types.ts';
import { hub, WHEEL, gondola, spokes } from './models-midway.ts';
import type { Sim, Prop, Building, PropId, BarrierId, BuildingId, EdgingId, BuildingRole, Rot, Ghost, PaintId, World } from '../core/types.ts';
import { PROPS } from '../content/props.ts';
import { BUILDINGS } from '../content/buildings.ts';
import { barrierHeight } from './models-barriers.ts';
import { BOUGHS } from '../core/canopy.ts';
import type { PortraitSight } from './view-camera.ts';
import { BARRIERS } from '../content/barriers.ts';
import { BARRIER_IDS } from '../content/ids.ts';
import { hash2 } from '../core/rng.ts';
import { angDiff, edgeInfo, edgeTiles, footprint, groundY, tileEdges, vertexLevel } from '../core/grid.ts';
import { LEVEL_H } from '../core/types.ts';
import { Kit } from './kit.ts';
import { MOONSTONE } from './models-landmarks.ts';
import { RICE_PAPER } from './models-blossom-gardens.ts';
import { propModel, buildingModel, barrierModel, itemModel } from './models.ts';
import { trays } from '../sim/meals.ts';
import { traySurface } from './animals-meal.ts';
import { Shade, patch, monthFloat, plantSeason, packState, GLSL_SWAY, GLSL_SWAY_PARS, type Season } from './view-shade.ts';
import { Batch, Pool, prepareShape, type Culler, type Slot, type PoolOpts } from './view-batch.ts';
import type { Ground } from './view-ground.ts';
import type { Blobs } from './view-blobs.ts';
import { ditches, moatSides, nearWater, outerY, reliefY, PATH_RISE, WATER_ID } from './view-relief.ts';
import { clearOf, flowOn } from './view-flow.ts';
import { edgingModel, GROWS, PIER_RAIL } from './models-edging.ts';
import { ORDER } from './view-water.ts';
import { shadowOnly } from './view-light.ts';
import { GLSL_LEAF, GLSL_LEAF_FRAG_PARS, GLSL_LEAF_PARS, sampled } from './models-foliage.ts';
import { GLSL_SURFACE, details } from './view-surface.ts';
import { MASONRY_PARS, MASONRY, markMaterials, markSigns } from './view-masonry.ts';
import { GLSL_LAMPLIT } from './view-mood.ts';
import { leafBoard, LEAF_GRID } from './view-texture.ts';
import { isSign } from '../sim/signs.ts';
import { isTrophy } from '../sim/trophies.ts';
import { metalOf, type Metal } from '../content/awards.ts';
import { coatOf, stainable } from '../content/paints.ts';
import { GLSL_TAG, GLSL_UNTAG } from './surface-tag.ts';
import { PAINT, PAINT_PARS, buildingMarks, workshopMarks, fenceMarks, paintUniforms, tag, wear } from './models-paint.ts';

/* ------------------------------------------------------------------ materials */
const INST_V = /* glsl */`
#ifdef USE_INSTANCING
  attribute vec4 aInst;
#endif
flat varying vec4 vInst; attribute float aGlow; varying float vGlow;
`;
const INST_B = /* glsl */`
#ifdef USE_INSTANCING
  vInst = aInst;
#elif defined(USE_BATCHING)
  { int si = textureSize(batchingColorTexture, 0).x, ji = int(getIndirectIndex(gl_DrawID)); vInst = texelFetch(batchingColorTexture, ivec2(ji % si, ji / si), 0); }
#else
  vInst = vec4(1.0, 1.0, 1.0, 10.99);
#endif
vGlow = aGlow;
`;
const INST_F = `flat varying vec4 vInst; varying float vGlow; uniform float uSnow; uniform float uWear;`;
const FACE_UP = 'vec3 fn = normalize(cross(dFdx(vWorld), dFdy(vWorld)));';
// Multisample coverage stands in for blending: no sorting, no screen-door pattern, and shadows stay put.
const DISSOLVE = 'float op = fract(vInst.a) / 0.99; if (op < 0.01) discard; if (op < 0.985) diffuseColor.a *= op;';
const DUST = /* glsl */`
if (uSnow > 0.03) { ${FACE_UP} float lie = smoothstep(0.62, 0.72, abs(fn.y)) * smoothstep(-0.02, 0.02, uSnow * 1.15 + SNOWBIAS - nz(vWorld.xz * 2.1 + vWorld.y).x * 0.7 - nz(vWorld.xz * 0.6).y * 0.3); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.88, 0.92, 0.95), lie); }
`;
// In wildlife view cut a window through only the near face of the
// occupied shelter. Depth-only passes still cast the whole roof shadow.
const DEN_PARS='uniform vec4 uDen; uniform vec2 uOpening;';
const DEN_VIEW=/* glsl */`
if (vInst.a >= 64.0 && vWorld.y > uOpening.x) {
  vec3 offset = (viewMatrix * vec4(vWorld - uDen.xyz,0.)).xyz;
  float oval = length(offset.xy / vec2(uDen.w,uOpening.y));
  float clear = (1. - smoothstep(.85,1.05,oval)) * smoothstep(-.03,.05,offset.z);
  if (clear > .99) discard;
  diffuseColor.a *= 1.-clear;
}
`;
const SOLID = /* glsl */`
${DISSOLVE}
${DEN_VIEW}
${GLSL_TAG}
diffuseColor.rgb = mix(diffuseColor.rgb * vInst.rgb, diffuseColor.rgb, step(1.5, vGlow));
${MASONRY}
float code = mod(floor(vInst.a),64.), sunk = step(39.5, code); code -= 20.0 * sunk; float house = step(19.5, code), cond = (code - house * 20.0) / 10.0;
if (uWet > 0.01 && sunk < 0.5) { ${FACE_UP} diffuseColor.rgb *= 1.0 - 0.24 * uWet * smoothstep(0.35, 0.8, abs(fn.y)); }
${DUST.replace('SNOWBIAS', '-0.24').replace('uSnow > 0.03', 'uSnow > 0.03 && sunk < 0.5')}
float worn = clamp((0.45 - cond) / 0.4, 0.0, 1.0);
if (worn > 0.0) {
  float rn = nz(vec2((vWorld.x + vWorld.z) * 4.0, vWorld.y * 5.0)).x * 0.6 + nz(vec2((vWorld.x - vWorld.z) * 9.0, vWorld.y * 14.0)).y * 0.4;
  float bare = smoothstep(-0.02, 0.02, 0.28 + worn * 0.36 - rn);
  diffuseColor.rgb = mix(diffuseColor.rgb * (1.0 - 0.22 * worn), vec3(0.30, 0.13, 0.055), bare * 0.8);
}
if (uWear > 0.0 && house < 0.5) {
  vec3 ramp = cond < 0.5 ? mix(vec3(0.888, 0.063, 0.145), vec3(0.814, 0.658, 0.042), cond * 2.0) : mix(vec3(0.814, 0.658, 0.042), vec3(0.003, 0.156, 0.168), cond * 2.0 - 1.0);
  diffuseColor.rgb = mix(diffuseColor.rgb, ramp * (0.75 + 0.5 * dot(diffuseColor.rgb, vec3(0.33))), 0.85 * uWear);
}
totalEmissiveRadiance += diffuseColor.rgb * clamp(vGlow, 0.0, 1.0) * 0.6 * vInst.r;
${GLSL_LAMPLIT}
`;
// Leaves are lit as the round thing they stand for, so snow settles on them by the same measure.
const PLANT_DATA = 'varying vec3 vUp; varying vec3 vLocal; varying vec3 vFace; varying float vObscures; uniform vec4 uPerch;';
const UP = /* glsl */`
  // Keep the grain in the wood as the wind moves a branch.
  vLocal = position;
  vFace = normal;
  vObscures = 0.;

#ifdef USE_INSTANCING
  vUp = mat3(instanceMatrix) * normal;
  // Clear whole bunches and whole hanging roots in a portrait, keeping
  // the branch under the bird's feet. No circular cuts across the wood.
  if (uPerch.w > 0.) {
    bool leaves = dot(aLeaf.xy,aLeaf.xy) > 0.;
    vec3 center = leaves ? position : aSpine;
    if (leaves || dot(center,center)>0.) {
      vec3 world = (modelMatrix * instanceMatrix * vec4(center,1.)).xyz;
      vec3 local = mat3(viewMatrix) * (world - uPerch.xyz - vec3(0.,.4*uPerch.w,0.));
      vec2 outline = local.xy * (leaves ? vec2(.74,.77) : vec2(.9,.47));
      // A frond has several joints. Collapsing just one to the trunk
      // would stretch the attached faces into ribbons across the bird.
      float front = dot(world.xz - uPerch.xz, vec2(viewMatrix[0][2],viewMatrix[2][2]));
      if (front > -.105 && local.z > -.08 && dot(outline,outline) < uPerch.w*uPerch.w) vObscures = 1.;
    }
  }
#else
  vUp = normal;
#endif
`;
const PLANT = /* glsl */`
vec4 sampleLeaf = leafAt();
// Keep the base of the trunk attached to the landing branch.
if (sampleLeaf.a < .3 || (vObscures > .0001 && vWorld.y > uPerch.y - .08)) discard;
diffuseColor *= sampleLeaf;
${DISSOLVE}
diffuseColor.rgb *= vInst.rgb;
bool isLeaf = dot(vLeaf,vLeaf) > 0.0;
if (isLeaf) {
  // Translucent tips catch the sun. Inside the crown the colour is
  // cooler and deeper, particularly around the foot of each spray.
  float light = smoothstep(-0.28, 0.93, normalize(vUp).y);
  // A spray may be a single point in the model. Read the leaf atlas
  // within it as well, to keep the dapple from stopping at its edges.
  vec2 sprig = fract(vLeaf * ${LEAF_GRID}.0) - .5;
  vec2 leafNoise = nz(vLocal.xz*8.7 + vLocal.y*4.2 + sprig*2.35).xy;
  float speck = leafNoise.x;
  float edge = smoothstep(.046,.246,dot(sprig,sprig));
  float jade = smoothstep(0.0, 0.08, diffuseColor.g - diffuseColor.r * 0.67);
  // Bring out the folds of each blade while preserving colour on dark leaves.
  float glint = smoothstep(.96, 1.36, sampleLeaf.g);
  vec3 col = diffuseColor.rgb * (.83 + .41 * glint);
  col += .012 * glint * light;
  col = mix(col, vec3(dot(col,vec3(.28,.58,.14))), .135);
  vec3 through = mix(vec3(.58,.7,.88),vec3(.88,.84,.77),light);
  col *= through*(.68+speck*.53+.105*leafNoise.y);
  col += vec3(.035,.048,.012)*edge*(.32+.68*light)*(.47+.76*glint);
  diffuseColor.rgb = mix(diffuseColor.rgb, col, jade);
} else if ((vGlow >= 1. && vGlow <= 5.) || vGlow == 7.) {
  // Follow the surface around the sides of the colony. Use three
  // continuous coordinates so the ridges meet across every triangle.
  vec3 p = vLocal * 52.;
  float scale = length(fwidth(p));
  vec2 uv = p.xz + p.y * vec2(.32,.89);
  vec3 n = nz(uv*.73).rgb;
  vec3 blendW = abs(normalize(vUp));
  blendW *= blendW;
  vec3 fine = blendW.x*nz(p.zy*3.).rgb + blendW.y*nz(p.xz*3.).rgb + blendW.z*nz(p.xy*3.).rgb;
  float dapple = smoothstep(.2,.82,n.x);
  float pores = smoothstep(.54,.84,fine.z);
  float tone = .69 + .55 * dapple + .27 * fine.y;
  if (vGlow == 2.) {
    vec3 curl = p + vec3(1.3,.99,1.16)*sin(p.zxy*.6+p.yzx*.51)
      + .79*sin(p.yzx*.95-p.xyz*.81) + .29*(n.yzx-.5);
    float ridges = sin(curl.x*1.69) - cos(curl.z*1.51) + sin(curl.y*1.4+.3);
    float groove = smoothstep(.19,.78,abs(ridges));
    float rim = 1.-smoothstep(.01,.35,abs(abs(ridges)-.84));
    tone *= mix(1.,.42 + .79*groove + .66*rim,1.-smoothstep(.18,1.39,scale));
  } else if (vGlow == 3.) {
    tone *= 1.-.72*pores;
  } else if (vGlow == 7.) {
    // Giant clam. Fine growth striations in the shell and a dapple of
    // iridophores in the living mantle, anchored to the folded surface.
    float lip = smoothstep(.005,.084,diffuseColor.b-diffuseColor.r);
    float detail = 1.-smoothstep(.11,.68,scale);
    float growth = sin(14.*p.y - 5.*abs(p.z) + 3.*n.y);
    vec2 cell = fract(vec2(p.x, abs(p.z)-p.y)*.92 + n.xy*.73) - .5;
    float flecks = 1. - smoothstep(.063,.197,length(cell));
    float facing = clamp(abs(dot(normalize(vUp),vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2]))),0.,1.);
    diffuseColor.rgb += lip * vec3(.19,.53,.38) * (.28*(1.-facing) + detail*flecks);
    tone = mix(.79+.34*dapple+detail*.079*growth,.71+.54*fine.y+.18*n.y,lip);
  } else if (vGlow == 4.) {
    float facing = abs(dot(normalize(vUp),vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2])));
    diffuseColor.rgb += .2*pow(1.-facing,3.0);
    tone = .98 + fine.y*.16;
  } else tone *= 1. - .32*pores + .16*smoothstep(.77,1.,fine.y);
  float shade = mix(.52,1.13,smoothstep(-.03,.19,vLocal.y));
  diffuseColor.rgb *= tone*shade;
} else if (vGlow == 6.) {
  // Bands of trapped air wind through clear blue ice. Frost collects
  // across upward-facing ledges, especially on the windward side.
  vec2 q = vec2(vLocal.x + vLocal.z * .58, vLocal.y - vLocal.x * .2);
  vec4 cloud = nz(q*4.7);
  vec4 grain = nz(q*vec2(21.,69.) + cloud.xy * 1.9);
  float layer = sin(143.*q.y+cloud.x*6.+1.5*grain.z);
  float band = smoothstep(.64,.925,layer)*smoothstep(.27,.8,cloud.y);
  float frost = smoothstep(.34,.76,abs(vUp.y)*.75+grain.x*.36);
  vec3 glass = mix(diffuseColor.rgb,vec3(.035,.32,.62),.31*(1.-frost)*cloud.z);
  glass *= .71+.37*cloud.x+.16*grain.y;
  diffuseColor.rgb = mix(glass,vec3(.86,.96,1.),clamp(.81*frost+.21*band,0.,1.));
} else if (vGlow > 11.5 && uNatural > 0.0) {
  // Blend projections along the three axes. Rounded limbs and stones
  // have no UV seams or stretching across the tops of boulders.
  int layer = int(vGlow + .5);
  // On fallen logs the trunk lies along local X. Rotate the projection
  // and normal together so the grain runs from one broken end to the other.
  bool fallen = layer == 16;
  if (fallen) layer = 12;
  bool bark = layer == 12 || layer == 15;
  vec3 at = (fallen ? vLocal.yxz : vLocal) * (bark ? vec3(2.75,1.05,2.75) : vec3(1.2)) + vInst.rgb * 2.6;
  vec3 n = abs(fallen ? vFace.yxz : vFace);
  n *= n; n *= n; n /= max(dot(n,vec3(1.)), 1e-5);
  vec3 grain = n.x * texture(uSurface,vec3(at.zy,float(layer))).rgb
             + n.y * texture(uSurface,vec3(at.xz,float(layer))).rgb
             + n.z * texture(uSurface,vec3(at.xy,float(layer))).rgb;
  float d = reliefOf(grain,layer);
  float foot = smoothstep(0.,bark && !fallen ? .26 : .11,vLocal.y);
  diffuseColor.rgb *= mix(.53,1.,foot) * clamp(1. + d * (bark ? .5 : .46), .17, 1.95);
  diffuseColor.rgb *= mix(vec3(1.),clamp(grain / max(.08,dot(grain,vec3(.25,.6,.15))),.5,1.7),.59);
}

if (uSnow > 0.03 && vInst.a >= 1.0 && (vGlow < .5 || vGlow > 11.5)) { bool flat2 = dot(vLeaf, vLeaf) > 0.0; ${FACE_UP} float up = flat2 ? normalize(vUp).y : abs(fn.y), lie = smoothstep(flat2 ? 0.45 : 0.62, flat2 ? 0.8 : 0.72, up) * smoothstep(-0.06, 0.06, uSnow * 1.15 - 0.12 - nz(vWorld.xz * 2.1 + vWorld.y).x * 0.7 - nz(vWorld.xz * 0.6).y * 0.3); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.90, 0.94, 0.98), lie * (flat2 ? 0.62 : 1.0)); }`;
const PLANT_LIGHT = /* glsl */`
if (vGlow == 9. && uLamps > 0.) totalEmissiveRadiance += vec3(.19, .76, 1.) * (1.14 * sqrt(uLamps));
if (vGlow == 8. && uLamps > 0.) totalEmissiveRadiance += vec3(1., .48, .125) * (1.25 * sqrt(uLamps));
// Sun comes through leaves: the side away from it is never as dark as a wall would be.
if (dot(vLeaf, vLeaf) > 0.0) reflectedLight.indirectDiffuse += diffuseColor.rgb * vec3(0.142, 0.159, 0.094);`;

export class Stuff {
  readonly den = new THREE.Vector4();
  readonly opening = new THREE.Vector2();
  readonly perch = new THREE.Vector4(0,0,0,0);
  readonly plant: THREE.MeshLambertMaterial; readonly solid: THREE.MeshLambertMaterial; readonly glass: THREE.MeshLambertMaterial; readonly plantDepth: THREE.MeshDepthMaterial; readonly solidDepth = shadowOnly('solid');
  constructor(shade: Shade, indoors = false) {
    // The main canvas holds its alpha at one. Catalog portraits instead
    // need each solid fragment to write its own alpha over a clear target.
    const base = (cover = true) => {
      const m = new THREE.MeshLambertMaterial({ vertexColors: true });
      return cover && !indoors ? sampled(m) : m;
    };
    this.plant = patch(base(), shade, { indoors, byWater: !indoors, key: indoors ? 'catalog-plant' : 'plant', uniforms: { ...details, uPerch: { value: this.perch }, uLeaf: { value: leafBoard() } }, vertexPars: GLSL_SWAY_PARS + INST_V + GLSL_LEAF_PARS + PLANT_DATA, vertexBegin: GLSL_SWAY + INST_B + GLSL_LEAF + UP, fragmentPars: INST_F + GLSL_LEAF_FRAG_PARS + PLANT_DATA + GLSL_SURFACE, color: PLANT, light: PLANT_LIGHT }); this.plant.defines = { ONE_LOOK: '' };
    const denView={uDen:{value:this.den},uOpening:{value:this.opening}};
    this.solid = patch(base(), shade, {
      indoors, byWater: !indoors, key: indoors ? 'catalog-solid' : 'solid', uniforms: { ...details, ...paintUniforms, ...denView }, vertexPars: INST_V + MASONRY_PARS + PAINT_PARS,
      vertexBegin: INST_B + 'vBuild = position;' + GLSL_UNTAG + PAINT, fragmentPars: INST_F + DEN_PARS + MASONRY_PARS + GLSL_SURFACE, color: SOLID,
    });
    this.glass = patch(Object.assign(base(false), { transparent: true, depthWrite: false, opacity: 0.13, side: THREE.DoubleSide }), shade, { key: 'glass', uniforms:denView, vertexPars: INST_V, vertexBegin: INST_B, fragmentPars: INST_F+DEN_PARS,
      color: `${DISSOLVE}
      ${DEN_VIEW}
      if (vGlow>1.5) {
        // Cross-currents refract the turquoise of the show pool. Swimmers
        // stay visible through the sheen until they dive beneath the bowl.
        vec2 uv = vWorld.xz * 7.;
        vec3 flow = nzs(uv*.28+vec2(uTime*.29,-.33*uTime)).xyz;
        vec3 crests = nz(uv + flow.xy + vec2(-.42,.26)*uTime).xyz;
        float lace = 1.-smoothstep(.01,.075,abs(crests.z*.67+flow.x*.33-.49));
        float glint = smoothstep(.63,.89,crests.x*.74+flow.y*.26);
        diffuseColor.rgb = mix(vec3(.009,.31,.418),vec3(.34,.84,.81),.74*flow.z+.21*crests.y);
        diffuseColor.rgb += vec3(.78,.89,.96)*(.17*lace+.67*glint);
        diffuseColor.a = .49+.16*lace+.25*glint;
      } else {
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.80, 0.95, 0.94), 0.45); { float st = abs(fract((vWorld.x + vWorld.z) * 0.5 + vWorld.y * 0.55 + (vWorld.x - vWorld.z) * 0.5) - 0.5); diffuseColor.a += 0.13 * (1.0 - smoothstep(0.045, 0.055, st)); } }` });
    // Wind also moves the shadow.
    this.plantDepth = shadowOnly('sway', v => v.replace('#include <common>', `#include <common>\n${GLSL_SWAY_PARS}${GLSL_LEAF_PARS}`).replace('#include <begin_vertex>', `#include <begin_vertex>\n${GLSL_SWAY}${GLSL_LEAF}`).replace('#include <project_vertex>', '#include <project_vertex>\nif (aLeaf.z != 0.0) gl_Position.z += 0.16 * abs(projectionMatrix[2][2]);'),
      { ...shade.brush.u, uTime: shade.u.uTime, uWind: shade.u.uWind, uLeaf: { value: leafBoard() } }, 'uniform sampler2D uLeaf; varying vec2 vLeaf; void main(){ if (texture2D(uLeaf, vLeaf).a < 0.4) discard; gl_FragColor = vec4(1.0); }');
  }
  dispose(): void { for (const m of [this.plant, this.solid, this.glass, this.plantDepth, this.solidDepth]) m.dispose(); }
}

/* ------------------------------------------------------------------ shapes, built once and kept for the session */
const shapes = new Map<string, THREE.BufferGeometry>(), prints = new Map<string, THREE.BufferGeometry>();
const print = (g: THREE.BufferGeometry): string => { let h = 2166136261; for (const k of ['position', 'color', 'aLeaf']) { if (!g.attributes[k]) continue; const a = g.attributes[k].array as Float32Array, b = new Uint32Array(a.buffer, a.byteOffset, a.length); for (let i = 0; i < b.length; i++) h = Math.imul(h ^ b[i], 16777619); } return `${h >>> 0}:${g.attributes.position.count}`; };
const scalar = (g: THREE.BufferGeometry, name: string, f: (x: number, y: number, z: number) => number) => { const p = g.attributes.position, a = new Float32Array(p.count); for (let i = 0; i < a.length; i++) a[i] = f(p.getX(i), p.getY(i), p.getZ(i)); g.setAttribute(name, new THREE.BufferAttribute(a, 1)); return g; };
/** Only what the shaders read, and always the same set, so every shape fits every batch. */
const slim = (g: THREE.BufferGeometry, leaves = false): THREE.BufferGeometry => {
  if (g.index) g = g.toNonIndexed(); if (!g.attributes.normal) g.computeVertexNormals();
  if (!g.attributes.color) g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(0.8), 3));
  for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'color' && !(leaves && (k === 'aLeaf' || k === 'aSpine'))) g.deleteAttribute(k);
  if (leaves) { for (const [k, n] of [['aLeaf', 4], ['aSpine', 3]] as const) if (!g.attributes[k]) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * n), n)); return g; }
  g.computeBoundingBox(); g.computeBoundingSphere(); return g;
};
export const variantOf = (p:Pick<Prop,'id'|'def'|'form'>) => plantedForm(p,PROPS[p.def].kind);
/** A plant for one season. Seasons that look alike share one shape, which keeps draw calls down. */
export function propShape(id: PropId, variant: number, season: Season): THREE.BufferGeometry {
  const key = `${id}:${variant}:${season}`, have = shapes.get(key); if (have) return have;
  const g = slim(propModel(id, variant, season), true), mark = `${id}:${variant}:${print(g)}`, twin = prints.get(mark);
  if (twin) { g.dispose(); shapes.set(key, twin); return twin; }
  const crystal=id==='moon_crystals'||id==='elephant_fountain';
  const paper = crystal || id==='starfall_keep'||id==='titan_fossil'||id === 'stone_lantern' || id === 'garden_pagoda';
  const d = PROPS[id], top = Math.max(0.05, g.boundingBox!.max.y), k = paper ? 0 : d.kind === 'rock' ? 0 : d.kind === 'tree' ? 1.1 : d.kind === 'aquatic' ? (d.flexible ? 1.7 : d.needs === 'tank' || d.needs === 'tidal' ? (id === 'anemone' || id === 'sea_fan' ? .8 : 0) : .65) : d.kind === 'garden' ? (id === 'flower_bed' ? 0.3 : 0.12) : 1;
  // The unused light channel on plant meshes selects the material.
  const ice = ['ice_slab', 'iceberg', 'ice_arch', 'serac'].includes(id);
  const rock = d.kind === 'rock' && !ice && !['amethyst', 'obsidian', 'geode'].includes(id);
  const trunk = d.kind === 'tree';
  const reef = id === 'brain_coral' ? 2 : /sponge/.test(id) ? 3 : id === 'giant_clam' ? 7 : /anemone$|bubble_coral/.test(id) ? 4 :
    d.needs === 'tank' || d.needs === 'tidal' ? (d.flexible ? 5 : 1) : 0;
  const layer = ice ? 6 : id==='hollow_log'||id==='nurse_log'||id==='basking_branch' ? 16 : trunk ? (/pine|spruce|redwood|sequoia|cedar|larch|cypress|wollemi|hemlock/.test(id) ? 15 : 12) :
    rock ? (/boulder|erratic|arch_rock/.test(id) ? 14 : 13) : reef;
  scalar(g, 'aGlow', () => layer);
  if (paper) {
    const { color, aGlow } = g.attributes, pane = new THREE.Color(crystal?MOONSTONE:RICE_PAPER);
    for (let i=0; i<color.count; i++)
      if (Math.abs(color.getX(i)-pane.r)+Math.abs(color.getY(i)-pane.g)+Math.abs(color.getZ(i)-pane.b)<.001)
        aGlow.setX(i,crystal?9:8);
  }
  scalar(g, 'aSway', (_x, y) => k * Math.max(0, y / top) ** 1.6 * Math.min(1.2, 0.35 + top * 0.5));
  shapes.set(key, g); prints.set(mark, g); return g;
}
/** Half a tile of what runs along a path. Hedges and flowers are leafy, the rest is plain. */
export function edgingShape(id: EdgingId, kind: number, season: Season): THREE.BufferGeometry {
  const leaves = GROWS.has(id), key = `edging:${id}:${kind}:${leaves ? season : ''}`, have = shapes.get(key); if (have) return have;
  const g = slim(edgingModel(id, kind, season), leaves), top = Math.max(0.05, g.boundingBox?.max.y ?? 0.2); scalar(g, 'aGlow', id==='lacquer'?(_x,y)=>y>.239&&y<.2864?1:0:id==='rope'&&kind===PIER_RAIL?(_x,y,z)=>y>.23&&y<.26&&z>.026?1:0:()=>0); if (leaves) scalar(g, 'aSway', (_x, y) => (id === 'flowers' ? 0.25 : 0.05) * Math.max(0, y / top) ** 1.6 * 0.4);
  g.computeBoundingBox(); g.computeBoundingSphere(); shapes.set(key, g); return g;
}
/** `dyes` says which faces take paint. */
export const solidShape = (key: string, make: () => THREE.BufferGeometry | undefined, glow = 0, dyes?: (g: THREE.BufferGeometry) => Uint16Array | null): THREE.BufferGeometry | null => {
  const have = shapes.get(key); if (have) return have; const g = make(); if (!g || !g.attributes.position) return null;
  const s = scalar(slim(g), 'aGlow', () => glow);
  if (glow === 0 && key.endsWith(':body')) markMaterials(s);
  if (dyes) tag(s, dyes(s));
  shapes.set(key, s); return s;
};
/** The dry side of the retaining wall has different growth. Recompute
 * this when a tank is filled, joined or removed across an existing edge. */
export function wetFaces(w:Pick<World,'w'|'h'>,e:number,id:BarrierId,water:Uint8Array){
  if(!BARRIERS[id].tank||BARRIERS[id].view)return 0;
  const [a,b]=edgeTiles(w,e);
  return Number(!!water[a])+Number(!!water[b]);
}
/** `ruin`: how far gone it is (models-worn.ts), in one of three ways. */
export const barrierShape = (id: BarrierId, gate: boolean, edge=0, wet=2, ruin: 0 | 1 | 2 = 0) => {
  const variant=id==='rock_bluff'&&!gate&&edge ? Math.floor(hash2(edge,51)*5) :
    BARRIERS[id].tank&&!BARRIERS[id].view&&edge?Math.floor(hash2(edge,79)*8):0;
  const k = `barrier:${id}:${gate}:${variant}:${wet}`;
  let m: ReturnType<typeof barrierModel> | null = null;
  const get = () => (m ??= barrierModel(id, gate, variant, wet));
  const way = edge % 3, worn = ruin && !gate ? `:${ruin}${way}` : '';
  return { variant, worn, body: solidShape(k + worn + ':body', () => (worn ? neglected(get().body, ruin as 1 | 2, way) : get().body), 0, g => fenceMarks(id, gate, g))!, glass: solidShape(k + ':glass', () => get().glass) };
};
const buildingParts = new Map<string, { body: THREE.BufferGeometry; glow: THREE.BufferGeometry | null; glass: THREE.BufferGeometry | null; spin: THREE.BufferGeometry | null }>();
/** Who hangs up bulbs and a lit sign in the evening (view-lamps.ts). */
export const FESTIVE: ReadonlySet<BuildingRole> = new Set(['entrance', 'food', 'drink', 'shop']);
// A workshop can produce thousands of combinations. Cache only recent
// models. Placed buildings have their own copies in the park's batches.
const fitted = new Map<string, { body: THREE.BufferGeometry; glow: THREE.BufferGeometry | null; glass: null; spin: null }>();
/** What tells two copies of one building apart: its design, or the metal of a trophy. */
export const styleOf = (b: Pick<Building, 'def' | 'facade' | 'award' | 'feeding'>): string => b.feeding?.deck?'browse':(isTrophy(b.def) ? metalOf(b.award) : facadeKey(b.facade));
/** The shape a building stands in, in its own design or metal. */
export const shapeOf = (b: Pick<Building, 'def' | 'facade' | 'award' | 'feeding'>) => buildingShape(b.def, b.facade, isTrophy(b.def) ? metalOf(b.award) : undefined,!!b.feeding?.deck);
export function buildingShape(id: BuildingId, facade?: Facade, metal?: Metal,browse=false) {
  if(id==='encounter'&&browse){
    const key='b:encounter:browse';
    let p=buildingParts.get(key);
    if(!p){
      p={body:solidShape(key,browseDeck,0,g=>buildingMarks(id,g))!,glow:null,glass:null,spin:null};
      buildingParts.set(key,p);
    }
    return p;
  }
  if (facade) {
    const key = id + '/' + facadeKey(facade), known = fitted.get(key);
    if (known) return known;
    const m = workshopModel(id, facade), body = scalar(slim(m.body), 'aGlow', () => 0);
    markMaterials(body); tag(body, workshopMarks(body));
    const parts = { body, glow: m.glow ? scalar(slim(m.glow), 'aGlow', () => 1) : null, glass: null, spin: null };
    if (fitted.size >= 64) fitted.delete(fitted.keys().next().value!);
    fitted.set(key, parts);
    return parts;
  }
  const cast = metal ? `${id}:${metal}` : id; let p = buildingParts.get(cast); if (p) return p;
  const m = buildingModel(id, metal); p = { body: solidShape(`b:${cast}:body`, () => m.body, 0, g => buildingMarks(id, g))!, glow: solidShape(`b:${id}:glow`, () => m.glow, 1), glass: solidShape(`b:${id}:glass`, () => m.glass, id==='show_stadium'?2:0), spin: solidShape(`b:${id}:spin`, () => m.spin, 0, g => buildingMarks(id, g)) };
  if (isSign(id) || FESTIVE.has(BUILDINGS[id]?.role)) markSigns(p.body, id === 'exhibit_sign' ? 0.3 : id === 'welcome_arch' ? 1.3 : 0.98);
  buildingParts.set(cast, p); return p;
}
/** A trestle across the door of anything that is shut. */
const trestle = () => { const k = new Kit(); for (const x of [-0.17, 0.17]) { k.box(0.025, 0.24, 0.025, '#6E4A33', { p: [x, 0.11, 0.045], r: [-0.35, 0, 0] }); k.box(0.025, 0.24, 0.025, '#6E4A33', { p: [x, 0.11, -0.045], r: [0.35, 0, 0] }); } for (let i = 0; i < 6; i++) k.box(0.075, 0.07, 0.03, i % 2 ? '#FFFFFF' : '#F2476A', { p: [-0.1875 + i * 0.075, 0.2, 0] }); return k.build(); };
const block = () => { const k = new Kit(); k.box(1, 1, 1, '#A9A294', { p: [0, -0.5, 0] }); return k.build(); };

/* ------------------------------------------------------------------ placement shared with ghosts and picking */
const Y = new THREE.Vector3(0, 1, 0), q = new THREE.Quaternion(), v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), mA = new THREE.Matrix4(), mB = new THREE.Matrix4();
/** Turn that takes a model whose front faces south to one that faces `rot`. */
export const facing = (rot: Rot) => -rot * Math.PI / 2;
/** How far path furniture keeps from the middle of its tile: toward the back, and to one side. */
const SETBACK: Partial<Record<BuildingId, readonly [number, number]>> = { bench: [0.27, 0], exhibit_sign: [0.34, 0], welcome_arch: [0, 0] };
/** A sign is wider than its tile. With a fence across one end of it, it moves up so that its roof and post do not stick through. */
function besideFence(w: World, x: number, y: number, rot: Rot): number {
  const edges = tileEdges(w, x, y), left = w.barrier[edges[(rot + 3) & 3]] > 0, right = w.barrier[edges[(rot + 1) & 3]] > 0; return left === right ? 0 : left ? 0.23 : -0.23;
}
/** Where a building stands: centre of its footprint, on the highest corner. Path furniture steps back to the edge so people can pass. */
export function buildingSpot(sim: Sim, def: BuildingId, x: number, y: number, rot: Rot): { x: number; y: number; z: number; low: number; w: number; d: number; turn: number } {
  const D = BUILDINGS[def], w = sim.state.world, [fw, fd] = footprint(D, rot); let lo = Infinity, hi = 0;
  for (let j = 0; j <= fd; j++) for (let i = 0; i <= fw; i++) { const l = vertexLevel(w, Math.min(w.w, Math.max(0, x + i)), Math.min(w.h, Math.max(0, y + j))) * LEVEL_H; lo = Math.min(lo, l); hi = Math.max(hi, l); }
  if (D.onPath) {
    const [back, aside] = SETBACK[def] ?? [0.31, 0.3], side = def === 'exhibit_sign' ? besideFence(w, x, y, rot) : aside, a = facing(rot), at = [x + 0.5 - Math.sin(a) * back + Math.cos(a) * side, y + 0.5 - Math.cos(a) * back - Math.sin(a) * side], on = w.path[y * w.w + x] > 0;
    // Beside a kerb that runs at a slant a bench turns with it, and all of them stand clear of it.
    const kerb = on ? flowOn(w)?.depth(at[0], at[1]) : null, off = kerb && def === 'bench' ? angDiff(a, Math.atan2(kerb.nx, kerb.ny)) : 0, turn = Math.abs(off) < 0.9 ? a + off : a;
    let [px, py] = on ? clearOf(w, at[0], at[1], 0.17) : at; const flow = on ? flowOn(w) : undefined, c = Math.cos(turn), n = Math.sin(turn), foot = (u: number, v: number): [number, number] => [px + u * c + v * n, py - u * n + v * c];
    // Round a bend the kerb cuts in under the ends of a bench. It moves in until all of its feet stand on the paving.
    if (def === 'bench' && kerb) for (let k = 0; k < 4; k++) {
      let least = 0.06, dx = 0, dy = 0; for (const u of [-0.36, 0.36]) for (const v of [-0.13, 0.1]) { const q = flow!.depth(...foot(u, v)); if (q && q.d < least) { least = q.d; dx = q.nx * (0.07 - q.d); dy = q.ny * (0.07 - q.d); } }
      if (!dx && !dy) break; px += dx; py += dy;
    }
    let h = groundY(w, px, py) + (on ? PATH_RISE : 0);
    // A sign with one post beyond the kerb stands as low as the grass there, or that post would hang in the air.
    if (def === 'exhibit_sign' && flow) for (const u of [-0.51, 0.51]) { const [x, y] = foot(u, 0); if (!flow.covers(x, y)) h = Math.min(h, groundY(w, x, y)); }
    return { x: px, y: h, z: py, low: h, w: 0.5, d: 0.5, turn };
  }
  if(def==='float_toy'){
    const room=sim.d.byId.exhibit(sim.d.exhibitAt[y*w.w+x]);
    if(room?.tank){
      // Keep the ring astride the waterline without a pedestal.
      hi=lo=groundY(w,x+.5,y+.5)+tankDepth(room)-.09;
    }
  }
  return { x: x + fw / 2, y: hi, z: y + fd / 2, low: lo, w: fw, d: fd, turn: facing(rot) };
}
const inTank = (sim: Sim, b: Building): boolean => { const id = sim.d.exhibitAt[b.y * sim.state.world.w + b.x]; return !!id && !!sim.d.byId.exhibit(id)?.tank; };
/** One edge of barrier: x runs along the edge and is sheared to the ground at both ends, so posts stay upright. */
export function barrierMatrix(sim: Sim, e: number, out: THREE.Matrix4, lean = 0, flip = false, lines = flowOn(sim.state.world)?.fences): THREE.Matrix4 {
  const w = sim.state.world, { x, y, horizontal } = edgeInfo(w, e), ex = horizontal ? x + 1 : x, ey = horizontal ? y : y + 1;
  const [x0, y0] = lines ? lines.at(x, y) : [x, y], [x1, y1] = lines ? lines.at(ex, ey) : [ex, ey];
  const a = groundY(w, x0, y0), b = groundY(w, x1, y1), s = flip ? -1 : 1, dx = (x1 - x0) * s, dz = (y1 - y0) * s;
  // Only the run changes length. Give the panels their full thickness even on a diagonal.
  const length = Math.hypot(dx, dz), nx = -dz / length, nz = dx / length;
  return out.set(dx, nx * lean, nx, (x0 + x1) / 2, (b - a) * s, 1 - Math.abs(lean) * 0.5, 0, (a + b) / 2, dz, nz * lean, nz, (y0 + y1) / 2, 0, 0, 0, 1);
}
/** Moats show their wall to the animals. Everything else shows its face to the guests. */
export function barrierFlip(sim: Sim, ground: Ground, e: number, id: BarrierId): boolean {
  const [a, b] = edgeTiles(sim.state.world, e), ex = ground.relief.exhibitAt, horizontal = edgeInfo(sim.state.world, e).horizontal;
  if (id === 'moat') { const [n, s] = moatSides(ground.relief, e); return horizontal ? n && !s : s && !n; }
  const side=BARRIERS[id].tank?ground.relief.tank:ex;
  const ea = a < 0 ? 0 : side[a], eb = b < 0 ? 0 : side[b]; if (!ea === !eb) return false;
  return horizontal ? !ea : !eb;
}

/* ------------------------------------------------------------------ plants */
interface Planted { p: Prop; slot: Slot; sunk: boolean; variant: number; season: Season; lag: number; x: number; y: number; z: number; tall: number; reach: number; op: number }
export interface Sightline { x: number; y: number; z: number }
/** Use the same height and pose in a planting preview and in the park.
 * This also covers new surface plants without listing individual names. */
export function plantHeight(r: Ground['relief'], def: PropId, x: number, z: number, scale = 1) {
  const w = r.world, tx = Math.min(w.w - 1, Math.max(0, Math.floor(x))), ty = Math.min(w.h - 1, Math.max(0, Math.floor(z))), t = ty*w.w + tx;
  if (WATER_ID[w.terrain[t]] && !r.tank[t]) {
    const offset = pondBase(PROPS[def], scale);
    if (offset !== undefined) return groundY(w, x, z) + offset;
  }
  // The ledge is level. Its skirt extends into the slope, keeping
  // the centre and height shared with the jump planner.
  if((isLedgeStone(def)||def==='basking_branch')&&!r.tank[t])return groundY(w,x,z);
  const center = reliefY(r, x, z, ditches(r, tx, ty), nearWater(r, tx, ty)) - .012;
  // A wide outcrop crosses a hillside. Bury the uphill face so the
  // downhill columns and loose stones keep contact with the surface.
  const rock = PROPS[def];
  if (rock.kind !== 'rock' || rock.size !== 2 && def!=='granite_boulder' || r.tank[t]) return center;
  let low = center;
  for (let i=0; i<8; i++) {
    const a = i*Math.PI/4, radius = (rock.size===2?.52:.248)*scale;
    low = Math.min(low,groundY(w,x+radius*Math.cos(a),z+radius*Math.sin(a))-.012);
  }
  return Math.max(center-rock.height*scale*.38,low);
}
/** Where a plant is drawn: where it grows, unless a path bends across that spot. */
export function besidePath(sim: Sim, def: PropId, x: number, y: number): [number, number] {
  const w = sim.state.world, d = PROPS[def], flow = flowOn(w);
  if (!flow || w.path[Math.floor(y) * w.w + Math.floor(x)]) return [x, y];
  if(isLedgeStone(def)||def==='basking_branch')return [x,y];
  if (flow.fences) [x, y] = flow.fences.at(x, y);
  const room = def === 'clipped_hedge' ? 0.26 : d.size === 1 ? d.kind === 'garden' ? 0.2 : 0.13 : d.kind === 'rock' ? 0.42 : 0.2;
  return flow.clear(x, y, -room);
}
export function plantMatrix(m: THREE.Matrix4, def: PropId, x: number, y: number, z: number, rot = 0, scale = 1) {
  if (def === 'clipped_hedge') return m.makeRotationY(Math.round(rot / (Math.PI / 2)) * Math.PI / 2).setPosition(x, y, z);
  return m.compose(v1.set(x, y, z), q.setFromAxisAngle(Y, rot), v2.setScalar(scale || 1));
}

export class Plants {
  /** A sightline is changing the rendered canopy this frame. */
  fading=false;
  private readonly all = new Map<number, Planted>(); private list: Planted[] = []; private tall: Planted[] = [];
  private readonly pools = new Map<THREE.BufferGeometry, Pool>(); private cursor = 0; private version = -1; private stamp = 0;
  private readonly marks = new Map<number, number>();
  /** `wild` plants grow outside the map. The sim knows nothing of them. */
  constructor(private scene: THREE.Object3D, private stuff: Stuff, private ground: Ground, private wild: Prop[] = []) {}
  private pool(g: THREE.BufferGeometry, id: PropId): Pool {
    let p = this.pools.get(g);
    if (!p) { const d = PROPS[id]; this.pools.set(g, p = new Pool(this.scene, g, { material: this.stuff.plant, depth: this.stuff.plantDepth, cast: d.height >= 0.25, castTo: d.height >= 0.6 ? 2 : d.height >= 0.4 ? 1 : 0 })); }
    return p;
  }
  private seat(sim: Sim, p: Prop, [x, y]: [number, number]): number {
    return p.id < 0 ? outerY(sim.state.world, x, y) - 0.012 : plantHeight(this.ground.relief, p.def, x, y, p.scale);
  }
  /** A plant beside a path that bends steps back from the kerb. */
  private spot(sim: Sim, p: Prop): [number, number] { return p.id < 0 ? [p.x, p.y] : besidePath(sim, p.def, p.x, p.y); }
  private sunk(p: Prop): boolean { const { world: w, tank } = this.ground.relief; return p.id >= 0 && tank[Math.floor(p.y) * w.w + Math.floor(p.x)] > 0; }
  /** What the shader hears of a plant: how far it has faded, and that no snow falls on what stands in a tank. */
  private look(s: Planted): number { return packState(s.sunk ? 0 : 100, s.op); }
  private matrix(s: Planted): THREE.Matrix4 { return plantMatrix(mA, s.p.def, s.x, s.y, s.z, s.p.rot, s.p.scale); }
  // A large reserve can contain thousands of plants in hundreds of
  // seasonal forms. Keep each object as game data until it is near the
  // camera. Once visible, keep its slot for the rest of this park.
  private pending: Prop[]=[];
  private ahead=0;
  private nearby=-1;
  /** Prime the immutable shapes, never the visible slots. An edit can
   * replace a prop while the rest of its neighborhood is still waiting. */
  prepare(sim:Sim,c:Culler,margin:number,until:number) {
    if(c.version!==this.nearby){this.nearby=c.version;this.ahead=0;}
    const m=monthFloat(sim.state,true);
    while(this.ahead<this.pending.length){
      const p=this.pending[this.ahead++];
      if(!c.sees(p.x,0,p.y,margin))continue;
      const season=plantSeason(m,sim.state.climate,(hash2(p.id,7,3)-.5)*.9);
      prepareShape(propShape(p.def,variantOf(p),season));
      if(performance.now()>=until)return;
    }
  }
  private field=-1;
  private add(sim:Sim,p:Prop,m:number){
    const d=PROPS[p.def], lag = (hash2(p.id, 7, 3) - 0.5) * 0.9, variant = variantOf(p), season = plantSeason(m, sim.state.climate, lag), at = this.spot(sim, p), s: Planted = { p, slot: { pool: null, i: -1 }, sunk: this.sunk(p), variant, season, lag, x: at[0], y: this.seat(sim, p, at), z: at[1], tall: d.height * (p.scale || 1), reach: d.size === 2 ? 0.62 : 0.42, op: 1 };
    const v = 0.9 + hash2(p.id, 1, 5) * 0.2, warm = (hash2(p.id, 2, 5) - 0.5) * (d.kind === 'tree' || d.kind === 'shrub' ? 0.15 : 0.09);
    this.pool(propShape(p.def, variant, season), p.def).add(s.slot, this.matrix(s), v * (1 + warm), v, v * (1 - warm), this.look(s)); this.all.set(p.id, s);
    this.list.push(s);
    if(s.tall>.8)this.tall.push(s);
  }
  sync(sim:Sim,force=false,c?:Culler):void{
    const changed=force||sim.d.versions.props!==this.version;
    if(changed) {
      this.version=sim.d.versions.props;this.nearby=-1;
      this.stamp++;
      this.pending.length=0;
      for(const p of this.wild.length?sim.state.props.concat(this.wild):sim.state.props){
        const prev=this.all.get(p.id);
        if(prev?.p===p)this.marks.set(p.id,this.stamp);
        else if(PROPS[p.def])this.pending.push(p);
      }
      // A changed pose can retain the plant id. Never let the old
      // slot stand in for a replacement outside the current picture.
      for(const [id,s] of this.all)if(this.marks.get(id)!==this.stamp){
        s.slot.pool!.remove(s.slot);this.all.delete(id);this.marks.delete(id);
      }
      this.list=[...this.all.values()];
      this.tall=this.list.filter(s=>s.tall>.8);
    }
    if(!this.pending.length||(!changed&&c&&this.field===c.version))return;
    this.field=c?.version??-1;
    const m=monthFloat(sim.state,!!c),w=sim.state.world;
    let left=0;
    for(const p of this.pending){
      if(c){
        const height=PROPS[p.def].height*(p.scale||1);
        const y=p.id<0?outerY(w,p.x,p.y):groundY(w,p.x,p.y);
        if(!c.sees(p.x,y+height*.5,p.y,height*.5+1.8)){this.pending[left++]=p;continue;}
      }
      this.add(sim,p,m);
    }
    this.pending.length=left;
  }
  /** Put plants back on the ground after it moved. */
  reseat(sim: Sim, tiles: Set<number> | null): void {
    this.field=-1;
    const w = sim.state.world;
    for (const s of this.list) {
      if (tiles && !tiles.has(Math.floor(s.p.y) * w.w + Math.floor(s.p.x))) continue;
      const sunk = this.sunk(s.p); if (sunk !== s.sunk) { s.sunk = sunk; s.slot.pool!.state(s.slot.i, this.look(s)); }
      const [x, z] = this.spot(sim, s.p), y = this.seat(sim, s.p, [x, z]); if (Math.abs(y - s.y) + Math.abs(x - s.x) + Math.abs(z - s.z) < 1e-4) continue; s.x = x; s.y = y; s.z = z; s.slot.pool!.move(s.slot.i, this.matrix(s));
    }
  }
  private shownMonth = -1;
  private shownClimate?: Sim['state']['climate'];
  /** In the ordinary view a few plants turn at a time. With reusable
   * scenery, group changes on the same frame as the ground colours.
   * Each tree keeps its own timing. Newly visible plants start in sync. */
  turn(sim: Sim, share = 90, crowd = false): void {
    const m = monthFloat(sim.state,crowd), n = this.list.length;
    if (crowd && m === this.shownMonth && sim.state.climate === this.shownClimate) return;
    if (crowd || this.shownMonth >= 0) share = n;
    this.shownMonth = crowd ? m : -1;
    this.shownClimate = sim.state.climate;
    for (let k = 0; k < Math.min(share, n); k++) {
      const s = this.list[this.cursor = (this.cursor + 1) % n], season = plantSeason(m, sim.state.climate, s.lag); if (season === s.season) continue;
      s.season = season; const to = this.pool(propShape(s.p.def, s.variant, season), s.p.def), from = s.slot.pool!; if (to === from) continue;
      const [r, g, b, st] = from.read(s.slot.i, mB); from.remove(s.slot); to.add(s.slot, mB, r, g, b, st);
    }
  }
  private photographing = false;
  /** Thin out tall plants that stand between the eye and something the player is looking at. */
  clear(targets: Sightline[], eye: THREE.Vector3, dt: number, cutaway = false, sight?: PortraitSight, instant=false): void {
    this.fading=false;
    const flat = Math.hypot(eye.x, eye.z), ex = eye.x / flat, ez = eye.z / flat, rise = eye.y / flat, k = 1 - Math.exp(-dt * 11);
    // Treetop ropes can pass directly behind a crown, even when the animal
    // itself is on a man-made platform. Cut back leaves, keep its support.
    if (sight?.inTree || sight?.posts.length) this.stuff.perch.set(sight.x,sight.base,sight.z,Math.max(sight.height*1.08,sight.halfWidth*1.2));
    else if(sight?.brow?.w) {
      const {x,y,z,w}=sight.brow;
      this.stuff.perch.set(x,y-.4*w,z,w);
    } else this.stuff.perch.w = 0;
    const full = !!sight || this.photographing;
    this.photographing = !!sight;
    for (const s of full ? this.list : this.tall) {
      let goal = cutaway ? 0.22 : 1;
      for (let i = 0; i < targets.length; i++) { const t = targets[i], dx = s.x - t.x, dz = s.z - t.z, along = dx * ex + dz * ez, side = Math.abs(dx * ez - dz * ex), gate = s.reach + 0.2; if (along > 0.12 && side < gate && t.y + (along - s.reach) * rise < s.y + s.tall) goal = 0.22; }
      if (sight?.inTree && BOUGHS[s.p.def] && Math.hypot(s.x-sight.x,s.z-sight.z)<.82) goal = 1;
      else if (sight?.shares(s.x,s.z)) goal = 1;
      else if (sight && s.tall > .2) goal = sight.opacity(s.x, s.y, s.z, s.reach, s.tall);
      else if (s.tall <= .8) goal = 1;
      if (goal === s.op) continue;
      this.fading=true;
      s.op += (goal - s.op) * (full||instant ? 1 : k); if (Math.abs(goal - s.op) < 0.01) s.op = goal; s.slot.pool!.state(s.slot.i, this.look(s));
    }
  }
  /** Follow sloping ground under a trunk. Roots cast a soft contact shadow
   * even when the sun projects the whole canopy several tiles away. */
  shadows(out: Blobs, bare = true, c?:Culler): void {
    const w = this.ground.relief.world;
    for (const {x, y, z, p} of this.list) {
      const d = PROPS[p.def];
      if (d.height < .15 || d.needs === 'water' || (!bare && p.id < 0)) continue;
      const tree = d.kind === 'tree', tank = d.needs === 'tank';
      const r = (d.size === 2 ? .38 : .23) * (p.scale || 1) * (tree && bare ? 1.33 : 1);
      if(c && !c.shows(x,y,z,r*2+1))continue;
      const slope = (dx: number, dz: number) => tank || p.id < 0 ? 0 :
        (groundY(w,x+dx,z+dz) - groundY(w,x-dx,z-dz)) / .32;
      const level = p.id >= 0 && d.kind === 'rock' && d.size === 2 && !nearWater(this.ground.relief,x|0,z|0) ? groundY(w,x,z) : y+.012;
      out.add(x, level, z, 0, r, r, tank ? .32 : tree ? .57 : bare ? .43 : .32, slope(.16,0), slope(0,.16));
    }
  }
  commit(c: Culler): void { for (const p of this.pools.values()) p.commit(c); }
  dispose(): void { for (const p of this.pools.values()) p.dispose(); this.pools.clear(); this.all.clear(); this.pending.length=0; this.list = []; this.tall = []; }
}

/* ------------------------------------------------------------------ barriers */
export type PaintGhost = Extract<Ghost, { kind: 'paint' }>;
const RATION_IDS = Object.keys(RATIONS);
const SAGS = new Set<BarrierId>(['split_rail', 'chain_link', 'stockade', 'bamboo_screen', 'electric', 'steel_mesh']);
// Shared panels follow the deeper of their two tanks, including on undo.
function panelScale(sim:Sim,e:number,id:BarrierId){
  if(!BARRIERS[id].tank)return 1;
  const [a,b]=edgeTiles(sim.state.world,e);
  return (Math.max(depthAt(sim,a),depthAt(sim,b))+.13)/barrierHeight(id);
}
interface Fence { scale:number; x: number; y: number; z: number; op: number; type: number; gate: boolean; flip: boolean; wet:number; cond: number; ruin: 0 | 1 | 2; t: number; stain: PaintId | null; body: Slot; glass: Slot | null }
/** The paint on a length of fence: that of the exhibit it is round. Between two painted ones the older has its way. */
function stainOf(sim: Sim, e: number, id: BarrierId, trial: PaintGhost | null): PaintId | null {
  if (!stainable(id)) return null; let out: PaintId | null = null, by = Infinity;
  for (const t of edgeTiles(sim.state.world, e)) { const ex = t < 0 ? 0 : sim.d.exhibitAt[t], s = !ex ? null : trial?.exhibit === ex ? trial.stain : sim.d.byId.exhibit(ex)?.stain; if (s && ex < by) { out = s; by = ex; } }
  return out;
}
export class Barriers {
  private readonly all = new Map<number, Fence>(); private readonly pools = new Map<string, Pool>(); private clock = 0;
  constructor(private scene: THREE.Object3D, private stuff: Stuff, private ground: Ground) {}
  private pool(key: string, g: THREE.BufferGeometry, o: PoolOpts): Pool { let p = this.pools.get(key); if (!p) this.pools.set(key, p = new Pool(this.scene, g, o)); return p; }
  /** Only light fences sag. Masonry and glass crack where they stand. */
  private lean(e: number, id: BarrierId, cond: number) { return cond < 40 && SAGS.has(id) ? (hash2(e, 4) - 0.5) * 0.34 * (1 - cond / 50) : 0; }
  sync(sim: Sim,portals?:ReadonlySet<number>): void {
    const w = sim.state.world, gates = new Set(sim.state.exhibits.map(e => e.gate)), n = w.barrier.length;
    for (let e = 0; e < n; e++) {
      const type = portals?.has(e)?0:w.barrier[e], had = this.all.get(e); if (!type && !had) continue;
      const id = BARRIER_IDS[type - 1], gate = gates.has(e), flip = type ? barrierFlip(sim, this.ground, e, id) : false;
      const wet=type?wetFaces(w,e,id,this.ground.relief.tank):0;
      if (had && had.type === type && had.gate === gate && had.flip === flip && had.wet===wet && had.scale===panelScale(sim,e,id)) continue;
      if (had) this.drop(e, had);
      if (type) this.put(sim, e, type, gate, flip, wet);
    }
  }
  private put(sim: Sim, e: number, type: number, gate: boolean, flip: boolean, wet:number): void {
    const id = BARRIER_IDS[type - 1], cond = sim.state.world.barrierCond[e], ruin = ruinOf(cond), shape = barrierShape(id, gate, e, wet, ruin), m = barrierMatrix(sim, e, mA, this.lean(e, id, cond), flip), t = 0.96 + hash2(e, 8) * 0.08, st = packState(cond, 1);
    const scale=panelScale(sim,e,id);
    m.elements[5]*=scale;
    const stain = stainOf(sim, e, id, this.trial), f: Fence = { scale,x: m.elements[12], y: m.elements[13], z: m.elements[14], op: 1, type, gate, flip, wet, cond, ruin, t, stain, body: { pool: null, i: -1 }, glass: null };
    this.pool(`${id}:${gate}:${shape.variant}:${wet}${shape.worn}`, shape.body, { material: this.stuff.solid, depth: this.stuff.solidDepth }).add(f.body, m, ...wear(t, stain), st);
    if (shape.glass) { f.glass = { pool: null, i: -1 }; this.pool(`${id}:${gate}:glass`, shape.glass, { material: this.stuff.glass, cast: false, receive: false, order: ORDER.glass }).add(f.glass, m, 1, 1, 1, st); }
    this.all.set(e, f);
  }
  private drop(e: number, f: Fence): void { f.body.pool!.remove(f.body); f.glass?.pool!.remove(f.glass); this.all.delete(e); }
  private photographing = false;
  /** Keep close-ups clear of fence posts even when the camera is paused. */
  clear(sight?: PortraitSight) {
    if (!this.photographing && !sight) return;
    this.photographing = !!sight;
    for (const f of this.all.values()) {
      const op = sight ? sight.opacity(f.x,f.y,f.z,.52,barrierHeight(BARRIER_IDS[f.type-1])*f.scale+(sight.audience?1.75:.15)) : 1;
      if (f.op === op) continue;
      f.op = op;
      const state = packState(f.cond,op);
      f.body.pool!.state(f.body.i,state);
      if (f.glass) f.glass.pool!.state(f.glass.i,state);
    }
  }

  /** A section has just been made good. */
  onMend?: (x: number, y: number, z: number) => void;
  private trial: PaintGhost | null = null; private worn = '';
  /** Put the paint on that each exhibit has, or is trying on. Only what differs is touched. */
  dress(sim: Sim, trial: PaintGhost | null): void {
    const now = `${sim.edits}|${sim.d.versions.exhibits}|${trial?.exhibit ?? 0}${trial?.stain ?? ''}`; if (now === this.worn) return; this.worn = now; this.trial = trial;
    for (const [e, f] of this.all) { const s = stainOf(sim, e, BARRIER_IDS[f.type - 1], trial); if (s === f.stain) continue; f.stain = s; f.body.pool!.tint(f.body.i, wear(f.t, s)); }
  }
  /** What is drawn on an edge now, 0 for nothing. */
  type(e: number): number { return this.all.get(e)?.type ?? 0; }
  /** Re-seat both panels at a joint even when only the adjoining fence changed. */
  private fit(sim: Sim, e: number, f: Fence): void {
    f.cond = sim.state.world.barrierCond[e];
    const m = barrierMatrix(sim, e, mA, this.lean(e, BARRIER_IDS[f.type - 1], f.cond), f.flip), s = packState(f.cond, f.op);
    m.elements[5]*=f.scale;
    f.x = m.elements[12]; f.y = m.elements[13]; f.z = m.elements[14];
    for (const k of [f.body, f.glass]) if (k) { k.pool!.move(k.i, m); k.pool!.state(k.i, s); }
  }
  refit(sim: Sim): void { for (const [e, f] of this.all) this.fit(sim, e, f); }
  private wearVersion = -1;
  private wearTick = -1;
  private showWear = true;
  checkWear(): void { this.wearVersion = -1; }
  weather(sim: Sim, dt: number, running = true, showWear = true): void {
    // A paused view sleeps before the next periodic check. Refresh on edits
    // and once after the final simulation tick, including a staff repair.
    const version = sim.d.versions.barriers, tick = sim.state.tick;
    const reveal = showWear && !this.showWear;
    this.showWear = showWear;
    if (!reveal && (this.clock += dt) < 0.8 && version === this.wearVersion && (running || tick === this.wearTick)) return;
    this.clock = 0; this.wearVersion = version; this.wearTick = tick;
    const c = sim.state.world.barrierCond;
    let other: [number, Fence][] | null = null;
    for (const [e, f] of this.all) {
      if (ruinOf(c[e]) !== f.ruin) (other ??= []).push([e, f]);
      // Above the first damage stage all panels still stand straight.
      // Changing just the hidden wear tint would redraw the whole park.
      // Keep the last painted condition until the overlay needs it.
      else if ((showWear || f.ruin) && Math.round(c[e] / 10) !== Math.round(f.cond / 10)) this.fit(sim, e, f);
    }
    // Boards come off, or somebody has put them back.
    for (const [e, f] of other ?? []) { const mended = ruinOf(c[e]) < f.ruin; this.drop(e, f); this.put(sim, e, f.type, f.gate, f.flip, f.wet); if (mended) this.onMend?.(f.x, f.y, f.z); }
  }
  commit(c: Culler): void { for (const p of this.pools.values()) p.commit(c); }
  dispose(): void { for (const p of this.pools.values()) p.dispose(); this.pools.clear(); this.all.clear(); }
}

/* ------------------------------------------------------------------ buildings and small furniture */
interface House { fronds?:Slot; den?:boolean; b: Building; style: string; cabins?: number[]; parts: number[]; glow: number; glass: number; spin: number; sign: number; base: number; open: boolean; cond: number; op: number; turn: number; /** In a tank, where no snow falls. */ sunk: boolean; spot: ReturnType<typeof buildingSpot>; rot: Rot; coat: [PaintId | null, PaintId | null] }
export class Houses {
  /** Doors, roofs and walls clearing for a moving target. */
  fading=false;
  private edited = -1;
  restyled = 0;
  roofSeen = (id:number)=>(this.all.get(id)?.op??0)>.64;
  rideAngle = (id: number) => this.all.get(id)?.turn ?? 0;
  private readonly all = new Map<number, House>(); private readonly solid: Batch; private readonly glass: Batch; private readonly turning: Batch; private version = -1;
  private thickets?:Pool;
  private readonly tiltTray = new THREE.Quaternion();
  private readonly piles = new Map<string, { i:number; x:number; y:number; z:number; scale:number; sx:number; sz:number; left:number }>(); private clock = 1;
  private readonly heaps = new Map<Dropping, number>();
  private sweepTick = -1;
  private litter: THREE.InstancedMesh | null = null; private litterSum = -1; private readonly scrap: THREE.BufferGeometry;
  constructor(private scene: THREE.Object3D, private stuff: Stuff, private ground: Ground) {
    this.solid = new Batch(scene, stuff.solid, { cast: true, depth: stuff.solidDepth, stationary: true });
    this.turning = new Batch(scene, stuff.solid, { cast: true, depth: stuff.solidDepth });
    this.glass = new Batch(scene, stuff.glass, { cast: false, order: ORDER.glass });
    this.scrap = scalar(slim(new Kit().sheet([[[-0.045, 0.004, -0.03], [-0.005, 0.022, -0.035], [0, 0.02, 0.035], [-0.04, 0.004, 0.03]], [[-0.005, 0.022, -0.035], [0.045, 0.006, -0.025], [0.04, 0.004, 0.035], [0, 0.02, 0.035]]], '#FFFFFF').build()), 'aGlow', () => 0);
  }
  get(id: number): House | undefined { return this.all.get(id); }
  private pending:Building[]=[];
  private ahead=0;
  private nearby=-1;
  prepare(c:Culler,margin:number,until:number) {
    if(c.version!==this.nearby){this.nearby=c.version;this.ahead=0;}
    while(this.ahead<this.pending.length) {
      const b=this.pending[this.ahead++];
      if(!c.sees(b.x,0,b.y,margin+3))continue;
      prepareShape(shapeOf(b).body,true);
      if(performance.now()>=until)return;
    }
  }
  private field=-1;
  sync(sim:Sim,force=false,c?:Culler):void{
    const changed=force||sim.d.versions.buildings!==this.version||this.edited!==sim.edits;
    if(changed){
      this.version=sim.d.versions.buildings;this.edited=sim.edits;this.nearby=-1;
      const live=new Set<number>();
      this.pending.length=0;
      for(const b of sim.state.buildings){
        live.add(b.id);
        const h=this.all.get(b.id);
        if(h&&h.b.def===b.def&&h.b.x===b.x&&h.b.y===b.y&&h.rot===b.rot&&h.style===styleOf(b)){h.b=b;continue;}
        if(h&&h.style!==styleOf(b))this.restyled++;
        if(h)this.drop(b.id,h);
        if(BUILDINGS[b.def])this.pending.push(b);
      }
      for(const [id,h] of this.all)if(!live.has(id))this.drop(id,h);
    }
    if(!this.pending.length||(!changed&&c&&this.field===c.version))return;
    this.field=c?.version??-1;
    let left=0;
    for(const b of this.pending){
      if(c){
        const d=BUILDINGS[b.def],x=b.x+(b.rot%2?d.d:d.w)*.5,z=b.y+(b.rot%2?d.w:d.d)*.5;
        const radius=(d.w+d.d+d.height)*.5+1;
        if(!c.sees(x,groundY(sim.state.world,x,z)+d.height*.5,z,radius)){this.pending[left++]=b;continue;}
      }
      this.put(sim,b);
    }
    this.pending.length=left;
  }
  /** Only the moving parts of a ride need a new matrix every frame. */
  private spin(h: House): void {
    const s = h.spot;
    mA.compose(v1.set(s.x, s.y, s.z), q.setFromAxisAngle(Y, s.turn), v2.setScalar(1));
    if (h.cabins) {
      const y = WHEEL.center;
      mB.makeRotationZ(h.turn).setPosition(y * Math.sin(h.turn), y * (1 - Math.cos(h.turn)), 0);
      this.turning.move(h.spin, mB.premultiply(mA));
      h.cabins.forEach((car, i) => this.turning.move(car, mB.makeTranslation(...hub(i, h.turn)).premultiply(mA)));
    } else this.turning.move(h.spin, mB.makeRotationY(h.turn).premultiply(mA));
  }
  private place(h: House): void {
    const s = h.spot; mA.compose(v1.set(s.x, s.y, s.z), q.setFromAxisAngle(Y, s.turn), v2.setScalar(1));
    if(h.fronds)this.thickets!.move(h.fronds.i,mA);
    for (const i of h.parts) this.solid.move(i, mA); if (h.glow >= 0) this.solid.move(h.glow, mA); if (h.glass >= 0) this.glass.move(h.glass, mA);
    if (h.spin >= 0) this.spin(h);
    if (h.sign >= 0) this.solid.move(h.sign, mB.makeTranslation(0, 0, BUILDINGS[h.b.def].d / 2 + 0.1).premultiply(mA));
    if (s.y - s.low > 0.02) {
      mB.compose(v1.set(s.x, s.y + 0.004, s.z), q.identity(), v2.set(s.w - 0.06, s.y - s.low + 0.05, s.d - 0.06));
      if (h.base < 0) h.base = this.solid.add(this.solid.shape('block', () => solidShape('block', block)!), mB); else this.solid.move(h.base, mB);
    } else if (h.base >= 0) { this.solid.remove(h.base); h.base = -1; }
  }
  private put(sim: Sim, b: Building): void {
    const style = styleOf(b), g = shapeOf(b), id = mA.identity(), add = (part: string, geo: THREE.BufferGeometry | null, batch = this.solid) => geo ? batch.add(batch.shape(`${b.def}:${style}:${part}`, () => geo), id) : -1;
    const h: House = { b, style, parts: b.def==='kelp_thicket'?[]:[add('body', g.body)], glow: add('glow', g.glow), spin: b.def === 'ferris_wheel' ? -1 : add('spin', g.spin, this.turning), glass: g.glass ? this.glass.add(this.glass.shape(b.def, () => g.glass!), id) : -1, sign: -1, base: -1, open: true, cond: -1, op: 1, turn: 0, sunk: inTank(sim, b), spot: buildingSpot(sim, b.def, b.x, b.y, b.rot), rot: b.rot, coat: coatOf(sim.state, b) };
    if(b.def==='kelp_thicket'){
      // Use the plant material in the water, while the ordinary
      // building shape remains available to the catalogue and ghost.
      if(!this.thickets){
        const shape=slim(g.body.clone(),true);
        scalar(shape,'aGlow',(_x,y)=>y<.124?1:5);
        scalar(shape,'aSway',(_x,y)=>1.95*Math.max(0,(y-.12)/1.48)**1.45);
        this.thickets=new Pool(this.scene,shape,{material:this.stuff.plant,depth:this.stuff.plantDepth,cast:true,castTo:2});
      }
      h.fronds={i:-1,pool:null};
      this.thickets.add(h.fronds,id,1,1,1,packState(100,1));
    }
    if (b.def === 'ferris_wheel') {
      // In the menu the wheel is one mesh. In the park each cabin hangs from its own pivot.
      const part = (name: string, make: () => THREE.BufferGeometry) =>
        this.turning.add(this.turning.shape(name, () => solidShape(name, make, 0, g => buildingMarks('ferris_wheel', g))!), id);
      h.spin = part('spokes', () => { const k = new Kit(); spokes(k); return k.build(); });
      h.cabins = Array.from({ length: WHEEL.cars }, (_, i) => part('gondola-' + i, () => gondola(i).build()));
    }
    this.all.set(b.id, h); this.place(h); this.paint(h);
  }
  private paint(h: House): void {
    const shut = !h.b.open, code = (h.den?64:0) + (h.sunk ? 40 : 20) + packState(h.b.condition, h.op), t = shut ? 0.74 : 1, w = wear(t, ...h.coat);
    if (shut && h.sign < 0 && !BUILDINGS[h.b.def].onPath && BUILDINGS[h.b.def].place === 'grounds') { h.sign = this.solid.add(this.solid.shape('trestle', () => solidShape('trestle', trestle)!), mA.identity()); this.place(h); }
    if (!shut && h.sign >= 0) { this.solid.remove(h.sign); h.sign = -1; }
    if(h.fronds){
      this.thickets!.state(h.fronds.i,packState(h.b.condition,h.op));
      this.thickets!.tint(h.fronds.i,w);
    }
    for (const i of h.parts) this.solid.look(i, ...w, code);
    if (h.cabins) for (const i of h.cabins) this.turning.look(i, ...w, code);
    if (h.spin >= 0) this.turning.look(h.spin, ...w, code); if (h.base >= 0) this.solid.look(h.base, 1, 1, 1, code); if (h.sign >= 0) this.solid.look(h.sign, 1, 1, 1, code);
    if (h.glow >= 0) this.solid.look(h.glow, shut ? 0.2 : 1, shut ? 0.2 : 1, shut ? 0.24 : 1, code); if (h.glass >= 0) this.glass.look(h.glass, 1, 1, 1, code);
    h.open = h.b.open; h.cond = Math.round(h.b.condition / 10);
  }
  private worn = '';
  /** Put on the colors each building has now, or is trying on. */
  dress(sim: Sim, trial: PaintGhost | null): void {
    const now = `${sim.edits}|${trial?.building ?? 0}${trial?.coat ?? ''}`; if (now === this.worn) return; this.worn = now;
    for (const [id, h] of this.all) { const c = coatOf(sim.state, trial?.building === id ? { def: h.b.def, paint: trial.coat } : h.b); if (c[0] === h.coat[0] && c[1] === h.coat[1]) continue; h.coat = c; this.paint(h); }
  }
  private drop(id: number, h: House): void {
    if(h.fronds)this.thickets!.remove(h.fronds);
    for (const i of [...h.parts, h.glow, h.sign, h.base]) if (i >= 0) this.solid.remove(i);
    for (const i of [...(h.cabins ?? []), h.spin]) if (i >= 0) this.turning.remove(i);
    if (h.glass >= 0) this.glass.remove(h.glass);
    this.all.delete(id);
  }
  reseat(sim: Sim): void { this.field=-1;
    for (const i of this.heaps.values()) this.turning.remove(i);
    this.heaps.clear();
    for (const h of this.all.values()) {
      h.spot = buildingSpot(sim, h.b.def, h.b.x, h.b.y, h.b.rot);
      h.sunk = inTank(sim, h.b); this.place(h); this.paint(h);
    }
    this.muck(sim);
    // The path may have moved under the same scraps, even on a paused frame.
    this.sweep(sim, true);
  }
  shadows(out: Blobs, c?:Culler): void {
    for (const h of this.all.values()) {
      const s = h.spot, d = BUILDINGS[h.b.def], small = d.onPath || d.role === 'enrich' || d.role === 'rest';
      const k = d.onPath ? .24 : d.id === 'salt_lick' || d.id === 'scent_post' ? .25 : small ? .49 : 1;
      if(c && !c.shows(s.x,s.low,s.z,(s.w+s.d)*.5*k+1))continue;
      out.add(s.x+.025,s.low+.002,s.z+.016,0,s.w*.5*k+.106,s.d*.5*k+.106,small ? .42 : -.32);
    }
  }
  commit(c: Culler): void { this.solid.commit(c); this.turning.commit(c); this.glass.commit(c); this.thickets?.commit(c); }
  /** Turning rides, shutters, feed on the ground and scraps of paper. */
  tick(sim: Sim, dt: number, running: boolean, targets: Sightline[], eye: THREE.Vector3, cutaway = false, sight?: PortraitSight, crowd=false): void {
    this.fading=false;
    const flat = Math.hypot(eye.x, eye.z), ex = eye.x / flat, ez = eye.z / flat, rise = eye.y / flat, k = 1 - Math.exp(-dt * 11);
    for (const h of this.all.values()) {
      // The 3D crowd view has no weathering shader on buildings. The
      // detailed view catches up from the last condition actually painted.
      let look = h.b.open !== h.open || (!crowd && Math.round(h.b.condition / 10) !== h.cond);
      if (h.spin >= 0 && h.b.open && running) { h.turn += dt * (h.b.def === 'turtle_twirl' || h.b.def === 'bee_flight' ? 0.96 : h.b.def === 'manta_gliders' ? 0.695 : h.b.def === 'swan_lake' ? 0.36 : h.b.def === 'koi' ? 0.29 : 0.5); this.spin(h); }
      const D = BUILDINGS[h.b.def]; let goal = cutaway && D.height > 0.8 && !D.onPath ? 0.3 : 1;
      if (D.height > 0.8 && !D.onPath) for (const t of targets) { const s = h.spot, dx = s.x - t.x, dz = s.z - t.z, half = Math.max(s.w, s.d) / 2, along = dx * ex + dz * ez, side = Math.abs(dx * ez - dz * ex); if (along > half * 0.7 && side < half + 0.15 && t.y + (along - half) * rise < s.y + D.height) goal = 0.3; }
      if (sight && D.height > .23 && h.b.def !== 'hot_spring') {      // whoever is in a spring is looked at in it
        const p = h.spot;
        goal = sight.venue===h.b.id || sight.shares(p.x,p.z) ? 1 : sight.opacity(p.x,p.y,p.z,Math.hypot(p.w,p.d)*.5,D.height);
      }
      const occupied=!!sight&&sight.den===h.b.id;
      if(occupied&&sight){
        goal=1;
        const bed=h.spot.y+(h.b.def==='canopy_nest'?.449:.057);
        this.stuff.den.set(sight.x,Math.max(bed+.064,sight.base+sight.height*.411),sight.z,
          Math.max(.41,sight.halfWidth*1.27));
        this.stuff.opening.set(bed,Math.max(.31,sight.height*.751,sight.halfWidth*.79));
      }
      if(!!h.den!==occupied){h.den=occupied;look=true;}
      if (goal !== h.op) { this.fading=true; h.op += (goal - h.op) * (sight||crowd ? 1 : k); if (Math.abs(goal - h.op) < 0.01) h.op = goal; look = true; }
      if (look) this.paint(h);
    }
    if ((this.clock += dt) < 0.6 && (running || this.sweepTick === sim.state.tick)) return;
    this.clock = 0; this.sweepTick = sim.state.tick;
    this.feed(sim); this.muck(sim); this.sweep(sim);
  }
  // Trays, floating morsels and droppings share the live ride batch.
  // A bite or a broom stroke should not invalidate stationary buildings.
  private feed(sim: Sim): void {
    const w = sim.state.world, live = new Set<string>();
    for (const e of sim.state.exhibits) {
      if (e.foodAt < 0) continue;
      const herd=sim.d.animalsIn(e.id);
      if (e.tank) { this.scatter(sim, e, herd, live); continue; }
      const left=helping(e.food,larder(herd.length));
      // Keep the last helping on view while someone is actually taking
      // bites. Don't move a supper that has already been picked up.
      const last=e.food<=.05;
      if(last&&!herd.some(a=>a.plan==='feed'&&a.act==='eat'))continue;
      for(const {what,x,y,scale} of trays(herd,w.w,e.foodAt)){
        if(last&&!herd.some(a=>a.plan==='feed'&&a.act==='eat'&&Math.hypot(a.tx-x,a.ty-y)<.05))continue;
        const id=e.id+':'+what,had=this.piles.get(id);
        live.add(id);
        const {z,sx,sz}=traySurface(w,{x,y,scale});
        if(had&&had.left===left&&had.x===x&&had.y===y&&had.z===z&&had.scale===scale&&had.sx===sx&&had.sz===sz)continue;
        if(had&&had.left!==left)this.turning.remove(had.i);
        this.tiltTray.setFromUnitVectors(Y,v1.set(-sx,1,-sz).normalize());
        q.setFromAxisAngle(Y,e.id).premultiply(this.tiltTray);
        mA.compose(v1.set(x,z,y),q,v2.setScalar(scale));
        const key='food:'+what+':'+left,same=had?.left===left;
        const i=same?had!.i:this.turning.add(this.turning.shape(key,()=>solidShape(key,()=>left===3?itemModel(what):eaten(itemModel(what),left))!),mA);
        if(same)this.turning.move(i,mA);
        else this.turning.look(i,1,1,1,20+packState(100,1));
        this.piles.set(id,{i,x,y,z,scale,sx,sz,left});
      }
    }
    for (const [id, p] of this.piles) if (!live.has(id)) { this.turning.remove(p.i); this.piles.delete(id); }
  }
  /** What has been thrown to a tank floats about the feeding spot, less and less of it. */
  private scatter(sim: Sim, e: Exhibit, herd: readonly Animal[], live: Set<string>): void {
    const w = sim.state.world, n = herd.length && e.food > 0.05 ? Math.min(16, Math.ceil(e.food * 2)) : 0, cx = e.foodAt % w.w + 0.5, cy = Math.floor(e.foodAt / w.w) + 0.5;
    for (let k = 0; k < n; k++) {
      const a = k * 2.4 + e.id, r = 0.95 * Math.sqrt((k + 0.4) / 16), x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r; if (sim.d.exhibitAt[Math.floor(y) * w.w + Math.floor(x)] !== e.id) continue;
      const what = rationFor(herd[k % herd.length].species), id = `${e.id}:${k}`, had = this.piles.get(id), z = groundY(w, x, y) + tankDepth(e) - 0.02, left = RATION_IDS.indexOf(what); live.add(id);
      if (had && had.x === x && had.y === y && had.z === z && had.left === left) continue; if (had) this.turning.remove(had.i);
      const key = 'bite:' + what, i = this.turning.add(this.turning.shape(key, () => solidShape(key, () => morsel(what))!), mA.compose(v1.set(x, z, y), q.setFromAxisAngle(Y, a), v2.setScalar(1.15)));
      this.turning.look(i, 1, 1, 1, 40 + packState(100, 1)); this.piles.set(id, { i, x, y, z, scale: 1, sx: 0, sz: 0, left });
    }
  }
  /** What the keepers have to clear away. */
  private muck(sim: Sim): void {
    const w = sim.state.world, list = sim.state.waste ?? [], live = new Set<Dropping>();
    for (const p of list) if (lies(sim, p)) {
      live.add(p); if (this.heaps.has(p)) continue;
      const scale = Math.min(1.8, 0.62 + 0.6 * Math.sqrt(p.size)), { z, sx, sz } = traySurface(w, { x: p.x, y: p.y, scale }), key = p.meat ? 'heap:meat' : 'heap:plants';
      this.tiltTray.setFromUnitVectors(Y, v1.set(-sx, 1, -sz).normalize()); q.setFromAxisAngle(Y, p.x * 40 + p.y * 9).premultiply(this.tiltTray);
      const i = this.turning.add(this.turning.shape(key, () => solidShape(key, () => heap(!!p.meat))!), mA.compose(v1.set(p.x, z, p.y), q, v2.setScalar(scale))); this.turning.look(i, 1, 1, 1, 20 + packState(100, 1)); this.heaps.set(p, i);
    }
    for (const [p, i] of this.heaps) if (!live.has(p)) { this.turning.remove(i); this.heaps.delete(p); }
  }
  /** Paper on the paths: up to five scraps a tile, always in the same places. */
  private sweep(sim: Sim, force = false): void {
    const w = sim.state.world, L = w.litter; let sum = 0, n = 0;
    for (let i = 0; i < L.length; i++) if (L[i]) { const k = Math.min(5, 1 + (L[i] / 48 | 0)); n += k; sum = (Math.imul(sum, 31) + i * 7 + k) | 0; }
    if (!force && sum === this.litterSum) return; this.litterSum = sum;
    if (this.litter && this.litter.instanceMatrix.count < n) { this.scene.remove(this.litter); this.litter.dispose(); this.litter = null; }
    if (!n) { if (this.litter) this.litter.visible = false; return; }
    if (!this.litter) { const cap = Math.ceil(n * 1.6) + 32; this.scrap.setAttribute('aInst', new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4)); this.litter = new THREE.InstancedMesh(this.scrap, this.stuff.solid, cap); this.litter.userData.stationary = false; this.litter.frustumCulled = false; this.litter.receiveShadow = true; this.scene.add(this.litter); }
    const inst = this.scrap.attributes.aInst as THREE.InstancedBufferAttribute, C = [[1, 1, 1], [0.95, 0.88, 0.7], [0.92, 0.35, 0.42], [0.55, 0.8, 0.86]]; let j = 0;
    for (let i = 0; i < L.length; i++) if (L[i]) for (let k = 0, c = Math.min(5, 1 + (L[i] / 48 | 0)); k < c; k++) {
      const [x, y] = clearOf(w, (i % w.w) + 0.12 + hash2(i, k, 1) * 0.76, ((i / w.w) | 0) + 0.12 + hash2(i, k, 2) * 0.76, 0.17), s = 0.8 + hash2(i, k, 4) * 0.5, t = C[Math.floor(hash2(i, k, 5) * 4)];
      this.litter.setMatrixAt(j, mA.compose(v1.set(x, groundY(w, x, y) + (w.path[i] ? PATH_RISE : 0) + 0.004, y), q.setFromAxisAngle(Y, hash2(i, k, 3) * 6.28), v2.setScalar(s))); inst.setXYZW(j++, t[0], t[1], t[2], 20 + packState(100, 1));
    }
    this.litter.count = j; this.litter.visible = true; this.litter.instanceMatrix.needsUpdate = true; inst.needsUpdate = true;
  }
  dispose(): void { this.pending.length=0; this.solid.dispose(); this.turning.dispose(); this.glass.dispose(); this.thickets?.dispose(); if (this.litter) { this.scene.remove(this.litter); this.litter.dispose(); } this.scrap.dispose(); this.all.clear(); this.piles.clear(); this.heaps.clear(); }
}
