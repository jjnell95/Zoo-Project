// The title page: a zoo fingerpost over the live grounds or the poster, then the scenarios, the free-play form and the way in.
import { h, Binds, segmented, fill } from './dom.ts';
import { icon, type IconId } from './icons.ts';
import { btn, iconBtn } from './parts.ts';
import { family, grass, postcard, zebra } from './poster.ts';
import type { App } from './app.ts';
import type { Dialogs } from './dialogs.ts';
import type { GameState, ScenarioDef } from '../core/types.ts';
import type { NewGame, SaveMeta } from '../core/game.ts';
import { SANDBOX, SCENARIOS } from '../content/index.ts';
import { CLIMATE, Few, money, monthName, months } from './text.ts';
import { nextUp } from './order.ts';

const HARD = ['', 'Gentle', 'Fair', 'Testing', 'Hard', 'Severe'];
/** "Marl Lake, Wisconsin" becomes "Marl Lake Zoo". */
export const defaultName = (place: string) => `${place.split(',')[0].trim()} Zoo`;
/** Any text makes a seed. Numbers are used as they are. */
export function seedFrom(text: string): number { const t = text.trim(); if (/^\d{1,9}$/.test(t)) return Number(t); let x = 2166136261; for (const c of t) x = Math.imul(x ^ c.codePointAt(0)!, 16777619); return (x >>> 0) % 1_000_000_000; }

export class Title {
  el: HTMLElement; private page: HTMLElement; private scene: HTMLElement; private turn = 0; private form = { name: 'Open Ground Zoo', size: 56, climate: 'temperate' as GameState['climate'], money: 25000, all: false, free: false, seed: String(1 + Math.floor(Math.random() * 99999)) };
  constructor(private app: App, private dialogs: Dialogs, private begin: (n: NewGame, read?: boolean) => void, private onLoad: () => void) {
    this.scene = h('div', { class: 'scene', 'aria-hidden': 'true' }, h('div', { class: 'sun' }), h('div', { class: 'back-grass' }, grass(5, 46, 250, ['#8FC2B4', '#A5CFC4', '#7DB5A8'])), h('div', { class: 'beast' }, zebra()), h('div', { class: 'front-grass' }, grass(11, 40, 330, ['#0B6E72', '#084E55', '#3D6B3C', '#5E8C4A', '#0B6E72'], [560, 1010])), h('div', { class: 'walk' }), h('div', { class: 'kin' }, family()));
    this.page = h('main', { class: 'title-page' }); this.el = h('div', { class: 'front' }, this.scene, this.page);
  }
  /** The front page, or straight to one scenario. */
  show(pick?: ScenarioDef) { this.el.hidden = false; this.home(); if (pick) this.scenarios(pick); }
  hide() { this.el.hidden = true; fill(this.page); }
  frame(dt: number) {                                       // the live zoo behind the sign drifts, and turns a quarter now and then
    const live = !!this.app.game.sim; this.el.classList.toggle('live', live); if (!live || this.app.prefs.still) return;
    this.turn += dt; this.app.game.view.pan(-dt * 9, dt * 2.5); if (this.turn > 24) { this.turn = 0; const s = this.app.sim().state.world; this.app.game.view.rotate(1); this.app.game.view.focus(s.w / 2, s.h * 0.55); }
  }
  /** Escape goes up a page. */
  back(): boolean { if (this.page.classList.contains('home')) return false; this.home(); return true; }

