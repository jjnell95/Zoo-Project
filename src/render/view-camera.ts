// The camera: true isometric projection, quarter-turn spins, zoom about the cursor, glides and following.
import * as THREE from 'three';
import { clamp } from '../core/grid.ts';

export const ELEVATION = Math.asin(1 / Math.sqrt(3));      // 35.26 degrees
const TAN = Math.tan(ELEVATION), COS = Math.cos(ELEVATION), SIN = Math.sin(ELEVATION);
export const MIN_SPAN = 3.2, MAX_SPAN = 70;

/** Fit an animal, with space at the top and bottom for the photo controls.
 * A narrow phone is constrained by the animal's length, a wide monitor by
 * its height. Height includes the projection of its body along the ground. */
export const portraitSpan = (length: number, height: number, aspect: number) =>
  clamp(Math.max(length*1.88, (height*COS + length*SIN*.61)*aspect*1.55), 1.4, 22);
/** Project the bounds of a foreground object against the animal, including
 * the ends of its body. Keep scenery behind it intact. A narrow transition
 * eases a tree out of the way before it covers the subject. */
export class PortraitSight {
  constructor(readonly eye: THREE.Vector3, readonly x: number, readonly base: number, readonly z: number,
    readonly halfWidth: number, readonly height: number) {}

  opacity(x: number, y: number, z: number, radius: number, top: number) {
    const dx = x - this.x, dz = z - this.z;
    const side = Math.abs(dx * this.eye.z - dz * this.eye.x) / COS;
    const along = (dx * this.eye.x + dz * this.eye.z) / COS;
    const edge = side - radius - this.halfWidth;
    const back = -along - radius * .5;
    const low = this.base + Math.min(.16, this.height * .22) + (along - radius) * TAN - (y + top);
    const gap = Math.max(edge, back, low);
    return gap < 0 ? 0 : gap > .24 ? 1 : gap / .24;
  }
}

/** Where a zoo opens: an exhibit of ten by ten takes up half the picture, and a lion side on is some 55 pixels long on a screen 1280 wide. */
export const HOME_SPAN = 22;
const DIST = 160, SPIN = 0.42;
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const easeOut = (t: number) => 1 - (1 - t) ** 3;

