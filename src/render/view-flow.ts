// Lines that flow. The zoo is laid out in square tiles, and a path that runs at a slant steps from one to the next like a stair.
// This works out the line a landscape architect would have drawn through those steps, without three.js. Runs of single steps
// become one clean slant or curve, bends in a path are rounded inside and out, and right-angled plazas, straight paths and
// walls stay put. Beside a fence, the paving follows its posts. Only the picture changes: which tiles are path,
// and so where guests may walk, is still up to the zoo.
import { FenceLines } from './view-fences.ts';
import type { PathId, World } from '../core/types.ts';
import { PATH_IDS } from '../content/ids.ts';
import { tileEdges } from '../core/grid.ts';
import { INSET, KERB, slabOutline, type Relief, type Rim } from './view-relief.ts';

/** A slanted path is as wide as one and a half tiles from step to step. Its kerbs are drawn in by this much more, so that it keeps the width it has when it runs straight. */
const NARROW = 0.1;
/** The furthest from a step that a line begins to lean toward it. */
const LEAN = 2.5;
/** Rounding of a corner, in tiles: one of a plaza or the end of a path, one that has to keep close to a fence or a wall, where two paths meet, and the inside and outside of a bend. */
const CRISP = 0.35, HELD = 0.12, FILLET = 0.36, INNER = 0.45, OUTER = 1.2;

/* The sides of a tile in the order its outline runs, counter-clockwise seen from above: west, south, east, north. */
const STEP = [[0, 1], [1, 0], [0, -1], [-1, 0]] as const, FROM = [[0, 0], [0, 1], [1, 1], [1, 0]] as const, BEYOND = [[-1, 0], [0, 1], [1, 0], [0, -1]] as const;

/** A place on a line: where it is, which way is in from there, and how far along the sides of the tiles it belongs. */
interface Mark { x: number; y: number; nx: number; ny: number; s: number; lean: number }
interface Corner { s: number; x: number; y: number; turn: number; held: boolean; step: boolean; ease: boolean; round: number }
interface Pull { x: number; y: number; s: number; round: number; soft: number; fixed: boolean }

export interface Plan { w: number; h: number; heights?: ArrayLike<number> }
/** What the lines are drawn round. `is` says what lies on a tile, 0 nothing. `held` stops a line from leaving this side of a tile. */
export interface Drawn { plan: Plan; is: (x: number, y: number) => number; held?: (tile: number, side: number) => boolean }

/** Every piece of a map drawn with lines that flow. */
export class Flow {
  /** Outlines of the tiles whose shape is not that of `slabOutline`. */
  readonly rims = new Map<number, Rim[]>();
  /** 1 on the tiles that a line crosses where the tiles alone would not have it, on either side. */
  readonly near: Uint8Array;
  /** Sums up how each of those tiles is drawn, so that only what looks different is built again. */
  private readonly sums = new Map<number, number>();
  private readonly marks = new Map<number, Mark[]>();
  private readonly corners = new Map<number, [number, number]>();
  private readonly is: Uint8Array;
  private readonly w: number;
  private readonly h: number;
  constructor(private readonly from: Drawn, readonly fences?: FenceLines) {
    const { w, h } = from.plan, is = this.is = new Uint8Array(w * h), list: number[] = []; this.w = w; this.h = h; this.near = new Uint8Array(w * h);
    for (let t = 0; t < is.length; t++) if ((is[t] = from.is(t % w, (t / w) | 0))) list.push(t);
    const seen = new Uint8Array(w * h * 4);
    for (const t of list) for (let side = 0; side < 4; side++) if (!seen[t * 4 + side] && this.open(t % w, (t / w) | 0, side)) this.trace(t * 4 + side, seen);
    for (const t of list) for (let side = 0; side < 4; side++) if (!seen[t * 4 + side] && this.seam(t % w, (t / w) | 0, side)) this.join(t * 4 + side, seen);
    for (const t of list) {
      const x = t % w, y = (t / w) | 0;
      let rim = this.outline(x, y);
      if (fences?.near[t]) {
        // The side along a fence has no edging. Fit its kerb and the seams to the same posts.
        rim = (rim ?? this.square(x, y)).map(p => {
          const [ix, iy] = fences.at(x + p.ix, y + p.iy), [ox, oy] = fences.at(x + p.ox, y + p.oy);
          return { ix: ix - x, iy: iy - y, ox: ox - x, oy: oy - y, open: p.open };
        });
      }
      if (!rim) continue;
      this.rims.set(t, rim);
      let sum = 7; for (const r of rim) sum = (Math.imul(sum, 31) + Math.round(r.ix * 4096) * 5 + Math.round(r.iy * 4096)) | 0; this.sums.set(t, sum);
      for (let j = Math.max(0, y - 1); j <= Math.min(h - 1, y + 1); j++) for (let i = Math.max(0, x - 1); i <= Math.min(w - 1, x + 1); i++) this.near[j * w + i] = 1;
    }
  }
  private at(x: number, y: number): number { return x < 0 || y < 0 || x >= this.w || y >= this.h ? 0 : this.is[y * this.w + x]; }
  private open(x: number, y: number, side: number): boolean { return !this.at(x + BEYOND[side][0], y + BEYOND[side][1]); }
  /** One kind of paving meets another along this side. The one that comes first in the list speaks for both. */
  private seam(x: number, y: number, side: number): boolean { const a = this.at(x, y), b = this.at(x + BEYOND[side][0], y + BEYOND[side][1]); return a > 0 && b > a; }
  /** The land round a grid point lies in one plane, so that a slab laid across it touches the ground everywhere. */
  private even(x: number, y: number): boolean {
    const { heights: q, w, h } = this.from.plan; if (!q) return true; if (x < 1 || y < 1 || x >= w || y >= h) return false;
    const r = w + 1, i = y * r + x, a = q[i] - q[i - 1], b = q[i] - q[i - r];
    return q[i + 1] - q[i] === a && q[i + r] - q[i] === b && q[i - r - 1] === q[i] - a - b && q[i - r + 1] === q[i] + a - b && q[i + r - 1] === q[i] - a + b && q[i + r + 1] === q[i] + a + b;
  }

