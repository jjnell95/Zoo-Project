// What the catalog and the tool card offer while a blueprint is being taken or is in hand, and the line above the library.
import type { App } from './app.ts';
import { segmented, h, type Binds } from './dom.ts';
import { icon } from './icons.ts';
import { btn, iconBtn } from './parts.ts';
import { PARTS } from './print-tool.ts';
import type { Tool } from './tools.ts';

/** Which of the four, by picture as well as by word. */
const choice = (b: Binds, get: () => (typeof PARTS)[number]['v'], set: (v: (typeof PARTS)[number]['v']) => void) => segmented(b, 'What to take', PARTS.map(p => ({ v: p.v, text: p.name, title: p.title })), get, set, 'print-parts');

export function printOptions(app: App, t: Tool, b: Binds): HTMLElement[] {
  const T = app.tools, o = T.opts;
  if (t.kind === 'copy') return [choice(b, () => o.part, v => { T.setOpts({ part: v }); app.sfx('click'); })];
  if (t.kind !== 'stamp') return [];
  const saved = t.id[0] === 's', example = t.id[0] === 'e', held = T.tool?.kind === 'stamp', flip = b.attr(btn('Flip', () => T.flip(), { icon: 'flip', title: 'Mirror it (F)' }), 'aria-pressed', () => String(o.flip)), out: HTMLElement[] = !held ? [] : [h('div', { class: 'print-turn' }, btn('Turn', () => T.rotate(1), { icon: 'turnRight', title: 'Turn it (R)' }), flip)];   // one that is still locked is only looked at, and can be kept, shared or thrown away all the same
  if (held && T.hand?.box) out.unshift(choice(b, () => T.hand?.part ?? 'all', v => { T.include(v); app.sfx('click'); }));
  if (!t.move) out.push(h('div', { class: 'print-keep' }, saved ? btn('Rename', () => app.blueprint('keep'), { icon: 'pencil' }) : btn('Save', () => app.blueprint('keep'), { icon: 'save', ...(example ? {} : { kind: 'main' }), title: example ? 'Keep a copy of your own in the library' : 'Keep it in your library' }), btn('Share', () => app.blueprint('share'), { icon: 'share', title: 'A code or a file for a friend, or for another zoo' }),
    saved && iconBtn('bin', 'Delete from the library', () => app.blueprint('drop'), 'sm')));
  return out;
}
/** The parts of the list: the two tools, what the player saved, and the examples under a line of their own. */
export const shelfOf = (key: string): 0 | 1 | 2 => (key.startsWith('bp:s') ? 1 : key.startsWith('bp:e') ? 2 : 0);
export const SHELVES = ['', 'Yours', 'Examples to build from'] as const;
/** Beside the two tools, a card that opens what somebody else has shared. */
export const codeCard = (app: App) => h('button', { class: 'it it-blueprints it-code', role: 'option', 'aria-selected': 'false', 'aria-label': 'Open a code', title: 'Read a blueprint from a code or a file', onclick: () => app.blueprint('open') }, h('span', { class: 'it-pic' }, icon('into', 'pic-ic')), h('span', { class: 'it-label' }, 'Open a code'), h('span', { class: 'it-c' }, 'Free'));
