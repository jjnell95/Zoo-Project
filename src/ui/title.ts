// The front of the box: the sign among the animals and the big wooden buttons. Then the scenarios and the freeform maps, both chosen by picture.
import { h, Binds, segmented, fill, type Child } from './dom.ts';
import { icon, type IconId } from './icons.ts';
import { btn, iconBtn } from './parts.ts';
import { logo } from './logo.ts';
import { fact, paws, shotOf } from './shots.ts';
import type { App } from './app.ts';
import type { Dialogs } from './dialogs.ts';
import type { ScenarioDef, SpeciesId } from '../core/types.ts';
import type { NewGame, SaveMeta } from '../core/game.ts';
import { NAME, TAGLINE } from '../core/brand.ts';
import { DIFFICULTY, FREE_MAPS, SCENARIOS, SPECIES, freeMap, type FreeMap } from '../content/index.ts';
import { money, months } from './text.ts';
import { nextUp } from './order.ts';

/** "Maple Park" becomes "Maple Park Zoo", and so does "Maple Park, Wisconsin". */
export const defaultName = (place: string) => { const p = place.split(',')[0].trim(); return /\bzoo\b/i.test(p) ? p : `${p} Zoo`; };
/** Any text makes a seed. Numbers are used as they are. */
export function seedFrom(text: string): number { const t = text.trim(); if (/^\d{1,9}$/.test(t)) return Number(t); let x = 2166136261; for (const c of t) x = Math.imul(x ^ c.codePointAt(0)!, 16777619); return (x >>> 0) % 1_000_000_000; }
/** What a freeform zoo may start with, as the sim counts it. 0 is no limit. */
export const PURSES = [5000, 10000, 25000, 50000, 0] as const;
const SIZES = [{ v: 0, text: 'As shown' }, { v: 40, text: 'Small' }, { v: 56, text: 'Medium' }, { v: 72, text: 'Large' }];
const CLIME = { temperate: 'Warm summers, cool winters', continental: 'Cold, snowy winters', arid: 'Hot and dry', tropical: 'Hot all year', coastal: 'Mild sea air' } as const;
interface Form { map: FreeMap; name: string; money: number; all: boolean; pair: boolean; size: number; seed: string }

export class Title {
  el: HTMLElement; private page: HTMLElement; private form: Form = { map: FREE_MAPS[0], name: '', money: 10000, all: false, pair: true, size: 0, seed: '' };
  constructor(private app: App, private dialogs: Dialogs, private begin: (n: NewGame, read?: boolean) => void, private onLoad: () => void) {
    this.page = h('main', { class: 'title-page' }); this.el = h('div', { class: 'front' }, h('div', { class: 'scene', 'aria-hidden': 'true' }), this.page);
    const front = () => (this.el.classList.contains('live') ? app.game.front : undefined);
    this.el.addEventListener('pointermove', e => front()?.point(e.clientX, e.clientY));
    // Touch an animal and it answers.
    this.el.addEventListener('pointerdown', e => { if (e.target !== this.page && e.target !== this.el) return; const s = front()?.poke(e.clientX, e.clientY); if (s) app.sfx('animal', { species: s }); });
  }
  /** The front page, or straight to one scenario. */
  show(pick?: ScenarioDef) { this.el.hidden = false; this.app.game.front?.show(true); this.home(); if (pick) this.scenarios(pick); }
  hide() { this.el.hidden = true; this.app.game.front?.show(false); fill(this.page); }
  /** The still picture gives way as soon as the living one is up. */
  frame(_dt: number) { this.el.classList.toggle('live', !!this.app.game.front?.ready()); }
  /** Escape goes up a page. */
  back(): boolean { if (this.page.classList.contains('home')) return false; this.home(); return true; }

