// What light the zoo is shown in. A mood is a table of numbers and nothing else: the lamps of view-light.ts take their colour and
// direction from it, and every surface reads the rest through a few uniforms. In daylight `uMood` is 0, every branch below is
// skipped, and the picture is the one it always was. The sim never hears of any of this: guests come and go by the calendar.
import * as THREE from 'three';
import type { LightId } from '../core/types.ts';
import { KEY } from './view-light.ts';
import { SIGN, WINDOW } from './surface-tag.ts';
import type { Rig } from './view-camera.ts';

type RGB = [number, number, number];
const ink = (hex: string, k = 1): RGB => { const c = new THREE.Color(hex); return [c.r * k, c.g * k, c.b * k]; };
const toward = (x: number, y: number, z: number): RGB => new THREE.Vector3(x, y, z).normalize().toArray();

/** Everything a mood decides. Colours are linear light. */
export interface Look {
  /** Toward the key light, its colour and its strength. */
  dir: RGB; key: RGB; power: number;
  sky: RGB; soil: RGB; skyPower: number; fill: RGB; fillPower: number;
  /** How deep the shade of drifting clouds is, as a part of a fair day's. A low sun already throws shade enough. */
  clouds: number;
  /** What the shaders of coats, leaves and tank floors add on their own account was judged by day. This is how much of it is left. */
  extra: RGB;
  /** Lamps and windows: how far they are turned up, and the colour a pool of lamp light has on the ground. The glow round a tank likewise. */
  lamps: number; pool: RGB; aqua: RGB;
  /** How much color the eye loses after sunset where no lamp reaches. What a lamp lights keeps all of its own. */
  dusk: number;
  /** Light along the edge that faces a low sun. */
  rim: RGB;
  /** Pale air between near and far. Clear air is 0. */
  air: RGB; mist: number;
  /** What the sky lends to open water, how much of it, and the sun on the ripples. */
  sheen: RGB; still: number; glit: RGB;
  /** What a warm key light would do to open water is undone here. Water throws back the sky, not the color of the sun, and a lake painted orange turns to mud. */
  deep: RGB;
  /** Pale reflections on the glass of a tank, and light from within. */
  shine: RGB; within: number;
  /** The lantern held up to an animal in the wildlife camera. */
  lantern: number;
  /** Specks in the air: fireflies, pollen in the sun, and drops of dew on the grass. */
  flies: number; pollen: number; dew: number;
}
const NONE: RGB = [0, 0, 0], ALL: RGB = [1, 1, 1];
export const LOOKS: Record<LightId, Look> = {
  day: {
    dir: KEY.toArray(), key: ink('#ffebcc'), power: 2.56, sky: ink('#d2eaff'), soil: ink('#bd986e'), skyPower: 1.24, fill: ink('#d7ebff'), fillPower: 0.48, clouds: 1,
    extra: ALL, lamps: 0, pool: NONE, aqua: NONE, dusk: 0, rim: NONE, air: ink('#dfe8ea'), mist: 0, sheen: ink('#9fc6d8'), still: 0, glit: NONE, deep: ALL, shine: ALL, within: 0, lantern: 0, flies: 0, pollen: 0, dew: 0,
  },
  // The sun has come round to the other side and stands a hand above the trees. What it does not reach is filled by a blue sky.
  golden: {
    dir: toward(0.5, 0.42, 0.86), key: ink('#ffcd86'), power: 8.4, sky: ink('#a6b8fb'), soil: ink('#d09068'), skyPower: 1.3, fill: ink('#ffb98a'), fillPower: 0.24, clouds: 0.45,
    extra: [1.1, 0.8, 0.56], lamps: 0.34, pool: ink('#ffa648', 0.22), aqua: ink('#8fe6da', 0.3), dusk: 0, rim: [0.85, 0.4, 0.12], air: ink('#ffdca6'), mist: 0.2,
    sheen: ink('#e9a878', 0.3), still: 0.26, glit: [1.05, 0.62, 0.24], deep: [0.4, 0.68, 0.98], shine: [1, 0.84, 0.62], within: 0, lantern: 0, flies: 0, pollen: 1, dew: 0,
  },
  // Just after sunset, while the sky still lights the paths. The lamps do the rest.
  evening: {
    dir: toward(-0.92, 0.82, 0.12), key: ink('#86acff'), power: 2.05, sky: ink('#5c90f7'), soil: ink('#6474b8'), skyPower: 2.0, fill: ink('#ff9472'), fillPower: 0.26, clouds: 0.4,
    extra: [0.2, 0.26, 0.42], lamps: 1, pool: ink('#ffc06c', 1.7), aqua: ink('#4fd8ee', 0.55), dusk: 0.27, rim: [0.10, 0.17, 0.42], air: ink('#34489a'), mist: 0.12,
    sheen: ink('#33509e'), still: 0.42, glit: [0.1, 0.13, 0.26], deep: ALL, shine: [0.42, 0.55, 0.86], within: 1, lantern: 1, flies: 1, pollen: 0, dew: 0,
  },
  // A pale sun low behind the trees. The far side of the park has not quite woken up.
  misty: {
    dir: toward(0.86, 0.56, 0.2), key: ink('#ffe2b4'), power: 2.7, sky: ink('#d3e4f0'), soil: ink('#a9a290'), skyPower: 1.4, fill: ink('#e4ecf4'), fillPower: 0.4, clouds: 0.5,
    extra: [0.72, 0.76, 0.78], lamps: 0.3, pool: ink('#ffc27a', 0.2), aqua: ink('#a8e6ea', 0.24), dusk: 0, rim: [0.2, 0.18, 0.13], air: ink('#e2e8e6'), mist: 1,
    sheen: ink('#cfdcdf'), still: 0.34, glit: [0.55, 0.5, 0.4], deep: ALL, shine: [0.8, 0.86, 0.88], within: 0, lantern: 0, flies: 0, pollen: 0, dew: 1,
  },
};

