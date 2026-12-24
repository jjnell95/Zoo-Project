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

export class Backdrop {
  private target?: THREE.WebGLRenderTarget;
  private readonly plane = background();
  private readonly changed: THREE.Object3D[] = [];
  private readonly view = new THREE.Matrix4();
  private readonly lens = new THREE.Matrix4();
  private stamp = '';
  private age = 0;

  constructor(
    private scene: THREE.Scene,
    private surfaces: ReadonlySet<THREE.Material>,
  ) {
    scene.add(this.plane);
  }
  invalidate() {
    this.stamp = '';
  }
  draw(gl: THREE.WebGLRenderer, c: THREE.Camera, w: number, h: number, stamp: string, dt: number) {
    if (!this.target || this.target.width !== w || this.target.height !== h) {
      this.drop();
      const target = (this.target = new THREE.WebGLRenderTarget(w, h, {
        colorSpace: THREE.SRGBColorSpace,
        minFilter: THREE.NearestFilter,
        magFilter: THREE.NearestFilter,
        generateMipmaps: false,
        samples: 4,
        depthTexture: new THREE.DepthTexture(w, h, THREE.UnsignedIntType),
      }));
      this.plane.material.uniforms.picture.value = target.texture;
      this.plane.material.uniforms.distanceMap.value = target.depthTexture;
    }
    this.age += dt;
    const redraw =
      this.stamp !== stamp || !sameMatrix(c.matrixWorld, this.view) || !sameMatrix(c.projectionMatrix, this.lens) || this.age > 1.45;
    const layers = c.layers.mask,
      destination = gl.getRenderTarget();
    // Layer 1 contains only standing objects and ground. Keep all lights
    // available to both passes and leave the regular scene intact.
    try {
      this.scene.traverseVisible((o) => {
        if (o.layers.mask !== 1) return;
        if (o instanceof THREE.Light && redraw) {
          o.layers.enable(1);
          this.changed.push(o);
        } else if (o instanceof THREE.Mesh && this.surfaces.has(o.material) && (!(o instanceof THREE.BatchedMesh) || o.userData.stationary)) {
          o.layers.set(1);
          this.changed.push(o);
        }
      });
      if (redraw) {
        c.layers.set(1);
        gl.setRenderTarget(this.target);
        gl.render(this.scene, c);
        gl.setRenderTarget(destination);
        this.view.copy(c.matrixWorld);
        this.lens.copy(c.projectionMatrix);
        this.age = 0;
        this.stamp = stamp;
      }
      c.layers.set(0);
      this.plane.visible = true;
      gl.render(this.scene, c);
    } finally {
      this.plane.visible = false;
      if (gl.getRenderTarget() !== destination) gl.setRenderTarget(destination);
      for (const o of this.changed) o.layers.mask = 1;
      this.changed.length = 0;
      c.layers.mask = layers;
    }
  }
  drop() {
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