/** `span` is tiles across the width of the picture. `x,y` is where the view axis meets the datum plane. */
export class Rig {
  readonly camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 420);
  readonly right = new THREE.Vector3(); readonly up = new THREE.Vector3(); readonly toEye = new THREE.Vector3();
  x = 0; y = 0; span = HOME_SPAN; rot = 0; yaw = 0;
  width = 1; height = 1; close = false; still = false;                    // still: no easing, for people who ask for less motion
  private goalSpan = HOME_SPAN; private anchor: { nx: number; ny: number; x: number; y: number } | null = null;
  private spin: { from: number; to: number; t: number } | null = null;
  private glide: { x0: number; y0: number; x1: number; y1: number; t: number; len: number } | null = null;
  private chase: { x: number; y: number; up: number } | null = null;
  constructor(private w: number, private h: number, public datum: number) { this.yaw = this.yawOf(0); this.apply(); }

  resize(width: number, height: number): void { this.width = Math.max(1, width); this.height = Math.max(1, height); this.apply(); }
  get aspect() { return this.width / this.height; }
  get settling() {
    if (this.spin || this.glide || Math.abs(this.goalSpan - this.span) > 1e-3) return true;
    if (!this.chase) return false;
    const p = this.drop(this.chase.x,this.chase.up,this.chase.y);
    return Math.abs(p.x - this.x) > 1e-3 || Math.abs(p.y - this.y) > 1e-3;
  }
  get moving() { return this.settling || !!this.chase; }
  get spinning() { return !!this.spin; }
  /** Yaw for a quarter turn. At rot 0 the eye stands south-west of the model and looks north-east. */
  private yawOf(rot: number) { return Math.PI * 0.75 - rot * Math.PI / 2; }

  /** Ground point under a normalised screen position (-1..1), on the datum plane. */
  plane(nx: number, ny: number, span = this.span): { x: number; y: number } {
    const a = nx * span / 2, b = ny * (span / this.aspect) / 2 / SIN;
    return { x: this.x + this.right.x * a - this.fx * b, y: this.y + this.right.z * a - this.fz * b };
  }
  private get fx() { return this.toEye.x / COS; }
  private get fz() { return this.toEye.z / COS; }
  /** Datum-plane point that shows (x, up, y) in the same place on screen. */
  drop(x: number, up: number, y: number): { x: number; y: number } { const k = (up - this.datum) / TAN; return { x: x - this.fx * k, y: y - this.fz * k }; }

  /** Slide the picture by pixels: the land follows the hand. */
  pan(dx: number, dy: number): void {
    const k = this.span / this.width; this.glide = null; this.anchor = null; this.chase = null;
    this.x -= this.right.x * dx * k + this.fx * dy * k / SIN; this.y -= this.right.z * dx * k + this.fz * dy * k / SIN; this.bound(); this.apply();
  }
  zoomBy(factor: number, nx?: number, ny?: number): void {
    if (!(factor > 0)) return;
    this.goalSpan = clamp(this.goalSpan / factor, this.close ? .94 : MIN_SPAN, MAX_SPAN);
    if (this.chase || nx === undefined || ny === undefined) this.anchor = null;
    else { const p = this.plane(nx, ny); this.anchor = { nx, ny, x: p.x, y: p.y }; this.glide = null; }
    if (this.still) this.settle();
  }
  rotate(dir: 1 | -1): void {
    // Quick presses add up, so three of them go three quarters round and not one quarter back.
    const to = (this.spin ? this.spin.to : this.yaw) - dir * Math.PI / 2; this.rot = (this.rot + dir + 4) % 4; this.anchor = null;
    this.spin = { from: this.yaw, to, t: 0 };
    if (this.still) this.settle();
  }
  focus(x: number, up: number, y: number, span?: number): void {
    const p = this.drop(x, up, y); this.chase = null; this.anchor = null;
    if (span) this.goalSpan = clamp(span, this.close ? .94 : MIN_SPAN, MAX_SPAN);
    const far = Math.hypot(p.x - this.x, p.y - this.y); this.glide = { x0: this.x, y0: this.y, x1: p.x, y1: p.y, t: 0, len: clamp(0.3 + far * 0.012, 0.3, 0.85) };
    if (this.still) this.settle();
  }
  follow(at: { x: number; up: number; y: number } | null): void {
    if (!at) { this.chase = null; return; }
    this.chase = at; this.glide = null; this.anchor = null;
  }
  /** Jump, no easing. */
  place(x: number, y: number, span: number, rot = this.rot): void { this.x = x; this.y = y; this.span = this.goalSpan = clamp(span, this.close ? .94 : MIN_SPAN, MAX_SPAN); this.rot = rot; this.yaw = this.yawOf(rot); this.spin = this.glide = this.anchor = this.chase = null; this.bound(); this.apply(); }
  private settle(): void {
    if (this.spin) { this.yaw = this.yawOf(this.rot); this.spin = null; }
    this.span = this.goalSpan; this.axes();
    if (this.anchor) this.hold();
    if (this.glide) { this.x = this.glide.x1; this.y = this.glide.y1; this.glide = null; }
    this.anchor = null; this.bound(); this.apply();
  }
  private hold(): void { const a = this.anchor!, p = this.plane(a.nx, a.ny); this.x += a.x - p.x; this.y += a.y - p.y; }

  update(dt: number): void {
    if (!this.moving) return;
    const turning = !!this.spin;
    if (this.spin) { this.spin.t += dt / SPIN; if (this.spin.t >= 1) { this.yaw = this.yawOf(this.rot); this.spin = null; } else this.yaw = this.spin.from + (this.spin.to - this.spin.from) * ease(this.spin.t); this.axes(); }
    const gap = Math.log(this.goalSpan / this.span);
    if (Math.abs(gap) < 0.002) { this.span = this.goalSpan; if (this.anchor) this.hold(); this.anchor = null; } else { this.span *= Math.exp(gap * (1 - Math.exp(-dt * 14))); if (this.anchor) this.hold(); }
    if (this.glide) { const g = this.glide; g.t += dt / g.len; const k = easeOut(Math.min(1, g.t)); this.x = g.x0 + (g.x1 - g.x0) * k; this.y = g.y0 + (g.y1 - g.y0) * k; if (g.t >= 1) this.glide = null; }
    if (this.chase) {
      // Reproject after the turn. Keeping the old screen point makes tall
      // animals slip off screen halfway through a rotation.
      const p = this.drop(this.chase.x, this.chase.up, this.chase.y);
      const k = this.still || turning ? 1 : 1 - Math.exp(-dt * (this.close ? 19 : 9));
      this.x += (p.x - this.x)*k; this.y += (p.y - this.y)*k;
    }
    this.bound(); this.apply();
  }
  private bound(): void { if (this.chase) return; this.x = clamp(this.x, 0, this.w); this.y = clamp(this.y, 0, this.h); }
  private axes(): void {
    const c = Math.cos(this.yaw), s = Math.sin(this.yaw);
    this.toEye.set(c * COS, SIN, s * COS); this.right.set(s, 0, -c); this.up.set(-c * SIN, COS, -s * SIN);
  }
  apply(): void {
    this.axes();
    const c = this.camera, hw = this.span / 2, hh = hw / this.aspect;
    c.left = -hw; c.right = hw; c.top = hh; c.bottom = -hh; c.updateProjectionMatrix();
    c.position.set(this.x, this.datum, this.y).addScaledVector(this.toEye, DIST); c.up.set(0, 1, 0); c.lookAt(this.x, this.datum, this.y); c.updateMatrixWorld();
  }
}
