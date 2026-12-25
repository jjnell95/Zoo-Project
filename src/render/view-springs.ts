// Hot springs: a skin of moving water, and steam that turns and thins as it climbs. Thick on a winter morning, a wisp in July.
// Two draw calls for however many springs there are, a third for the snow on their stones, none when there are none, and nothing is worked out per puff outside the shader.
import * as THREE from 'three';
import type { Sim } from '../core/types.ts';
import { BUILDINGS } from '../content/buildings.ts';
import { footprint, groundY } from '../core/grid.ts';
import { hash2 } from '../core/rng.ts';
import { SPRING } from '../core/springs.ts';
import { springSnow } from './models-springs.ts';
import { GLSL_NOISE, type Shade } from './view-shade.ts';
import { GLSL_WARMTH, warmthUniforms } from './view-mood.ts';

const PUFFS = 22;
const WATER_V = /* glsl */`
varying vec2 vAt; varying vec3 vPlace;
void main() { vAt = position.xz; vec4 w = instanceMatrix * vec4(position, 1.0); vPlace = w.xyz; gl_Position = projectionMatrix * modelViewMatrix * w; }`;
// Rings run out from under the spout, and the light breaks up on slow swells. It pales toward the shallow rim.
const WATER_F = /* glsl */`
uniform float uTime; uniform float uCold; varying vec2 vAt; varying vec3 vPlace;
${GLSL_NOISE}${GLSL_WARMTH}
void main() {
  float r = length(vAt), t = uTime, px = fwidth(vAt.x);
  vec2 q = vAt * 5.2; float a = nzs(q + vec2(t * 0.31, t * 0.17)).x, b = nzs(q * 1.7 - vec2(t * 0.23, -t * 0.29) + 11.0).y;
  float swell = smoothstep(0.42, 0.95, a * 0.6 + b * 0.55), d = length(vAt - vec2(-0.42, -0.53)), ring = sin(d * 58.0 - t * 7.0) * exp(-d * 5.2) * (1.0 - smoothstep(0.008, 0.03, px));
  vec3 c = mix(vec3(0.22, 0.52, 0.52), vec3(0.62, 0.86, 0.83), clamp(0.2 + swell * 0.7 + ring * 0.8, 0.0, 1.0)); c = mix(c, vec3(0.86, 0.95, 0.96), 0.08 * uCold);
  float edge = 1.0 - smoothstep(0.96, 1.0, r); c = mix(c, vec3(0.62, 0.86, 0.83), 0.35 * smoothstep(0.72, 1.0, r));
  // After dark it takes the light of the lantern that stands beside it, most of all where a swell leans to it.
  if (uMood > 0.0) { vec3 w = warmth(vPlace.xz); c *= mix(uTone, vec3(dot(uTone, vec3(0.34, 0.54, 0.12))), 0.3) * vec3(0.72, 0.86, 0.80); c = mix(c, vec3(1.0, 0.68, 0.30), min(0.85, w.r * (0.14 + 0.75 * smoothstep(0.40, 1.1, swell + ring)))); }
  gl_FragColor = vec4(c, edge * 0.96);      // all but opaque: the pool below is painted for portraits, and in winter the snow lies on it
  #include <colorspace_fragment>
}`;
const STEAM_V = /* glsl */`
attribute vec4 aPuff; attribute vec3 aSpring; uniform float uTime; uniform float uCold; uniform float uCalm; varying vec2 vUv; varying float vAlpha; varying float vTurn; varying vec3 vTint;
${GLSL_WARMTH}
void main() {
  float rate = 0.105 + 0.05 * aPuff.w, u = fract(uTime * rate + aPuff.z), born = floor(uTime * rate + aPuff.z) * 2.39 + aPuff.z * 40.0;
  float reach = 0.72 + 0.5 * uCold, high = u * (0.55 + 0.75 * uCold) * (0.7 + 0.6 * aPuff.w);
  vec3 p = aSpring + vec3(aPuff.x + 0.16 * sin(born) + u * u * (0.34 + 0.12 * sin(uTime * 0.21)) * uCalm, 0.05 + high, aPuff.y + 0.16 * cos(born) + u * u * 0.16 * uCalm);
  p.x += 0.05 * sin(uTime * 0.7 + born) * u; float size = (0.17 + 0.36 * u) * reach;
  vec4 e = modelViewMatrix * vec4(p, 1.0); e.xy += position.xy * size; e.z += 0.12;
  // A puff right in front of the lens would fog the whole picture.
  float near = projectionMatrix[2][3] < -0.5 ? 0.62 * smoothstep(0.7, 2.6, -e.z) : 1.0;
  vAlpha = smoothstep(0.0, 0.2, u) * pow(1.0 - u, 1.35) * (0.13 + 0.4 * uCold) * near;
  // Lit from below: gold where it leaves the water, gray by the time it is gone. Warm steam also shows better against a dark park.
  vTint = vec3(1.0); if (uMood > 0.0) { vec3 w = warmth(aSpring.xz); vTint = min(vec3(1.0), uTone * 0.95 + w * (1.0 - 0.75 * u)); vAlpha *= 1.0 + min(0.9, 1.1 * w.r); }
  vUv = position.xy; vTurn = born + u * 1.4; gl_Position = projectionMatrix * e;
}`;
const STEAM_F = /* glsl */`
varying vec2 vUv; varying float vAlpha; varying float vTurn; varying vec3 vTint;
${GLSL_NOISE}
void main() {
  float r = length(vUv); if (r > 1.0 || vAlpha < 0.004) discard; float c = cos(vTurn), s = sin(vTurn); vec2 q = mat2(c, -s, s, c) * vUv;
  float n = nzs(q * 1.7 + vTurn * 3.0).x * 0.62 + nzs(q * 3.9 - vTurn * 2.0).y * 0.38, body = smoothstep(1.0, 0.12, r + (n - 0.5) * 0.95);
  gl_FragColor = vec4(mix(vec3(0.80, 0.86, 0.90), vec3(1.0), 0.45 + 0.55 * n) * vTint, body * vAlpha);
  #include <colorspace_fragment>
}`;