  private home() {
    const { app } = this, board = (ic: IconId, name: string, f: () => void, cls = '', sub = '') => h('button', { class: `board ${cls}`, onclick: () => { app.sfx('click'); f(); } }, icon(ic), h('span', null, name, sub && h('small', null, sub)));
    const one = SCENARIOS[0], go = h('div', { class: 'go-slot' }, Object.keys(app.game.medals()).length ? null : board('play', 'Start here', () => this.begin({ scenario: one, zooName: defaultName(one.place) }), 'first', `${one.name}. A hayfield and a check`));
    this.page.className = 'title-page home';
    fill(this.page, h('div', { class: 'post' }, h('i', { class: 'pole', 'aria-hidden': 'true' }), h('h1', { class: 'sign' }, h('span', null, 'Modern'), ' ', h('span', null, 'Menagerie')), h('p', { class: 'tagline' }, 'Give the animals somewhere to hide and the public something to see.'),
      h('nav', { class: 'boards', 'aria-label': 'Start' }, go, board('flag', 'Scenarios', () => this.scenarios(), '', `${Few(SCENARIOS.length)} zoos in want of a director`), board('leaf', 'Free play', () => this.freePlay(), '', 'A gate, a walk and no deadline'), board('into', 'Load a zoo', () => this.dialogs.saves('load', this.onLoad)), h('div', { class: 'boards-2' }, board('ask', 'How to play', () => app.help(), 'low'), board('gear', 'Settings', () => app.settings(), 'low')))));
    void app.game.saves().then(all => { const m = [...all].sort((a, b) => b.when - a.when)[0]; if (m && go.isConnected) fill(go, board('play', 'Continue', () => void this.resume(m), 'first', `${m.zooName}, ${m.label}`)); }, () => { /* no storage: the first zoo is still on offer */ });
  }
  private async resume(m: SaveMeta) { this.dialogs.release(); const r = await this.app.game.load(m.slot); if (r.ok) this.onLoad(); else this.app.toast(r.reason ?? 'That zoo could not be opened.', 'bad'); }
  private frameUp(name: string, note: string, ...kids: HTMLElement[]) { this.page.className = 'title-page inner'; fill(this.page, h('div', { class: 'folder' }, h('header', { class: 'folder-head' }, iconBtn('left', 'Back to the title page', () => { this.app.sfx('close'); this.home(); }), h('div', null, h('h2', null, name), h('p', null, note))), ...kids)); }

