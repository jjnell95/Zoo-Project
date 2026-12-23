// The frame round the picture: top rail, goals, map, news strips, money floaters and thought bubbles.
import { h, Binds, cameFrom, reducedMotion, segmented, fill } from './dom.ts';
import { icon, type IconId } from './icons.ts';
import { api } from './simapi.ts';
import { btn, centreOf, iconBtn, meter } from './parts.ts';
import { MiniMap } from './minimap.ts';
import type { App, Tone } from './app.ts';
import { PAGES } from './books.ts';
import type { Goal, GuestGroup, LedgerKey, OverlayId, Sim } from '../core/types.ts';
import { DAYS_PER_MONTH, TICKS_PER_DAY } from '../core/types.ts';
import { boxOf, clearSpot, grow, meets, spotAt, spotBox, spots, within, type Box, type Spot } from './boxes.ts';
import { LEDGER, LEDGER_ORDER, MONTHS, OVERLAY, POST_LINE, SEASON, SPEEDS, change, delta, lower, money, monthName, months, num, plural, price, ratingWord } from './text.ts';
import { RESEARCH, SPECIES } from '../content/index.ts';

/** Some goals have to last a month. Words for one that is on the mark and still being timed. */
export const stillToHold = (p: { value: number; done: boolean; held?: number }, target: number) => p.done || !p.held ? '' : p.value < target ? `A shade under. The count waits at ${plural(p.held, 'day')}.` : `On the mark. Hold it ${plural(DAYS_PER_MONTH - p.held, 'more day')}.`;
/** Changes when the list has to be written afresh. An old save of the same posting may ask for other numbers than the zoo it is opened over. */
export const goalsKey = (s: Sim) => [s.state.seed, s.scenario.id, ...s.scenario.goals.map(g => `${g.kind} ${g.target} ${g.count ?? ''} ${g.label}`)].join('|');
export const goalText = (g: Goal, v: number) => g.kind === 'money' ? money(v) : num(v);
const PARTS: { key: 'welfare' | 'variety' | 'guests' | 'grounds' | 'mission'; name: string; share: number; how: string }[] = [
  { key: 'welfare', name: 'Welfare', share: 30, how: 'How content the animals are. The worst-kept yard drags it down.' },
  { key: 'variety', name: 'Variety', share: 25, how: 'How many kinds there are, how much people want to see them, and how good a look they get.' },
  { key: 'guests', name: 'Visitors', share: 25, how: 'The mood people leave in.' },
  { key: 'grounds', name: 'Grounds', share: 10, how: 'Planting, paving and clean walks.' },
  { key: 'mission', name: 'Mission', share: 10, how: 'What visitors learn, and animals sent to other zoos.' },
];
/** Said better by something else on the screen: the month-end strip, and the envelope a letter comes in. */
const MONTH_LINE = new RegExp(`^(${MONTHS.join('|')}): `);
const net = (s: Sim) => Object.values(s.state.ledger).reduce((a, b) => a + (b ?? 0), 0);

export class Hud {
  b: Binds; rail: HTMLElement; left: HTMLElement; news: HTMLElement; private map: MiniMap; private pop: { el: HTMLElement; from: HTMLElement; back: HTMLElement | null; b: Binds } | null = null;
  private keep: Keepoff; private float: Floaters; private thoughts: Bubbles; private tight = 0; private tightKey = ''; private unread = 0; private seenMsg = 0;