  /** Follow the side of some tiles all the way round, and draw a better line along it. */
  private trace(first: number, seen: Uint8Array): void {
    const { w } = this, sides: number[] = [];
    let e = first;
    do {
      seen[e] = 1; sides.push(e); const side = e & 3, t = e >> 2, x = t % w, y = (t / w) | 0, next = (side + 1) & 3, [dx, dy] = STEP[side], [ox, oy] = BEYOND[side];
      // Round the corner of this tile, straight on along the next one, or into the corner between two. Tiles that only touch at a corner are strangers.
      if (this.open(x, y, next)) e = t * 4 + next; else if (this.open(x + dx, y + dy, side)) e = ((y + dy) * w + x + dx) * 4 + side; else e = ((y + dy + oy) * w + x + dx + ox) * 4 + ((side + 3) & 3);
    } while (e !== first);
    this.draw(sides, false);
  }
  /** Follow the seam between two kinds of paving from one end to the other. It is drawn there and back, like the outline of something with no width, so that it bends by the same rules. */
  private join(from: number, seen: Uint8Array): void {
    const { w } = this, t0 = from >> 2, a = this.at(t0 % w, (t0 / w) | 0), b = this.at((t0 % w) + BEYOND[from & 3][0], ((t0 / w) | 0) + BEYOND[from & 3][1]), sides = [from];
    const on = (x: number, y: number, side: number) => this.at(x + BEYOND[side][0], y + BEYOND[side][1]) !== a, id = (x: number, y: number, side: number) => this.at(x, y) === a && this.at(x + BEYOND[side][0], y + BEYOND[side][1]) === b ? (y * w + x) * 4 + side : -1;
    const next = (e: number, way: 1 | -1) => {
      const side = e & 3, x = (e >> 2) % w, y = ((e >> 2) / w) | 0, turn = (side + way + 4) & 3, dx = STEP[side][0] * way, dy = STEP[side][1] * way, [ox, oy] = BEYOND[side];
      return on(x, y, turn) ? id(x, y, turn) : on(x + dx, y + dy, side) ? id(x + dx, y + dy, side) : id(x + dx + ox, y + dy + oy, (side - way + 4) & 3);
    };
    seen[from] = 1; let e = next(from, 1); for (; e >= 0 && !seen[e]; e = next(e, 1)) { seen[e] = 1; sides.push(e); }
    if (e !== from) { for (e = next(from, -1); e >= 0 && !seen[e]; e = next(e, -1)) { seen[e] = 1; sides.unshift(e); } this.draw([...sides, ...sides.map((_, k) => this.across(sides[sides.length - 1 - k]))], true); } else this.draw(sides, true);
  }
  /** The same side seen from the tile beyond it. */
  private across(e: number): number { const [ox, oy] = BEYOND[e & 3]; return ((e >> 2) + oy * this.w + ox) * 4 + ((e + 2) & 3); }
  /** Draw a better line along a closed run of sides. */
  private draw(sides: number[], seam: boolean): void {
    const { w } = this, n = sides.length, held = sides.map((k) => !seam && !!this.from.held?.(k >> 2, k & 3)), list: Corner[] = [];
    const start = (k: number): [number, number] => { const s = sides[k], t = s >> 2; return [(t % w) + FROM[s & 3][0], ((t / w) | 0) + FROM[s & 3][1]]; };
    for (let k = 0; k < n; k++) {
      const a = sides[(k + n - 1) % n] & 3, b = sides[k] & 3; if (a === b) continue;
      const [x, y] = start(k); list.push({ s: k, x, y, turn: ((b - a + 4) & 3) === 1 ? 1 : -1, held: held[(k + n - 1) % n] || held[k] || ((b - a + 4) & 3) === 2 || !this.even(x, y), step: false, ease: false, round: 0 });
    }
    const m = list.length, c = (j: number) => list[((j % m) + m) % m], run = (j: number) => (c(j + 1).s - c(j).s + n) % n || n;
    /** How far a line may leave the side of the tiles from this corner, one way or the other, before a fence or a wall runs along it. */
    const free = (j: number, way: 1 | -1) => { const from = c(j).s, far = Math.min(way > 0 ? run(j) : run(j - 1), 8); for (let i = 0; i < far; i++) if (held[(from + (way > 0 ? i : n - 1 - i)) % n]) return i; return 99; };
    for (let j = 0; j < m; j++) {
      const a = c(j), b = c(j + 1); if (run(j) !== 1 || a.turn === b.turn || a.held || b.held) continue;
      // One step to the side: part of a slant, unless it is the side of something small standing out from a long straight side, such as the way to a door.
      const back = run(j - 1), on = run(j + 1);
      // A slanted path one tile wide ends in a round nose.
      if (back === 1 && on <= 2 && c(j - 1).turn === a.turn && c(j - 2).turn === a.turn && !c(j - 1).held && run(j - 2) === 2 && run(j - 3) === 1 && c(j - 3).turn === b.turn) { c(j - 1).step = a.step = b.step = true; continue; }
      if (on === 1 && back <= 2 && c(j + 2).turn === b.turn && c(j + 3).turn === b.turn && !c(j + 2).held && run(j + 2) === 2 && run(j + 3) === 1 && c(j + 4).turn === a.turn) { a.step = b.step = c(j + 2).step = true; continue; }
      const stub = (run: number, other: number, beyond: number, turn: number, after: number) => run === 1 || (run <= other && !(after === turn && beyond <= 3));
      if (c(j - 1).turn === a.turn && stub(back, on, run(j - 2), a.turn, c(j - 2).turn)) continue;
      if (c(j + 2).turn === b.turn && stub(on, back, run(j + 2), b.turn, c(j + 3).turn)) continue;
      a.step = b.step = true;
    }
    // Where a curve turns from mostly across to mostly along it may take one double step. That is no corner either.
    list.forEach((a, j) => { if (!a.step && !a.held && run(j - 1) === 2 && run(j) === 2 && c(j - 1).step && c(j + 1).step && c(j - 1).turn !== a.turn && c(j + 1).turn !== a.turn) a.ease = true; });
    for (const a of list) if (a.ease) a.step = true;
    // The blunt end of an oval, two or three tiles high with a slant beginning two tiles from either corner, is round as well.
    const blunt = list.filter((a, j) => { const b = c(j + 1), L = run(j); return !a.step && !b.step && !a.held && !b.held && a.turn === b.turn && (L === 2 || L === 3) && run(j - 1) === 2 && run(j + 1) === 2 && c(j - 1).step && c(j + 2).step; });
    for (const a of blunt) a.step = c(list.indexOf(a) + 1).step = true;
    for (let j = 0; j < m; j++) { const a = c(j); if (!a.step && !seam) a.round = Math.min(this.corner(a, sides[a.s] >> 2, run(j - 1), run(j)), a.held ? 1 : Math.max(HELD, Math.min(free(j, 1), free(j, -1)))); }
    // Where the line is pulled to: the corners that stay, and the middle of every run between two steps.
    const pulls: Pull[] = [];
    for (let j = 0; j < m; j++) {
      const a = c(j), b = c(j + 1), L = run(j), [dx, dy] = STEP[sides[a.s] & 3], put = (d: number, fixed: boolean) => pulls.push({ x: a.x + dx * d, y: a.y + dy * d, s: a.s + d, round: 0, soft: 1, fixed });
      if (!a.step) pulls.push({ x: a.x, y: a.y, s: a.s, round: a.round, soft: 0, fixed: true });
      if (a.ease) { const [ux, uy] = STEP[sides[(a.s + n - 1) % n] & 3]; pulls.push({ x: a.x + (dx - ux) * 0.3, y: a.y + (dy - uy) * 0.3, s: a.s, round: 0, soft: 1, fixed: false }); }
      const lean = (k: number, before: number, way: 1 | -1) => Math.min(LEAN, 0.5 + before, Math.max(0.5, free(k, way)));
      const p = a.step ? lean(j, run(j - 1) === 1 ? run(j - 2) : LEAN, 1) : 0, q = b.step ? lean(j + 1, run(j + 1) === 1 ? run(j + 2) : LEAN, -1) : 0;
      if (p && q) {
        // The top of a rise, with a step down at either end, is blunt and never comes to a point.
        const top = a.turn === b.turn, u = top ? Math.min(p, q, L === 1 ? 0.15 : L / 4) : p, v = top ? u : q;
        if (u + v < L) { const still = !top || L > 4 || L === 1; put(u, still); put(L - v, still); } else put((L * p) / (p + q), false);
      } else if (p) put(Math.min(p, L / 2), true); else if (q) put(L - Math.min(q, L / 2), true);
    }
    settle(pulls, n); const line = curve(pulls, n); let past = 0;
    // Hand every tile the part of the line that belongs to its sides, and every corner between tiles the point the line passes it at.
    const both: [number, Mark[]][] = [], mine = seam && sides[n - 1] === this.across(sides[0]) ? n / 2 : n, by: Mark[][] = Array.from({ length: n }, () => []);
    for (const p of line) by[Math.floor(p.s + 1e-6) % n].push(p);
    for (let k = 0; k < mine; k++) {
      const own = by[k].map((p) => ({ ...p, s: Math.max(0, (p.s % n) - k) }));
      while (past < line.length && line[past].s <= k + 1e-9) past++;
      if (!own.length || own[0].s > 1e-6) own.unshift({ ...between(line, past - 1, k, n), s: 0 }); else own[0].s = 0;
      this.marks.set(sides[k], own); const [x, y] = start(k), v = y * (w + 1) + x, p = own[0], a = sides[(k + n - 1) % n] & 3, b = sides[k] & 3;
      if (!seam) { if (((b - a + 4) & 3) !== 1) this.corners.set(v, place(p, INSET + KERB)); continue; }
      // Both sides of a seam are laid to the same marks. Where it ends, the kerb or the tiles say where that is.
      if (!this.corners.has(v)) this.corners.set(v, [p.x, p.y]);
      both.push([k, own]);
    }
    for (const [k, own] of both) this.marks.set(this.across(sides[k]), [own[0], ...own.slice(1).reverse()].map((q) => ({ ...q, nx: -q.nx, ny: -q.ny })));
  }
  /** The tiles that are drawn another way than before. */
  since(was: Flow): number[] {
    const out = this.fences && was.fences ? this.fences.since(was.fences) : []; for (const [t, sum] of this.sums) if (was.sums.get(t) !== sum) out.push(t); for (const t of was.sums.keys()) if (!this.sums.has(t)) out.push(t); return out;
  }
  /** Which way the path runs at a tile, as an angle from 0 to pi, where it is not the way of the tiles: along a slant or a curve, and halfway round the bend of a narrow path. */
  way(x: number, y: number): number | null {
    let c = 0, d = 0, all = 0;
    for (let j = Math.max(0, y - 2); j <= y + 2; j++) for (let i = Math.max(0, x - 2); i <= Math.min(this.w - 1, x + 2); i++) for (let side = 0; side < 4; side++) {
      const list = this.at(i, j) && this.open(i, j, side) ? this.marks.get((j * this.w + i) * 4 + side)! : []; for (const p of list) {
        // Twice the angle, so that both kerbs of a path say the same.
        const f = p.lean / (0.3 + (p.x - x - 0.5) ** 2 + (p.y - y - 0.5) ** 2) ** 2; c += (p.ny * p.ny - p.nx * p.nx) * f; d -= 2 * p.nx * p.ny * f; all += f;
      }
    }
    if (!all) {
      const [w, s, e, n] = [0, 1, 2, 3].map((side) => !this.open(x, y, side));
      return w !== e && n !== s && this.rims.has(y * this.w + x) && !this.at(x + (w ? -1 : 1), y + (n ? -1 : 1)) ? (w === s ? Math.PI / 4 : Math.PI * 0.75) : null;
    }
    if (Math.hypot(c, d) < 0.35 * all) return null; const a = Math.atan2(d, c) / 2; return a < 0 ? a + Math.PI : a;
  }
  /** What a corner that stays a corner looks like. */
  private corner(a: Corner, tile: number, before: number, after: number): number {
    if (a.turn < 0) return a.held ? HELD : before > 1 && after > 1 ? INNER : FILLET;
    if (a.held) return CRISP;
    // An inward corner one, two or three tiles in, open the other way, makes this the outside of a bend. Without one it is the corner of a plaza or the end of a path.
    const dx = tile % this.w === a.x ? 1 : -1, dy = Math.floor(tile / this.w) === a.y ? 1 : -1;
    for (let k = 1; k <= 3 && before > k && after > k; k++) {
      const x = a.x + dx * k - (dx < 0 ? 1 : 0), y = a.y + dy * k - (dy < 0 ? 1 : 0);
      if (!this.at(x, y)) return this.at(x - dx, y) && this.at(x, y - dy) ? OUTER + (k > 1 ? 0.15 : 0) : CRISP;
    }
    return CRISP;
  }

