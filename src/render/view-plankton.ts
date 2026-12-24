// Fine suspended particles give the close-up camera a sense of motion
// and depth. One small cloud for the current tank, none in the park view.
import * as THREE from 'three';
import { TANK_DEPTH } from '../core/types.ts';
import { hash2 } from '../core/rng.ts';
import type { Tank } from './view-water.ts';

const VERTEX = /* glsl */ `
uniform float uTime;
attribute float aPhase;
varying float vAmount;
void main() {
  float s = aPhase;
  float phase = uTime*(.27+.19*s) + 87.*s;
  vec3 p = position + vec3(.047*cos(phase),.068*sin(.71*phase),.04*cos(.553*phase));
  vec4 eye = modelViewMatrix*vec4(p,1.);
  gl_Position = projectionMatrix*eye;
  gl_PointSize = clamp((1.03+3.84*s*s)*sqrt(projectionMatrix[0][0]),1.,4.75);
  vAmount = (.115+s*.193) * (.78+.22*cos(1.95*phase));
}
`;
const FRAGMENT = /* glsl */ `
varying float vAmount;
void main() {
  vec2 offset = gl_PointCoord*2.-1.;
  float radial = 1.-smoothstep(0.,1.,dot(offset,offset));
  gl_FragColor = vec4(.9,.99,.88,radial*vAmount);
}
`;
const MAX = 6144;

export class Plankton {
  private readonly points: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private current?: Tank;
  constructor(
    private scene: THREE.Object3D,
    time: THREE.IUniform,
    order: number,
  ) {
    const mat = new THREE.ShaderMaterial({
      uniforms: { uTime: time },
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
      depthWrite: false,
      transparent: true,
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MAX * 3), 3));
    g.setAttribute('aPhase', new THREE.BufferAttribute(new Float32Array(MAX), 1));
    const dots = (this.points = new THREE.Points(g, mat));
    dots.visible = false;
    dots.frustumCulled = false;
    dots.name = 'Plankton';
    dots.renderOrder = order;
    dots.raycast = () => {};
    scene.add(dots);
  }
  visit(tank: Tank | undefined, width: number): void {
    if (this.current === tank) return;
    this.current = tank;
    const g = this.points.geometry;
    this.points.visible = !!tank;
    if (!tank) return;
    const { position, aPhase } = g.attributes;
    // Keep the drifting points inside even the most irregular glass tank.
    // Hash tile addresses so an identical visit has the same currents and
    // the renderer never consumes a draw from the simulation's random stream.
    const share = Math.min(16, MAX / tank.tiles.size);
    let debt = 0.5,
      n = 0;
    for (const tile of tank.tiles) {
      debt += share;
      const x = tile % width,
        z = Math.floor(tile / width);
      for (let k = 0; debt >= 1 && n < MAX; k++, debt--, n++) {
        position.setXYZ(
          n,
          x + 0.09 + 0.82 * hash2(tile, k, 17),
          tank.level - 0.079 - (TANK_DEPTH - 0.158) * hash2(tile, k, 18),
          z + 0.09 + 0.82 * hash2(tile, k, 19),
        );
        aPhase.setX(n, hash2(tile, k, 20));
      }
    }
    position.needsUpdate = aPhase.needsUpdate = true;
    g.setDrawRange(0, n);
  }
  dispose(): void {
    this.scene.remove(this.points);
    this.points.geometry.dispose();
    this.points.material.dispose();
  }
}
