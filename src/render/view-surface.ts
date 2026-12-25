import * as THREE from 'three';
import { SURFACES } from './surface-data.ts';

// Keep a single array for the whole game. Each layer has separate mipmaps,
// so the edge of a leaf bed cannot leak into the grass as the camera moves.
const COUNT = Object.keys(SURFACES).length;
export const details = {
  uSurface: { value: new THREE.DataArrayTexture(new Uint8Array(COUNT * 4), 1, 1, COUNT) },
  uNatural: { value: 0 },
};
details.uSurface.value.needsUpdate = true;

export const SURFACE_SIDE = 512;
export async function readSurfaces(source: string) {
  if (details.uNatural.value > 0) return;
  const SIDE = SURFACE_SIDE, image = new Image();
  image.src = source;
  await image.decode();
  if (image.width !== 4 * SIDE || image.height !== COUNT / 4 * SIDE) throw new Error('Incorrect surface sheet size');
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIDE;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return;
  const n = SIDE * SIDE * 4, raw = new Uint8Array(n * COUNT);
  for (let i = 0; i < COUNT; i++) {
    ctx.drawImage(image, (i % 4) * SIDE, Math.floor(i / 4) * SIDE, SIDE, SIDE, 0, 0, SIDE, SIDE);
    raw.set(ctx.getImageData(0, 0, SIDE, SIDE).data, n * i);
  }
  const t = new THREE.DataArrayTexture(raw, SIDE, SIDE, COUNT);
  t.format = THREE.RGBAFormat;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true;
  // Oblique ground and walls need more samples along the foreshortened
  // axis. Three caps this to the device limit and handles missing support.
  t.anisotropy = 4;
  t.needsUpdate = true;
  details.uSurface.value.dispose();
  details.uSurface.value = t;
  details.uNatural.value = 1;
}

const params = Object.values(SURFACES).map(([, mu, sd]) => `vec2(${mu.toFixed(4)}, ${sd.toFixed(4)})`);
export const GLSL_SURFACE = /* glsl */`
uniform highp sampler2DArray uSurface;
uniform float uNatural;
const vec2 signal[${COUNT}] = vec2[${COUNT}](${params.join(',')});
// Relative luminance, normalized for the full set of materials. Tints stay
// under the control of the season, lighting, biome and selected terrain.
float reliefOf(vec3 ink, int layer) {
  vec2 z = signal[layer];
  return clamp((dot(ink, vec3(0.25,0.60,0.15))-z.x)/z.y, -2.65, 2.65);
}
`;
