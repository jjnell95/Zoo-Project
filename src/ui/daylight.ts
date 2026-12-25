// The light the zoo is shown in: its names, its key on the map corner, and the way through all four. It is kept with the settings of
// this browser and not with the zoo: it changes how you look at a zoo, never the zoo, so there is nothing to undo and nothing to save.
import type { LightId } from '../core/types.ts';
import type { App } from './app.ts';
import { Binds, h, segmented } from './dom.ts';

export const LIGHTS: Record<LightId, { name: string; short: string; blurb: string }> = {
  day: { name: 'Day', short: 'Day', blurb: 'Bright sun and clear colors.' },
  golden: { name: 'Golden hour', short: 'Golden', blurb: 'A low sun and long shadows.' },
  evening: { name: 'Evening', short: 'Evening', blurb: 'Lamps, windows and tanks glow.' },
  misty: { name: 'Misty morning', short: 'Misty', blurb: 'Soft mist and drops of dew.' },
};
export const LIGHT_IDS = Object.keys(LIGHTS) as LightId[];
export const isLight = (v: unknown): v is LightId => typeof v === 'string' && Object.hasOwn(LIGHTS, v);
export function setLight(app: App, id: LightId): void { app.prefs.light = id; app.prefsChanged(); app.sfx('click'); }
/** On to the next one, or back with `back`. */
export function turnLight(app: App, back = false): void { setLight(app, LIGHT_IDS[(LIGHT_IDS.indexOf(app.prefs.light) + (back ? LIGHT_IDS.length - 1 : 1)) % LIGHT_IDS.length]); }
/** What the key shows when it is opened: each light with a small sky of its own. */
export function lightCard(app: App, b: Binds, done: () => void): HTMLElement {
  return h('div', { class: 'paper overs' }, LIGHT_IDS.map(id => {
    const x = h('button', { class: 'over', onclick: () => { setLight(app, id); done(); } }, h('i', { class: `sky-of sky-of-${id}` }), h('span', null, h('b', null, LIGHTS[id].name), h('small', null, LIGHTS[id].blurb)));
    b.attr(x, 'aria-pressed', () => String(app.prefs.light === id)); return x;
  }), h('p', { class: 'note' }, 'This only changes how your zoo looks.'));
}
/** All four in a row, for a page of options or a postcard. */
export const lightRow = (b: Binds, get: () => LightId, set: (id: LightId) => void): HTMLElement => segmented(b, 'Light', LIGHT_IDS.map(v => ({ v, text: LIGHTS[v].short, title: LIGHTS[v].name })), get, set, 'seg-wrap');
