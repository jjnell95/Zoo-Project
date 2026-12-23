// Everything that stops the zoo while it is open: menu, saves, settings, help, questions, and the last page of a scenario.
import { h, Binds, cameFrom, segmented, fill, type Child } from './dom.ts';
import { icon } from './icons.ts';
import { api } from './simapi.ts';
import { btn, iconBtn } from './parts.ts';
import type { App, Question } from './app.ts';
import type { SaveMeta, Speed } from '../core/game.ts';
import { SCENARIOS } from '../content/index.ts';
import type { ScenarioDef } from '../core/types.ts';
import { nextUp } from './order.ts';
import { ago, monthYear, months, num, money, plural } from './text.ts';

const SLOTS = 6, slotId = (i: number) => `slot-${i + 1}`;
const scenarioName = (id: string) => SCENARIOS.find(s => s.id === id)?.name ?? 'Free play';

export class Dialogs {
  private stack: { el: HTMLElement; back: HTMLElement | null; close: () => void; locked: boolean }[] = []; private held: Speed | null = null;
  constructor(private app: App) {}
  open() { return this.stack.length > 0; }

  /** Show a modal sheet. Returns its closer. The zoo waits while any is up. */
  show(title: string, make: (close: () => void) => Child, o: { cls?: string; onClose?: () => void; locked?: boolean } = {}): () => void {
    const game = this.app.game; if (!this.stack.length && this.app.playing() && this.held == null) { this.held = game.speed(); if (this.held) game.setSpeed(0); }
    let gone = false; const back = cameFrom();
    const close = () => { if (gone) return; gone = true; this.stack = this.stack.filter(s => s.el !== veil); veil.remove(); if (!this.stack.length && this.held != null) { if (this.app.playing()) game.setSpeed(this.held); this.held = null; } back?.focus({ preventScroll: true }); o.onClose?.(); };
    const body = h('div', { class: 'modal-body' }), head = h('header', { class: 'modal-head' }, h('h2', { id: 'mt' + this.stack.length }, title), !o.locked && iconBtn('close', 'Close', () => { this.app.sfx('close'); close(); }));
    const box = h('div', { class: `modal ${o.cls ?? ''}`, role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'mt' + this.stack.length, tabindex: '-1' }, head, body), veil = h('div', { class: 'veil', onpointerdown: (e: PointerEvent) => { if (e.target === veil && !o.locked) close(); } }, box);
    veil.addEventListener('keydown', e => { if (e.key !== 'Tab') return; const f = [...box.querySelectorAll<HTMLElement>('button,input,select,textarea,[tabindex="0"]')].filter(x => x.offsetParent && !(x as HTMLButtonElement).disabled); if (!f.length) return; const a = f[0], z = f[f.length - 1]; if (e.shiftKey && (document.activeElement === a || document.activeElement === box)) { z.focus(); e.preventDefault(); } else if (!e.shiftKey && document.activeElement === z) { a.focus(); e.preventDefault(); } });
    this.stack.push({ el: veil, back, close, locked: !!o.locked }); this.app.root.append(veil); fill(body, make(close)); (box.querySelector<HTMLElement>('[data-first]') ?? box).focus({ preventScroll: true });
    return close;
  }
  /** Escape. True when there was something to close. */
  back(): boolean { const t = this.stack[this.stack.length - 1]; if (!t) return false; if (!t.locked) { this.app.sfx('close'); t.close(); } return true; }
  closeAll() { for (const s of [...this.stack].reverse()) s.close(); }
  /** Forget the speed to go back to: the zoo underneath has been replaced. */
  release() { this.held = null; }