  /** The outline of one tile, or nothing when `slabOutline` has it right. */
  private outline(x: number, y: number): Rim[] | null {
    const { w } = this, t = y * w + x, out: Rim[] = []; let same = true;
    for (let side = 0; side < 4; side++) {
      const open = this.open(x, y, side), was = this.open(x, y, (side + 3) & 3), [fx, fy] = FROM[side];
      if (!open) {
        const c = this.corners.get((y + fy) * (w + 1) + x + fx), put = (px: number, py: number) => { out.push({ ox: px - x, oy: py - y, ix: px - x, iy: py - y, open: false }); };
        if (!was) { put(c ? c[0] : x + fx, c ? c[1] : y + fy); if (c && Math.abs(c[0] - x - fx) + Math.abs(c[1] - y - fy) > 1e-6) same = false; }
        for (const p of (this.marks.get(t * 4 + side) ?? []).slice(1)) { put(p.x, p.y); if (same && !plain(p, x, y, side)) same = false; }
        continue;
      }
      const list = this.marks.get(t * 4 + side)!, rim = (p: Mark, kerb: boolean) => { const [ox, oy] = place(p, INSET), [ix, iy] = place(p, INSET + KERB); out.push({ ox: ox - x, oy: oy - y, ix: ix - x, iy: iy - y, open: kerb }); };
      for (const p of list) { rim(p, true); if (same && !plain(p, x, y, side)) same = false; }
      const next = (side + 1) & 3; if (this.open(x, y, next)) continue;
      // The line goes on along the next tile. Close this one at the same point.
      const [dx, dy] = STEP[side], [ox, oy] = BEYOND[side], on = this.open(x + dx, y + dy, side) ? ((y + dy) * w + x + dx) * 4 + side : ((y + dy + oy) * w + x + dx + ox) * 4 + ((side + 3) & 3), p = this.marks.get(on)![0];
      rim(p, false); if (same && !plain(p, x, y, side)) same = false;
    }
    return same ? null : out;
  }

