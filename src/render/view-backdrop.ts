// CPU WebGL spends more time drawing rows of trees and fence posts than
// moving the herd. With a steady, distant camera, keep the colour AND
// depth of those surfaces. The rest of the scene is drawn live against it.
import * as THREE from 'three';

/** Snapping the same isometric view a second time may change the last
 * bit of its translation. A sub-pixel rounding error is still the same view. */
export function sameMatrix(a: THREE.Matrix4, b: THREE.Matrix4) {
  for (let i = 0; i < 16; i++) if (Math.abs(a.elements[i] - b.elements[i]) > 1e-9) return false;
  return true;
}

function background() {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const material = new THREE.ShaderMaterial({
    uniforms: { picture: { value: null }, distanceMap: { value: null } },
    blending: THREE.NoBlending,
    depthFunc: THREE.AlwaysDepth,
    vertexShader: 'void main(){ gl_Position=vec4(position,1.); }',
    fragmentShader: `
      uniform sampler2D picture;
      uniform highp sampler2D distanceMap;
      void main(){
        ivec2 p=ivec2(gl_FragCoord.xy);
        gl_FragColor=vec4(texelFetch(picture,p,0).rgb,1.);
        gl_FragDepth=texelFetch(distanceMap,p,0).x;
        #include <colorspace_fragment>
      }
    `,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = -1e6;
  mesh.visible = false;
  return mesh;
}

/** Seconds of play the kept picture may stand. Cloud shade drifts a quarter
 * of a tile a second and the light turns slowly with the weather and the
 * season: LATE catches those, and is used up faster under heavy cloud, so
 * that the shade never moves on by more at once than it did on a grey day
 * with the shorter wait. Once something that stands in the picture has
 * itself changed (a tree has turned with the season, a
 * fence has weathered) it is drawn again as soon as it always was. */
export const SOON = 1.45,
  LATE = 2.9;

/** A number that moves whenever what a kept surface shows has been touched:
 * another shape, other copies of it, or another lamp over it. */
export function mark(o: THREE.Object3D): number {
  if (o instanceof THREE.Light) return Math.round(o.intensity * 50) + o.color.getHex();
  const mesh = o as THREE.Mesh,
    g = mesh.geometry;
  // Pools publish a stable shape when only its distance copy changes.
  // Instance edits, different materials, seasonal changes and real
  // building replacements still invalidate the captured surfaces.
  const shape=mesh.userData.backdropShape;
  let n = (shape===undefined ? g.id * 7 + ((g.attributes.position as THREE.BufferAttribute | undefined)?.version ?? 0) : shape*7) + (mesh.userData.edits ?? 0);
  if (o instanceof THREE.InstancedMesh) n += o.count * 13 + o.instanceMatrix.version * 17 + ((g.attributes.aInst as THREE.BufferAttribute | undefined)?.version ?? 0) * 19;
  return n;
}

export class Backdrop {
  private target?: THREE.WebGLRenderTarget;
  private pending?: THREE.WebGLRenderTarget;
  private pass=0;
  private pendingMarks=0;
  private readonly plane = background();
  private readonly changed: THREE.Object3D[] = [];
  private readonly view = new THREE.Matrix4();
  private readonly lens = new THREE.Matrix4();
  private stamp = '';
  private age = 0;
  private drifted = 0;
  private marks = 0;
  private readonly lamps: THREE.Light[] = [];
  /** How often the scenery has been drawn afresh, for tuning. */
  redraws = 0;

  constructor(
    private scene: THREE.Scene,
    private surfaces: ReadonlySet<THREE.Material>,
    private samples = 4,
    private parts?: {ground:THREE.Material; plant:THREE.Material},
  ) {
    scene.add(this.plane);
  }
  invalidate() {
    this.stamp = '';
    this.pass=0;
  }
  private create(w:number,h:number) {
    return new THREE.WebGLRenderTarget(w,h,{
      colorSpace: THREE.SRGBColorSpace,
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
      generateMipmaps: false,
      samples:this.samples,
      depthTexture:new THREE.DepthTexture(w,h,THREE.UnsignedIntType),
    });
  }
  /** `drift` is how deep the cloud shade is, as a multiple of a fair day's. */
  draw(gl: THREE.WebGLRenderer, c: THREE.Camera, w: number, h: number, stamp: string, dt: number, drift = 1, prepare?:()=>void, motion = 1) {
    if (!this.target || this.target.width !== w || this.target.height !== h) {
      this.drop();
      this.target=this.create(w,h);
    }
    this.age += dt;
    // Motion settings slow sky time. Keep the same maximum shift in
    // shade between refreshes. Wall-clock age still governs real edits.
    this.drifted += dt * motion * Math.max(1, drift);
    const layers = c.layers.mask,
      destination = gl.getRenderTarget();
    // Layer 1 contains only standing objects and ground. Keep all lights
    // available to both passes and leave the regular scene intact.
    try {
      let marks = 0;
      this.scene.traverseVisible((o) => {
        if (o.layers.mask !== 1) return;
        if (o instanceof THREE.Light) this.lamps.push(o);
        else if (o instanceof THREE.Mesh && (this.surfaces.has(o.material)||o.userData.fixedBackdrop) && o.userData.stationary!==false && (!(o instanceof THREE.BatchedMesh) || o.userData.stationary)) {
          o.layers.set(1);
          this.changed.push(o);
        } else return;
        marks = (Math.imul(marks, 31) + mark(o)) | 0;
      });
      // A new view or a construction edit always gets a complete draw.
      // Otherwise start two frames ahead of the scheduled refresh. The
      // screen uses the last *complete* colour/depth pair throughout.
      const hard=this.stamp!==stamp || !sameMatrix(c.matrixWorld,this.view) || !sameMatrix(c.projectionMatrix,this.lens);
      const rate=motion*Math.max(1,drift);
      const left=marks===this.marks?(LATE-this.drifted)/rate:SOON-this.age;
      if(hard)this.pass=0;
      if(!hard&&!this.pass&&this.parts&&left>=0&&left<2*dt){
        this.pending??=this.create(w,h);
        this.pendingMarks=marks;
        this.pass=1;
      }
      if(hard||this.pass||left<0){
        // A second, partial picture is only used for the distant,
        // non-multisampled software view. Depth from previous passes
        // must survive both auto-clear and THREE's background fill.
        const pass=this.pass;
        if(!pass||pass===1)prepare?.();
        if(pass){
          const {ground,plant}=this.parts!;
          for(const o of this.changed){
            const material=(o as THREE.Mesh).material;
            const part=material===ground?1:material===plant?2:3;
            if(part!==pass)o.layers.set(2);
          }
        }
        for(const o of this.lamps){
          o.layers.enable(1);
          this.changed.push(o);
        }
        c.layers.set(1);
        const color=this.scene.background,clear=gl.autoClear;
        try{
          if(pass>1){gl.autoClear=false;this.scene.background=null;}
          gl.setRenderTarget(pass?this.pending!:this.target);
          gl.render(this.scene,c);
        }finally{
          this.scene.background=color;
          gl.autoClear=clear;
          gl.setRenderTarget(destination);
        }
        if(pass===0||pass===3){
          if(pass){
            const old=this.target;
            this.target=this.pending!;
            this.pending=old;
          }
          this.pass=0;
          this.plane.material.uniforms.picture.value=this.target.texture;
          this.plane.material.uniforms.distanceMap.value=this.target.depthTexture;
          this.view.copy(c.matrixWorld);
          this.lens.copy(c.projectionMatrix);
          this.age=this.drifted=0;
          this.redraws++;
          this.stamp=stamp;
          // Changes during a partial refresh will still trigger another.
          this.marks=pass?this.pendingMarks:marks;
        }else this.pass++;
      }
      c.layers.set(0);
      this.plane.visible = true;
      gl.render(this.scene, c);
    } catch(error){
      this.invalidate();
      throw error;
    } finally {
      this.plane.visible = false;
      if (gl.getRenderTarget() !== destination) gl.setRenderTarget(destination);
      for (const o of this.changed) o.layers.mask = 1;
      this.changed.length = this.lamps.length = 0;
      c.layers.mask = layers;
    }
  }
  drop() {
    this.pending?.dispose();
    this.pending=undefined;
    this.target?.dispose();
    this.target = undefined;
    this.plane.material.uniforms.picture.value = null;
    this.plane.material.uniforms.distanceMap.value = null;
    this.invalidate();
  }
  dispose() {
    this.drop();
    this.scene.remove(this.plane);
    this.plane.geometry.dispose();
    this.plane.material.dispose();
  }
}