  constructor(private app: App) {
    const b = this.b = new Binds(() => !!app.game.sim), S = () => app.sim().state;
    /* rail */
    const fins = h('span', { class: 'fins', 'aria-hidden': 'true' }, [0, 1, 2, 3, 4].map(i => { const f = h('i'); b.css(f, '--f', () => String(Math.max(0, Math.min(1, S().rating / 20 - i)).toFixed(2))); return f; }));
    const plate = h('button', { class: 'plate', 'aria-haspopup': 'dialog', title: 'Zoo rating, and what goes into it', onclick: (e: MouseEvent) => this.popover(e.currentTarget as HTMLElement, 'Rating', bb => this.ratingCard(bb)) },
      b.text(h('span', { class: 'plate-name' }), () => S().zooName), h('span', { class: 'plate-rate' }, fins, b.text(h('b'), () => num(S().rating))));
    const cash = h('button', { class: 'cell cell-cash', 'aria-haspopup': 'dialog', title: 'Money this month', onclick: (e: MouseEvent) => this.popover(e.currentTarget as HTMLElement, 'This month', bb => this.moneyCard(bb)) },
      b.text(h('b'), () => S().freeBuild ? 'No limit' : money(S().money)), h('small', null, b.text(h('span'), () => delta(net(app.sim()))), h('span', { class: 'long' }, ' this month')));
    b.cls(cash, 'red', () => !S().freeBuild && S().money < 0);
    const day = h('i'); b.css(day, 'width', () => `${Math.round(((S().tick % (TICKS_PER_DAY * DAYS_PER_MONTH)) / (TICKS_PER_DAY * DAYS_PER_MONTH)) * 100)}%`);
    const today = (month: (m: number) => string) => { const c = api.calendar(app.sim()); return `${month(c.month)} ${c.year}`; };
    const date = h('div', { class: 'cell cell-date', title: 'Date and season' }, h('b', null, b.text(h('span', { class: 'long' }), () => today(monthName)), b.text(h('span', { class: 'short' }), () => today(m => monthName(m).slice(0, 3)))), h('small', null, b.text(h('span'), () => SEASON[api.season(app.sim())]), h('span', { class: 'daybar', 'aria-hidden': 'true' }, day)));
    const onSite = () => S().guests.reduce((n, g) => n + g.members.length, 0);
    const crowd = h('button', { class: 'cell cell-crowd', title: 'Visitors on the grounds', onclick: () => app.book('reports', 'attendance') }, b.text(h('b'), () => num(onSite())), h('small', null, 'on the grounds'));
    const speed = segmented(b, 'Speed', SPEEDS.map(s => ({ v: s.v, text: icon((['pause', 'play', 'fast', 'faster'] as IconId[])[SPEEDS.indexOf(s)]), title: s.name })), () => app.game.speed(), v => { app.sfx('click'); app.game.setSpeed(v); }, 'speed'); speed.dataset.coach = 'speed';
    const pages = PAGES.map(({ id: tab, name, icon: ic }) => { const x = h('button', { class: `rail-btn rail-${tab}`, title: name, 'aria-label': name, onclick: () => { app.sfx('open'); app.book(app.bookOpen() === tab ? null : tab); } }, icon(ic), h('span', null, name)); b.attr(x, 'aria-pressed', () => String(app.bookOpen() === tab)); return x; }), pageBtn = (id: string) => pages[PAGES.findIndex(p => p.id === id)];
    const research = pageBtn('research'), prog = h('i', { class: 'under' }); research.append(prog);
    b.css(prog, 'width', () => { const r = S().research, n = RESEARCH.find(x => x.id === r.active); return n ? `${Math.min(100, Math.round((r.progress / n.cost) * 100))}%` : '0%'; });
    const news = pageBtn('messages'), badge = b.text(h('em', { class: 'badge' }), () => this.unread > 9 ? '9+' : String(this.unread)); b.show(badge, () => this.unread > 0); news.append(badge);
    this.rail = h('header', { class: 'rail' }, plate, h('div', { class: 'cells' }, cash, date, crowd), h('div', { class: 'rail-right' }, speed, h('nav', { class: 'rail-books', 'aria-label': 'Office' }, pages), iconBtn('menu', 'Menu', () => app.menu(), 'rail-menu')));
    /* left column */
    this.map = new MiniMap(app);
    this.left = h('div', { class: 'left' }, this.goals(), h('div', { class: 'gap' }), this.mapBox());
    this.news = h('div', { class: 'news', role: 'status', 'aria-live': 'polite' });
    this.keep = new Keepoff(app); this.thoughts = new Bubbles(app, this.keep); this.float = new Floaters(app, this.keep, () => this.thoughts.boxes());
    app.root.append(this.float.el, this.thoughts.el, this.left, this.news, this.rail);
  }