export const moodUniforms = () => ({
  /** 0 by day, 1 in any other light: whether the surfaces have to look at the rest at all. */
  uMood: { value: 0 },
  /** 0 in the plain picture: walls are lit alike from every side, water mirrors no lamps, and the mist drifts in one layer. */
  uFine: { value: 1 },
  /** The map of lamp light (view-lamps.ts), and how a place in the world finds its dot on it. */
  uGlow: { value: blank() as THREE.Texture }, uGlowAt: { value: new THREE.Vector4(0, 0, 0.5, 0.5) },
  uLamps: { value: 0 }, uDusk: { value: 0 }, uPool: { value: new THREE.Vector3() }, uAqua: { value: new THREE.Vector3() },
  uExtra: { value: new THREE.Vector3(1, 1, 1) }, uRim: { value: new THREE.Vector3() }, uSunward: { value: KEY.clone() },
  uAir: { value: new THREE.Vector4(0, 0, 0, 0) }, uAirAt: { value: new THREE.Vector4(0, 0, 0, 0) },
  uSheen: { value: new THREE.Vector4(0, 0, 0, 0) }, uGlit: { value: new THREE.Vector3() }, uDeep: { value: new THREE.Vector3(1, 1, 1) }, uShine: { value: new THREE.Vector4(1, 1, 1, 0) }, uDew: { value: 0 },
  /** How bright and what color level ground is, against a fair day. For the few surfaces that are drawn without lamps, such as steam. */
  uTone: { value: new THREE.Vector3(1, 1, 1) },
  /** Where the lantern shines, and how far; and the way toward whoever holds it, and how bright it is. */
  uSpot: { value: new THREE.Vector4(0, 0, 0, 1) }, uSpotBy: { value: new THREE.Vector4(0, 1, 0, 0) },
});
export type MoodUniforms = ReturnType<typeof moodUniforms>;
function blank() { const t = new THREE.DataTexture(new Uint8Array(4), 1, 1); t.needsUpdate = true; return t; }

