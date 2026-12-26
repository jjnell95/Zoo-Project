// Each rail still belongs to one edge of the park. Slide the shared posts along a stepped run,
// including the posts between two materials. A player can still replace or remove any one panel.
import type { World } from '../core/types.ts';
import { edgeInfo, groundY } from '../core/grid.ts';

type Point = [number, number];
const X = [0, 1, 0, -1], Y = [-1, 0, 1, 0];
const LIMIT = .405;  // leave room between even the shortest pair of posts
const opposite = (i: number) => (i + 2) & 3;

export class FenceLines {
  private readonly stride: number;
  private readonly dx: Float32Array;
  private readonly dy: Float32Array;
  /** Tiles touching a post that moved. */
  readonly near: Uint8Array;
  readonly moved: number[] = [];

  constructor(w: World, built?: Int32Array) {
    const r = this.stride = w.w + 1, n = (w.h + 1) * r;
    const dx = this.dx = new Float32Array(n), dy = this.dy = new Float32Array(n);
    this.near = new Uint8Array(w.w * w.h);
    const links = new Uint8Array(n), step = [-r, 1, r, -1];
    for (let e = 0; e < w.barrier.length; e++) {
      if (!w.barrier[e]) continue;
      const { x, y, horizontal } = edgeInfo(w, e), v = y * r + x;
      if (horizontal) { links[v] |= 2; links[v + 1] |= 8; }
      else { links[v] |= 4; links[v + r] |= 1; }
    }
    // A step turns one way and back the other. Keep deliberate square corners, dead ends and
    // junctions fixed. Include the intermediate posts so shallow steps ease into a straight run.
    const stair = (v: number, along: number, back: number) => {
      const straight = (1 << along) | (1 << opposite(along));
      for (let k = 1; k <= 2; k++) {
        const mask = links[v + k * step[along]];
        if (mask !== straight) return mask === ((1 << opposite(along)) | (1 << opposite(back)));
      }
      return false;
    };
    const runs: { v: number; a: number; b: number; x: number; y: number }[] = [];
    const fixed = (t: number) => built?.[t] && !w.path[t]; // on-path fittings follow the kerb
    let steps = 0;
    for (let y = 1; y < w.h; y++) for (let x = 1; x < w.w; x++) {
      const v = y * r + x, m = links[v];
      // Take exactly two arms of the joint from its four direction bits.
      if (!m || (m & (m - 1)) === 0) continue;
      const a = 31 - Math.clz32(m), b = 31 - Math.clz32(m ^ (1 << a));
      if (m !== (1 << a) + (1 << b)) continue;
      const corner = b !== opposite(a);
      if (corner && !stair(v, a, b) && !stair(v, b, a)) continue;
      // All four squares must lie in one plane or a rail across them could float. Leave
      // full building footprints alone, including the doors of shelters against a fence.
      const t = y * w.w + x;
      if (fixed(t) || fixed(t - 1) || fixed(t - w.w) || fixed(t - w.w - 1)) continue;
      const h = w.heights, z = h[v], u = h[v + 1] - z, f = h[v + r] - z;
      if (h[v - 1] !== z - u || h[v - r] !== z - f || h[v - r - 1] !== z - u - f ||
          h[v - r + 1] !== z + u - f || h[v + r - 1] !== z - u + f || h[v + r + 1] !== z + u + f) continue;
      if (corner) steps++;
      runs.push({ v, a: v + step[a], b: v + step[b], x: X[a] + X[b], y: Y[a] + Y[b] });
    }
    if (!steps) return;
    // First take out the stair steps. Then smooth differences in curvature between
    // adjacent posts. Repeatedly averaging positions alone shrinks an oval until some of
    // its posts hit the travel limit, leaving a distinct kink at each one.
    const bendX = new Float32Array(n), bendY = new Float32Array(n);
    for (let pass = 0; pass < 10; pass++) {
      for (const { v, a, b, x, y } of runs) {
        bendX[v] = (dx[a] + dx[b] + x) / 2 - dx[v];
        bendY[v] = (dy[a] + dy[b] + y) / 2 - dy[v];
      }
      const weight = pass < 2 ? .5 : .33, adjacent = pass < 2 ? 0 : .145;
      for (const { v, a, b } of runs) {
        const u = dx[v] + weight * bendX[v] - adjacent * (bendX[a] + bendX[b]);
        const f = dy[v] + weight * bendY[v] - adjacent * (bendY[a] + bendY[b]);
        // Keep each post in its quadrant relative to the four surrounding tile centres.
        const scale = Math.max(1, (Math.abs(u) + Math.abs(f)) / .76, Math.max(Math.abs(u), Math.abs(f)) / LIMIT);
        dx[v] = u / scale; dy[v] = f / scale;
      }
    }
    for (const { v } of runs) if (dx[v] || dy[v]) {
      this.moved.push(v);
      const t = v - Math.floor(v / r);
      this.near[t] = this.near[t - 1] = this.near[t - w.w] = this.near[t - w.w - 1] = 1;
    }
  }