  private goals(): HTMLElement {
    const { app, b } = this, S = () => app.sim().state;
    const left = () => { const d = app.sim().scenario.deadlineMonths; return d == null ? 'No deadline' : `${months(Math.max(0, d - api.calendar(app.sim()).monthsElapsed))} left`; };
    const done = () => S().goalsDone.filter(Boolean).length;
    const head = h('button', { class: 'goals-head', onclick: () => { app.prefs.goals = !app.prefs.goals; app.prefsChanged(); b.update(); } }, icon('flag'), h('b', null, 'Goals'), b.text(h('span', { class: 'goals-n' }), () => !app.prefs.goals ? `${done()} of ${app.sim().scenario.goals.length}` : this.tight > 2 && this.folded() ? `${this.folded()} met, ${lower(left())}` : left()), icon('down', 'chev'));
    b.attr(head, 'aria-expanded', () => String(app.prefs.goals)); b.cls(head, 'late', () => { const d = app.sim().scenario.deadlineMonths; return d != null && d - api.calendar(app.sim()).monthsElapsed <= 3; });
    const list = b.swap(h('ol', { class: 'goals-list' }), () => goalsKey(app.sim()), bb => app.sim().scenario.goals.map((g, i) => {
      const p = () => api.goalProgress(app.sim(), g), bar = h('i'), li = h('li', null, h('span', { class: 'goal-l' }, icon('check', 'goal-tick'), h('span', { title: g.label }, g.label)), bb.text(h('span', { class: 'goal-v' }), () => g.kind === 'no_loan' ? (S().loan > 0 ? `${money(S().loan)} owed` : 'Clear') : goalText(g, p().value)), h('span', { class: 'bar' }, bar), bb.show(bb.text(h('small', { class: 'goal-hold' }), () => stillToHold(p(), g.target)), () => !!stillToHold(p(), g.target)));
      bb.css(bar, 'width', () => { const v = p(); return v.done ? '100%' : g.kind === 'no_loan' ? `${S().loanLimit ? Math.max(0, 100 - (S().loan / Math.max(1, app.sim().scenario.loan || S().loanLimit)) * 100) : 0}%` : `${Math.max(0, Math.min(100, (v.value / Math.max(1, g.count ?? g.target)) * 100))}%`; });
      bb.cls(li, 'done', () => p().done || S().goalsDone[i]); return li;
    }));
    b.show(list, () => app.prefs.goals);
    return b.show(h('section', { class: 'goals', 'aria-label': 'Goals', 'data-coach': 'goals' }, head, list), () => !S().sandbox && app.sim().scenario.goals.length > 0);
  }
  /** Goals that are met, and put away while the column is short of room. */
  private folded() { return this.left.querySelectorAll('.goals-list > .done').length; }
  /** The column has to end above the tool bar whatever is in it. Each step says less: the envelopes stack, the promises keep to a line each, met goals are put away, and at last what is left scrolls. */
  private fit() {
    const { left, app } = this, tall = left.clientHeight; if (!tall) return; const set = (n: number) => { this.tight = n; for (const i of [1, 2, 3, 4]) left.classList.toggle(`tight${i}`, n >= i); };
    const key = [tall, innerWidth, document.documentElement.className, app.root.className, app.prefs.goals, app.prefs.map, ...(app.sim().state.letters ?? []).filter(l => l.state === 'open' || l.state === 'taken').map(l => l.id + l.state), this.folded(), left.querySelectorAll('.goal-hold:not([hidden])').length].join(); if (key !== this.tightKey) { this.tightKey = key; set(phone() ? 2 : 0); }
    while (this.tight < 4 && left.scrollHeight > left.clientHeight + 1) set(this.tight + 1);
  }
  private mapBox(): HTMLElement {
    const { app, b } = this;
    return b.show(h('div', { class: 'mapbox', 'data-coach': 'map' }, this.map.el), () => app.prefs.map);
  }
  toggleMap() { this.app.prefs.map = !this.app.prefs.map; this.app.prefsChanged(); this.b.update(); }

