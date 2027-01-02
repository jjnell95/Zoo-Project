// When the last page of a scenario comes up: a moment after it is decided, and again when a lost zoo is reopened before the player chose what to do with it.
import type { Sim } from '../core/types.ts';

const PAUSE = 700;

export class Endings {
  private timer: ReturnType<typeof setTimeout> | undefined;
  constructor(private here: (s: Sim) => boolean, private show: (won: boolean) => void) {}
  after(s: Sim, won: boolean) {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => { if (this.here(s) && (won || s.state.outcome === 'lost')) this.show(won); }, PAUSE);
  }
  /** Goals, letters and awards wait on a lost zoo until the player keeps playing. The pause also lets the Load dialog finish closing every sheet. */
  reopened(s: Sim) { if (s.state.outcome === 'lost') this.after(s, false); }
}