  ask(q: Question): Promise<boolean> {
    return new Promise(res => { let said = false; const close = this.show(q.title, () => [h('p', null, q.body), h('div', { class: 'btns end' }, btn(q.no ?? 'Cancel', () => close(), { kind: 'plain' }), btn(q.yes, () => { said = true; close(); }, { kind: q.danger ? 'warn' : 'main' }))], { cls: 'small', onClose: () => res(said) }); });
  }
  menu(toTitle: () => void) {
    const { app } = this; const item = (ic: Parameters<typeof icon>[0], name: string, f: () => void) => h('button', { class: 'menu-i', onclick: () => { app.sfx('click'); f(); } }, icon(ic), name);
    const close = this.show(app.sim().state.zooName, () => h('div', { class: 'menu-l' }, item('play', 'Back to the zoo', () => close()), item('save', 'Save', () => this.saves('save')), item('into', 'Load', () => this.saves('load')), item('gear', 'Settings', () => this.settings()), item('ask', 'How to play', () => this.help()), item('flag', 'The brief', () => this.brief()),
      item('out', 'Leave for the title page', async () => { if (await this.ask({ title: 'Leave the zoo?', body: 'It is saved as you go, and will be waiting under Continue.', yes: 'Leave' })) { this.closeAll(); toTitle(); } })), { cls: 'small menu' });
  }
  brief() {
    const s = this.app.sim().scenario; this.show(s.name, close => [h('p', { class: 'dim' }, s.place), h('p', { class: 'lead' }, s.brief), s.goals.length ? h('p', { class: 'lesson' }, h('b', null, 'What you will learn. '), s.lesson) : null, s.goals.length ? h('ul', { class: 'brief-goals' }, s.goals.map(g => h('li', null, icon('flag'), g.label))) : null, h('p', { class: 'dim' }, s.goals.length ? s.deadlineMonths ? `You have ${months(s.deadlineMonths)}.` : 'Take as long as you like.' : 'There is nobody to answer to.'), h('div', { class: 'btns end' }, btn(this.app.sim().state.tick ? 'Back to the zoo' : 'Open the gate', close, { kind: 'main' }))], { cls: 'small' });
  }

  /* ---- saves ---- */
  saves(mode: 'save' | 'load', loaded?: () => void) {
    const { app } = this, game = app.game;
    const close = this.show(mode === 'save' ? 'Save' : 'Load', () => {
      const list = h('div', { class: 'slots' }, h('p', { class: 'empty' }, 'Looking for saved zoos.')), codeBox = h('div', { class: 'code' }), note = h('p', { class: 'form-note', role: 'status' });
      const line = (m: SaveMeta | undefined, slot: string, n: string) => {
        const main = h('button', { class: `slot ${m ? '' : 'slot-none'}`, onclick: async () => {
          if (mode === 'load') { if (m) await load(() => game.load(slot)); return; }
          if (m && !await this.ask({ title: `Replace ${m.zooName}?`, body: `Slot ${n} holds ${m.zooName}, ${m.label}.`, yes: 'Replace it' })) return;
          const r = await game.save(slot); app.sfx(r.ok ? 'good' : 'deny'); note.textContent = r.ok ? `Saved in slot ${n}.` : r.reason ?? 'It could not be saved here.'; await draw();
        } }, m?.thumb ? h('img', { src: m.thumb, alt: '' }) : h('span', { class: 'slot-n' }, n), h('span', null, h('b', null, m ? m.zooName : 'Empty'), h('small', null, m ? `${scenarioName(m.scenario)}, ${m.label}` : 'Save here')), m && h('small', { class: 'slot-w' }, ago(m.when, Date.now()), m.where === 'account' ? h('i', null, 'In your account') : null));
        return h('div', { class: 'slot-row' }, main, m && iconBtn('bin', `Throw away ${m.zooName}, ${m.label}`, async () => { if (await this.ask({ title: `Throw away ${m.zooName}?`, body: `${m.label}. There is no way to get it back.`, yes: 'Throw it away', danger: true })) { await game.erase(slot); app.sfx('demolish'); await draw(); } }));
      };
      const draw = async () => {
        let all: SaveMeta[] = []; try { all = await game.saves(); } catch { note.textContent = 'Saved zoos could not be read in this browser.'; }
        const auto = all.filter(s => s.auto), other = all.filter(s => !s.auto && !/^slot-[1-6]$/.test(s.slot));
        const slots = Array.from({ length: SLOTS }, (_, i) => ({ m: all.find(s => s.slot === slotId(i)), n: String(i + 1) })).filter(s => mode === 'save' || s.m).map(s => line(s.m, slotId(Number(s.n) - 1), s.n));
        fill(list, mode === 'load' && !all.length ? h('p', { class: 'empty' }, 'No zoos are saved in this browser yet. If you kept a zoo code, open it below.') : null, mode === 'load' && auto.length ? [h('h3', null, 'Saved automatically'), auto.map(m => line(m, m.slot, ''))] : null, slots.length || other.length ? h('h3', null, mode === 'load' ? 'Saved by you' : 'Pick a slot') : null, slots, other.map(m => line(m, m.slot, '')));
      };
      const load = async (f: () => Promise<{ ok: boolean; reason?: string }>) => { note.textContent = 'Opening.'; this.release(); const r = await f(); if (r.ok) { loaded?.(); this.closeAll(); app.sfx('open'); } else { app.sfx('deny'); note.textContent = r.reason ?? 'That could not be opened.'; } };
      const area = h('textarea', { rows: 4, 'aria-label': 'Zoo code', spellcheck: 'false', placeholder: 'Paste a code that begins with MM1.' });
      const importer = () => fill(codeBox, h('p', null, 'A zoo code holds a whole zoo as text. Paste one to open it.'), area, h('div', { class: 'btns' }, btn('Open this code', () => { const v = area.value.trim(); if (v) void load(() => game.importCode(v)); else note.textContent = 'Paste a code first.'; }, { kind: 'main' })));
      const exporter = async () => { fill(codeBox, h('p', null, 'Packing the zoo.')); let code = ''; try { code = await game.exportCode(); } catch { /* reported below */ } if (!code) { fill(codeBox, h('p', null, 'This zoo could not be packed.')); return; } const out = h('textarea', { rows: 4, readonly: true, 'aria-label': 'Zoo code', spellcheck: 'false', onfocus: () => out.select() }); out.value = code;
        fill(codeBox, h('p', null, 'Copy all of this and keep it somewhere safe. It opens in any browser.'), out, h('div', { class: 'btns' }, btn('Copy', async () => { out.focus(); out.select(); let ok = false; try { ok = document.execCommand('copy'); } catch { /* refused: ask the clipboard itself */ } if (!ok) try { await navigator.clipboard.writeText(code); ok = true; } catch { /* the text stays selected */ } note.textContent = ok ? 'Copied.' : 'Selected. Copy it with your keyboard.'; }, { kind: 'main' }), game.download && btn('Download', async () => { const ok = await game.download!(`${(app.sim().state.zooName || 'zoo').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.zoo.txt`, code); note.textContent = ok ? 'Downloaded.' : 'The download was refused here. Copy the code instead.'; }, { icon: 'into' }))); codeBox.scrollIntoView({ block: 'nearest' }); };
      void draw(); return [list, note, h('div', { class: 'btns' }, mode === 'save' ? btn('Export as a code', () => void exporter(), { icon: 'out' }) : btn('Open a zoo code', importer, { icon: 'into' })), codeBox];
    }, { cls: 'wide' }); void close;
  }