  /* ---- popovers ---- */
  popover(from: HTMLElement, title: string, make: (b: Binds) => HTMLElement) {
    if (this.pop?.from === from) return this.closePop();
    this.closePop(); const back = cameFrom(), b = new Binds(), el = h('div', { class: 'pop', role: 'dialog', 'aria-label': title, tabindex: '-1' }, make(b)); this.app.root.append(el);
    const r = from.getBoundingClientRect(), up = r.top > innerHeight / 2, w = el.offsetWidth, x = Math.max(8, Math.min(r.left, innerWidth - w - 8));
    el.style.left = `${x}px`; if (up) el.style.bottom = `${innerHeight - r.top + 6}px`; else el.style.top = `${r.bottom + 6}px`;
    this.pop = { el, from, back, b }; from.setAttribute('aria-expanded', 'true'); el.focus({ preventScroll: true });
    setTimeout(() => addEventListener('pointerdown', this.away, true));
  }
  private away = (e: Event) => { if (this.pop && !this.pop.el.contains(e.target as Node) && !this.pop.from.contains(e.target as Node)) this.closePop(); };
  closePop(): boolean { const p = this.pop; if (!p) return false; const had = p.el.contains(document.activeElement); p.el.remove(); p.from.setAttribute('aria-expanded', 'false'); this.pop = null; removeEventListener('pointerdown', this.away, true); if (had) p.back?.focus({ preventScroll: true }); return true; }

  private ratingCard(b: Binds): HTMLElement {
    const S = () => this.app.sim().state;
    return h('div', { class: 'card-rate' }, h('div', { class: 'pop-head' }, b.text(h('strong', { class: 'big' }), () => num(S().rating)), h('div', null, h('b', null, 'Zoo rating'), b.text(h('small'), () => `${ratingWord(S().rating)}. It moves a little each month.`))),
      PARTS.map(p => h('div', { class: 'rate-part' }, meter(b, p.name, () => S().ratingParts[p.key]), h('small', null, `${p.share}% of the rating. ${p.how}`))));
  }
  private moneyCard(b: Binds): HTMLElement {
    const S = () => this.app.sim().state;
    const keys = () => LEDGER_ORDER.filter(k => Math.abs(S().ledger[k] ?? 0) >= 0.5);
    return h('div', { class: 'card-money' }, h('div', { class: 'pop-head' }, b.text(h('strong', { class: 'big' }), () => delta(net(this.app.sim()))), h('div', null, h('b', null, 'Net this month'), b.text(h('small'), () => `Admission is ${price(S().admission)}.`))),
      b.list(h('div', { class: 'mini-ledger' }), keys, k => k, (get, bb) => h('div', { class: 'kv' }, h('span', null, LEDGER[get()]), bb.text(h('b'), () => delta(S().ledger[get()] ?? 0))), 'No money has moved yet this month.'),
      btn('Full accounts', () => { this.closePop(); this.app.book('reports', 'money'); }, { icon: 'chart' }));
  }
  overlayCard(b: Binds): HTMLElement {
    const ids = Object.keys(OVERLAY) as OverlayId[];
    return h('div', { class: 'card-over' }, ids.map(id => { const x = h('button', { class: 'over', 'data-coach': 'over-' + id, onclick: () => { this.app.setOverlay(id); this.app.sfx('click'); this.closePop(); } }, h('b', null, OVERLAY[id].name), h('small', null, OVERLAY[id].blurb)); b.attr(x, 'aria-pressed', () => String(this.app.overlay() === id)); return x; }));
  }