  /** Apply the same change of coordinates as the paving to the lines laid on it. */
  private along(x: number, y: number): [number, number] { return this.fences ? this.fences.at(x, y) : [x, y]; }
  /** The outer side of the kerb along an open side of a tile, with the way in at every point. Nothing along another path, a fence or a wall. */
  kerb(x: number, y: number, side: number): [x: number, y: number, inX: number, inY: number][] {
    const t = y * this.w + x; if (!this.at(x, y) || !this.open(x, y, side) || this.from.held?.(t, side)) return [];
    const next = (side + 1) & 3, [dx, dy] = STEP[side], [ox, oy] = BEYOND[side], on = this.open(x, y, next) ? t * 4 + next : this.open(x + dx, y + dy, side) ? (t + dy * this.w + dx) * 4 + side : (t + (dy + oy) * this.w + dx + ox) * 4 + ((side + 3) & 3);
    return [...this.marks.get(t * 4 + side)!, this.marks.get(on)![0]].map((p) => [...this.along(...place(p, INSET)), p.nx, p.ny]);
  }
  /** The side that comes before an open one on the way round, as tile * 4 + side. */
  before(x: number, y: number, side: number): number {
    const was = (side + 3) & 3, [dx, dy] = STEP[side], [ox, oy] = BEYOND[side], t = y * this.w + x, back = t - dy * this.w - dx;
    return this.open(x, y, was) ? t * 4 + was : this.open(x - dx, y - dy, side) ? back * 4 + side : (back + oy * this.w + ox) * 4 + ((side + 1) & 3);
  }
  /** The seam along a side where other paving begins, and the same line `wide` further in, for the course of stone that is laid along it. Nothing on any other side. */
  band(x: number, y: number, side: number, wide: number): [x: number, y: number, inX: number, inY: number][] {
    const a = this.at(x, y), b = this.at(x + BEYOND[side][0], y + BEYOND[side][1]); if (!b || a === b) return [];
    const list = this.marks.get((y * this.w + x) * 4 + side)!, end = (k: number, p: Mark): Mark => { const [fx, fy] = FROM[k & 3], c = this.corners.get((y + fy) * (this.w + 1) + x + fx); return c ? { ...p, x: c[0], y: c[1] } : p; };
    return [end(side, list[0]), ...list.slice(1), end(side + 1, list[list.length - 1])].map((p) => [...this.along(p.x, p.y), ...this.along(p.x + p.nx * wide, p.y + p.ny * wide)]);
  }