  /* ---- settings ---- */
  settings() {
    const { app } = this, p = app.prefs, b = new Binds();
    const slide = (name: string, get: () => number, set: (v: number) => void) => { const out = h('output', null, `${Math.round(get() * 100)}%`), i = h('input', { type: 'range', min: 0, max: 100, step: 5, value: Math.round(get() * 100), oninput: () => { set(Number(i.value) / 100); out.textContent = `${i.value}%`; app.prefsChanged(); }, onchange: () => app.sfx('click') }); return h('label', { class: 'field range' }, h('span', null, name), i, out); };
    const flip = (name: string, note: string, get: () => boolean, set: (v: boolean) => void) => { const i = h('input', { type: 'checkbox', onchange: () => { set(i.checked); app.prefsChanged(); app.sfx('click'); } }); i.checked = get(); return h('label', { class: 'tick' }, i, h('i', { 'aria-hidden': 'true' }, icon('check')), h('span', null, name), h('small', null, note)); };
    this.show('Settings', () => h('div', { class: 'settings' }, slide('Music', () => p.music, v => { p.music = v; }), slide('Effects', () => p.effects, v => { p.effects = v; }),
      h('div', { class: 'field' }, h('span', null, 'Picture'), segmented(b, 'Picture', [{ v: 'high' as const, text: 'Full' }, { v: 'low' as const, text: 'Light, for slower machines' }], () => p.quality, v => { p.quality = v; app.prefsChanged(); })),
      h('div', { class: 'field' }, h('span', null, 'Lettering'), segmented(b, 'Lettering', [{ v: 'normal' as const, text: 'Normal' }, { v: 'large' as const, text: 'Large' }], () => p.size, v => { p.size = v; app.prefsChanged(); })),
      flip('Overheard remarks', 'Speech bubbles over visitors now and then.', () => p.thoughts, v => { p.thoughts = v; }), flip('First-day tour', 'Tips along the way in The First Yard.', () => !p.coachDone, v => { p.coachDone = !v; }), flip('Less motion', 'Panels appear without sliding, and nothing pulses.', () => p.still, v => { p.still = v; })), { cls: 'small' });
  }

