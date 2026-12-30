import * as THREE from 'three';
import { hash2 } from '../core/rng.ts';
import type { Weather } from '../sim/weather.ts';
import type { Rig } from './view-camera.ts';
import { KEY } from './view-light.ts';
import type { Shade } from './view-shade.ts';

// A volume of flakes or drops around the camera, in the same depth buffer
// as the park so that roofs, trees and umbrellas shelter what is below.
function precipitation() {
  const geometry = new THREE.BufferGeometry(), seeds = new Float32Array(3 * 2400);
  for (let k = 0; k < seeds.length; k++) seeds[k] = hash2(k, 39, 12);
  geometry.setAttribute('position', new THREE.BufferAttribute(seeds, 3));
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, toneMapped: false,
    uniforms: {
      centre: { value: new THREE.Vector3() }, clock: { value: 0 }, flake: { value: 0 },
      width: { value: 1 }, pixels: { value: 1 }, opacity: { value: 0 },
    },
    vertexShader: `
      uniform vec3 centre;
      uniform float width, clock, flake, pixels;
      varying float fade;
      void main() {
        float speed = 0.8 + 0.4 * position.x;
        float high = fract(position.y - clock * speed * mix(1.25, 0.14, flake));
        float drift = clock * mix(1.32, 0.29, flake) + flake * sin(clock * 1.55 + position.y * 12.56) * 0.24;
        vec2 offset = vec2(drift, -0.23 * drift);
        vec2 localXZ = (fract(position.xz + (offset - centre.xz) / width + 0.5) - 0.5) * width;
        vec3 at = centre + vec3(localXZ.x, 9.0 * high - 1.5, localXZ.y);
        gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.0);
        gl_PointSize = clamp(pixels * speed * mix(0.17, 0.051, flake), 2.0, mix(19.0, 7.5, flake));
        fade = smoothstep(0.0, 0.12, high) * (1.0 - smoothstep(0.78, 1.0, high));
      }`,
    fragmentShader: `
      uniform float flake, opacity;
      varying float fade;
      void main() {
        vec2 d = gl_PointCoord - 0.5;
        d.x += d.y * (1.0 - flake) * 0.2;
        d.x *= mix(6.0, 1.0, flake);
        float a = (1.0 - smoothstep(0.18, 0.5, length(d))) * opacity * fade;
        gl_FragColor = vec4(mix(vec3(0.81,0.93,1.0), vec3(1.0), flake), a);
      }`,
  });
  const points = new THREE.Points(geometry, material);
  points.renderOrder = 9;
  points.frustumCulled = false;
  return points;
}

// Raindrops start at different times in a pair of offset lattices. Keep
// each ring inside its cell and retire it before it is smaller than a pixel.
export const GLSL_RINGS = /* glsl */`
vec3 rings(vec2 p, float fw, float rain){
  vec3 drops = vec3(0.);
  for (int k = 0; k < 2; ++k) {
    vec2 tile = p * (1.46 + .4*float(k)) + float(k)*17.37;
    float cycle = uTime * 1.38 + hash1(floor(tile));
    float age = fract(cycle);
    vec2 seed = floor(tile) + floor(cycle)*31.21;
    vec2 d = fract(tile) - .5 - (vec2(hash1(seed), hash1(9.3+seed))-.5)*.28;
    float wave = length(d)-age*.36;
    float fade = (1.-age) * (1.-smoothstep(.009,.042,fw)) * rain;
    float crest = (1.-smoothstep(.001,.018+fw,abs(wave))) * fade;
    float echo = (1.-smoothstep(.001,.022+fw,abs(wave+.065))) * fade;
    drops += vec3(d*vec2(.21,.38)*(crest-echo), .32*crest+.13*echo);
  }
  return drops;
}
`;

/** Seconds the ground takes to get wet and to dry. A shower is short at any
 * speed of play, so both go by the clock on the wall. */
export const SOAK = 1.5, DRY = 5;
const OVERCAST = { clear: 0, cloudy: 0.6, hot: -0.18, rain: 1, snow: 0.8 };
export class WeatherView {
  get particles(){return this.drops;}
  private drops?: ReturnType<typeof precipitation>;
  private cloud?: number;
  private intensity = 0;
  /** How wet the park is, 0 to 1. */
  wet?: number;
  /** The same in a few steps, for the kept picture (view-backdrop.ts). */
  get damp() { const v = this.wet ?? 0; return v <= 0 ? 0 : v < 0.5 ? 1 : v < 1 ? 2 : 3; }
  get rain() { return this.drops?.material.uniforms.flake.value === 0 ? Math.min(1, this.intensity / .49) : 0; }
  /** The key light under a clear sky and under a grey one, how high it stands, and the light of the sky itself. The mood sets them (view-mood.ts). */
  readonly clear: { warm: THREE.Color; pale: THREE.Color; bright: number; high: number; dome: number; clouds: number };

  constructor(private scene: THREE.Scene, private key: THREE.DirectionalLight, private dome: THREE.HemisphereLight, private shade: Shade) {
    this.clear = { warm: key.color.clone(), pale: new THREE.Color('#daeaff'), bright: key.intensity, high: KEY.y, dome: dome.intensity, clouds: 1 };
  }

  frame(sky: Weather, rig: Rig, dt: number, time: number, density: number, running: boolean) {
    const target = OVERCAST[sky];
    this.cloud ??= target;
    this.cloud += (target - this.cloud) * (running ? 1 - Math.exp(-2.3 * dt) : 1);
    const q = this.cloud;
    this.key.color.copy(this.clear.warm).lerp(this.clear.pale, Math.max(0, q) * 0.78);
    // Heavy cloud takes the sun off the park and the whole sky gives most of it back, so that shadows go faint and level ground does not.
    const flat = 0.22 * Math.max(0, q) * q;
    this.key.intensity = this.clear.bright * (1 - q * 0.23 - flat);
    this.dome.intensity = this.clear.dome + 0.9 * flat * this.clear.bright * this.clear.high;
    this.shade.clouds = ((rig.still ? 0.08 : 0.16) + 0.17 * q) * this.clear.clouds;
    this.wet ??= sky === 'rain' ? 1 : 0;
    if (rig.still) this.wet = 0;
    else if (running) this.wet = sky === 'rain' ? Math.min(1, this.wet + dt / SOAK) : Math.max(0, this.wet - dt / DRY);
    const wet = !rig.still && (sky === 'rain' || sky === 'snow');
    if (!wet && !this.drops) return;
    if (!this.drops) { this.drops = precipitation(); this.scene.add(this.drops); }
    const points = this.drops, u = points.material.uniforms;
    if (wet) u.flake.value = sky === 'snow' ? 1 : 0;
    const level = wet ? (sky === 'rain' ? 0.49 : 0.85) : 0;
    this.intensity += (level - this.intensity) * (running && !rig.still ? 1 - Math.exp(-3 * dt) : 1);
    points.visible = this.intensity > 0.012;
    if (!points.visible) return;
    u.opacity.value = this.intensity;
    u.clock.value = time;
    u.pixels.value = density * rig.width / rig.span;
    u.width.value = Math.hypot(rig.span, rig.span / rig.aspect * 1.8) + 10;
    u.centre.value.set(rig.x, rig.datum, rig.y);
    points.geometry.setDrawRange(0, rig.width < 700 ? 1300 : 2400);
  }

  dispose() {
    if (this.drops) {
      this.scene.remove(this.drops);
      this.drops.geometry.dispose();
      this.drops.material.dispose();
    }
  }
}