  /* ---- news ---- */
  toast(text: string, tone: Tone = 'info', go?: () => void, ms = 6500) {
    const same = [...this.news.children].find(c => c.getAttribute('data-t') === text) as (HTMLElement & { keep?: () => void }) | undefined; if (same) { same.keep?.(); return; }
    const close = () => { clearTimeout(timer); el.remove(); }, kids = [h('span', { class: `strip-ic t-${tone}` }, icon(tone === 'good' ? 'star' : tone === 'bad' ? 'alert' : 'info')), h('span', { class: 'strip-t' }, text)];
    const main = go ? h('button', { class: 'strip-main', title: 'Go there', onclick: () => { go(); close(); } }, kids, icon('crosshair', 'strip-go')) : h('div', { class: 'strip-main' }, kids);
    const el = h('div', { class: `strip t-${tone}`, 'data-t': text }, main, iconBtn('close', 'Dismiss', close, 'strip-x')) as HTMLElement & { keep?: () => void };
    let timer = setTimeout(close, ms); el.keep = () => { clearTimeout(timer); timer = setTimeout(close, ms); };
    el.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') clearTimeout(timer); }); el.addEventListener('pointerleave', () => el.keep?.());
    this.news.append(el); while (this.news.children.length > (innerWidth < 720 ? 1 : 3)) this.news.firstElementChild!.remove();
  }
  clearNews() { fill(this.news); }
  /** Listen to a fresh sim. Returns the unsubscriber. */
  attach(sim: Sim): () => void {
    this.unread = 0; this.clearNews(); this.closePop(); this.float.clear(); this.thoughts.clear(); this.seenMsg = sim.state.messages.length;
    const offs = [
      sim.on('message', m => {
        if (POST_LINE.test(m.text)) { this.app.sfx('open'); return; }
        if (this.app.bookOpen() !== 'messages') this.unread++;
        if (MONTH_LINE.test(m.text)) return;
        const go = m.ref ? () => this.app.show(m.ref!) : m.at ? () => this.app.go(m.at!.x, m.at!.y) : /^Research finished/.test(m.text) ? () => this.app.book('research') : /^(Crates are in|The team is back) from /.test(m.text) ? () => this.app.book('research', 'expeditions') : undefined; this.toast(m.text, m.tone, go);
      }),
      sim.on('money', e => { if (e.x != null && e.y != null && !ROUTINE.has(e.key)) this.float.add(e.delta, e.x, e.y); }),
      sim.on('thought', e => { if (this.app.prefs.thoughts) this.thoughts.offer(e.group, e.text, e.tone); }),
      sim.on('month', m => { this.toast(`${monthName(sim.state.startMonth + m.month)}: ${plural(m.guests, 'visitor')}, took ${money(m.income)}, spent ${money(Math.abs(m.expense))}, ${m.income - Math.abs(m.expense) >= 0 ? 'up' : 'down'} ${money(Math.abs(m.income - Math.abs(m.expense)))}. Rating ${num(m.rating)}.`, 'info', () => this.app.book('reports', 'money'), 9000); }),
    ];
    return () => { for (const f of offs) f(); };
  }
  read() { this.unread = 0; this.seenMsg = this.app.sim().state.messages.length; }
  update() {
    const low = innerWidth < 720 && !this.app.bookOpen() ? Math.max(0, ...['.goals', '.mail', '.coach'].map(q => this.left.querySelector(q)?.getBoundingClientRect().bottom ?? 0)) : 0; this.news.style.top = low ? `${Math.round(low + 8)}px` : '';   // on a phone they share the top of the screen
    this.b.update(); this.fit(); this.keep.look(); this.pop?.b.update(); if (this.app.prefs.map) this.map.draw(this.app.sim());
  }
  frame(dt: number) { this.float.frame(dt); this.thoughts.frame(dt); }
}

/** Bills that come round by themselves. They are in the accounts, and over the animals they would only be in the way. */
const ROUTINE = new Set<LedgerKey>(['feed', 'upkeep']);
const RISE = 34;                                             // pixels a slip climbs in its life
const phone = () => innerWidth < 720;
const PANELS = '.rail,.left>:not(.gap),.inspect,.dock>*,.cam,.news>.strip,.legend,.book,.pop';