  /** How far inside the paving a point lies, measured from the outer side of its kerb and negative outside, and which way is in. Only near a line that flows. */
  depth(px: number, py: number): { d: number; nx: number; ny: number } | null {
    const { w, h } = this, x = Math.floor(px), y = Math.floor(py); if (x < 0 || y < 0 || x >= w || y >= h || !this.near[y * w + x]) return null;
    let best = Infinity, nx = 0, ny = 0, sign = 1;
    for (let j = Math.max(0, y - 1); j <= Math.min(h - 1, y + 1); j++) for (let i = Math.max(0, x - 1); i <= Math.min(w - 1, x + 1); i++) {
      if (!this.is[j * w + i]) continue; const rim = this.rims.get(j * w + i) ?? this.square(i, j), n = rim.length;
      for (let k = 0; k < n; k++) {
        const a = rim[k]; if (!a.open) continue; const b = rim[(k + 1) % n], ax = a.ox + i, ay = a.oy + j, ex = b.ox + i - ax, ey = b.oy + j - ay, l = ex * ex + ey * ey; if (l < 1e-9) continue;
        const f = Math.max(0, Math.min(1, ((px - ax) * ex + (py - ay) * ey) / l)), qx = px - ax - ex * f, qy = py - ay - ey * f, d = qx * qx + qy * qy; if (d >= best - 1e-9) continue;
        const r = Math.sqrt(l); best = d; nx = ey / r; ny = -ex / r; sign = qx * nx + qy * ny >= 0 ? 1 : -1;
      }
    }
    return best === Infinity ? null : { d: Math.sqrt(best) * sign, nx, ny };
  }
  private readonly squares = new Map<number, Rim[]>();
  has(t: number): boolean { return this.is[t] > 0; }
  /** The outline of a tile, whether a line bends there or not. */
  shape(x: number, y: number): Rim[] { return this.rims.get(y * this.w + x) ?? this.square(x, y); }
  private square(x: number, y: number): Rim[] {
    let mask = 0; for (let k = 0; k < 8; k++) if (this.at(x + ROUND[k][0], y + ROUND[k][1])) mask |= 1 << k;
    let rim = this.squares.get(mask); if (!rim) this.squares.set(mask, rim = slabOutline(ROUND.map((_, k) => !!(mask >> k & 1)))); return rim;
  }
  /** Is there paving under this point? */
  covers(px: number, py: number, spare = 0): boolean { const q = this.depth(px, py); return q ? q.d > -spare : this.at(Math.floor(px), Math.floor(py)) > 0; }
  /** The nearest place that lies at least `room` inside the kerb, or outside it when `room` is negative. The point itself when it already does. */
  clear(px: number, py: number, room: number): [number, number] {
    const q = this.depth(px, py); if (!q || (room > 0 ? q.d >= room : q.d <= room)) return [px, py];
    return [px + q.nx * (room - q.d), py + q.ny * (room - q.d)];
  }
}
/** The eight neighbours in the order `slabOutline` takes them. */
export const ROUND = [[0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1]] as const;