/** Heights go into one byte of the map of lamp light. */
export const GLOW_TOP = 8;
export const GLSL_MOOD_PARS = /* glsl */`
uniform float uMood, uFine, uLamps, uDusk, uDew; uniform sampler2D uGlow; uniform vec4 uGlowAt, uAir, uAirAt, uSheen, uShine, uSpot, uSpotBy; uniform vec3 uPool, uAqua, uExtra, uRim, uSunward, uGlit, uDeep;
/** r lamp light, g the glow of tanks, both as square roots, b how near open water is, a the height of the land. */
vec4 glowAt(vec2 p){ return textureLod(uGlow, p * uGlowAt.xy + uGlowAt.zw, 0.0); }
/** How thick the air is at a place: it thickens away from the eye, lies low, and drifts. More of it stands over water. */
float airAt(vec3 p, vec4 g){
  float far = clamp(dot(p.xz, uAirAt.xy) - uAirAt.z, 0.0, 1.0), up = max(0.0, p.y - g.a * ${GLOW_TOP}.0);
  // A thin veil has no drifts in it worth working out.
  float roll = 0.54;
  if (uAir.a > 0.4) roll = nz0(p.xz * 0.16 + vec2(-uTime * 0.021, uTime * 0.012)).x;
  if (uAir.a * uFine > 0.4) roll = roll * 0.62 + nz0(p.xz * 0.43 + vec2(-uTime * 0.035, 7.0)).y * 0.38;
  float low = exp(-0.62 * up), bank = smoothstep(0.32, 0.74, roll);
  return uAir.a * ((0.05 + 0.56 * far * far) * (0.62 + 0.38 * low) * (0.72 + 0.5 * bank) + 0.17 * bank * bank * exp(-2.4 * up) + uAirAt.w * g.b * exp(-1.5 * up) * (0.16 + 0.46 * bank));
}
`;
/** For things that are drawn without lamps, in either shader: how light it is after dark (`uTone`), and the lamp light that falls on a place. */
export const GLSL_WARMTH = /* glsl */`
uniform float uMood; uniform vec3 uTone, uPool; uniform sampler2D uGlow; uniform vec4 uGlowAt;
vec3 warmth(vec2 p){ float g = textureLod(uGlow, p * uGlowAt.xy + uGlowAt.zw, 0.0).r; return uPool * g * g; }
`;
export const warmthUniforms = ({ uMood, uTone, uPool, uGlow, uGlowAt }: MoodUniforms) => ({ uMood, uTone, uPool, uGlow, uGlowAt });
/** Runs after a surface has been lit. `moodD` and `moodI` hold the light before the surface's own shader added to it. A surface may raise `asDrawn` where its colours are
 *  a message, such as an information layer: those are shown much as painted, whatever the light. */
