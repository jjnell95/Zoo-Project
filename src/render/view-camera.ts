// The camera: true isometric projection, quarter-turn spins, zoom about the cursor, glides and following.
import * as THREE from 'three';
import { clamp } from '../core/grid.ts';

export const ELEVATION = Math.asin(1 / Math.sqrt(3));      // 35.26 degrees
const PORTRAIT_ELEVATION = Math.PI / 8;
const PORTRAIT_MIN = .68, PORTRAIT_MAX = 22;
export const MIN_SPAN = 3.2, MAX_SPAN = 70;

/** Fit an animal, with space at the top and bottom for the photo controls.
 * A narrow phone is constrained by the animal's length, a wide monitor by
 * its height. Height includes the projection of its body along the ground. */
export const portraitSpan = (length: number, height: number, aspect: number, pitch = ELEVATION) =>
  clamp(Math.max(length*(height < length*.42 ? 1.48 : 1.69), (height*Math.cos(pitch) + length*Math.sin(pitch)*.61)*aspect*1.5), .93, PORTRAIT_MAX);

type Subject = { x: number; y: number; up: number };
/** Project the bounds of a foreground object against the animal, including
 * the ends of its body. Keep scenery behind it intact. A narrow transition
 * eases a tree out of the way before it covers the subject. */
export class PortraitSight {
  private readonly cos: number;
  /** `whole` is for a still: a fade caught half way would be printed as a ghost,
   * so everything is either there or gone. */
  constructor(readonly eye: THREE.Vector3, readonly x: number, readonly base: number, readonly z: number,
    readonly halfWidth: number, readonly height: number, readonly inTree = false, readonly whole = false) {
    this.cos = Math.hypot(eye.x,eye.z);
  }
  /** Foot of the tree or bush it is eating from. That one belongs in the picture, unless it stands in front of the animal. */
  meal: { x: number; y: number } | null = null;
  brow?: THREE.Vector4;
  /** The posts it climbs between. A slim one never hides much. */
  posts: readonly { x: number; y: number; rim: number }[] = [];
  ledge?:{x:number;y:number};
  /** The body and its tangent, independent of where a close shot is aimed. */
  dive?: { x:number;z:number;y:number;span:number;depth:number };
  swimmer?: { wake?: { phase:number; strength:number }; spread?: number; x: number; z: number; up: number; length: number; heading: number };
  den?:number; // look into this shelter, keeping the bed and far wall
  audience?:number; // keep ticket holders in a wide stage shot
  venue?:number; // the live stage is part of the subject
  shares(x: number, z: number) {
    if(this.ledge&&Math.hypot(this.ledge.x-x,this.ledge.y-z)<.21)return true;
    for (const p of this.posts) if (p.x === x && p.y === z && (p.rim < .5 || ((x - this.x) * this.eye.x + (z - this.z) * this.eye.z) / this.cos < .55)) return true;
    return !!this.meal && this.meal.x === x && this.meal.y === z && ((x - this.x) * this.eye.x + (z - this.z) * this.eye.z) / this.cos < .55;
  }

