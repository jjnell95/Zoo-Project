// Keeping up. When frames come too slowly for the better part of a second, and it is the drawing that holds them up, the picture
// is made plainer, by as much at once as the lateness calls for. It only ever goes down, but for one step back if a change bought
// nothing. Some screens and phones on low battery simply show fewer frames: there the drawing is long done when the next frame
// falls due, and nothing is given up. Plain arithmetic, so it can be tested without a screen.

/** What a step gives: device pixels per CSS pixel at most, how soon plain copies are used, whether the lamp throws shadows, and whether shaders are built afresh without them.
 *  Shadows can be had for less: `map` is the most dots the shadow map may have along a side, and `stale` how many times longer it may go undrawn. */
export interface Step { dots: number; plain: number; shadows: boolean; bare?: boolean; map?: number; stale?: number }
/** A frame is late past SLOW seconds. PATIENCE is how many seconds of late frames it takes to act, and GOAL what is aimed for. */
export const SLOW = 1 / 45, PATIENCE = 0.8, GOAL = 1 / 58;
/** Frames let pass after a change or a new game, while shaders and buffers are made. After a new game that many seconds will do too. */
const GRACE = 3, SETTLE = 0.6;
/** While plain copies are still being cut for what is on screen, the picture is heavier than it is going to be, and frames say nothing about the machine. Only for this many seconds, or a slow one would wait too long for relief. */
export const EXCUSE = 4;
/** Slower than this, the plainest picture is kept even if it was no help. Nothing is to be won by going back, and one bad guess would cost a slow machine dearly. */
const CRAWL = 1 / 18;
/** Roughly what a frame costs at a step: most of it goes by the pixel, the rest by the corner and by the shadow map. */
const weight = (s: Step) => s.dots * s.dots * (s.shadows ? 1 : 0.65) + (s.shadows ? (s.stale ? 0.26 : 0.35) : 0.2) * Math.sqrt(62 / s.plain);
export class Pace {
  /** Steps from the full picture down to the least that still looks right. Sharpness goes first, then distant detail, then shadows. */
  readonly steps: Step[]; at = 0;
  private strain = 0; private readonly late: number[] = []; private rest = GRACE; private rested = 0; private before = 0; private from = 0; private settled = false; private lag = false; private excused = 0;
  constructor(readonly top: number, high: boolean) {
    const s: Step[] = this.steps = []; if (!high) { s.push({ dots: Math.min(1, top), plain: 95, shadows: false }, { dots: Math.min(0.75, top), plain: 140, shadows: false, bare: true }); return; }
    for (let d = top; d > 1.05; d = Math.max(1, d * 0.8)) s.push({ dots: d, plain: 62, shadows: true });
    s.push({ dots: Math.min(1, top), plain: 62, shadows: true }, { dots: Math.min(1, top), plain: 100, shadows: true }, { dots: Math.min(1, top), plain: 100, shadows: true, map: 1024, stale: 2 }, { dots: Math.min(1, top), plain: 110, shadows: false }, { dots: Math.min(0.8, top), plain: 140, shadows: false, bare: true });
  }
  get now(): Step { return this.steps[this.at]; }
  /** Is it worth finding out how long the drawing takes? */
  get wondering(): boolean { return !this.settled && this.lag; }
  /** The next few frames say nothing about the machine. */
  pause(): void { this.rest = GRACE; this.rested = 0; this.strain = this.late.length = 0; }
  /** Begin on the plainest picture. It was not come down to, so there is nothing to go back to when frames are late all the same. */
  least(): void { this.at = this.from = this.steps.length - 1; }
  /** Report how long the last frame took to come round, and how much of that was spent drawing. `cutting` says that copies are still being made for what is on screen. Returns true when the picture should change. */
  tick(dt: number, work = dt, cutting = false): boolean {
    if (this.settled || !(dt > 0)) return false; this.lag = dt > SLOW;
    if (!cutting) this.excused = 0; else if ((this.excused += Math.min(dt, 0.1)) < EXCUSE) { this.pause(); return false; }
    if (this.rest > 0) { this.rest = (this.rested += dt) > SETTLE ? 0 : this.rest - 1; return false; }
    const d = Math.min(dt, 0.5), late = this.late;                            // one long gap is a hidden tab or a loading game. Several running are a slow machine
    if (d > SLOW && work > d * 0.5) { this.strain += d; late.push(dt); } else if ((this.strain = Math.max(0, this.strain - d * 2)) === 0) late.length = 0;
    if (this.strain < PATIENCE || late.length < 2 || (late.length < 3 && late[0] < 0.4)) return false;
    const mid = late.sort((a, b) => a - b)[late.length >> 1]; this.pause(); this.rested = -Infinity;      // the middle one, so that a hitch does not pass for a slow machine
    if (this.at > this.from && mid > this.before * 0.93 && mid < CRAWL) { this.settled = true; this.at = this.from; return true; }
    if (this.at >= this.steps.length - 1) { this.settled = true; return false; }
    const want = (GOAL / mid) * weight(this.now); let to = this.at + 1; while (to < this.steps.length - 1 && weight(this.steps[to]) > want) to++;
    this.before = mid; this.from = this.at; this.at = to; return true;
  }
}
/** Where to begin. Small and touch screens are often denser than their graphics chips can afford. */
export function sharpness(screen: { ratio: number; coarse: boolean; width: number; height: number }): number {
  const small = Math.min(screen.width, screen.height) < 600; return Math.min(screen.ratio || 1, screen.coarse ? (small ? 1.5 : 1.35) : 2);
}

/** A paused park can stay on the compositor without drawing the whole
 * scene again. Keep the UI ticking, and give the camera, new models,
 * transparency fades and feedback time to finish before going quiet. */
export class FrameDemand {
  private left = 0.6;
  private revision = -1;
  wake(seconds = 0.4) { this.left = Math.max(this.left, seconds); }
  take(step: number, paused: boolean, revision: number, active: boolean) {
    if (revision !== this.revision) { this.revision = revision; this.wake(0.65); }
    if (!paused || active) this.wake();
    if (this.left <= 0) return false;
    this.left -= Math.min(0.1, Math.max(0, step));
    return true;
  }
}
