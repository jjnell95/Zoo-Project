import * as THREE from 'three';
import type { AnimalModel } from './asset-registry.ts';
import type { Cue } from './animals-motion.ts';
import { patch, type Shade } from './view-shade.ts';
import { coatMap, COAT_COLOR, COAT_LIGHT, COAT_NORMAL, COAT_PARS } from './view-coat.ts';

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

  constructor(private readonly template: AnimalModel, shade?: Shade, seed=0) {
    const bones = template.bones.map(b => { const bone = new THREE.Bone(); bone.name=b.name; return bone; });
    const skeleton = new THREE.Skeleton(bones,template.bones.map(b => b.inverse));
    const mesh = this.mesh = new THREE.SkinnedMesh(template.geometry, template.material.clone());
    if (shade) {
      // Bind-space fibres, the same live cloud field, rim and contact light
      // as the instanced herd. Leave Three's skinning and UVs untouched.
      patch(mesh.material, shade, {
        key:'art-skin', uniforms:{uCoats:coatMap, uCoatSeed:{value:seed}},
        vertexPars:'varying vec3 vHair, vCoatNormal; varying float vCoatSeed, vSurface; uniform float uCoatSeed;',
        vertexBegin:`
          vHair = position; vCoatNormal = normal; vCoatSeed = uCoatSeed; vSurface = 0.;
          #ifdef USE_MAP
          // The upper right corner holds plain white for eyes and ears.
          // Shift the coat plate only, keeping one pattern per animal.
          if (vMapUv.x < .828) vMapUv += vec2(.045,.016) * sin(uCoatSeed*vec2(8.1,13.7));
          #endif`,
        fragmentPars:COAT_PARS,
        color:'float coat = 1.;' + COAT_COLOR,
        normal:COAT_NORMAL, light:COAT_LIGHT,
      });
    }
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
