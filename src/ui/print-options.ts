// What the catalog and the tool card offer while a blueprint is being taken or is in hand, and the line above the library.
import type { App } from './app.ts';
import { segmented, h, type Binds } from './dom.ts';
import { savedPrints } from './blueprints.ts';
import { btn, iconBtn } from './parts.ts';
import { PARTS } from './print-tool.ts';
import type { Tool } from './tools.ts';
import { plural } from './text.ts';

/** Which of the four, by picture as well as by word. */
const choice = (b: Binds, get: () => (typeof PARTS)[number]['v'], set: (v: (typeof PARTS)[number]['v']) => void) => segmented(b, 'What to take', PARTS.map(p => ({ v: p.v, text: p.v === 'built' ? 'Paths' : p.v === 'all' ? 'All' : p.name, title: `${p.name}. ${p.title}` })), get, set, 'print-parts');

export function printOptions(app: App, t: Tool, b: Binds): HTMLElement[] {
  const T = app.tools, o = T.opts;
  if (t.kind === 'copy') return [choice(b, () => o.part, v => { T.setOpts({ part: v }); app.sfx('click'); })];
  if (t.kind !== 'stamp') return [];
  const saved = t.id[0] === 's', flip = b.attr(btn('Flip', () => T.flip(), { icon: 'flip', title: 'Mirror it (F)' }), 'aria-pressed', () => String(o.flip)), out: HTMLElement[] = [h('div', { class: 'print-turn' }, btn('Turn', () => T.rotate(1), { icon: 'turnRight', title: 'Turn it (R)' }), flip)];
  if (T.hand?.box) out.unshift(choice(b, () => T.hand?.part ?? 'all', v => { T.include(v); app.sfx('click'); }));
  if (!t.move) out.push(h('div', { class: 'print-keep' }, saved ? btn('Rename', () => app.blueprint('keep'), { icon: 'pencil' }) : btn('Save', () => app.blueprint('keep'), { icon: 'save', kind: 'main', title: 'Keep it in your library' }), btn('Share', () => app.blueprint('share'), { icon: 'share', title: 'A code or a file for a friend, or for another zoo' }),
    saved && iconBtn('bin', 'Delete from the library', () => app.blueprint('drop'), 'sm')));
  return out;
}
export const shelfLine = (app: App) => { const n = savedPrints().length; return [h('span', null, n ? plural(n, 'saved blueprint') : 'Nothing saved yet'), btn('Open a code', () => app.blueprint('open'), { icon: 'into', title: 'Read a blueprint from a code or a file' })]; };
