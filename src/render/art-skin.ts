import * as THREE from 'three';
import type { AnimalModel } from './asset-registry.ts';
import type { Cue } from './animals-motion.ts';
import { patch, type Shade } from './view-shade.ts';
import { coatMap, COAT_COLOR, COAT_LIGHT, COAT_NORMAL, COAT_PARS } from './view-coat.ts';
import { PATTERNS, PATTERN_COLS, PATTERN_SIDE } from './patterns.ts';
import { PIGMENT } from './view-pigment.ts';
import { INDIVIDUAL, PRINT_PARS, plates } from './view-pattern.ts';

/** One painting for both distances. An authored animal with UVs and no
 * image of its own wears its species' cell of the coat plate, laid out by the
 * same side elevation as the herd's. A UV left of zero is vertex paint only. */
const rows = Math.ceil(Object.keys(PATTERNS).length / PATTERN_COLS);
const cellOf = (uv: string) => `(uPlateCell + clamp(${uv}, ${2/PATTERN_SIDE}, ${1-2/PATTERN_SIDE})) / vec2(${PATTERN_COLS}.,${rows}.)`;
const PLATE_VERTEX = 'uniform vec2 uPlateCell; varying vec2 vPattern;';
const PLATE_PARS = PRINT_PARS + 'uniform vec3 uBare;';
// The vertex paint shades the form. The plate, or the bare coat where its
// markings fade out, supplies the colour.
const PLATE_COLOR = /* glsl */`
if (vPattern.x > .0001) {
  vec4 marks = uPrinted > .5 ? texture2D(uPlate,vPattern) : vec4(0.);
  diffuseColor.rgb *= mix(uBare,marks.rgb,marks.a);
}`;
const plateUniforms = (plate: NonNullable<AnimalModel['plate']>) => ({ ...plates, uBare:{value:plate.bare},
  uPlateCell:{value:new THREE.Vector2(plate.cell % PATTERN_COLS, Math.floor(plate.cell / PATTERN_COLS))} });
/** The unlit studio version, for portraits and the placement preview. The
 * herd's portraits also show the painting without an individual's shift. */