  /* ---- help ---- */
  help() {
    const k = (keys: string, what: string) => h('div', { class: 'key' }, h('span', null, keys.split(' ').map(x => h('kbd', null, x))), h('span', null, what));
    this.show('How to play', () => h('div', { class: 'help' },
      h('div', { class: 'help-idea' }, h('p', { class: 'lead' }, 'Animals need to be able to hide. Visitors pay to see them. Your job is the ground in between.'),
        h('p', null, 'Every animal has a flight distance. People inside it press on the animal; planting, screens and moats take the pressure off. Every yard is judged twice, on how calm its animals are and how well they are seen. Click a yard to see where it stands.'),
        h('h3', null, 'A yard in five steps'), h('ol', null, ['Put a fence round a yard.', 'Give it the ground and plants the species comes from, thickest at the back.', 'Bring in a pair. The forecast tells you what is missing before you pay.', 'Lay a path along one side, not all four.', 'Hire a keeper, or nobody gets fed.'].map(x => h('li', null, x)))),
      h('div', null, h('h3', null, 'With a mouse'), k('Drag', 'Move the view, or use the tool in hand'), k('Space Drag', 'Move the view with a tool in hand'), k('Right-drag', 'The same. So does the middle button'), k('Wheel', 'Closer, farther'), k('Right-click', 'Put the tool away'), k('Shift-click', 'Place it, and keep the tool for another'),
        h('h3', null, 'With a finger'), k('One', 'Move the view, or use the tool'), k('Two', 'Move and zoom, tool in hand or not'), k('Tap', 'Look closer. Placed things wait for a yes'),
        h('h3', null, 'With keys'), k('W A S D', 'Move the view, or use the arrows'), k('Q E', 'Turn the view'), k('\u2190 \u2191 \u2192 \u2193', 'With a tool in hand, move it a tile. Shift goes five'), k('Enter', 'Put it down, or start a run and end it'), k('R', 'Turn a building'), k('Space', 'Pause. Held down, it lets a drag move the view'), k('1 2 3', 'Speed'), k('O', 'Next overlay'), k('G', 'Grid'), k('M', 'Map'), k('X', 'Clear'), k('Ctrl Z', 'Undo building. Animals and staff stay'), k('Esc', 'Step back'), k('?', 'This page'))), { cls: 'wide' });
  }

  /* ---- the end of a scenario ---- */
  outcome(won: boolean, toTitle: (next?: ScenarioDef) => void) {
    const app = this.app, sim = app.sim(), s = sim.state, c = sim.scenario, took = api.calendar(sim).monthsElapsed, next = nextUp(app.game.medals(), c.id);
    const date = monthYear(s.startMonth, s.startYear, took), photo = won ? app.game.view.snapshot() : '';
    const line = (n: string, w: string) => h('div', null, h('strong', null, n), h('span', null, w));
    const close = this.show(won ? 'The board is delighted' : 'The board has met', () => [photo && h('figure', { class: 'photo' }, h('img', { src: photo, alt: '' }), h('figcaption', null, `${s.zooName}, ${date}`)), h('p', { class: 'lead' }, won ? `${c.name} is done, in ${months(Math.max(1, took))}. ${next ? `There is a letter on your desk from ${next.place}.` : 'There is nobody left to impress.'}` : c.deadlineMonths && took >= c.deadlineMonths ? 'Time is up, and the goals are not met. They were kind about it.' : 'The bank will not carry the zoo any longer. The animals are going to good homes.'),
      h('div', { class: 'out-n' }, line(num(s.counters.guestsTotal), 'visitors'), line(num(s.rating), 'rating'), line(num(s.animals.length), 'animals'), line(money(s.money), 'in the bank')),
      won ? null : h('p', { class: 'dim' }, `${plural(s.goalsDone.filter(Boolean).length, 'goal')} met of ${c.goals.length}. You may stay on and put it right, but it will not count.`),
      h('div', { class: 'btns end' }, btn('Title page', () => { close(); toTitle(); }), btn(won ? 'Keep building' : 'Stay on', () => { app.run({ type: 'continue' }, 'open'); close(); }, { kind: won && next ? 'plain' : 'main' }), won && next && btn(`Next: ${next.name}`, () => { close(); toTitle(next); }, { kind: 'main' }))], { cls: `outcome ${won ? 'won' : 'lost'}`, locked: true });
  }
}
