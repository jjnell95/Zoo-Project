// Far-view water on software WebGL. Linear filtering of premultiplied
// cells gives the same four-tile interpolation as cellAt. Store one value
// per terrain tile, including the apron. No view-size texture or new pass.
import * as THREE from 'three';
import { TERRAIN_IDS } from '../content/ids.ts';
import { WATER_ID } from './view-relief.ts';
import type { Shade } from './view-shade.ts';

const byte = (n: number) => Math.round(Math.max(0, Math.min(1, n)) * 255);
export class PoolSheet {
  readonly map: THREE.DataArrayTexture;
  private data: Uint8Array;
  private dirty = -1;
  private season = -1;

  constructor(width: number, height: number) {
    const pixels = new Uint8Array(width * height * 16);
    this.data = pixels;
    const map = this.map = new THREE.DataArrayTexture(pixels, width, height, 4);
    map.minFilter = map.magFilter = THREE.LinearFilter;
  }

  sync(tiles: THREE.DataTexture, shade: Pick<Shade, 'u' | 'stamp'>) {
    if (this.dirty === tiles.version && this.season === shade.stamp) return;
    this.dirty = tiles.version;
    this.season = shade.stamp;
    const input = tiles.image.data as Uint8Array, out = this.data, n = input.length;
    const light = shade.u.uTerA.value, dark = shade.u.uTerB.value;
    // A tank is covered by the separate glass renderer, even if its floor
    // has water paint. Shore depth is the only value sampled on dry land.
    out.fill(0);
    for (let i = 0; i < n; i += 4) {
      out[i + 1] = input[i + 2];
      const id = input[i];
      if (!WATER_ID[id] || (input[i + 1] & 2)) continue;
      const key = TERRAIN_IDS[id];
      out[i] = 255;
      if (key === 'oxbow') out[i + 2] = 255;
      if (key === 'fresh_pool' || key === 'salt_pool') out[i + 3] = 255;
      if (key === 'fresh_ford') out[n + i] = 255;
      if (key === 'salt_shelf') out[n + i + 1] = 255;
      if (key === 'fresh' || key === 'jade_stream' || key === 'fresh_ford' || key === 'fresh_pool' || key === 'oxbow') out[n + i + 2] = 255;
      if (key === 'jade_stream') out[n + i + 3] = 255;
      const a = light[id], b = dark[id], j = n * 2 + i;
      out[j] = byte(a.r); out[j + 1] = byte(a.g); out[j + 2] = byte(a.b);
      out[j + n] = byte(b.r); out[j + n + 1] = byte(b.g); out[j + n + 2] = byte(b.b);
    }
    this.map.needsUpdate = true;
  }
}

export const POOLS = /* glsl */`
uniform highp sampler2DArray uPools;
uniform vec2 uSize;
uniform float uPad;
vec4 depths(vec2 uv, float layer) { return textureLod(uPools, vec3(uv, layer), 0.); }
`;
