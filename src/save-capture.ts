import { embeddedWorker } from './core/embedded-worker.ts';
import type { GameState } from './core/types.ts';

declare const ZOO_SAVE_WRITER: string;

function writer(): Worker | undefined {
  if (typeof ZOO_SAVE_WRITER === 'undefined' || typeof Worker === 'undefined' || (navigator.hardwareConcurrency || 2) < 2) return;
  return embeddedWorker(ZOO_SAVE_WRITER, 'Zoo autosave');
}

/** Only periodic saves can wait to be encoded. A manual save, a change
 * of park, or leaving the page can supersede a pending capture. */
export class SaveCapture {
  private active?: Worker;
  private timer?: ReturnType<typeof setTimeout>;
  private disabled = false;

  constructor(private readonly create = writer) {}

  cancel(): void {
    clearTimeout(this.timer);
    this.active?.terminate();
    this.active = undefined;
  }

  /** postMessage copies the current tick before play continues. Never
   * transfer the park's own typed arrays, they are still in use. */
  start(s: GameState, done: (text: string | null) => void): boolean {
    this.cancel();
    if (this.disabled || (s.guests.length < 200 && s.animals.length < 200 && s.props.length < 4000)) return false;
    try {
      const job = this.create();
      if (!job) { this.disabled = true; return false; }
      this.active = job;
      const finish = (value?: unknown) => {
        // Terminating a worker does not retract an already posted result.
        if (job !== this.active) return;
        this.cancel();
        const text = typeof value === 'string' && value ? value : null;
        if (!text) this.disabled = true;
        done(text);
      };
      job.onmessage = e => finish(e.data);
      job.onmessageerror = () => finish();
      job.onerror = e => { e.preventDefault(); finish(); };
      this.timer = setTimeout(finish, 10_000);
      job.postMessage(s);
      return true;
    } catch {
      this.cancel();
      this.disabled = true;
      return false;
    }
  }
}