export const GLSL_MOOD_KEEP = 'vec3 moodD = reflectedLight.directDiffuse, moodI = reflectedLight.indirectDiffuse; vec2 lampGain = vec2(1.0); float asDrawn = 0.0; vec4 glowHere = vec4(0.0); if (uMood > 0.0) glowHere = glowAt(vWorld.xz);';
export const GLSL_MOOD = /* glsl */`
if (uMood > 0.0) {
  reflectedLight.directDiffuse = moodD + (reflectedLight.directDiffuse - moodD) * uExtra;
  reflectedLight.indirectDiffuse = moodI + (reflectedLight.indirectDiffuse - moodI) * uExtra;
  vec3 faceTo = inverseTransformDirection(normal, viewMatrix);
  float edge = 1.0 - abs(normal.z); edge *= edge;
  reflectedLight.directDiffuse += uRim * edge * edge * smoothstep(-0.1, 0.75, dot(faceTo, uSunward)) * (0.10 + diffuseColor.rgb);
  if (uDusk > 0.0) {
    // By starlight a strong blue is not stronger than a strong red. Without this, white, lilac and navy paint all turn to neon under a blue sky.
    const vec3 seen = vec3(0.34, 0.54, 0.12); vec3 night = vec3(0.80, 0.91, 1.12);
    #ifdef ONE_LOOK
      // Blossom is the one thing here that is lilac all over. It must not outshine the lamps.
      reflectedLight.directDiffuse.b = min(reflectedLight.directDiffuse.b, 3.1 * max(reflectedLight.directDiffuse.r, reflectedLight.directDiffuse.g)); reflectedLight.indirectDiffuse.b = min(reflectedLight.indirectDiffuse.b, 3.1 * max(reflectedLight.indirectDiffuse.r, reflectedLight.indirectDiffuse.g));
    #endif
    // White ground shows a blue sky most of all, whether the snow fell this month or the exhibit is made of it. Seasonal snow has raised uDusk already.
    float dusk = min(max(uDusk, 0.68), uDusk * (1.0 + 1.5 * smoothstep(0.42, 0.72, min(diffuseColor.r, min(diffuseColor.g, diffuseColor.b)))));
    reflectedLight.directDiffuse = mix(reflectedLight.directDiffuse, night * dot(reflectedLight.directDiffuse, seen), dusk);
    reflectedLight.indirectDiffuse = mix(reflectedLight.indirectDiffuse, night * dot(reflectedLight.indirectDiffuse, seen), dusk);
  }
  if (uLamps > 0.0) {
    vec4 g = glowHere;
    if (g.r * uPool.r + g.g * uAqua.g > 0.004) {
      vec2 slope = vec2(0.0);
      #ifndef ONE_LOOK
        // The light falls off away from a lamp, so the way it climbs is the way to the lamp. Walls and flanks turned to it are lit, the others are not.
        if (uFine > 0.0) slope = vec2(glowAt(vWorld.xz + vec2(0.3, 0.0)).r, glowAt(vWorld.xz + vec2(0.0, 0.3)).r) - g.r;
      #endif
      vec3 lampward = normalize(vec3(slope.x * 7.0, 0.42, slope.y * 7.0));
      float up = vWorld.y - g.a * ${GLOW_TOP}.0, facing = 0.24 + 0.94 * max(0.0, dot(faceTo, lampward));
      reflectedLight.directDiffuse += diffuseColor.rgb * (uPool * (lampGain.x * g.r * g.r * facing * (1.0 - smoothstep(0.85, 2.7, up)))
        + uAqua * (lampGain.y * g.g * g.g * (0.55 + 0.45 * faceTo.y) * (1.0 - smoothstep(2.0, 3.0, up))));
    }
  }
  if (uSpotBy.w > 0.0) {
    vec3 off = (vWorld - uSpot.xyz) / uSpot.w; float d = dot(off, off);
    if (d < 1.0) reflectedLight.directDiffuse += diffuseColor.rgb * vec3(1.0, 0.62, 0.30) * (uSpotBy.w * (1.0 - d) * (1.0 - d) * (0.18 + 0.95 * max(0.0, dot(faceTo, uSpotBy.xyz))));
  }
  reflectedLight.directDiffuse = mix(reflectedLight.directDiffuse, diffuseColor.rgb * 0.92, asDrawn); reflectedLight.indirectDiffuse *= 1.0 - asDrawn;
}
`;
/** Runs on the finished colour, after the air of the wildlife camera (view-haze.ts). */
export const GLSL_AIR = /* glsl */`
if (uAir.a > 0.0) { float thick = min(0.86, airAt(vWorld, glowHere)); vec3 seen = gl_FragColor.rgb; seen = mix(seen, vec3(dot(seen, vec3(0.3, 0.6, 0.1))), thick * 0.35);
  // The sun reaches into some of it: a little rose here, a little blue there.
  vec3 air = uAir.rgb; if (uAir.a > 0.4) air *= mix(vec3(0.95, 0.99, 1.04), vec3(1.06, 1.0, 0.92), nz0(vWorld.xz * 0.07 + 11.0).z);
  gl_FragColor.rgb = mix(seen, air, thick); }
`;
/** Drops of dew: a point of light here and there on whatever faces up, that comes and goes as one looks. Only from near by, where a drop is a dot. */
export const GLSL_DEW = /* glsl */`
if (uDew > 0.0) {
  float wide = fwidth(vWorld.x) + fwidth(vWorld.z), scale = 7.0; vec2 cell = floor(vWorld.xz * scale), at = fract(vWorld.xz * scale) - 0.5; float h = hash1(cell);
  vec2 off = vec2(hash1(cell + 17.0), hash1(cell + 41.0)) - 0.5;
  float dot1 = 1.0 - smoothstep(0.01, 0.035 + wide * scale * 0.5, length(at - off * 0.7));
  float wink = pow(0.5 + 0.5 * sin(uTime * (0.7 + h) + h * 40.0), 6.0), grass = smoothstep(0.0, 0.03, diffuseColor.g - diffuseColor.r * 0.98);
  totalEmissiveRadiance += vec3(1.0, 0.96, 0.86) * (uDew * dot1 * wink * grass * step(0.80, h) * (1.0 - smoothstep(0.02, 0.05, wide)));
}
`;
/** Lamps, lit globes, and the panes and signs that carry a lamp in their tag (surface-tag.ts). A place that is shut keeps its windows dark. */
export const GLSL_LAMPLIT = /* glsl */`
if (uLamps > 0.0) {
  float open = smoothstep(0.82, 0.95, vInst.r);
  if (lampBits == ${SIGN}) totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.74, 0.46) * (0.62 * uLamps * open);
  else if (lampBits == ${WINDOW}) {
    // A room is lit well before the lamps outside mean anything: under a low sun the panes already glow.
    float glow = sqrt(uLamps) * open; vec3 warm = mix(vec3(0.98, 0.36, 0.07), vec3(1.0, 0.62, 0.22), clamp(nz0(vBuild.xy * 5.0 + vBuild.zx * 5.0).x * 1.3 - 0.1, 0.0, 1.0));
    diffuseColor.rgb *= 1.0 - min(0.94, 1.5 * glow); totalEmissiveRadiance += warm * glow;
  } else if (vGlow > 0.5 && vGlow < 1.5) totalEmissiveRadiance += (diffuseColor.rgb * 0.75 + vec3(0.22, 0.13, 0.04)) * uLamps * open;
}
`;
/** Open water, after its own colour is known: the sky lies on it, the low sun breaks on its crests, and lamps are drawn out over it toward the eye. */
export const GLSL_POND_MOOD = /* glsl */`
if (uMood > 0.0) {
  vec2 sunway = normalize(uSunward.xz); float tilt = dot(lean, sunway);
  diffuseColor.rgb *= uDeep;
  diffuseColor.rgb = mix(diffuseColor.rgb, uSheen.rgb, uSheen.a * smoothstep(0.1, 0.9, swell * 0.7 + tilt * 1.6 + 0.12));
  // Short dashes across the eye, finer toward the sun and gathered where a swell leans to it. Seen from far off they run together into a shimmer.
  float dash = nzs(r3 * vec2(1.9, 2.6) + 21.0).y, crest = smoothstep(0.58, 0.86, w3 * 0.42 + dash * 0.58) * smoothstep(0.0, 0.10, tilt + 0.02), sheet = smoothstep(0.42, 0.75, w2) * smoothstep(-0.05, 0.12, tilt);
  totalEmissiveRadiance += uGlit * (mix(sheet * 0.16, crest, near * 0.85) + sheet * 0.07) * smoothstep(0.02, 0.3, depth);
  if (uLamps * uFine > 0.0) {
    vec2 away = -vec2(viewMatrix[0][2], viewMatrix[2][2]) / max(0.25, viewMatrix[1][2]); vec2 lap2 = lean * 1.5; vec2 lit = vec2(0.0);
    for (int i = 0; i < 4; i++) { vec2 g = glowAt(p + away * (0.35 + 0.42 * float(i)) + lap2).rg; lit += g * g; }
    totalEmissiveRadiance += (uPool * lit.x * 0.17 + uAqua * lit.y * 0.1) * (0.35 + 0.9 * smoothstep(0.35, 0.75, w3));
  }
}
`;
/** The water and glass of a tank. In the evening it is lit from within. */
export const GLSL_TANK_MOOD = /* glsl */`
if (uMood > 0.0) {
  white *= uShine.g; glow += uShine.a * (vFace.x < 0.5 ? 0.01 : 0.015 + 0.05 * (1.0 - vFace.y)) * (1.0 - uDirt);
  // Lamps under the rim light the animals, not the water in front of them: more of what swims there comes through, in more of its own color.
  through = mix(through, sqrt(max(through, vec3(0.0))), 0.6 * uShine.a * (1.0 - uDirt));
  if (uAir.a > 0.0) { vec4 g = glowAt(vWorld.xz); white += (1.0 - white) * 0.8 * airAt(vec3(vWorld.x, g.a * ${GLOW_TOP}.0 + 0.4, vWorld.z), g); }
}
`;