  /** A change at a post also changes the adjacent kerbs, moat banks and planting. */
  since(was: FenceLines): number[] {
    const out: number[] = [], r = this.stride;
    for (const v of this.moved) if (this.dx[v] !== was.dx[v] || this.dy[v] !== was.dy[v]) out.push(v - Math.floor(v / r));
    for (const v of was.moved) if (!this.dx[v] && !this.dy[v]) out.push(v - Math.floor(v / r));
    return out;
  }

  /** A tile is a fan of four triangles. Its centre stays put. Its sides follow the rails
   * exactly, even where two slants meet. Use the same mapping for banks, glass and feet. */
  at(x: number, y: number): Point {
    const r = this.stride, i = Math.floor(x), j = Math.floor(y);
    if (i < 0 || i >= r - 1 || !this.near[j * (r - 1) + i]) return [x, y];
    const u = x - i - .5, f = y - j - .5, top = Math.abs(u) < Math.abs(f);
    const a = j * r + i + (top ? (f > 0 ? r : 0) : (u > 0 ? 1 : 0)), b = a + (top ? 1 : r);
    const l = Math.max(Math.abs(u), Math.abs(f)), side = top ? u : f;
    return [x + this.dx[a] * (l - side) + this.dx[b] * (l + side),
            y + this.dy[a] * (l - side) + this.dy[b] * (l + side)];
  }

  /** Move the soil and retaining walls together so the lip of a moat follows its masonry.
   * Vertices on chunk boundaries are evaluated from their absolute position on both sides. */
  fit(w: World, positions: Float32Array, count: number): void {
    if (!this.moved.length) return;
    for (let k = 0; k < count * 3; k += 3) {
      const x = positions[k], y = positions[k + 2];
      if (!this.near[Math.floor(y) * w.w + Math.floor(x)]) continue;
      const [px, py] = this.at(x, y);
      positions[k] = px; positions[k + 2] = py;
      positions[k + 1] += groundY(w, px, py) - groundY(w, x, y);
    }
  }

  /** Invert that fan for mouse picks, including the sliver that changed sides. */
  grid(x: number, y: number): Point {
    const r = this.stride, w = r - 1, tx = Math.floor(x), ty = Math.floor(y);
    if (tx < 0 || tx >= w || !this.near[ty * w + tx]) return [x, y];
    for (let j = ty - 1; j <= ty + 1; j++) for (let i = tx - 1; i <= tx + 1; i++) {
      if (i < 0 || i >= w || !this.near[j * w + i]) continue;
      const u = x - i - .5, f = y - j - .5;
      if (Math.max(Math.abs(u), Math.abs(f)) > .5 + LIMIT + 1e-7) continue;
      for (let k = 0; k < 4; k++) {
        const ax = k === 1 || k === 2 ? .5 : -.5, ay = k >= 2 ? .5 : -.5;
        const bx = -ay, by = ax, a = (j + ay + .5) * r + i + ax + .5, b = a + X[(k + 1) & 3] + Y[(k + 1) & 3] * r;
        const x0 = ax + this.dx[a], y0 = ay + this.dy[a], x1 = bx + this.dx[b], y1 = by + this.dy[b];
        const det = x0 * y1 - x1 * y0, p = (u * y1 - f * x1) / det, q = (f * x0 - u * y0) / det;
        if (p >= -1e-8 && q >= -1e-8 && p + q <= 1 + 1e-8) return [i + .5 + p * ax + q * bx, j + .5 + p * ay + q * by];
      }
    }
    return [x, y];
  }
}