/** What everything that floats keeps off: the animals first, then the panels. */
class Keepoff {
  page: Box = { l: 0, t: 0, r: 0, b: 0 }; panels: Box[] = [];
  constructor(private app: App) {}
  /** Panels move only when the player does something, so a few looks a second will do. */
  look() { const { root } = this.app; this.page = grow(boxOf(root.getBoundingClientRect()), -6); this.panels = [...root.querySelectorAll(PANELS)].map(e => e.getBoundingClientRect()).filter(r => r.width > 0 && r.height > 0).map(r => grow(boxOf(r), 4)); }
  /** Every animal near enough to this spot on the ground to be hidden by something beside it. From far off they are drawn larger than life. */
  animals(x: number, y: number, by = 0): Box[] {
    const v = this.app.game.view, px = this.app.root.clientWidth / v.center().zoom, far = 300 / px + 3, want = Math.min(1.7, 45 / (px * (devicePixelRatio || 1)));
    return this.app.sim().state.animals.filter(a => Math.abs(a.x - x) < far && Math.abs(a.y - y) < far).map(a => {
      const sp = SPECIES[a.species], k = sp.size < want ? Math.min(1.7, Math.sqrt(want / sp.size)) : 1, tall = (sp.id === 'giraffe' ? 3.4 : sp.water === 'aquatic' ? sp.size * 0.4 : sp.size * (sp.size > 1.6 ? 1.3 : 1.9) + 0.45) * k * 0.82 * px, half = sp.size * 0.75 * k * px, p = v.project(a.x, a.y, a.z || 0);
      return grow({ l: p.x - half, r: p.x + half, t: p.y - tall, b: p.y + half * 0.35 }, by);
    });
  }
}