/** How much a plan under the cursor shines of itself (view-marks.ts). It has to be read in the evening as well. */
export const ghostLift = { value: 0.16 };
/** Seconds a change of light takes, unless it is asked for more slowly. */
export const TURN = 2.6;
const ease = (t: number) => t * t * (3 - 2 * t);
/** One look on its way to another. Taken in proportion throughout; the sun goes round by way of the sky, never under the ground. */
export function between(a: Look, b: Look, t: number): Look {
  if (t <= 0) return a; if (t >= 1) return b;
  const out = {} as Record<string, number | number[]>;
  for (const k of Object.keys(a) as (keyof Look)[]) { const x = a[k], y = b[k]; out[k] = typeof x === 'number' ? x + (y as number - x) * t : x.map((v, i) => v + ((y as RGB)[i] - v) * t); }
  const d = new THREE.Vector3(...(out.dir as RGB)); d.y = Math.max(d.y, 0.3); out.dir = d.normalize().toArray();
  // On its way the sun stands high. What reaches level ground goes evenly from the one to the other, or the zoo would flash as it passes.
  out.power = (a.power * a.dir[1] + (b.power * b.dir[1] - a.power * a.dir[1]) * t) / d.y;
  return out as unknown as Look;
}

/** The lamps of a scene, for a mood to set. The weather has the last word on the key light and the sky, so it is handed what a clear sky would give. */
export interface Rigging { sky: THREE.HemisphereLight; fill: THREE.DirectionalLight; clear: { warm: THREE.Color; pale: THREE.Color; bright: number; high: number; dome: number; clouds: number }; aim(dir: THREE.Vector3): void;
  /** The air behind an animal in the wildlife camera (view-haze.ts). */
  haze: THREE.Vector4 }