  private scenarios(pick?: ScenarioDef) {
    const { app } = this, medals = app.game.medals(), rows = new Map<string, HTMLElement>(), detail = h('div', { class: 'post-detail' }), next = nextUp(medals), wrap = h('div', { class: 'posts' });
    const open = (s: ScenarioDef, user: boolean) => {
      for (const [id, r] of rows) r.setAttribute('aria-pressed', String(id === s.id)); if (user) wrap.classList.add('picked');
      const name = h('input', { type: 'text', maxlength: 32, value: defaultName(s.place), autocomplete: 'off', spellcheck: 'false', 'aria-label': 'Name on the gate' });
      const start = () => { app.sfx('open'); this.begin({ scenario: s, zooName: name.value.trim() || defaultName(s.place) }, true); }; name.addEventListener('keydown', e => { if (e.key === 'Enter') start(); });
      fill(detail, h('div', { class: 'post-pic' }, postcard(s, true)), h('div', { class: 'post-text' }, btn('All scenarios', () => wrap.classList.remove('picked'), { icon: 'left', kind: 'quiet', cls: 'post-back' }), h('h3', null, s.name), h('p', { class: 'dim' }, `${s.place}, ${monthName(s.startMonth)} ${s.startYear}. ${CLIMATE[s.climate]} climate.`), h('p', { class: 'lead' }, s.brief), h('p', { class: 'lesson' }, h('b', null, 'What you will learn. '), s.lesson),
        h('ul', { class: 'brief-goals' }, s.goals.map(g => h('li', null, icon('flag'), g.label))), h('p', { class: 'post-terms' }, `${money(s.money)} to start${s.loan ? `, and ${money(s.loan)} already owed` : ''}. ${s.deadlineMonths ? `${months(s.deadlineMonths)} to do it.` : 'No deadline.'}${medals[s.id] ? ` Your best is ${months(medals[s.id])}.` : ''}`),
        h('div', { class: 'post-go' }, h('label', { class: 'field' }, h('span', null, 'Name on the gate'), name), btn('Start', start, { kind: 'main' }))));
    };
    const list = h('div', { class: 'post-list' }, SCENARIOS.map((s, i) => { const x = h('button', { class: 'posting', onclick: () => { app.sfx('click'); open(s, true); } }, h('span', { class: 'post-n', 'aria-hidden': 'true' }, i + 1), postcard(s), h('span', null, h('b', null, s.name), h('small', null, s === next ? `${s.place}. ${Object.keys(medals).length ? 'Next in order' : 'Start here'}` : s.place)), h('span', { class: 'post-r' }, h('span', { class: 'pips', role: 'img', 'aria-label': `${HARD[s.difficulty]}, ${s.difficulty} of 5` }, [1, 2, 3, 4, 5].map(i => h('i', { class: i <= s.difficulty ? 'on' : '' }))), medals[s.id] ? h('small', { class: 'done' }, icon('check'), months(medals[s.id])) : h('small', null, HARD[s.difficulty]))); rows.set(s.id, x); return x; }));
    wrap.append(list, detail); this.frameUp('Scenarios', `${Few(SCENARIOS.length)} zoos want a director. Each teaches one idea. Take them in order, or start where you like.`, wrap); open(pick ?? next ?? SCENARIOS[0], !!pick);
  }
  private freePlay() {
    const { app, form: f } = this, b = new Binds(), name = h('input', { type: 'text', maxlength: 32, value: f.name, autocomplete: 'off', spellcheck: 'false', oninput: () => { f.name = name.value; } }), seed = h('input', { type: 'text', maxlength: 24, value: f.seed, autocomplete: 'off', spellcheck: 'false', oninput: () => { f.seed = seed.value; } });
    const flip = (label: string, note: string, get: () => boolean, set: (v: boolean) => void) => { const i = h('input', { type: 'checkbox', onchange: () => { set(i.checked); b.update(); } }); i.checked = get(); return h('label', { class: 'tick' }, i, h('i', { 'aria-hidden': 'true' }, icon('check')), h('span', null, label), h('small', null, note)); };
    const field = (label: string, ...x: (HTMLElement | null)[]) => h('div', { class: 'field' }, h('span', null, label), ...x);
    const card = b.swap(h('div', { class: 'post-pic' }), () => `${f.climate}|${f.seed}`, () => postcard({ id: 'free', seed: seedFrom(f.seed), climate: f.climate, startMonth: 3 }));
    const start = () => { app.sfx('open'); this.begin({ scenario: SANDBOX, zooName: f.name.trim() || 'Open Ground Zoo', size: [f.size, f.size], climate: f.climate, money: f.money, seed: seedFrom(f.seed), freeBuild: f.free, allResearch: f.all }); };
    this.frameUp('Free play', 'No board and no deadline. A gate, a walk and room to think.', h('div', { class: 'free' }, h('div', { class: 'free-form' }, h('div', null, h('label', { class: 'field' }, h('span', null, 'Name on the gate'), name),
      field('Grounds', segmented(b, 'Grounds', [{ v: 40, text: 'Small' }, { v: 56, text: 'Medium' }, { v: 72, text: 'Large' }], () => f.size, v => { f.size = v; })), field('Climate', segmented(b, 'Climate', (Object.keys(CLIMATE) as GameState['climate'][]).map(c => ({ v: c, text: CLIMATE[c] })), () => f.climate, v => { f.climate = v; })),
      b.cls(field('Money to start', segmented(b, 'Money to start', [12000, 25000, 60000, 150000].map(v => ({ v, text: money(v) })), () => f.money, v => { f.money = v; })), 'off', () => f.free),
      h('div', { class: 'ticks' }, flip('Money is no object', 'Prices still show, and nothing is charged for.', () => f.free, v => { f.free = v; }), flip('Everything already researched', 'The extinct animals too, with no digging.', () => f.all, v => { f.all = v; }))),
      h('div', null, card, field('Seed', h('div', { class: 'seed' }, seed, btn('Another', () => { f.seed = seed.value = String(1 + Math.floor(Math.random() * 99999)); b.update(); }, { icon: 'turnRight' })), h('small', null, 'The same seed gives the same ground and the same names.')), h('div', { class: 'btns' }, btn('Open the gate', start, { kind: 'main' }))))));
    seed.addEventListener('change', () => b.update());
  }
}
