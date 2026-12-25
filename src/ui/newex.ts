// The small box that pops up when a fence has been closed: a name to change if you like, and the way to the first animals. It never gets in the way.
import { h, fill } from './dom.ts';
import { icon } from './icons.ts';
import { btn, iconBtn } from './parts.ts';
import type { App } from './app.ts';

const STAY = 24;                                             // seconds, unless somebody is typing in it or pointing at it
export class NewExhibit {
  el = h('aside', { class: 'newex wood', hidden: true, 'aria-live': 'polite' }); private id = 0; private left = 0;
  constructor(private app: App) {}
  open(id: number) {
    const { app } = this, sim = app.sim(), e = sim.d.byId.exhibit(id); if (!e) return; this.id = id; this.left = STAY;
    const name = h('input', { type: 'text', maxlength: 32, value: e.name, autocomplete: 'off', spellcheck: 'false', 'aria-label': 'Name of the exhibit' }), save = () => { const v = name.value.trim(), now = sim.d.byId.exhibit(id); if (v && now && v !== now.name) app.run({ type: 'rename', ref: { type: 'exhibit', id }, name: v }, 'click'); };
    name.addEventListener('change', save); name.addEventListener('keydown', ev => { ev.stopPropagation(); if (ev.key === 'Enter') { save(); this.close(); } else if (ev.key === 'Escape') this.close(); });
    fill(this.el, h('header', { class: 'head' }, h('h2', { class: 'sign' }, e.tank ? 'A new tank!' : 'A new exhibit!'), iconBtn('close', 'Close', () => { app.sfx('close'); this.close(); }, 'head-b')),
      h('div', { class: 'paper' }, h('label', null, icon('pencil'), name), h('div', { class: 'btns' }, btn('Adopt animals', () => { save(); this.close(); app.sfx('open'); app.dock(e.tank ? 'ocean' : 'animals'); }, { kind: 'main', icon: 'paw' }), btn('What it needs', () => { save(); this.close(); app.sfx('open'); app.select({ type: 'exhibit', id }, 'good'); }, { icon: 'check' }), btn('Later', () => { save(); app.sfx('close'); this.close(); }))));
    this.el.hidden = false; app.sfx('good');
  }
  close(): boolean { const was = !this.el.hidden; this.el.hidden = true; this.id = 0; if (was && this.el.contains(document.activeElement)) (document.activeElement as HTMLElement).blur(); return was; }
  frame(dt: number) { if (!this.id || this.el.matches(':hover') || this.el.contains(document.activeElement)) return; this.left -= dt; if (this.left <= 0 || !this.app.sim().d.byId.exhibit(this.id)) this.close(); }
}
