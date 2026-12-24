// Depth for the wildlife camera. Its lens has no perspective and never sees a sky, so at animal height the park behind
// the subject is as sharp and as strong in colour as the subject itself. Upright sheets of pale air stand behind the
// animal and thicken with distance. The lower the camera, the more air it looks through. The park view has none.
import * as THREE from 'three';
import type { Rig } from './view-camera.ts';

/** uHazeAt: xy the level direction away from the eye, z where the air begins along it, w one over the distance it takes to fill.
 *  uHaze: the colour of far air, and in a how much of it there is. Zero outside the wildlife camera. */
export const hazeUniforms = () => ({ uHazeAt: { value: new THREE.Vector4(0, 0, 0, 1) }, uHaze: { value: new THREE.Vector4(0.69, 0.78, 0.83, 0) } });
export type HazeUniforms = ReturnType<typeof hazeUniforms>;
export const GLSL_HAZE_PARS = /* glsl */`
uniform vec4 uHazeAt; uniform vec4 uHaze;
float hazeAt(vec3 p){ return uHaze.a * smoothstep(0.0, 1.0, (dot(p.xz, uHazeAt.xy) - uHazeAt.z) * uHazeAt.w); }
`;
/** Runs on the finished colour, before it is encoded for the screen. Far things lose some colour first, then lift toward the air. */
export const GLSL_HAZE = /* glsl */`
if (uHaze.a > 0.0) { float hz = hazeAt(vWorld); vec3 hc = gl_FragColor.rgb; hc = mix(hc, vec3(dot(hc, vec3(0.3, 0.6, 0.1))), hz * 0.3); gl_FragColor.rgb = mix(hc, uHaze.rgb, hz); }
`;
/** Most air, and how much of it is left as the camera rises: by the sine of its pitch. All of it at the floor of 13 degrees,
 *  a little at the 19 degrees a tall animal opens with, next to none at the usual 22.5, where the ground fills the
 *  picture and would only turn milky, and none from 27 up. */
const FULL = 0.44, FADE: [sin: number, part: number][] = [[0.225, 1], [0.33, 0.3], [0.383, 0.08], [0.454, 0]];
/** How much air a camera at this pitch looks through, 0..FULL. `sin` is the height of the unit vector toward the eye. */
export function hazeStrength(sin: number): number {
  if (sin <= FADE[0][0]) return FULL;
  for (let i = 1; i < FADE.length; i++) if (sin < FADE[i][0]) { const [a, p] = FADE[i - 1], [b, q] = FADE[i]; return FULL * (p + (q - p) * (sin - a) / (b - a)); }
  return 0;
}
/** Set the air for this frame. `subject` is the animal in the wildlife camera, with half its length; null clears it.
 *  Water has its own depth, so an animal in a tank gets none. */
export function setHaze(u: HazeUniforms, rig: Rig, subject: { x: number; z: number; half: number; wet: boolean } | null): void {
  const k = subject && rig.close && !subject.wet ? hazeStrength(rig.toEye.y) : 0;
  u.uHaze.value.w = k; if (!k || !subject) return;
  const e = rig.toEye, level = Math.hypot(e.x, e.z), dx = -e.x / level, dz = -e.z / level;
  // Start clear of the animal's own body from any side. Fill a little beyond the far edge of the picture, so the
  // air keeps thickening all the way up, but never so soon that a neighbour two steps behind turns into a ghost.
  const start = subject.half + 0.3 + rig.span * 0.07, far = rig.span / rig.aspect / 2 / e.y, reach = Math.min(12, Math.max(7, far * 1.15));
  u.uHazeAt.value.set(dx, dz, subject.x * dx + subject.z * dz + start, 1 / reach);
}
