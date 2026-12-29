// The light the zoo is shown in: its names, its key on the map corner, the way through all four, and the day that passes by itself. It is kept with the settings of
// this browser and not with the zoo: it changes how you look at a zoo, never the zoo, so there is nothing to undo and nothing to save.
import type { LightId } from '../core/types.ts';
import type { App } from './app.ts';
import type { Prefs } from './prefs.ts';
import { Binds, h, segmented } from './dom.ts';

export const LIGHTS: Record<LightId, { name: string; short: string; blurb: string }> = {
  day: { name: 'Day', short: 'Day', blurb: 'Bright sun and clear colors.' },
  golden: { name: 'Golden hour', short: 'Golden', blurb: 'A low sun and long shadows.' },
  evening: { name: 'Evening', short: 'Evening', blurb: 'Lamps, windows and tanks glow.' },
  misty: { name: 'Misty morning', short: 'Misty', blurb: 'Soft mist and drops of dew.' },
};
export const LIGHT_IDS = Object.keys(LIGHTS) as LightId[];
export const isLight = (v: unknown): v is LightId => typeof v === 'string' && Object.hasOwn(LIGHTS, v);

/** A passing day, in seconds of play: how long the park stands in each light before it turns to the next. */
export const PASSING: readonly (readonly [LightId, number])[] = [['misty', 60], ['day', 210], ['golden', 90], ['evening', 120]];
/** Seconds a passing day takes over each turn. A light you pick yourself comes sooner. */
export const SLOW_TURN = 8;
const ROUND = PASSING.reduce((n, [, s]) => n + s, 0);
/** The light due so many seconds into a passing day. After the evening comes another morning. */
export function lightAt(seconds: number): LightId {
  let left = (seconds % ROUND + ROUND) % ROUND;
  for (const [id, s] of PASSING) if ((left -= s) < 0) return id;
  return PASSING[0][0];
}
/** Which light it is now: the one that was picked, or the one a passing day has come to. It runs on real time and not on the calendar, where a whole day is over in two seconds. */
export class Daylight {
  private seconds = 0;
  constructor(private prefs: Prefs) {}
  /** Whoever asks for less motion keeps the light that was picked. */
  get passing(): boolean { return this.prefs.passing && !this.prefs.still; }
  get light(): LightId { return this.passing ? lightAt(this.seconds) : this.prefs.light; }
  get name(): string { return this.passing ? 'Passing day' : LIGHTS[this.light].name; }
  /** Every passing day starts with a misty morning. */
  begin(): void { this.prefs.passing = true; this.seconds = 0; }
  /** Let the day go on. Returns the new light when it is time to turn to one. */
  frame(dt: number): LightId | null { if (!this.passing) return null; const was = this.light; this.seconds += dt; return this.light === was ? null : this.light; }
}
/** A light picked by hand stays, so it ends a passing day. */
export function setLight(app: App, id: LightId): void { app.prefs.passing = false; app.prefs.light = id; app.prefsChanged(); app.sfx('click'); }
/** Start a passing day, or stop it in the light it has come to. */
export function turnPassing(app: App): void { if (app.daylight.passing) return setLight(app, app.daylight.light); app.daylight.begin(); app.prefsChanged(); app.sfx('click'); }
/** On to the next one, or back with `back`. */
export function turnLight(app: App, back = false): void { setLight(app, LIGHT_IDS[(LIGHT_IDS.indexOf(app.daylight.light) + (back ? LIGHT_IDS.length - 1 : 1)) % LIGHT_IDS.length]); }
/** What the key shows when it is opened: each light with a small sky of its own. */
export function lightCard(app: App, b: Binds, done: () => void): HTMLElement {
  const row = (sky: string, name: string, blurb: string, pick: () => void, on: () => boolean) => {
    const x = h('button', { class: 'over', onclick: () => { pick(); done(); } }, h('i', { class: `sky-of sky-of-${sky}` }), h('span', null, h('b', null, name), h('small', null, blurb)));
    b.attr(x, 'aria-pressed', () => String(on())); return x;
  }, now = app.daylight;
  return h('div', { class: 'paper overs' }, LIGHT_IDS.map(id => row(id, LIGHTS[id].name, LIGHTS[id].blurb, () => setLight(app, id), () => !now.passing && now.light === id)),
    !app.prefs.still && row('passing', 'Passing day', 'The light changes by itself while you play.', () => turnPassing(app), () => now.passing), h('p', { class: 'note' }, 'This only changes how your zoo looks.'));
}
/** All four in a row, for a page of options or a postcard. */
export const lightRow = (b: Binds, get: () => LightId, set: (id: LightId) => void): HTMLElement => segmented(b, 'Light', LIGHT_IDS.map(v => ({ v, text: LIGHTS[v].short, title: LIGHTS[v].name })), get, set, 'seg-wrap');
