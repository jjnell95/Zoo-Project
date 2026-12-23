// Pictures of scenarios and maps, taken with the game's own engine (tools/pictures.mjs), and the small signs that go with them.
import { h } from './dom.ts';
import { icon, type IconId } from './icons.ts';
import { PICTURES } from './pictures/index.ts';
import { DIFFICULTY, FREE_MAPS } from '../content/index.ts';
import type { ScenarioDef } from '../core/types.ts';

export const shotOf = (id: string) => h('img', { class: 'shot', src: PICTURES[id] ?? '', alt: '', draggable: 'false', decoding: 'async' });
/** The picture that belongs to a game: its scenario's, or its map's. Null when there is none. */
export function shotFor(s: Pick<ScenarioDef, 'id' | 'name' | 'place'>): HTMLElement | null { const m = FREE_MAPS.find(f => f.name === s.place || f.name === s.name), id = PICTURES[s.id] ? s.id : m ? `map-${m.id}` : ''; return PICTURES[id] ? shotOf(id) : null; }
/** Difficulty in paw prints. */
export const paws = (n: number) => h('span', { class: 'paws', role: 'img', 'aria-label': `${DIFFICULTY[n]}, ${n} of 5` }, [1, 2, 3, 4, 5].map(i => icon('paw', i <= n ? 'on' : '')));
export const fact = (ic: IconId, what: string, value: string) => h('div', null, icon(ic), h('span', null, h('small', null, what), h('b', null, value)));