  private home() {
    const { app } = this, medals = app.game.medals(), done = SCENARIOS.filter(s => medals[s.id]).length;
    const plank = (ic: IconId, name: string, f: () => void, cls = '', sub = '') => h('button', { class: `plank ${cls}`, onclick: () => { app.sfx('click'); f(); } }, icon(ic), h('span', null, h('b', null, name), sub && h('small', null, sub)));
    const again = h('div', { class: 'again' }), sign = h('div', { class: 'title-sign' }); sign.innerHTML = logo(NAME, TAGLINE); sign.setAttribute('aria-hidden', 'true');
    const learn = plank('ask', 'Tutorial', () => this.tutorial(), 'main');
    this.page.className = 'title-page home';
    fill(this.page, h('h1', { class: 'sr' }, NAME), sign, h('nav', { class: 'planks', 'aria-label': 'Main menu' }, again, learn, plank('flag', 'Scenarios', () => this.scenarios(), '', done ? `${done} of ${SCENARIOS.length} won` : ''), plank('leaf', 'Freeform', () => this.freeform()), plank('into', 'Load game', () => this.dialogs.saves('load', this.onLoad)), plank('sliders', 'Options', () => app.settings())));
    void app.game.saves().then(all => { const m = [...all].sort((a, b) => b.when - a.when)[0]; if (!m || !again.isConnected) return; learn.classList.remove('main'); fill(again, plank('play', 'Continue', () => void this.resume(m), 'main', `${m.zooName}, ${m.label}`)); this.page.classList.add('has-save'); }, () => { /* no storage: nothing to go back to */ });
  }
  private tutorial() { const { app } = this, s = SCENARIOS[0]; app.prefs.coachDone = false; app.prefsChanged(); this.begin({ scenario: s, zooName: defaultName(s.place) }); }
  private async resume(m: SaveMeta) { this.dialogs.release(); const r = await this.app.game.load(m.slot); if (r.ok) this.onLoad(); else this.app.toast(r.reason ?? 'That zoo could not be opened.', 'bad'); }
  /** A wooden board with a page on it. */
  private board(name: string, ...kids: Child[]) {
    this.page.className = 'title-page inner'; fill(this.page, h('div', { class: 'title-board wood' }, h('header', { class: 'head' }, iconBtn('left', 'Back to the main menu', () => { this.app.sfx('close'); this.home(); }, 'head-b'), h('h2', { class: 'sign' }, name)), h('div', { class: 'board-body paper' }, ...kids)));
  }
  private nameField(value: string, go: () => void, note: (v: string) => void = () => {}) { const x = h('input', { type: 'text', maxlength: 32, value, autocomplete: 'off', spellcheck: 'false', 'aria-label': 'Zoo name', oninput: () => note(x.value) }); x.addEventListener('keydown', e => { if (e.key === 'Enter') go(); }); return x; }

  private scenarios(pick?: ScenarioDef) {
    const { app } = this, medals = app.game.medals(), cards = new Map<string, HTMLElement>(), detail = h('div', { class: 'pick-detail' }), next = nextUp(medals), wrap = h('div', { class: 'chooser' });
    const open = (s: ScenarioDef, user: boolean) => {
      for (const [id, c] of cards) c.setAttribute('aria-pressed', String(id === s.id)); if (user) wrap.classList.add('picked');
      const start = () => { app.sfx('open'); this.begin({ scenario: s, zooName: name.value.trim() || defaultName(s.place) }, true); }, name = this.nameField(defaultName(s.place), start);
      fill(detail, h('div', { class: 'pick-scroll' }, h('figure', { class: 'big-shot' }, shotOf(s.id), medals[s.id] ? h('figcaption', { class: 'won' }, icon('check'), `Won in ${months(medals[s.id])}`) : null),
        h('h3', null, s.name), h('p', { class: 'pick-line' }, paws(s.difficulty), h('b', null, DIFFICULTY[s.difficulty]), h('span', null, s.place)), h('p', { class: 'lead' }, s.brief),
        h('h4', null, 'Goals'), h('ul', { class: 'brief-goals' }, s.goals.map(g => h('li', null, icon('flag'), h('span', null, g.label)))),
        h('div', { class: 'pick-facts' }, fact('coin', 'You start with', money(s.money)), s.loan ? fact('ticket', 'You owe', money(s.loan)) : null, fact('calendar', 'Time', s.deadlineMonths ? months(s.deadlineMonths) : 'No limit'))),
      h('div', { class: 'pick-go' }, btn('All scenarios', () => wrap.classList.remove('picked'), { icon: 'left', cls: 'pick-back' }), h('label', { class: 'field' }, h('span', null, 'Zoo name'), name), btn('Play', start, { kind: 'main', cls: 'go', icon: 'play' }))); detail.firstElementChild!.scrollTop = 0;
    };
    const list = h('div', { class: 'cards' }, SCENARIOS.map(s => { const x = h('button', { class: 'mapcard', onclick: () => { app.sfx('click'); open(s, true); }, ondblclick: () => detail.querySelector<HTMLElement>('.go')?.click() }, h('span', { class: 'card-pic' }, shotOf(s.id), medals[s.id] ? h('i', { class: 'tick-off', title: 'Won' }, icon('check')) : s === next ? h('i', { class: 'try' }, done(medals) ? 'Next' : 'Start here') : null), h('b', null, s.name), h('span', { class: 'card-foot' }, paws(s.difficulty), h('small', null, DIFFICULTY[s.difficulty]))); cards.set(s.id, x); return x; }));
    wrap.append(list, detail); this.board('Scenarios', wrap); const first = pick ?? next ?? SCENARIOS[0]; open(first, !!pick); cards.get(first.id)?.scrollIntoView({ block: 'nearest' });
  }