/** A mark moved in from the middle of the line. On a slant the kerbs come in a little further. */
function place(p: Mark, by: number): [number, number] {
  const d = by + NARROW * p.lean * Math.abs(p.nx * p.ny) * 2; return [p.x + p.nx * d, p.y + p.ny * d];
}
/** Does the line lie on the side of the tile here, or round its corner the way it always has? */
function plain(p: Mark, x: number, y: number, side: number): boolean {
  if (p.lean * Math.abs(p.nx * p.ny) > 1e-6) return false; const u = p.x - x, v = p.y - y, off = side === 0 ? u : side === 1 ? 1 - v : side === 2 ? 1 - u : v; if (Math.abs(off) < 1e-6) return true;
  const cx = u < 0.5 ? u : 1 - u, cy = v < 0.5 ? v : 1 - v; return cx <= CRISP + 1e-6 && cy <= CRISP + 1e-6 && Math.abs(Math.hypot(CRISP - cx, CRISP - cy) - CRISP) < 1e-6;
}

/** Steps of three, two, three and one tiles come out as one even bend. A line that is straight already does not move, and nothing shrinks. */
function settle(p: Pull[], n: number): void {
  const m = p.length; if (m < 3) return; const gap = (a: number, b: number) => (b - a + n) % n || n;
  for (let pass = 0; pass < 6; pass++) {
    const by = pass & 1 ? -0.5 : 0.5, to = p.map((q, i) => { if (q.fixed) return q; const a = p[(i + m - 1) % m], b = p[(i + 1) % m], u = gap(a.s, q.s), f = u / (u + gap(q.s, b.s)); return { ...q, x: q.x + by * (a.x + (b.x - a.x) * f - q.x), y: q.y + by * (a.y + (b.y - a.y) * f - q.y) }; });
    to.forEach((q, i) => (p[i] = q));
  }
}

