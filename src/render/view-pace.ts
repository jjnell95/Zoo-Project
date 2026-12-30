// Keeping up. When frames come too slowly for the better part of a second, and it is the drawing that holds them up, the picture
// is made plainer, by as much at once as the lateness calls for. It comes back a step at a time, and only after a good while with
// room to spare: a step that had to be given up again is left alone for twice as long each time, so the picture never swings.
// Another park begins with a fresh mind. Some screens and phones on low battery simply show fewer frames: there the drawing is long
// done when the next frame falls due, and nothing is given up. Plain arithmetic, so it can be tested without a screen.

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
/** Going back up. The step above is tried after DWELL seconds in which it would have fitted with room to spare: what it is reckoned to cost stays under SPARE of the goal.
 *  A frame without that room takes TOLL seconds off the count, so one hitch does not start the wait again, and a picture that is often too dear never gets there.
 *  Leaving the plainest picture has every shader built again, and takes twice the wait. A step given up again waits twice as long as the last time, LONGEST at most. */
export const DWELL = 12, SPARE = 0.7, TOLL = 1, LONGEST = 300;
/** A step tried on opening a park and given up within this many seconds was too much for a park of that size. */
const TRIAL = 30;
/** Roughly what a frame costs at a step: most of it goes by the pixel, the rest by the corner and by the shadow map. */
const weight = (s: Step) => s.dots * s.dots * (s.shadows ? 1 : 0.65) + (s.shadows ? (s.stale ? 0.26 : 0.35) : 0.2) * Math.sqrt(62 / s.plain);
export class Pace {
  /** Steps from the full picture down to the least that still looks right. Sharpness goes first, then distant detail, then shadows. */
  readonly steps: Step[]; at = 0;
  private strain = 0; private readonly late: number[] = []; private rest = GRACE; private rested = 0; private before = 0; private from = 0; private settled = false; private lag = false; private excused = 0;
  /** Where it began, and never goes above. Seconds with room to spare, the wait before a step that was given up (`bar` and all above it) is tried again, and whether the last change was a climb. */
  private home = 0; private calm = 0; private wait = DWELL; private bar = -1; private risen = false;
  /** Seconds since a step was tried on opening a park of size `trial`, and the size of the lightest park in which that failed. */
  private since = Infinity; private trial = 0; private failed = Infinity;
  constructor(readonly top: number, high: boolean) {
    const s: Step[] = this.steps = []; if (!high) { s.push({ dots: Math.min(1, top), plain: 95, shadows: false }, { dots: Math.min(0.75, top), plain: 140, shadows: false, bare: true }); return; }
    for (let d = top; d > 1.05; d = Math.max(1, d * 0.8)) s.push({ dots: d, plain: 62, shadows: true });
    s.push({ dots: Math.min(1, top), plain: 62, shadows: true }, { dots: Math.min(1, top), plain: 100, shadows: true }, { dots: Math.min(1, top), plain: 100, shadows: true, map: 1024, stale: 2 }, { dots: Math.min(1, top), plain: 110, shadows: false }, { dots: Math.min(0.8, top), plain: 140, shadows: false, bare: true });
  }
  get now(): Step { return this.steps[this.at]; }
  /** Is it worth finding out how long the drawing takes? */
  get wondering(): boolean { return !this.settled && this.lag; }
  /** Could the picture be made dearer again? Then the drawing should be timed now and then even while frames are on time, since a waiting screen hides how long it takes. */
  get curious(): boolean { return this.at > this.home; }
  /** The next few frames say nothing about the machine. */
  pause(): void { this.rest = GRACE; this.rested = 0; this.strain = this.late.length = 0; }
  /** Begin on the plainest picture. It was not come down to, so there is nothing to go back to when frames are late all the same. */
  least(): void { this.at = this.from = this.home = this.steps.length - 1; }
  /** Another park is opened, with `load` a rough count of what stands in it. What was learnt in the last one is forgotten, and the picture is tried one step dearer at once, where loading hides the change. Not where that was given up before in a park no lighter. Returns true when the picture should change. */
  reopen(load = 0): boolean {
    this.pause(); this.settled = this.risen = false; this.calm = 0; this.wait = DWELL; this.bar = -1; this.since = Infinity;
    if (this.at <= this.home || load >= this.failed * 0.8) return false;
    this.at--; this.from = this.at; this.before = 0; this.since = 0; this.trial = load; return true;
  }
  /** One step up, once there has been room for it long enough. */
  private rise(d: number, work: number): boolean {
    const up = this.at - 1; if (up < this.home) return false;
    if (work * weight(this.steps[up]) / weight(this.now) > GOAL * SPARE) { this.calm = Math.max(0, this.calm - TOLL); return false; }
    if ((this.calm += d) < (up <= this.bar ? this.wait : DWELL) * (this.now.bare ? 2 : 1)) return false;
    this.at = this.from = up; this.before = 0; this.calm = 0; this.settled = false; this.risen = true; this.pause(); this.rested = -Infinity; return true;
  }
  /** Report how long the last frame took to come round, and how much of that was spent drawing. `cutting` says that copies are still being made for what is on screen. Returns true when the picture should change. */
  tick(dt: number, work = dt, cutting = false): boolean {
    if (!(dt > 0)) return false; this.lag = dt > SLOW;
    if (!cutting) this.excused = 0; else if ((this.excused += Math.min(dt, 0.1)) < EXCUSE) { this.pause(); return false; }
    if (this.rest > 0) { this.rest = (this.rested += dt) > SETTLE ? 0 : this.rest - 1; return false; }
    const d = Math.min(dt, 0.5), late = this.late; this.since += d;           // one long gap is a hidden tab or a loading game. Several running are a slow machine
    const ours = d > SLOW && work > d * 0.5; if (ours) this.calm = 0; else if (!cutting && this.rise(d, work)) return true;
    if (this.settled) return false;
    if (ours) { this.strain += d; late.push(dt); } else if ((this.strain = Math.max(0, this.strain - d * 2)) === 0) late.length = 0;
    if (this.strain < PATIENCE || late.length < 2 || (late.length < 3 && late[0] < 0.4)) return false;
    const mid = late.sort((a, b) => a - b)[late.length >> 1]; this.pause(); this.rested = -Infinity;      // the middle one, so that a hitch does not pass for a slow machine
    if (this.at > this.from && mid > this.before * 0.93 && mid < CRAWL) { this.settled = true; this.at = this.from; return true; }
    if (this.at >= this.steps.length - 1) { this.settled = true; return false; }
    if (this.risen) { this.risen = false; this.bar = Math.max(this.bar, this.at); this.wait = Math.min(LONGEST, this.wait * 2); }
    if (this.since < TRIAL) this.failed = Math.min(this.failed, this.trial); this.since = Infinity;
    const want = (GOAL / mid) * weight(this.now); let to = this.at + 1; while (to < this.steps.length - 1 && weight(this.steps[to]) > want) to++;
    this.before = mid; this.from = this.at; this.at = to; return true;
  }
}
/** Where to begin. Small and touch screens are often denser than their graphics chips can afford. */
export function sharpness(screen: { ratio: number; coarse: boolean; width: number; height: number }): number {
  const small = Math.min(screen.width, screen.height) < 600; return Math.min(screen.ratio || 1, screen.coarse ? (small ? 1.5 : 1.35) : 2);
}