/** Holds the light a zoo is shown in and turns it from one into another. */
export class Mood {
  id: LightId = 'day'; now: Look = LOOKS.day; private from: Look = LOOKS.day; private t = 1; private length = TURN; private readonly dir = KEY.clone(); private readonly lit3 = new THREE.Vector3();
  /** Goes up with every change that can be seen, for pictures that are kept (view-backdrop.ts). */
  stamp = 0;
  private readonly tone = new THREE.Vector3(1, 1, 1);
  private readonly paleByDay: THREE.Color; private readonly hazeByDay: THREE.Vector4;
  constructor(readonly u: MoodUniforms, private rigging: Rigging) { this.paleByDay = rigging.clear.pale.clone(); this.hazeByDay = rigging.haze.clone(); }
  /** The plain picture throws no shadows. A low sun that nothing stands in the way of would bleach the land, so it is turned down a little. */
  private bare = false; plain(bare: boolean): void { if (bare !== this.bare) { this.bare = bare; this.u.uFine.value = bare ? 0 : 1; this.apply(this.now); } }
  get turning(): boolean { return this.t < 1; }
  /** Is there anything for the lamps to do, now or in a moment? */
  get lit(): boolean { return this.now.lamps > 0 || this.now.mist > 0 || this.id !== 'day'; }
  /** `length` is how many seconds the turn takes. The plain picture makes every turn a short one: each frame of it has a kept backdrop to draw again. */
  set(id: LightId, at_once = false, length = TURN): void {
    if (id === this.id && !(at_once && this.t < 1)) return;
    this.from = this.now; this.id = id; this.length = length; this.t = at_once ? 1 : 0; if (at_once) this.apply(LOOKS[id]);
  }
  /** Remember how far a turn has come, for a picture that needs another light or a finished one. Call what comes back to go on from there. */
  hold(): () => void { const { id, now, from, t, length } = this; return () => { this.id = id; this.from = from; this.t = t; this.length = length; this.apply(now); }; }
  frame(dt: number): void { if (this.t >= 1) return; this.t = Math.min(1, this.t + dt / (this.bare ? TURN : this.length)); this.apply(between(this.from, LOOKS[this.id], ease(this.t))); }
  private apply(l: Look): void {
    this.now = l; this.stamp++; const { sky, fill, clear, aim } = this.rigging, u = this.u;
    clear.warm.setRGB(...l.key); clear.bright = l.power * (this.bare ? 1 - 0.85 * Math.max(0, 1 - l.dir[1] / LOOKS.day.dir[1]) : 1); clear.clouds = l.clouds; sky.color.setRGB(...l.sky); sky.groundColor.setRGB(...l.soil); sky.intensity = clear.dome = l.skyPower; clear.high = l.dir[1]; fill.color.setRGB(...l.fill); fill.intensity = l.fillPower;
    // A cloud over the evening is a dark one.
    clear.pale.copy(this.paleByDay); if (l !== LOOKS.day) clear.pale.lerp(sky.color, 0.75);
    this.dir.set(...l.dir); aim(this.dir); u.uSunward.value.copy(this.dir);
    u.uMood.value = l === LOOKS.day ? 0 : 1; u.uLamps.value = l.lamps; u.uDusk.value = l.dusk; u.uPool.value.set(...l.pool); u.uAqua.value.set(...l.aqua); u.uExtra.value.set(...l.extra); u.uRim.value.set(...l.rim);
    u.uAir.value.set(...l.air, l.mist); u.uSheen.value.set(...l.sheen, l.still); u.uGlit.value.set(...l.glit); u.uDeep.value.set(...l.deep); u.uShine.value.set(...l.shine, l.within); u.uDew.value = l.dew; ghostLift.value = 0.16 + 0.5 * l.lamps;
    const d = LOOKS.day, on = (q: Look, i: number) => q.key[i] * q.power * q.dir[1] + q.sky[i] * q.skyPower + q.fill[i] * q.fillPower * 0.45;
    this.tone.set(on(l, 0) / on(d, 0), on(l, 1) / on(d, 1), on(l, 2) / on(d, 2)); u.uTone.value.copy(this.tone);
    const h = this.rigging.haze, by = this.hazeByDay; h.set(by.x * this.tone.x, by.y * this.tone.y, by.z * this.tone.z, h.w); if (l === d) h.set(by.x, by.y, by.z, h.w);
  }
  /** Lay the air out for this camera: it begins in front of the middle of the picture and is full at the far edge. In the wildlife camera the animal stays clear of it, and most of it lifts while an information layer is read (`reading` 0..1). */
  view(rig: Rig, reading: number, subject: { x: number; base: number; z: number; halfWidth: number; height: number } | null = null): void {
    const by = this.u.uSpotBy.value; by.w = subject ? this.now.lantern * 0.62 : 0;
    if (by.w && subject) {
      // Held up beside the camera, on the left. Its light takes in the animal and a little ground, and lets the park behind stay blue.
      const s = subject; this.u.uSpot.value.set(s.x, s.base + s.height * 0.55, s.z, s.halfWidth * 1.7 + s.height * 0.6 + 0.8);
      this.lit3.copy(rig.toEye).addScaledVector(rig.right, -0.75).addScaledVector(rig.up, 0.35).normalize(); by.set(this.lit3.x, this.lit3.y, this.lit3.z, by.w);
    }
    // Close to an animal the pale sky lies more thinly on misty water, or nobody would see who swims in it.
    const thin = rig.close ? 1 - 0.75 * this.now.mist : 1; this.u.uSheen.value.w = this.now.still * thin; this.u.uGlit.value.set(...this.now.glit).multiplyScalar(thin);
    this.u.uAir.value.w = this.now.mist * (1 - 0.7 * reading); if (!this.now.mist) return; const e = rig.toEye, level = Math.hypot(e.x, e.z), dx = -e.x / level, dz = -e.z / level, deep = Math.max(3, rig.span / rig.aspect / e.y), k = 1 / (deep * (rig.close ? 0.9 : 1.06));
    this.u.uAirAt.value.set(dx * k, dz * k, (rig.x * dx + rig.y * dz) * k - (rig.close ? -0.1 : 0.42), rig.close ? 0.2 : 1);      // nor must the breath over a pond hide them
  }
  /** What land beyond the horizon looks like in this light, for one that is `field` by day. Under snow the lamps are turned down: white ground gives back three times the light that brick does. It is also where a blue sky shows most, so the eye loses a good deal more of the color. */
  horizon(field: THREE.Color, out: THREE.Color, snow = 0): void {
    out.copy(field); if (!this.u.uMood.value) return; this.u.uPool.value.set(...this.now.pool).multiplyScalar(1 - 0.45 * snow); this.u.uDusk.value = this.now.dusk * (1 + 1.5 * snow);
    out.r *= this.tone.x; out.g *= this.tone.y; out.b *= this.tone.z; const [r, g, b] = this.now.air, m = Math.min(0.8, this.now.mist * 0.7);
    out.r += (r - out.r) * m; out.g += (g - out.g) * m; out.b += (b - out.b) * m;
  }
}