export class Springs {
  private readonly own;
  private readonly water: THREE.InstancedMesh<THREE.BufferGeometry, THREE.ShaderMaterial>; private readonly steam: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  private readonly snow = new THREE.InstancedMesh(springSnow(), new THREE.MeshLambertMaterial({ color: '#F4F8FC' }), 4);
  private stamp = ''; private n = 0;
  constructor(private scene: THREE.Object3D, shade: Shade, order: number) {
    this.own = { uCold: { value: 0.3 }, uCalm: { value: 1 }, uLamps: shade.mood.uLamps };
    const uniforms = { uTime: shade.u.uTime, uNoise: shade.u.uNoise, ...this.own, ...warmthUniforms(shade.mood) }, make = (vertexShader: string, fragmentShader: string) => new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader, transparent: true, depthWrite: false });
    this.water = new THREE.InstancedMesh(new THREE.CircleGeometry(1.03, 40).rotateX(-Math.PI / 2), make(WATER_V, WATER_F), 4);
    const quad = new THREE.InstancedBufferGeometry(); quad.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); quad.setIndex([0, 1, 2, 0, 2, 3]);
    this.steam = new THREE.Mesh(quad, make(STEAM_V, STEAM_F));
    this.water.name = 'Hot spring'; this.steam.name = 'Steam'; this.water.renderOrder = order; this.steam.renderOrder = order + 5;
    this.snow.name = 'Snow on the stones'; this.snow.castShadow = this.snow.receiveShadow = true;
    for (const o of [this.water, this.steam, this.snow]) { o.frustumCulled = false; o.raycast = () => {}; o.visible = false; }
  }
  /** Lay the water and the steam afresh when one is built, moved or cleared away. */
  private lay(sim: Sim): void {
    const list = sim.state.buildings.filter(b => b.def === 'hot_spring'), w = sim.state.world; this.n = list.length;
    if (!list.length) { this.scene.remove(this.water, this.steam, this.snow); return; }
    if (!this.water.parent) this.scene.add(this.water, this.steam, this.snow);
    if (this.water.instanceMatrix.count < list.length) for (const o of [this.water, this.snow]) { o.dispose(); o.instanceMatrix = new THREE.InstancedBufferAttribute(new Float32Array(list.length * 32), 16); }
    const puffs = new Float32Array(list.length * PUFFS * 4), at = new Float32Array(list.length * PUFFS * 3), m = new THREE.Matrix4(), size = new THREE.Vector3(SPRING.rx, 1, SPRING.rz);
    list.forEach((b, i) => {
      const [fw, fd] = footprint(BUILDINGS[b.def], b.rot), x = b.x + fw / 2, z = b.y + fd / 2, y = groundY(w, x, z) + SPRING.water;
      m.makeRotationY(-b.rot * Math.PI / 2).setPosition(x, y - SPRING.water, z); this.snow.setMatrixAt(i, m); this.water.setMatrixAt(i, m.scale(size).setPosition(x, y, z));
      // Dealt out in turn, so that a plainer picture can draw the first few of every spring and leave the rest.
      for (let k = 0; k < PUFFS; k++) { const o = k * list.length + i, a = k * 2.4 + i, r = Math.sqrt((k + 0.5) / PUFFS) * 0.58; at.set([x, y, z], o * 3); puffs.set([Math.cos(a) * r, Math.sin(a) * r, hash2(k, b.id, 91), hash2(k, b.id, 92)], o * 4); }
    });
    this.water.count = this.snow.count = list.length; this.water.instanceMatrix.needsUpdate = this.snow.instanceMatrix.needsUpdate = true;
    const g = this.steam.geometry; g.setAttribute('aPuff', new THREE.InstancedBufferAttribute(puffs, 4)); g.setAttribute('aSpring', new THREE.InstancedBufferAttribute(at, 3));
  }
  /** `level` is how plain the picture is: 0 close by, 1 and 2 from further off, where a few puffs do. `calm` asks for less motion. */
  frame(sim: Sim, winter: number, summer: number, snow: number, level: number, calm: boolean): void {
    const v = sim.d.versions, stamp = `${v.buildings}.${v.terrain}`; if (stamp !== this.stamp) { this.stamp = stamp; this.lay(sim); }
    if (!this.n) return; this.own.uCold.value = 0.12 + 0.88 * Math.min(1, Math.max(winter, 0.45 * (1 - summer), 0.5 * this.own.uLamps.value));       // evening air is cool
    this.own.uCalm.value = calm ? 0.3 : 1;
    this.snow.visible = snow > 0.2; this.water.visible = true; this.steam.visible = true; this.steam.geometry.instanceCount = this.n * (level > 1 ? 6 : level ? 11 : PUFFS);
  }
  dispose(): void { this.scene.remove(this.water, this.steam, this.snow); this.water.dispose(); this.snow.dispose(); for (const o of [this.water, this.steam, this.snow]) { o.geometry.dispose(); o.material.dispose(); } }
}
