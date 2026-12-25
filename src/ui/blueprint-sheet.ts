// The sheets of the blueprint library: a name for a new one, the code and the file to share one, and a place to open what somebody else has shared.
import type { Blueprint } from '../core/blueprint.ts';
import { printCost, printUpkeep, turnPrint } from '../sim/blueprint.ts';
import { MAX_CODE, printCode, readPrintCode } from '../sim/blueprint-code.ts';
import { cleanName } from '../sim/sim-core.ts';
import type { App } from './app.ts';
import type { Dialogs } from './dialogs.ts';
import { contents, dropPrint, keepPrint, nameFor, printFile, renamePrint, savedPrints } from './blueprints.ts';
import { researchName } from './catalogue.ts';
import { fill, h } from './dom.ts';
import { btn } from './parts.ts';
import { printLock } from './print-items.ts';
import { money } from './text.ts';

/** The design, its size and price, and what it still needs in this zoo. */
function facts(app: App, p: Blueprint): HTMLElement {
  const sim = app.sim(), lock = printLock(sim, p, researchName), upkeep = printUpkeep(p), fact = (name: string, text: string) => h('div', null, h('dt', null, name), h('dd', null, text));
  return h('div', { class: 'print-card' }, app.design(p, 'huge'), h('dl', null, fact('Size', `${p.w} by ${p.h} tiles`), fact('In it', contents(p)), fact('Price', sim.state.freeBuild ? 'Free here' : `About ${money(printCost(p))}`), upkeep ? fact('Upkeep', `${money(upkeep)} a month`) : null, lock ? fact('Needs', lock) : null));
}
/** The blueprint in hand, the way it is held. */
const inHand = (app: App): Blueprint | null => { const { hand, opts } = app.tools; return hand && turnPrint(hand.print, opts.rot, opts.flip); };

export function blueprintSheet(app: App, dialogs: Dialogs, what: 'keep' | 'share' | 'open' | 'drop'): void {
  if (what === 'open') { openSheet(app, dialogs); return; } const print = inHand(app), id = app.tools.hand!.id, saved = id[0] === 's' ? savedPrints().find(e => `s${e.id}` === id) : undefined; if (!print) return;
  if (what === 'drop') { if (saved) void app.ask({ title: 'Delete this blueprint?', body: `“${saved.print.name}” will leave your library. What you have built from it stays.`, yes: 'Delete', danger: true }).then(yes => { if (!yes) return; app.tools.set(null); const no = dropPrint(saved.id); app.sfx(no ? 'deny' : 'demolish'); if (no) app.toast(no, 'bad'); app.dock('blueprints'); }); return; }
  app.sfx('open');
  if (what === 'keep') dialogs.show(saved ? 'Rename blueprint' : 'Save blueprint', close => {
    const note = h('p', { class: 'form-note', role: 'status' }), input = h('input', { type: 'text', maxlength: 40, 'aria-label': 'Name', spellcheck: 'false', autocomplete: 'off', value: saved?.print.name ?? nameFor(print, app.tools.hand?.called ?? (id[0] === 'e' ? print.name : undefined)), 'data-first': true });
    const done = () => {
      const name = cleanName(input.value); if (!name) { note.textContent = 'Give it a name first.'; input.focus(); return; }
      const made = saved ? renamePrint(saved.id, name) || saved : keepPrint(print, name); if (typeof made === 'string') { app.sfx('deny'); note.textContent = made; return; }
      close(); app.sfx('good'); app.dock('blueprints', `bp:s${made.id}`); app.toast(saved ? `Now called ${name}.` : `${name} is in your library.`, 'good');
    };
    input.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); done(); } }); queueMicrotask(() => input.select());
    return [facts(app, print), h('label', { class: 'field print-name' }, h('span', null, 'Name'), input), note, h('div', { class: 'btns end' }, btn('Cancel', close), btn('Save', done, { kind: 'main', icon: 'check' }))];
  }, { cls: 'print-sheet' });
  else dialogs.show('Share blueprint', () => {
    const name = print.name || nameFor(print, app.tools.hand?.called), code = printCode({ ...print, name }), note = h('p', { class: 'form-note', role: 'status' }), out = h('textarea', { rows: 4, readonly: true, 'aria-label': 'Blueprint code', spellcheck: 'false', onfocus: () => out.select() }); out.value = code;
    const copy = async () => { out.focus(); out.select(); let ok = false; try { ok = document.execCommand('copy'); } catch { /* ask the clipboard itself */ } if (!ok) try { await navigator.clipboard.writeText(code); ok = true; } catch { /* the text stays selected */ } note.textContent = ok ? 'Copied. Paste it anywhere.' : 'Selected. Copy it with your keyboard.'; };
    const file = async () => {
      const as = printFile(name); try { if (app.game.download) { if (!await app.game.download(as, code)) throw new Error(); } else { const url = URL.createObjectURL(new Blob([code], { type: 'text/plain' })); h('a', { download: as, href: url }).click(); setTimeout(() => URL.revokeObjectURL(url), 30000); } note.textContent = `Check your downloads for ${as}.`; } catch { note.textContent = 'The file could not be saved here. Copy the code instead.'; }
    };
    return [facts(app, print), h('p', null, 'Anybody can open this code in their own zoo.'), out, note, h('div', { class: 'btns end' }, btn('Save as a file', () => void file(), { icon: 'save' }), btn('Copy the code', () => void copy(), { kind: 'main', icon: 'copy' }))];
  }, { cls: 'print-sheet' });
}

function openSheet(app: App, dialogs: Dialogs): void {
  app.sfx('open');
  dialogs.show('Open a blueprint', close => {
    let found: Blueprint | null = null; const note = h('p', { class: 'form-note', role: 'status' }, 'It goes into your library, and into your hand.'), show = h('div', { class: 'print-found' });
    const area = h('textarea', { rows: 4, 'aria-label': 'Blueprint code', spellcheck: 'false', placeholder: 'Paste a code here. It begins with ZB1.', 'data-first': true, oninput: () => look(area.value) }), yes = btn('Open it', () => take(), { kind: 'main', icon: 'check' }); yes.disabled = true;
    const look = (text: string) => { const p = text.trim() ? readPrintCode(text) : null; found = p && typeof p !== 'string' ? p : null; yes.disabled = !found; fill(show, found && [h('h3', null, found.name), facts(app, found)]); note.classList.toggle('bad', typeof p === 'string'); note.textContent = typeof p === 'string' ? p : found ? 'Here it is.' : 'It goes into your library, and into your hand.'; };
    const take = () => { if (!found) return; const made = keepPrint(found, found.name); if (typeof made === 'string') { app.sfx('deny'); note.textContent = made; return; } close(); app.sfx('good'); app.dock('blueprints', `bp:s${made.id}`); };
    const picker = h('input', { type: 'file', accept: '.txt,text/plain', hidden: true, 'aria-label': 'Choose a blueprint file' });
    picker.addEventListener('change', async () => { const file = picker.files?.[0]; picker.value = ''; if (!file) return; let text = ''; if (file.size <= MAX_CODE) try { text = await file.text(); } catch { /* reads as nothing */ } if (!area.isConnected) return; area.value = text.slice(0, MAX_CODE); look(text || 'x'); if (!found) app.sfx('deny'); });
    return [area, picker, note, show, h('div', { class: 'btns end' }, btn('Choose a file', () => picker.click(), { icon: 'into' }), yes)];
  }, { cls: 'print-sheet' });
}
