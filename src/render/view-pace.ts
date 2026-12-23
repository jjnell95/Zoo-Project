// Keeping up. When frames come too slowly for a couple of seconds the picture is made a step plainer, and a step is taken
// back if it bought nothing: some screens and phones on low battery simply show fewer frames, and no saving changes that.
// Plain arithmetic, so it can be tested without a screen.

/** What a step gives: device pixels per CSS pixel at most, how soon plain copies are used, and whether the lamp throws shadows. */
export interface Step { dots: number; plain: number; shadows: boolean }
export const SLOW = 1 / 45, PATIENCE = 2.5;
export class Pace {
  /** Steps from the full picture down to the least that still looks right. Sharpness goes first, then distant detail, then shadows. */
  readonly steps: Step[]; at = 0;
  private strain = 0; private sum = 0; private n = 0; private before = 0; private idle = 0; private settled = false;
  constructor(readonly top: number, high: boolean) {
    const s: Step[] = this.steps = []; if (!high) { s.push({ dots: Math.min(1, top), plain: 95, shadows: false }, { dots: Math.min(0.75, top), plain: 140, shadows: false }); return; }
    for (let d = top; d > 1.05; d = Math.max(1, d * 0.8)) s.push({ dots: d, plain: 62, shadows: true });
    s.push({ dots: Math.min(1, top), plain: 62, shadows: true }, { dots: Math.min(1, top), plain: 110, shadows: false }, { dots: Math.min(0.8, top), plain: 140, shadows: false });
  }
  get now(): Step { return this.steps[this.at]; }
  /** Report how long the last frame took. Returns true when the picture should change. */
  tick(dt: number): boolean {
    if (this.settled || !(dt > 0) || dt > 0.25) return false;                  // a pause that long is a hidden tab or a loading game, not a slow machine
    this.sum += dt; this.n++; this.strain = dt > SLOW ? this.strain + dt : Math.max(0, this.strain - dt * 2);
    if (this.strain <= PATIENCE) { if (this.n > 600) { this.sum = dt; this.n = 1; } return false; }
    const mean = this.sum / this.n; this.strain = 0; this.sum = this.n = 0;
    if (this.at > 0 && mean > this.before * 0.93) { if (++this.idle >= 2) { this.at = Math.max(0, this.at - this.idle); this.settled = true; return true; } } else this.idle = 0;
    if (this.at >= this.steps.length - 1) { this.settled = true; return false; }
    this.before = mean; this.at++; return true;
  }
}
/** Where to begin. Small and touch screens are often denser than their graphics chips can afford. */
export function sharpness(screen: { ratio: number; coarse: boolean; width: number; height: number }): number {
  const small = Math.min(screen.width, screen.height) < 600; return Math.min(screen.ratio || 1, screen.coarse ? (small ? 1.5 : 1.35) : 2);
}