/** Straight lines from pull to pull, and round every one of them an arc. `n` is how far it is all the way round. */
function curve(pulls: Pull[], n: number): Mark[] {
  const m = pulls.length, out: Mark[] = [], leg = pulls.map((a, i) => { const b = pulls[(i + 1) % m], dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1e-9; return { ux: dx / l, uy: dy / l, l, s: (b.s - a.s + n) % n || n }; });
  // How much of each leg the two arcs at its ends may take. One that asks for less than half leaves the rest to the other.
  const want = pulls.map((p, i) => (p.soft ? Math.min(1.5, leg[i].l / 2, leg[(i + m - 1) % m].l / 2) : p.round));
  const takes = want.map((v, i) => { const share = (l: number, other: number) => (v + other <= l ? v : other <= l / 2 ? l - other : v <= l / 2 ? v : l / 2); return Math.min(share(leg[i].l, want[(i + 1) % m]), share(leg[(i + m - 1) % m].l, want[(i + m - 1) % m])); });
  for (let i = 0; i < m; i++) {
    const p = pulls[i], a = leg[(i + m - 1) % m], b = leg[i], t = takes[i], cos = Math.max(-1, Math.min(1, a.ux * b.ux + a.uy * b.uy)), bend = Math.acos(cos), lean = p.soft;
    const mark = (x: number, y: number, ux: number, uy: number, s: number, l: number) => { const k = Math.hypot(ux, uy) || 1; out.push({ x, y, nx: uy / k, ny: -ux / k, s: (s + n) % n, lean: l }); };
    if (bend < 0.02 || t < 1e-6) { mark(p.x, p.y, b.ux, b.uy, p.s, lean); continue; }
    const wide = Math.cos(bend / 2), cuts = p.soft ? 2 * Math.ceil(bend / 0.5) : t <= HELD ? 2 : t <= CRISP + 1e-6 ? 4 : 8;
    const ax = p.x - a.ux * t, ay = p.y - a.uy * t, bx = p.x + b.ux * t, by = p.y + b.uy * t, sa = (t / a.l) * a.s, sb = (t / b.l) * b.s;
    for (let q = 0; q <= cuts; q++) {
      const f = q / cuts, g = 1 - f, k = g * g + 2 * wide * f * g + f * f, h = Math.sin(f * bend) / Math.sin(bend), j = Math.sin(g * bend) / Math.sin(bend);
      mark((g * g * ax + 2 * wide * f * g * p.x + f * f * bx) / k, (g * g * ay + 2 * wide * f * g * p.y + f * f * by) / k, a.ux * j + b.ux * h, a.uy * j + b.uy * h, f < 0.5 ? p.s - sa * (1 - 2 * f) : p.s + sb * (2 * f - 1), lean);
    }
  }
  return out.sort((a, b) => a.s - b.s);
}
/** The point of a line that belongs `at` along the tiles, between mark `lo` and the next. */
function between(line: Mark[], lo: number, at: number, n: number): Mark {
  const a = line[(lo + line.length) % line.length], b = line[(lo + 1) % line.length], sa = lo < 0 ? a.s - n : a.s, sb = lo + 1 >= line.length ? b.s + n : b.s, f = sb - sa < 1e-9 ? 0 : (at - sa) / (sb - sa), k = (u: number, v: number) => u + (v - u) * f;
  const nx = k(a.nx, b.nx), ny = k(a.ny, b.ny), l = Math.hypot(nx, ny) || 1; return { x: k(a.x, b.x), y: k(a.y, b.y), nx: nx / l, ny: ny / l, s: at, lean: k(a.lean, b.lean) };
}

