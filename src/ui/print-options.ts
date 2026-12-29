// What the catalog and the tool card offer while a blueprint is being taken or is in hand, and the line above the library.
import { turnPrint } from '../sim/blueprint.ts';
import { tryExhibit } from '../sim/exhibit-trial.ts';
import { printKey } from './print-items.ts';
import type { App } from './app.ts';
import { segmented, h, type Binds } from './dom.ts';
import { icon } from './icons.ts';
import { btn, iconBtn } from './parts.ts';
import { PARTS } from './print-tool.ts';
import type { Tool } from './tools.ts';

/** Which of the four, by picture as well as by word. */
const choice = (b: Binds, get: () => (typeof PARTS)[number]['v'], set: (v: (typeof PARTS)[number]['v']) => void) => segmented(b, 'What to take', PARTS.map(p => ({ v: p.v, text: p.name, title: p.title })), get, set, 'print-parts');

export function joinFences(app:App,b:Binds){
  const tools=app.tools;
  return b.attr(btn('Join fences',()=>{tools.setOpts({join:!tools.opts.join});app.sfx('click');},
    {icon:'wall',cls:'join-walls',title:'Snap one tile to the next exhibit. Green panels stay. Gold panels upgrade for both groups.'}),
    'aria-pressed',()=>String(!!tools.opts.join));
}

export function printOptions(app: App, t: Tool, b: Binds): HTMLElement[] {
  const T = app.tools, o = T.opts;
  if (t.kind === 'copy') return [choice(b, () => o.part, v => { T.setOpts({ part: v }); app.sfx('click'); })];
  if (t.kind !== 'stamp') return [];
  const saved = t.id[0] === 's', example = t.id[0] === 'e', held = T.tool?.kind === 'stamp' && T.hand?.id === t.id, flip = b.attr(btn('Flip', () => T.flip(), { icon: 'flip', title: 'Mirror it (F)' }), 'aria-pressed', () => String(o.flip)), out: HTMLElement[] = !held ? [] : [h('div', { class: 'print-turn' }, btn('Turn', () => T.rotate(1), { icon: 'turnRight', title: 'Turn it (R)' }), flip)];   // one that is still locked is only looked at, and can be kept, shared or thrown away all the same
  if (held && T.hand?.box) out.unshift(choice(b, () => T.hand?.part ?? 'all', v => { T.include(v); app.sfx('click'); }));
  const hand = T.hand;
  if(held&&hand?.print.rooms.length){
    const join=joinFences(app,b);
    if(t.move||!hand.print.path.some(Boolean))out.push(join);
    else out.push(h('div',{class:'print-turn'},join,b.attr(btn('Share paths',()=>{
      T.setOpts({shareWalk:!o.shareWalk});app.sfx('click');
    },{icon:'path',cls:'join-walls',title:'Snap onto existing paths. Keep the paving, share seats and fit new signs nearby.'}),
      'aria-pressed',()=>String(!!o.shareWalk))));
  }
  if (held && !t.move && hand?.print.rooms.length === 1 && hand.print.rooms[0].species) {
    out.push(btn('Test habitat', () => {
      const print = turnPrint(hand.print, o.rot, o.flip);
      const trial = tryExhibit(app.sim(), print);
      if (typeof trial === 'string') { app.sfx('deny'); app.toast(trial); return; }
      // The tile is relative to this orientation. Pin into a separate copy
      // so neither the original in the library nor the copied zoo changes.
      app.testExhibit(trial, 'day', tile => {
        const copy = { ...print, rooms: [{ ...print.rooms[0], feedingSpot: tile }] };
        T.take({ id: 'ht' + printKey(copy), print: copy, called: copy.name, edits: app.sim().edits, adopt: hand.adopt });
        app.toast('Feeding spot set on your copy. Save it to keep it in the library.', 'good');
      });
    }, { icon: 'play', kind: 'main', cls: 'print-test', title: 'Watch the planned animals explore this copy before building it.' }));
  }
  if (!t.move) out.push(h('div', { class: 'print-keep' }, saved ? btn('Rename', () => app.blueprint('keep'), { icon: 'pencil' }) : btn('Save', () => app.blueprint('keep'), { icon: 'save', ...(example ? {} : { kind: 'main' }), title: example ? 'Keep a copy of your own in the library' : 'Keep it in your library' }), btn('Share', () => app.blueprint('share'), { icon: 'share', title: 'A code or a file for a friend, or for another zoo' }),
    saved && iconBtn('bin', 'Delete from the library', () => app.blueprint('drop'), 'sm')));
  return out;
}
/** Keep personal designs above both kinds of example. */
export const shelfOf = (key: string) => key.startsWith('bp:s') ? 1 : key.startsWith('bp:edistrict') ? 2 : key.startsWith('bp:e') ? 3 : 0;
export const SHELVES = ['', 'Yours', 'Districts with matching paths', 'Examples to build from'] as const;
/** Beside the two tools, a card that opens what somebody else has shared. */
export const codeCard = (app: App) => h('button', { class: 'it it-blueprints it-code', role: 'option', 'data-key':'open-code', tabindex:'-1', 'aria-selected': 'false', 'aria-label': 'Open a code', title: 'Read a blueprint from a code or a file', onclick: () => app.blueprint('open') }, h('span', { class: 'it-pic' }, icon('into', 'pic-ic')), h('span', { class: 'it-label' }, 'Open a code'), h('span', { class: 'it-c' }, 'Free'));