  private freeform() {
    const { app, form: f } = this, b = new Binds(), wrap = h('div', { class: 'chooser free' }), own = () => f.name.trim() || defaultName(f.map.name);
    const start = () => { app.sfx('open'); const s = freeMap(f.map, f.pair); this.begin({ scenario: s, zooName: own(), size: f.size ? [f.size, f.size] : f.map.size, climate: f.map.climate, money: f.money || 50000, seed: f.seed.trim() ? seedFrom(f.seed) : f.map.seed, freeBuild: !f.money, allResearch: f.all }); };
    const name = this.nameField(own(), start, v => { f.name = v; }), seed = h('input', { type: 'text', maxlength: 24, value: f.seed, placeholder: 'As shown', autocomplete: 'off', spellcheck: 'false', oninput: () => { f.seed = seed.value; } });
    const field = (label: string, ...x: Child[]) => h('div', { class: 'field' }, h('span', null, label), ...x), who = () => `Start with some ${plural(f.map.starters)}`, whoText = h('span');
    b.text(whoText, who); const pair = h('input', { type: 'checkbox', onchange: () => { f.pair = pair.checked; app.sfx('click'); } }); pair.checked = f.pair;
    const cards = h('div', { class: 'cards' }, FREE_MAPS.map(m => { const x = h('button', { class: 'mapcard', onclick: () => { app.sfx('click'); f.map = m; if (!f.name.trim()) name.value = defaultName(m.name); wrap.classList.add('picked'); b.update(); } }, h('span', { class: 'card-pic' }, shotOf(`map-${m.id}`)), h('b', null, m.name)); b.attr(x, 'aria-pressed', () => String(f.map === m)); return x; }));
    const sizeOf = () => { const [w] = f.size ? [f.size] : f.map.size; return w <= 44 ? 'Small' : w <= 56 ? 'Medium' : 'Large'; };
    const detail = h('div', { class: 'pick-detail' }, h('div', { class: 'pick-scroll' }, b.swap(h('figure', { class: 'big-shot' }), () => f.map.id, () => shotOf(`map-${f.map.id}`)), b.text(h('h3'), () => f.map.name), b.text(h('p', { class: 'lead' }), () => f.map.blurb), b.text(h('p', { class: 'dim' }), () => `${sizeOf()} map. ${CLIME[f.map.climate]}.`),
      field('Money', segmented(b, 'Money', PURSES.map(v => ({ v, text: v ? money(v) : 'Unlimited' })), () => f.money, v => { f.money = v; })),
      field('Animals', segmented(b, 'Animals', [{ v: false, text: 'Unlock with research' }, { v: true, text: 'All unlocked' }], () => f.all, v => { f.all = v; })),
      h('label', { class: 'tick' }, pair, h('i', { 'aria-hidden': 'true' }, icon('check')), whoText),
      h('details', { class: 'more-opts' }, h('summary', null, 'More options'), field('Map size', segmented(b, 'Map size', SIZES, () => f.size, v => { f.size = v; })), h('label', { class: 'field' }, h('span', null, 'Map code'), seed, h('small', null, 'Any word or number. The same code always makes the same map.')))),
    h('div', { class: 'pick-go' }, btn('All maps', () => wrap.classList.remove('picked'), { icon: 'left', cls: 'pick-back' }), h('label', { class: 'field' }, h('span', null, 'Zoo name'), name), btn('Play', start, { kind: 'main', cls: 'go', icon: 'play' })));
    wrap.append(cards, detail); this.board('Freeform', wrap);
  }
}
const done = (medals: Record<string, number>) => SCENARIOS.some(s => medals[s.id]);
/** "Gray wolves" in the middle of a sentence. Names of places keep their capital. */
const plural = (s: SpeciesId) => { const n = SPECIES[s].plural; return /^(American|African|Asian|Indian|Arabian)/.test(n) ? n : n.charAt(0).toLowerCase() + n.slice(1); };