/** The paths of a zoo. A fence, a wall or the end of the map beside a path holds it to its tiles. */
export function flowPaths(r: Relief, fences = new FenceLines(r.world, r.built)): Flow {
  const w = r.world;
  return new Flow({ plan: w, is: (x, y) => w.path[y * w.w + x], held: (t, side) => {
    const x = t % w.w, y = (t / w.w) | 0, i = x + BEYOND[side][0], j = y + BEYOND[side][1];
    return i < 0 || j < 0 || i >= w.w || j >= w.h || r.built[j * w.w + i] > 0 || w.barrier[tileEdges(w, x, y)[SIDE[side]]] > 0;
  } }, fences);
}
/** Tiles round a drawing that are looked at with it. No line reaches further. */
const ROOM = 14;
/** The paths in a box of the map and round about it. */
function around(w: World, x0: number, y0: number, x1: number, y1: number): Uint8Array {
  const path = new Uint8Array(w.path.length), from = Math.max(0, x0 - ROOM), to = Math.min(w.w, x1 + ROOM); for (let y = Math.max(0, y0 - ROOM); y < Math.min(w.h, y1 + ROOM); y++) path.set(w.path.subarray(y * w.w + from, y * w.w + to), y * w.w + from); return path;
}
/** The lines in a box of the map, corners included, without working out those of the rest of it. */
export const flowNear = (r: Relief, x0: number, y0: number, x1: number, y1: number): Flow => flowPaths({ ...r, world: { ...r.world, path: around(r.world, x0, y0, x1, y1) } });
/** How some tiles will be drawn once they are laid: as path of this kind among the paths that are there, or as a patch of ground by themselves. Tiles that will be refused stay as they are. */
export function sketchFlow(r: Relief, tiles: ReadonlySet<number>, kind: PathId | 'patch', refused: ReadonlySet<number>): Flow {
  const w = r.world; if (kind === 'patch') return new Flow({ plan: { w: w.w, h: w.h }, is: (x, y) => (tiles.has(y * w.w + x) ? 1 : 0) });
  // Only the paths round about matter to the lines here, and this is worked out again for every move of the pointer.
  let x0 = w.w, y0 = w.h, x1 = 0, y1 = 0; for (const t of tiles) { const x = t % w.w, y = (t / w.w) | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const path = around(w, x0, y0, x1, y1), id = PATH_IDS.indexOf(kind) + 1;
  for (const t of tiles) if (!refused.has(t) || !path[t]) path[t] = id;
  return flowPaths({ ...r, world: { ...w, path } }, r.flow?.fences);
}
const laid = new WeakMap<World, Flow>();
/** Keep the lines now drawn for a zoo where whoever stands on its paths can find them. */
export const lay = (w: World, f: Flow): Flow => { laid.set(w, f); return f; };
export const flowOn = (w: World): Flow | undefined => laid.get(w);
/** Where something on a path, or a plant beside one, is drawn: clear of the kerb by `room` on its own side of it. */
export function clearOf(w: World, x: number, y: number, room: number): [number, number] {
  const f = laid.get(w); if (!f) return [x, y]; return f.clear(x, y, w.path[Math.floor(y) * w.w + Math.floor(x)] ? room : -room);
}
/** Which of a tile's edges (north, east, south, west) is which side here. */
const SIDE = [3, 2, 1, 0];