/** The orthographic park pass scales by the size of the window. Dense
 * screens still use device pixels for text, controls and wildlife photos.
 * Cap each depth/color layer, including on external 4K and 5K displays. */
export function parkDensity(width:number,height:number,requested:number) {
  return Math.min(requested,1.15,Math.sqrt(1_040_000/Math.max(1,width*height)));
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

/** Count presented 3D frames over roughly the last five seconds of play.
 * Multiple results before the next browser refresh can be seen only once.
 * Pauses and time behind a full-screen menu do not dilute the reading. */
export class FrameRate {
  private spans:{ms:number; frames:number}[]=[];
  private ms=0;
  private frames=0;
  private last?:number;
  private seen?:number;
  private crowd=false;
  reset(){
    this.spans.length=this.ms=this.frames=0;
    this.last=this.seen=undefined;
  }
  pause(){ this.last=undefined; }
  sample(now:number,draws?:number){
    if((draws!==undefined)!==this.crowd){
      this.reset();
      this.crowd=draws!==undefined;
    }
    if(this.last!==undefined && now>this.last){
      this.ms+=now-this.last;
      if(draws===undefined||draws!==this.seen)this.frames++;
      if(this.ms>=1000){
        this.spans.push({ms:this.ms,frames:this.frames});
        if(this.spans.length>5)this.spans.shift();
        this.ms=this.frames=0;
      }
    }
    this.last=now;
    this.seen=draws;
  }
  read(){
    let ms=this.ms, frames=this.frames;
    for(const s of this.spans){ ms+=s.ms; frames+=s.frames; }
    if(ms<2000)return;
    return {crowd:this.crowd,seconds:ms/1000,fps:frames*1000/ms};
  }
}