  opacity(x: number, y: number, z: number, radius: number, top: number) {
    const dx = x - this.x, dz = z - this.z;
    const side = Math.abs(dx * this.eye.z - dz * this.eye.x) / this.cos;
    const along = (dx * this.eye.x + dz * this.eye.z) / this.cos;
    const edge = side - radius - this.halfWidth;
    const back = -along - radius * .5;
    const low = this.base + Math.min(.16, this.height * .22) + (along - radius) * this.eye.y / this.cos - (y + top);
    const gap = Math.max(edge, back, low);
    if (this.whole) return gap < .12 ? 0 : 1;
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
  private pitch = ELEVATION;
  width = 1; height = 1; close = false; still = false;                    // still: no easing, for people who ask for less motion
  private goalSpan = HOME_SPAN; private anchor: { nx: number; ny: number; x: number; y: number } | null = null;
  private spin: { from: number; to: number; t: number } | null = null;
  private glide: { x0: number; y0: number; x1: number; y1: number; t: number; len: number } | null = null;
  private chase: Subject | null = null;
  private bodySpan = 0;
  get automaticFrame(){return this.close&&this.bodySpan>0;}
  /** Fraction of a live portrait taken up by the controls. It can be
   * nearly a third of the screen on a phone held horizontally. */
  inset=0;
  private get framedAspect(){return this.aspect*(1+.91*Math.max(0,this.inset-.165));}
  private aim(at:Subject){
    const margin=this.close?Math.max(0,this.inset-.075)*.48:0;
    // Track a point just below the subject. A normal symmetric frustum
    // keeps picking, shadows, water reflections and culling in agreement.
    return this.drop(at.x,at.up-margin*this.span/(this.aspect*this.up.y),at.y);
  }
  private sceneKey='';
  private normalPitch=PORTRAIT_ELEVATION;
  private handTurn=false;
  // Unlike an animated quarter turn, a hand drag applies its angles
  // immediately. Remember the change for the next draw only.
  private orbitPending = false;
  private orbiting = false;
  constructor(private w: number, private h: number, public datum: number) { this.yaw = this.yawOf(0); this.apply(); }

  resize(width: number, height: number): void { this.width = Math.max(1, width); this.height = Math.max(1, height); this.apply(); }
  get aspect() { return this.width / this.height; }
  // Only a change of projection invalidates every square in the ground cache.
  get changingLens() { return (this.close && (this.orbitPending || this.orbiting)) || !!this.spin || Math.abs(this.goalSpan - this.span) > 1e-3; }
  get settling() {
    if (this.changingLens || this.glide) return true;
    if (!this.chase) return false;
    const p = this.aim(this.chase);
    return Math.abs(p.x - this.x) > 1e-3 || Math.abs(p.y - this.y) > 1e-3;
  }
  get moving() { return this.settling || !!this.chase; }
  get spinning() { return !!this.spin; }
  /** Yaw for a quarter turn. At rot 0 the eye stands south-west of the model and looks north-east. */
  private yawOf(rot: number) { return Math.PI * 0.75 - rot * Math.PI / 2; }

  /** Ground point under a normalised screen position (-1..1), on the datum plane. */
  plane(nx: number, ny: number, span = this.span): { x: number; y: number } {
    const a = nx * span / 2, b = ny * (span / this.aspect) / 2 / this.toEye.y;
    return { x: this.x + this.right.x * a - this.fx * b, y: this.y + this.right.z * a - this.fz * b };
  }
  private get fx() { return -this.right.z; }
  private get fz() { return this.right.x; }
  /** Datum-plane point that shows (x, up, y) in the same place on screen. */
  drop(x: number, up: number, y: number): { x: number; y: number } { const k = (up - this.datum) * this.up.y / this.toEye.y; return { x: x - this.fx * k, y: y - this.fz * k }; }

  private centre(at: Subject) {
    const p = this.aim(at);
    this.x = p.x; this.y = p.y;
  }

  /** Start with a three-quarter view from the nearer side. On resize, fit
   * the animal to the new aspect ratio without undoing a manual turn. */
  /** Aim from the water side and leave headroom for the highest breach.
   * Subsequent frames keep the player's own angle and magnification. */
  audience(at: Subject, yaw:number, tank:boolean) {
    this.sceneKey=''; this.handTurn=false;
    this.yaw=yaw; this.normalPitch=this.pitch=tank?.53:.69;
    this.bodySpan=Math.max(tank?6.95:5.1,(tank?4.6:3.31)*this.framedAspect);
    this.span=this.goalSpan=this.bodySpan;
    this.spin=this.glide=this.anchor=null;
    this.chase=at;
    this.axes(); this.centre(at); this.apply();
  }
  portrait(at: Subject, length: number, height: number, heading?: number, tucked = 0, wingspan = 0, meal = false) {
    if (!this.close) return;
    if (heading !== undefined) {
      this.sceneKey='';this.handTurn=false;
      const side = Math.sin(this.yaw - heading) < 0 ? -1 : 1;
      // A curled sleeper has its muzzle tucked against one flank.
      // A lower, more frontal angle separates long necks from the scenery
      // behind them. Leave room for looking down when browsing.
      const tall = height > length * 1.24;
      this.yaw = heading + (tucked ? tucked * 1.57 : side * (meal ? 1.75 : tall ? .79 : Math.PI/3));      // with its head in a tree it is seen from the side, and the tree stands clear of it
      this.normalPitch=this.pitch = tucked ? .58 : tall ? .334 : PORTRAIT_ELEVATION;
    }
    this.bodySpan = portraitSpan(length,height,this.framedAspect,this.pitch) * (height>length*1.24 ? .932 : 1);
    this.frameWings(wingspan);
    this.span = this.goalSpan;
    this.spin = this.glide = this.anchor = null;
    this.chase = at;
    this.axes(); this.centre(at); this.apply();
  }

  /** Give an open wing room on both tall and wide screens. Ease back to
   * the original composition on landing unless the player zoomed by hand. */
  frameWings(wingspan: number) {
    if (!this.close || !this.bodySpan) return;
    this.goalSpan = Math.min(PORTRAIT_MAX, Math.max(this.bodySpan, wingspan * Math.max(1.2, 1.05 * this.framedAspect)));
    if (this.still) this.span = this.goalSpan;
  }

  /** Keep a greeting or display in the same shot. Only turn the first
   * time the pair settles. Do not chase a turning head or take the lens
   * away from somebody who is composing the picture by hand. */
  activity(key:string,heading:number|(()=>number),angle:number,length:number,height:number){
    if(!this.close||!this.bodySpan)return;
    if(key&&key!==this.sceneKey&&!this.handTurn){
      const turn=(a:number)=>Math.atan2(Math.sin(a-this.yaw),Math.cos(a-this.yaw));
      const aim=typeof heading==='number'?heading:heading();
      const l=turn(aim-angle),r=turn(aim+angle),d=Math.abs(l)<Math.abs(r)?l:r;
      if(Math.abs(d)>.19){
        this.spin={from:this.yaw,to:this.yaw+d,t:0};
        if(this.still)this.settle();
      }
    }
    this.sceneKey=key;
    if(!length)return;
    const h=height*Math.cos(this.pitch)+length*.32*Math.sin(this.pitch);
    this.goalSpan=Math.min(PORTRAIT_MAX,Math.max(this.goalSpan,length*1.24,h*this.framedAspect*1.56));
    if(this.still)this.span=this.goalSpan;
  }

  /** Drag the scenery around the animal, with a lower limit so the camera
   * never sees under the ground or beyond the edge of the surrounding park. */
  orbit(dx: number, dy: number) {
    if (!this.close || !this.chase) return;
    this.spin = null;
    const oldPitch = this.pitch;
    if(dx||dy)this.handTurn=true;
    this.yaw += dx * Math.PI * 2 / Math.max(600,this.width);
    this.pitch = clamp(this.pitch - dy * 1.4 / Math.max(420,this.height), Math.PI / 14, Math.PI / 3);
    this.orbitPending ||= dx !== 0 || this.pitch !== oldPitch;
    this.axes(); this.centre(this.chase); this.apply();
  }

  /** Slide the picture by pixels: the land follows the hand. */
  pan(dx: number, dy: number): void {
    const k = this.span / this.width; this.glide = null; this.anchor = null; this.chase = null;
    this.x -= this.right.x * dx * k + this.fx * dy * k / this.toEye.y; this.y -= this.right.z * dx * k + this.fz * dy * k / this.toEye.y; this.bound(); this.apply();
  }
  zoomBy(factor: number, nx?: number, ny?: number): void {
    if (!(factor > 0)) return;
    this.bodySpan = 0;
    this.goalSpan = clamp(this.goalSpan / factor, this.close ? PORTRAIT_MIN : MIN_SPAN, this.close ? PORTRAIT_MAX : MAX_SPAN);
    if (this.chase || nx === undefined || ny === undefined) this.anchor = null;
    else { const p = this.plane(nx, ny); this.anchor = { nx, ny, x: p.x, y: p.y }; this.glide = null; }
    if (this.still) this.settle();
  }
  rotate(dir: 1 | -1): void {
    if(this.close)this.handTurn=true;
    // Quick presses add up, so three of them go three quarters round and not one quarter back.
    const to = (this.spin ? this.spin.to : this.yaw) - dir * Math.PI / 2; this.rot = (this.rot + dir + 4) % 4; this.anchor = null;
    this.spin = { from: this.yaw, to, t: 0 };
    if (this.still) this.settle();
  }
  focus(x: number, up: number, y: number, span?: number): void {
    const p = this.drop(x, up, y); this.chase = null; this.anchor = null;
    if (span) this.goalSpan = clamp(span, this.close ? PORTRAIT_MIN : MIN_SPAN, this.close ? PORTRAIT_MAX : MAX_SPAN);
    const far = Math.hypot(p.x - this.x, p.y - this.y); this.glide = { x0: this.x, y0: this.y, x1: p.x, y1: p.y, t: 0, len: clamp(0.3 + far * 0.012, 0.3, 0.85) };
    if (this.still) this.settle();
  }
  follow(at: Subject | null): void {
    if (!at) { this.chase = null; return; }
    this.chase = at; this.glide = null; this.anchor = null;
  }
  /** Put the opening exhibit in the first frame. Skipping the glide here
   * avoids preparing animals and repainting terrain along an unseen route. */
  openAt(x: number, up: number, y: number, span: number, rot=this.rot): void {
    if(rot!==this.rot){this.rot=rot;this.yaw=this.yawOf(rot);this.axes();}
    const p = this.drop(x, up, y);
    this.place(p.x, p.y, span);
  }
  /** Jump, no easing. */
  place(x: number, y: number, span: number, rot = this.rot): void { this.x = x; this.y = y; this.span = this.goalSpan = clamp(span, this.close ? PORTRAIT_MIN : MIN_SPAN, this.close ? PORTRAIT_MAX : MAX_SPAN); this.rot = rot; this.yaw = this.yawOf(rot); this.pitch = ELEVATION; this.spin = this.glide = this.anchor = this.chase = null; this.bound(); this.apply(); }
  private settle(): void {
    if (this.spin) { this.yaw = this.close ? this.spin.to : this.yawOf(this.rot); this.spin = null; }
    this.span = this.goalSpan; this.axes();
    if (this.anchor) this.hold();
    if (this.glide) { this.x = this.glide.x1; this.y = this.glide.y1; this.glide = null; }
    if (this.chase) this.centre(this.chase);
    this.anchor = null; this.bound(); this.apply();
  }
  private hold(): void { const a = this.anchor!, p = this.plane(a.nx, a.ny); this.x += a.x - p.x; this.y += a.y - p.y; }

  update(dt: number): void {
    this.orbiting = this.close && this.orbitPending;
    this.orbitPending = false;
    if (!this.moving) return;
    const turning = !!this.spin;
    if(this.close&&this.bodySpan&&!this.handTurn){
      // An animal at the door reads most clearly from just above its eyes.
      const target=this.sceneKey.startsWith('den-')?.246:this.sceneKey.startsWith('otter-')?.994:this.sceneKey==='shellfish'?.524:this.normalPitch;
      if(Math.abs(target-this.pitch)>.0001){
        this.pitch+=(target-this.pitch)*(this.still?1:1-Math.exp(-dt*8));
        this.axes();
      }
    }
    if (this.spin) { this.spin.t += dt / SPIN; if (this.spin.t >= 1) { this.yaw = this.close ? this.spin.to : this.yawOf(this.rot); this.spin = null; } else this.yaw = this.spin.from + (this.spin.to - this.spin.from) * ease(this.spin.t); this.axes(); }
    const gap = Math.log(this.goalSpan / this.span);
    if (Math.abs(gap) < 0.002) { this.span = this.goalSpan; if (this.anchor) this.hold(); this.anchor = null; } else { this.span *= Math.exp(gap * (1 - Math.exp(-dt * 14))); if (this.anchor) this.hold(); }
    if (this.glide) { const g = this.glide; g.t += dt / g.len; const k = easeOut(Math.min(1, g.t)); this.x = g.x0 + (g.x1 - g.x0) * k; this.y = g.y0 + (g.y1 - g.y0) * k; if (g.t >= 1) this.glide = null; }
    if (this.chase) {
      // Reproject after the turn. Keeping the old screen point makes tall
      // animals slip off screen halfway through a rotation.
      const p = this.aim(this.chase);
      const k = this.still || turning ? 1 : 1 - Math.exp(-dt * (this.close ? 19 : 9));
      this.x += (p.x - this.x)*k; this.y += (p.y - this.y)*k;
    }
    this.bound(); this.apply();
  }
  private bound(): void { if (this.chase) return; this.x = clamp(this.x, 0, this.w); this.y = clamp(this.y, 0, this.h); }
  private axes(): void {
    const c = Math.cos(this.yaw), s = Math.sin(this.yaw);
    const cos = Math.cos(this.pitch), sin = Math.sin(this.pitch);
    this.toEye.set(c * cos, sin, s * cos); this.right.set(s, 0, -c); this.up.set(-c * sin, cos, -s * sin);
  }
  apply(): void {
    this.axes();
    const c = this.camera, hw = this.span / 2, hh = hw / this.aspect;
    c.left = -hw; c.right = hw; c.top = hh; c.bottom = -hh; c.updateProjectionMatrix();
    c.position.set(this.x, this.datum, this.y).addScaledVector(this.toEye, DIST); c.up.set(0, 1, 0); c.lookAt(this.x, this.datum, this.y); c.updateMatrixWorld();
  }
}