export function stillPaint(material: THREE.MeshLambertMaterial, plate: NonNullable<AnimalModel['plate']>,pigment=0) {
  material.onBeforeCompile = sh => {
    Object.assign(sh.uniforms,plateUniforms(plate),{uPigment:{value:pigment}});
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + PLATE_VERTEX)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvPattern = uv.x < 0. ? vec2(0.) : ${cellOf('uv')};`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uPigment;\n' + PLATE_PARS + PIGMENT)
      .replace('#include <color_fragment>', '#include <color_fragment>\n' + PLATE_COLOR + 'diffuseColor.rgb=colorway(diffuseColor.rgb,uPigment);');
  };
  material.customProgramCacheKey = () => 'art-still';
  return material;
}

const shift = new THREE.Matrix4(), delta = new THREE.Matrix4();
const transform = new THREE.Matrix4();
const vertex = new THREE.Vector3(), normal = new THREE.Vector3();

/** A live, near-camera drawing. Vertices, paint and rest transforms belong
 * to the registry. Each animal owns only a tint and a small pose palette.
 * The simulation already supplies absolute transforms, so these detached
 * bones do not need a second parent traversal or a separate animation clock. */
export class ArtSkin {
  readonly mesh: THREE.SkinnedMesh<THREE.BufferGeometry,THREE.MeshLambertMaterial>;
  readonly bounds = new THREE.Box3();
  readonly parts: THREE.Box3[];

  constructor(private readonly template: AnimalModel, shade?: Shade, seed=0, pigment=0) {
    const bones = template.bones.map(b => { const bone = new THREE.Bone(); bone.name=b.name; return bone; });
    const skeleton = new THREE.Skeleton(bones,template.bones.map(b => b.inverse));
    const mesh = this.mesh = new THREE.SkinnedMesh(template.geometry, template.material.clone());
    if (shade) {
      // Bind-space fibres, the same live cloud field, rim and contact light
      // as the instanced herd. Leave Three's skinning and UVs untouched.
      const plate = template.plate;
      patch(mesh.material, shade, {
        key:plate ? 'art-skin-plate' : 'art-skin',
        uniforms:{uCoats:coatMap, uCoatSeed:{value:seed}, uPigment:{value:pigment}, ...plate && plateUniforms(plate)},
        vertexPars:'varying vec3 vHair, vCoatNormal; varying float vCoatSeed, vSurface; uniform float uCoatSeed;' +
          (plate ? PLATE_VERTEX + INDIVIDUAL : ''),
        // The same resident keeps the same shifted markings at any distance.
        vertexBegin:'vHair = position; vCoatNormal = normal; vCoatSeed = uCoatSeed; vSurface = 0.;' +
          (plate ? `vPattern = uv.x < 0. ? vec2(0.) : individual(${cellOf('uv')}, uCoatSeed);` : ''),
        fragmentPars:COAT_PARS + (plate ? PLATE_PARS : '') + 'uniform float uPigment;' + PIGMENT,
        color:(plate ? PLATE_COLOR : '') + 'diffuseColor.rgb=colorway(diffuseColor.rgb,uPigment); float coat = 1.;' + COAT_COLOR,
        normal:COAT_NORMAL, light:COAT_LIGHT,
      });
    } else if (template.plate) stillPaint(mesh.material,template.plate,pigment);
    mesh.name = 'Portrait skin';
    mesh.bind(skeleton,new THREE.Matrix4());
    // The herd's broad check includes animals just outside the view, since
    // they may still cast shadows. Cull each camera pass with the live pose.
    mesh.boundingSphere = new THREE.Sphere();
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.raycast = () => {}; // AnimalRenderer picks the posed parts below.
    this.parts = bones.map(() => new THREE.Box3());
  }

  pose(cue: Cue, closed: number, joint: (index:number, out:THREE.Matrix4) => void) {
    this.bounds.makeEmpty();
    const bones = this.mesh.skeleton.bones;
    for (let i=0; i<bones.length; i++) {
      const {part,offset,motion,extent} = this.template.bones[i];
      const matrix = bones[i].matrixWorld;
      joint(part,matrix);
      if (motion!=='follow') {
        matrix.multiply(shift.makeTranslation(offset));
        if (motion==='jaw') {
          const chewing = cue.act==='eat' ? .022*Math.sin(cue.t*8.1) : 0;
          matrix.multiply(delta.makeRotationZ(-Math.max(0,cue.p.jaw*.176+chewing)));
        } else if (motion==='blink') {
          matrix.multiply(delta.makeScale(1,1-.946*closed,1));
        } else {
          const wave = Math.sin(cue.t*4.1 + cue.seed*14 - .91);
          matrix.multiply(delta.makeRotationX(wave*(.119+.21*cue.mv+.19*cue.p.tail)));
        }
      }
      this.parts[i].copy(extent).applyMatrix4(matrix);
      this.bounds.union(this.parts[i]);
    }
    // Each skinned position is a convex combination of these joint extents.
    // A single sphere contains them, without reskinning thousands of points.
    this.bounds.getBoundingSphere(this.mesh.boundingSphere!);
  }

  /** Bake just the still pose for the portrait studio and placement preview.
   * Both expect a regular mesh with its position attribute in posed space. */
  still(): THREE.BufferGeometry {
    const g = this.mesh.geometry.clone();
    const {position:p,normal:n,skinWeight:w,skinIndex:index} = g.attributes;
    const {bones,boneInverses} = this.mesh.skeleton;
    const matrices = bones.map((b,i) => b.matrixWorld.clone().multiply(boneInverses[i]));
    for (let i=0; i<p.count; i++) {
      const t = transform.elements;
      t.fill(0);
      for (let j=0; j<4; j++) {
        const a = w.getComponent(i,j);
        if (a===0) continue;
        const m=matrices[index.getComponent(i,j)].elements;
        for (let k=0; k<16; k++) t[k]+=m[k]*a;
      }
      vertex.fromBufferAttribute(p,i).applyMatrix4(transform);
      normal.fromBufferAttribute(n,i).transformDirection(transform);
      p.setXYZ(i,vertex.x,vertex.y,vertex.z);
      n.setXYZ(i,normal.x,normal.y,normal.z);
    }
    g.deleteAttribute('skinWeight');
    g.deleteAttribute('skinIndex');
    g.computeBoundingBox();
    g.computeBoundingSphere();
    return g;
  }

  dispose() {
    this.mesh.removeFromParent();
    this.mesh.skeleton.dispose();
    this.mesh.material.dispose();
  }
}