/** Little sums that rise off the tills. A few at a time: takings close together on the screen are added into one. */
export class Floaters {
  el = h('div', { class: 'floaters', 'aria-hidden': 'true' }); private pool: { el: HTMLElement; x: number; y: number; dx: number; dy: number; w: number; t: number; age: number; sum: number; on: boolean }[] = [];
  constructor(private app: App, private keep: Keepoff, private others: () => Box[]) { for (let i = 0; i < 3; i++) { const el = h('span', { hidden: true }); this.el.append(el); this.pool.push({ el, x: 0, y: 0, dx: 0, dy: 0, w: 0, t: 0, age: 0, sum: 0, on: false }); } }
  add(d: number, x: number, y: number) {
    if (Math.abs(d) < 0.05) return; const pool = phone() ? this.pool.slice(0, 2) : this.pool;
    const at = (px: number, py: number) => this.app.game.view.project(px, py, 1.2), here = at(x, y), way = (p: { x: number; y: number }) => { const q = at(p.x, p.y); return Math.max(Math.abs(q.x - here.x) / 90, Math.abs(q.y - here.y) / 44); };
    const same = pool.filter(p => p.on && p.sum > 0 === d > 0).map(p => ({ p, far: way(p) })).sort((a, b) => a.far - b.far)[0], free = pool.find(p => !p.on);
    if (same && same.far < 1 && same.p.t < 1 && same.p.age < 2.5) { const { p } = same; p.sum += d; p.t = Math.min(p.t, 0.35); p.el.textContent = change(p.sum); return; }
    // With every slip in use, a bigger sum takes the place of the smallest. Small change goes without.
    const spot = free ?? pool.reduce((a, b) => Math.abs(b.sum) < Math.abs(a.sum) ? b : a); if (!free && Math.abs(spot.sum) >= Math.abs(d)) return;
    const text = change(d), w = text.length * 8.5 + 10, full = [...this.keep.animals(x, y, 6), ...this.keep.panels, ...this.others()];
    const off = [[0, 0], [0, 66], [-w - 12, 24], [w + 12, 24]].find(([dx, dy]) => { const b = this.box(here, dx, dy, w, RISE); return within(b, this.keep.page) && !full.some(f => meets(b, f)); }); if (!off) return;
    Object.assign(spot, { x, y, dx: off[0], dy: off[1], w, t: 0, age: 0, sum: d, on: true }); spot.el.textContent = text; spot.el.className = d > 0 ? 'in' : 'out'; spot.el.hidden = false;
  }
  /** Where a slip is, `lift` pixels up, with all the room it still has to rise through. */
  private box(p: { x: number; y: number }, dx: number, dy: number, w: number, rise: number, lift = 0): Box { const l = p.x + dx - w / 2, y = p.y + dy - lift; return { l, r: l + w, t: y - 9 - rise, b: y + 9 }; }
  frame(dt: number) {
    const life = 1.5;
    for (const p of this.pool) {
      if (!p.on) continue; p.t += dt; p.age += dt; const k = p.t / life, q = this.app.game.view.project(p.x, p.y, 1.2), lift = reducedMotion() ? 0 : RISE * (1 - (1 - k) ** 2), b = this.box(q, p.dx, p.dy, p.w, 0, lift);
      if (k > 1 || [...this.others(), ...this.keep.panels, ...this.keep.animals(p.x, p.y)].some(a => meets(a, b))) { p.on = false; p.el.hidden = true; continue; }
      p.el.style.transform = `translate(${(q.x + p.dx).toFixed(1)}px,${(q.y + p.dy - lift).toFixed(1)}px) translate(-50%,-50%)`; p.el.style.opacity = String(k > 0.7 ? (1 - k) / 0.3 : 1);
    }
  }
  clear() { for (const p of this.pool) { p.on = false; p.el.hidden = true; } }
}
/** Now and then you overhear somebody. Two at most, one on a phone, and never the same party twice running. */
class Bubbles {
  el = h('div', { class: 'bubbles', 'aria-hidden': 'true' }); private live: { el: HTMLElement; group: number; t: number; w: number; h: number; spot: Spot; moved: boolean }[] = []; private wait = 2; private last = -1;
  constructor(private app: App, private keep: Keepoff) {}
  offer(group: number, text: string, tone: -1 | 0 | 1) {
    if (this.wait > 0 || this.live.length >= (phone() ? 1 : 2) || group === this.last || !text || this.app.tools.tool) return; const g = this.app.sim().d.byId.group(group); if (!g) return;
    const el = h('button', { class: `bubble b${tone}`, tabindex: '-1', onclick: () => this.app.show({ type: 'guest', id: group }) }, h('span', null, text)); this.el.append(el);
    const w = el.offsetWidth, hh = el.offsetHeight, spot = this.find(g, w, hh); if (!spot) { el.remove(); this.wait = 0.5; return; }
    this.live.push({ el, group, t: 0, w, h: hh, spot, moved: false }); this.last = group; this.wait = 3.5; this.put(el, spot);
  }
  /** Head and feet of a party on the screen. */
  private ends(g: { x: number; y: number }) { const v = this.app.game.view; return [v.project(g.x, g.y, 0.8), v.project(g.x, g.y)] as const; }
  /** A place to say it where all of it can be read, and no animal is behind it. It leans away from the yard the party is looking at. */
  private find(g: GuestGroup, w: number, hh: number, me = -1): Spot | null {
    const e = g.goal.type === 'exhibit' ? this.app.sim().d.byId.exhibit(g.goal.id) : undefined, c = e && centreOf(this.app.sim(), e), [head, foot] = this.ends(g);
    return clearSpot(spots(head, foot, w, hh, c && this.app.game.view.project(c.x, c.y)), w, hh, this.keep.page, [...this.keep.animals(g.x, g.y, 10), ...this.keep.panels, ...this.boxes(me).map(b => grow(b, 6))]);
  }
  private put(el: HTMLElement, s: Spot) { el.style.transform = `translate(${s.x.toFixed(1)}px,${s.y.toFixed(1)}px)`; el.dataset.side = s.side; el.style.setProperty('--tail', `${Math.round(s.tail)}px`); }
  /** People walk and so do animals. A remark that is in the way moves over once, and after that it has been said. */
  frame(dt: number) {
    this.wait -= dt; if (!this.live.length) return;
    this.live = this.live.filter(l => {
      l.t += dt; const g = this.app.game.sim?.d.byId.group(l.group), gone = () => { l.el.remove(); return false; }; if (!g || l.t > 4.5) return gone();
      const s = spotAt(l.spot.side, l.spot.slide, ...this.ends(g), l.w, l.h), b = spotBox(s, l.w, l.h); l.spot = s;
      if (!within(b, this.keep.page) || [...this.keep.animals(g.x, g.y), ...this.keep.panels].some(f => meets(f, b))) { const to = l.moved ? null : this.find(g, l.w, l.h, l.group); if (!to) return gone(); l.spot = to; l.moved = true; }
      this.put(l.el, l.spot); return true;
    });
  }
  boxes(but = -1): Box[] { return this.live.filter(l => l.group !== but).map(l => spotBox(l.spot, l.w, l.h)); }
  clear() { for (const l of this.live) l.el.remove(); this.live = []; }
}
